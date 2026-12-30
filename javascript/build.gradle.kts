import com.github.gradle.node.npm.task.NpmTask
import com.zegreatrob.tools.fingerprint.FingerprintTask
import groovy.json.JsonSlurper

buildscript {
    // The Gradle Node plugin 7.1.0 brings Jackson 2.14.2.
    dependencies {
        classpath(platform("com.fasterxml.jackson:jackson-bom:2.18.13"))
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

val npmBuild = tasks.register<NpmTask>("npmBuild") {
    dependsOn(tasks.npmInstall)
    args.set(listOf("run", "build"))
    inputs.files("package.json", "package-lock.json", "tsconfig.json", "tsconfig.build.json", "src")
    outputs.dir("dist")
    val dist = file("dist")
    doFirst { dist.deleteRecursively() }
}

val chromium = tasks.register<NpmTask>("chromium") {
    dependsOn(tasks.npmInstall)
    args.set(listOf("exec", "--", "playwright", "install", "chromium"))
}

val npmCheck = tasks.register<NpmTask>("npmCheck") {
    dependsOn(chromium)
    args.set(listOf("run", "check"))
    environment.put("TESTMINTS_REPORT", "true")
    val results = file("check-results")
    doFirst { results.deleteRecursively() }
}

val packageManifest = tasks.register<NpmTask>("packageManifest") {
    inputs.files(npmBuild)
    args.set(listOf("run", "release:manifest"))
    outputs.file(layout.buildDirectory.file("contents.json"))
    outputs.upToDateWhen { false }
}

tasks.named<FingerprintTask>("generateFingerprint") {
    sources.from(packageManifest)
}

tasks.assemble { dependsOn(npmBuild) }
tasks.check { dependsOn(npmCheck) }
tasks.clean { delete("dist", "check-results", ".release", "node_modules") }

val summarize = tasks.register<NpmTask>("summarize") {
    args.set(listOf("run", "test:summary"))
    val report = file("check-results/vitest-results.json")
    onlyIf { report.isFile }
}
npmCheck.configure { finalizedBy(summarize) }

val releaseVersion = providers.gradleProperty("version")
val releaseTarball = releaseVersion.map { ".release/continuous-excellence-testmints-js-$it.tgz" }
val packRelease = tasks.register<NpmTask>("packRelease") {
    group = "publishing"
    description = "Packs the compiled JavaScript for the selected release."
    inputs.files(npmBuild)
    environment.put("RELEASE_VERSION", releaseVersion)
    args.set(listOf("run", "release:stage"))
    outputs.dir(".release")
    outputs.upToDateWhen { false }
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
