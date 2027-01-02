import com.github.gradle.node.npm.task.NpmTask
import com.github.gradle.node.task.NodeTask
import com.zegreatrob.testmints.plugins.prepareNpmRecovery
import com.zegreatrob.tools.fingerprint.FingerprintTask
import com.zegreatrob.tools.npm.CompareNpmPackages
import com.zegreatrob.tools.npm.ComparePublishedNpmPackage
import com.zegreatrob.tools.npm.DeliverNpmPackage
import com.zegreatrob.tools.npm.NpmOperation
import groovy.json.JsonSlurper

buildscript {
    // The Gradle Node plugin 7.1.0 brings Jackson 2.14.2.
    dependencies {
        classpath(platform(buildTools.jackson.bom))
    }
}

plugins {
    base
    id("com.zegreatrob.testmints.plugins.release-consumer")
    alias(libs.plugins.com.github.node.gradle.node)
    alias(libs.plugins.com.zegreatrob.tools.fingerprint)
    alias(libs.plugins.tools.npm)
}

node {
    download.set(true)
    val manifest = JsonSlurper().parseText(file("package.json").readText()) as Map<*, *>
    val packageManager = manifest["packageManager"] as String
    val nodeVersion = file(".node-version").readText().trim()
    val exactVersion = Regex("""\d+\.\d+\.\d+""")
    require(nodeVersion.matches(exactVersion)) { "Expected an exact Node version in .node-version" }
    require(packageManager.startsWith("npm@") && packageManager.substringAfter('@').matches(exactVersion)) {
        "Expected an exact npm version in packageManager"
    }
    version.set(nodeVersion)
    npmVersion.set(packageManager.removePrefix("npm@"))
    npmInstallCommand.set("ci")
}

// Tools launches npm by name in the next Actions step. Reuse the checked toolchain.
tasks.register<Exec>("exportPublishingNpm") {
    dependsOn("npmSetup")
    val pin = node.npmVersion.get()
    val bin = node.npmWorkDir.get().asFile.resolve("npm-v$pin/bin")
    val path = providers.environmentVariable("GITHUB_PATH")
    val reported = java.io.ByteArrayOutputStream()
    commandLine(bin.resolve("npm"), "--version")
    standardOutput = reported
    doLast {
        require(reported.toString().trim() == pin) { "Expected npm $pin" }
        File(path.get()).appendText("$bin\n")
    }
}

tasks.withType<NpmTask>().configureEach {
    inputs.property("nodeVersion", node.version)
    inputs.property("npmVersion", node.npmVersion)
}

tasks.register<NpmTask>("updateDependencies") {
    group = "build setup"
    description = "Updates Node, npm, development dependencies, the lockfile and Biome configuration."
    args.set(listOf("run", "update:dependencies"))
}

fun NpmTask.cacheNpmOutputs() {
    inputs.files("package.json", "package-lock.json").withPathSensitivity(PathSensitivity.RELATIVE)
    inputs.property("os", System.getProperty("os.name"))
    inputs.property("arch", System.getProperty("os.arch"))
    outputs.cacheIf { true }
}

val npmBuild = tasks.register<NpmTask>("npmBuild") {
    dependsOn(tasks.npmInstall)
    args.set(listOf("run", "build"))
    cacheNpmOutputs()
    inputs.files("tsconfig.json", "tsconfig.build.json", "src").withPathSensitivity(PathSensitivity.RELATIVE)
    outputs.dir("dist")
    val dist = file("dist")
    doFirst { dist.deleteRecursively() }
}

