import com.github.gradle.node.npm.task.NpmTask
import com.zegreatrob.tools.fingerprint.FingerprintTask

plugins {
    base
    id("com.github.node-gradle.node") version "7.1.0"
    alias(libs.plugins.com.zegreatrob.tools.fingerprint)
}

node {
    download.set(true)
    version.set("24.16.0")
    npmVersion.set("11.19.1")
    npmInstallCommand.set("ci")
}

tasks.register<NpmTask>("updateDependencies") {
    group = "build setup"
    description = "Updates development dependencies, the npm lockfile and Biome configuration."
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
    dependsOn(npmBuild)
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
val packRelease = tasks.register<NpmTask>("packRelease") {
    dependsOn(npmBuild)
    environment.put("RELEASE_VERSION", releaseVersion)
    args.set(listOf("run", "release:stage"))
    outputs.dir(".release")
    outputs.upToDateWhen { false }
}

tasks.register<NpmTask>("verifyRelease") {
    inputs.files(packRelease)
    environment.put("RELEASE_VERSION", releaseVersion)
    args.set(releaseVersion.map { version ->
        listOf("run", "release:verify", "--", ".release/continuous-excellence-testmints-js-$version.tgz")
    })
}
