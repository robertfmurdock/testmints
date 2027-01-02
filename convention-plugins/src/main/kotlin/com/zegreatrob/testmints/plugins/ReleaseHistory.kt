package com.zegreatrob.testmints.plugins

import com.zegreatrob.tools.DeliveryState
import groovy.json.JsonSlurper
import org.gradle.process.ExecOperations
import java.io.ByteArrayOutputStream

internal fun ExecOperations.output(vararg args: Any, input: String = ""): String {
    val buffer = ByteArrayOutputStream()
    exec {
        commandLine(*args)
        standardOutput = buffer
        standardInput = input.byteInputStream()
    }
    return buffer.toString(Charsets.UTF_8).trim()
}

private const val deferred = "Awaiting first submission"
private const val cleared = "Tools Portal retry cleared"

internal class ReleaseHistory(
    repository: String,
    version: String,
    private val commit: String,
    private val github: (List<String>) -> String,
) {
    private val root = "repos/$repository"
    private val prefix = "distribution/$version/"

    fun read(): Map<String, DeliveryState> {
        val response = github(listOf("--paginate", "--slurp", "$root/commits/$commit/statuses?per_page=100"))
        val pages = JsonSlurper().parseText(response) as List<*>
        require(pages.isNotEmpty()) { "Incomplete commit status history" }
        return buildMap {
            for (page in pages) for (row in page as List<*>) {
                val status = row as Map<*, *>
                val context = status["context"] as String
                if (!context.startsWith(prefix)) continue
                val name = context.removePrefix(prefix)
                val state = when (status["state"]) {
                    "failure", "error" -> DeliveryState.FAILED
                    "success" -> DeliveryState.SUCCESS
                    "pending" -> when {
                        status["description"] == deferred -> DeliveryState.DEFERRED
                        name.startsWith("Portal/") && status["description"] == cleared -> DeliveryState.CLEARED
                        else -> DeliveryState.PENDING
                    }
                    else -> error("Unknown status for $context")
                }
                // GitHub returns newest first, including across pages.
                putIfAbsent(name, state)
            }
        }
    }

    fun record(name: String, state: DeliveryState) {
        val args = mutableListOf("$root/statuses/$commit", "--silent", "-f", "context=$prefix$name")
        val value = when (state) {
            DeliveryState.DEFERRED, DeliveryState.CLEARED -> {
                args.addAll(listOf("-f", "description=" + if (state == DeliveryState.CLEARED) cleared else deferred))
                "pending"
            }
            DeliveryState.FAILED -> "failure"
            else -> state.name.lowercase()
        }
        github(args + listOf("-f", "state=$value"))
    }
}

internal fun ExecOperations.history(version: String, commit: String) =
    ReleaseHistory(System.getenv("GITHUB_REPOSITORY"), version, commit) { output("gh", "api", *it.toTypedArray()) }
