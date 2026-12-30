import com.github.gradle.node.npm.task.NpmTask
import com.zegreatrob.tools.fingerprint.FingerprintTask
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
    inputs.files("README.md", "LICENSE", "scripts/pack-release.mjs", "scripts/package-contents.mjs")
        .withPathSensitivity(PathSensitivity.RELATIVE)
}

val packageManifest = tasks.register<NpmTask>("packageManifest") {
    configurePack()
    args.set(listOf("run", "release:manifest"))
    outputs.file(layout.buildDirectory.file("contents.json"))
    localState.register(layout.buildDirectory.dir("probe"))
}

tasks.named<FingerprintTask>("generateFingerprint") {
    sources.from(packageManifest)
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

val releaseVersion = providers.gradleProperty("version")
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

fun NpmTask.configureDistribution() {
    group = "publishing"
    dependsOn(tasks.npmInstall)
    environment.put("RELEASE_VERSION", releaseVersion)
}

tasks.register<NpmTask>("distributeNpm") {
    description = "Retries delivery using the tarball from a published GitHub release."
    configureDistribution()
    args.set(listOf("run", "release:publish"))
}

val published = configurations.named("publishedRelease")
tasks.register<NpmTask>("distributeReleaseNpm") {
    description = "Delivers the verified tarball after GitHub publication."
    configureDistribution()
    args.set(published.flatMap { it.elements }.map { assets ->
        listOf("run", "release:publish", "--", assets.single().asFile.absolutePath)
    })
}