val vitestReport = layout.projectDirectory.file("check-results/vitest-results.json")
val npmCheck = tasks.register<NpmTask>("npmCheck") {
    dependsOn(tasks.npmInstall)
    args.set(listOf("run", "check:gradle"))
    environment.put("TESTMINTS_REPORT", "true")
    cacheNpmOutputs()
    // Biome scans the package, including scripts and examples outside the TypeScript project.
    inputs.files(fileTree(".") {
        exclude("node_modules/**", ".gradle/**", "build/**", "dist/**", ".release/**")
        exclude("check-results/**", ".testmints*/**", "test-results/**")
    }).withPathSensitivity(PathSensitivity.RELATIVE)
    outputs.files(vitestReport, "check-results/vitest.junit.xml")
    val results = file("check-results")
    doFirst { results.deleteRecursively() }
}

fun NpmTask.configurePack() {
    cacheNpmOutputs()
    inputs.files(npmBuild).withPathSensitivity(PathSensitivity.RELATIVE)
    inputs.files("README.md", "LICENSE", "scripts/pack-release.mjs")
        .withPathSensitivity(PathSensitivity.RELATIVE)
}

val fingerprintPackage = layout.buildDirectory.dir("probe")
val packFingerprintPackage = tasks.register<NpmTask>("packFingerprintPackage") {
    configurePack()
    args.set(listOf("run", "release:stage", "--", "--probe"))
    outputs.dir(fingerprintPackage)
}

val npmBaseline = layout.file(providers.gradleProperty("npmBaselineTarball").map { file(it) })
val ignoredNpmFields = setOf("devDependencies")

// Keep aggregate fingerprinting independent of the approval and registry tasks.
val compareLocalNpmPackages = tasks.register<CompareNpmPackages>("compareLocalNpmPackages") {
    group = "verification"
    description = "Records packed files and optionally compares them with a saved npm tarball."
    dependsOn(packFingerprintPackage)
    candidate.set(fingerprintPackage.map { it.file("continuous-excellence-testmints-js-0.0.0.tgz") })
    baseline.set(npmBaseline)
    excludedFields.set(ignoredNpmFields)
    manifest.set(layout.buildDirectory.file("npm/local-manifest.json"))
    changes.set(layout.buildDirectory.file("npm/local-changes.json"))
}

tasks.named<FingerprintTask>("generateFingerprint") {
    sources.from(compareLocalNpmPackages.flatMap { it.manifest })
}

tasks.assemble { dependsOn(npmBuild) }
tasks.check { dependsOn(npmCheck) }
tasks.clean { delete("dist", "check-results", ".release", "node_modules") }

val summarize = tasks.register<NpmTask>("summarize") {
    args.set(listOf("run", "test:summary"))
    inputs.files(vitestReport, "scripts/dashboard-test-summary.mjs", "package.json")
        .withPathSensitivity(PathSensitivity.RELATIVE)
    for (name in listOf("GITHUB_RUN_ID", "GITHUB_RUN_ATTEMPT", "GITHUB_SHA")) {
        inputs.property(name, providers.environmentVariable(name)).optional(true)
    }
    outputs.file("check-results/test-summary.json")
    val report = vitestReport.asFile
    onlyIf { report.isFile }
}
npmCheck.configure { finalizedBy(summarize) }

val releaseVersion = providers.gradleProperty("version").map { it.removeSuffix("-SNAPSHOT") }
val releaseTarball = releaseVersion.map { ".release/continuous-excellence-testmints-js-$it.tgz" }
val packRelease = tasks.register<NpmTask>("packRelease") {
    group = "publishing"
    description = "Packs the compiled JavaScript for the selected release."
    configurePack()
    inputs.property("releaseVersion", releaseVersion)
    environment.put("RELEASE_VERSION", releaseVersion)
    args.set(listOf("run", "release:stage"))
    outputs.dir(".release")
}

tasks.register<NpmTask>("verifyRelease") {
    group = "verification"
    description = "Installs and exercises the candidate in an isolated consumer."
    inputs.files(packRelease)
    environment.put("RELEASE_VERSION", releaseVersion)
    args.set(releaseTarball.map { listOf("run", "release:verify", "--", it) })
}

