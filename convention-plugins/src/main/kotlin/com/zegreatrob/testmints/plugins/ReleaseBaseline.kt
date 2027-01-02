package com.zegreatrob.testmints.plugins

import com.zegreatrob.tools.DeliveryState
import com.zegreatrob.tools.archive.recoverSelectiveArchive
import com.zegreatrob.tools.selectiveComparisonVersion
import groovy.json.JsonSlurper
import org.gradle.process.ExecOperations
import java.io.File

private val stableVersion = Regex("""\d+\.\d+\.\d+""")

internal fun ExecOperations.releaseCommit(version: String): String {
    require(version.matches(stableVersion))
    return output("git", "rev-parse", "--verify", "refs/tags/$version^{commit}").also {
        require(it.matches(Regex("[0-9a-f]{40}"))) { "Invalid release commit" }
    }
}

private val releases get() = "repos/${System.getenv("GITHUB_REPOSITORY")}/releases"

private fun ExecOperations.checkLatest(previous: String) {
    require(previous.matches(stableVersion) && output("gh", "api", "$releases/latest", "--jq", ".tag_name") == previous) {
        "Refresh tags and review the previous release"
    }
}

fun ExecOperations.verifyReleaseHead(previous: String) {
    checkLatest(previous)
    val head = output("git", "rev-parse", "HEAD")
    require(head == System.getenv("GITHUB_SHA") && output("git", "ls-remote", "origin", "refs/heads/master").substringBefore('\t') == head) {
        "Master advanced during staging"
    }
}

internal fun ExecOperations.downloadArchive(directory: File, version: String): String {
    require(version.matches(stableVersion))
    val release = JsonSlurper().parseText(output("gh", "api", "$releases/tags/$version")) as Map<*, *>
    require(release["tag_name"] == version && release["immutable"] == true && release["draft"] == false &&
        release["prerelease"] == false && !(release["published_at"] as? String).isNullOrBlank()
    ) { "Expected immutable stable release $version" }
    val name = "publications.zip"
    val asset = (release["assets"] as List<*>).filterIsInstance<Map<*, *>>().single { it["name"] == name }
    output("gh", "release", "download", version, "--pattern", name, "--dir", directory)
    val digest = sha256(directory.resolve(name).readBytes())
    require(asset["digest"] == "sha256:$digest") { "Wrong release asset $name" }
    return digest
}

internal fun ExecOperations.fetchApprovedBaseline(directory: File, version: String, digest: String) {
    val restored = directory.resolve("archive")
    recoverSelectiveArchive(directory.resolve("publications.zip"), version, digest, restored)
    for (name in listOf("release.record", "staged.sha256")) restored.resolve(name).copyTo(directory.resolve(name))
    restored.deleteRecursively()
    val keyring = directory.resolve("release.gpg")
    output("gpg", "--dearmor", "--output", keyring, "gradle/publication-key.asc")
    PublicationInventory(this, directory, keyring).fetch()
}

fun ExecOperations.prepareBaseline(directory: File, previous: String) {
    checkLatest(previous)
    val commit = releaseCommit(previous)
    require(directory.mkdirs() || directory.listFiles()?.isEmpty() == true) { "Use an empty publication baseline" }
    fetchApprovedBaseline(directory, previous, downloadArchive(directory, previous))
    val record = directory.resolve("release.record")
    val comparison = record.selectiveComparisonVersion("libraries")
    require(comparison.matches(stableVersion) && record.selectiveComparisonVersion("plugins") == comparison)
    File(System.getenv("GITHUB_ENV")).appendText(
        "\nCOMPARISON_VERSION=$comparison\nORG_GRADLE_PROJECT_publicationPreviousTag=$previous\n" +
            "ORG_GRADLE_PROJECT_publicationPreviousCommit=$commit\n",
    )
}

fun ExecOperations.prepareNpmRecovery(version: String, retry: Boolean, directory: File) {
    val commit = releaseCommit(version)
    val completed = history(version, commit).read()["npm"] == DeliveryState.SUCCESS
    if (retry) {
        require(!completed) { "npm delivery already completed" }
        require(System.getenv("GITHUB_RUN_ATTEMPT") == "1") { "Authorize a retry in a new dispatch" }
    }
    directory.mkdirs()
    directory.resolve("commit").writeText(commit)
    directory.resolve("completed").writeText(completed.toString())
}

fun ExecOperations.recordNpmDelivery(version: String, commit: String, succeeded: Boolean) =
    history(version, commit).record("npm", if (succeeded) DeliveryState.SUCCESS else DeliveryState.FAILED)