val npmPackage = "@continuous-excellence/testmints-js"
val deliveryMode = when (providers.environmentVariable("RELEASE_ACTION").orNull) {
    "release" -> "fresh"
    "npm" -> "recover"
    else -> null
}
val retryTarget = providers.environmentVariable("NPM_RETRY_TARGET").filter { it.isNotBlank() }.orNull
require(retryTarget == null || deliveryMode == "recover" && retryTarget == "$npmPackage@${releaseVersion.orNull}") {
    "Expected an exact npm recovery target for the release version"
}

val approval = layout.buildDirectory.dir("npm/approval")
val published = configurations.named("publishedRelease")
abstract class RecoveryTools {
    @get:Inject
    abstract val operations: ExecOperations
}

val recoveryState = layout.buildDirectory.dir("npm/recovery")
val prepareNpmRecovery = tasks.register("prepareNpmRecovery") {
    val exec = objects.newInstance<RecoveryTools>().operations
    val state = recoveryState.get().asFile
    val version = releaseVersion
    val retry = retryTarget != null
    inputs.property("version", version)
    inputs.property("retry", retry)
    outputs.dir(recoveryState)
    outputs.upToDateWhen { false }
    doLast {
        state.deleteRecursively()
        exec.prepareNpmRecovery(version.get(), retry, state)
    }
}

val verifyNpmAsset = tasks.register<NodeTask>("verifyNpmAsset") {
    group = "publishing"
    script.set(file("scripts/verify-release-asset.mjs"))
    environment.put("RELEASE_VERSION", releaseVersion)
    outputs.dir(approval)
    outputs.upToDateWhen { false }
    if (deliveryMode == "fresh") {
        inputs.files(published)
        args.set(approval.zip(published.flatMap { it.elements }) { output, assets ->
            listOf(output.asFile.absolutePath, assets.single().asFile.absolutePath)
        })
    } else {
        args.set(approval.map { output -> listOf(output.asFile.absolutePath) })
        if (deliveryMode == "recover") {
            inputs.files(prepareNpmRecovery)
            environment.put("RELEASE_SHA", providers.fileContents(recoveryState.map { it.file("commit") }).asText)
        }
    }
}

tasks.compareNpmPackages {
    if (deliveryMode == null) {
        dependsOn(packRelease)
        candidate.set(layout.projectDirectory.file(releaseTarball))
    } else {
        dependsOn(verifyNpmAsset)
        candidate.set(approval.map { it.file("approved.tgz") })
    }
    excludedFields.set(ignoredNpmFields)
}

tasks.named<ComparePublishedNpmPackage>("comparePublishedNpmPackage") {
    packageName.set(npmPackage)
    dependsOn(if (deliveryMode == null) packRelease else verifyNpmAsset)
}

val expectedOperation = when {
    deliveryMode == "fresh" || retryTarget != null -> NpmOperation.CHANGES
    else -> NpmOperation.VERIFY
}
val deliverNpmPackage = tasks.named<DeliverNpmPackage>("deliverNpmPackage") {
    if (deliveryMode != null) {
        require(project.version.toString() == releaseVersion.get()) { "Expected npm release version to match the Gradle project version" }
        dependsOn(verifyNpmAsset)
        approvedSha256.set(providers.fileContents(approval.map { it.file("approved.sha256") }).asText.map { it.trim() })
    }
    approvedSha256.disallowChanges()
    operation.set(expectedOperation)
    operation.disallowChanges()
    doFirst {
        require(deliveryMode != null) {
            "npm delivery requires the operation selected by the release workflow"
        }
    }
}

tasks.register("distributeReleaseNpm") {
    group = "publishing"
    description = "Delivers the verified tarball after GitHub publication."
    dependsOn(deliverNpmPackage)
}

tasks.register("distributeNpm") {
    group = "publishing"
    description = "Verifies the exact npm target and compares changes before a cleared retry."
    dependsOn(deliverNpmPackage)
}
