package com.zegreatrob.testmints.logs

import groovy.json.JsonOutput.toJson
import groovy.json.JsonSlurper
import java.io.File
import java.math.BigDecimal

internal data class MintRun(val task: String, val tests: List<MintResult>, val problems: List<String> = emptyList())

internal data class MintResult(
    val suite: String,
    val name: String,
    val outcome: String,
    val timings: List<Long?>?,
    val untimedReason: String? = null,
)

private val phases = listOf("setup", "exercise", "verify", "cleanup")

// Write the count last so interruption after a complete result still leaves a detectable gap.
internal fun writeRun(run: MintRun, file: File) {
    file.bufferedWriter().use { writer ->
        writer.appendLine(toJson(mapOf("schema" to 1, "task" to run.task, "problems" to run.problems)))
        for (test in run.tests) {
            // JSON readers can silently narrow a long. Preserve every nanosecond as decimal text.
            val row = mapOf(
                "suite" to test.suite,
                "name" to test.name,
                "outcome" to test.outcome,
                "timings" to test.timings?.map { it?.toString() },
                "untimedReason" to test.untimedReason,
            )
            writer.appendLine(toJson(row))
        }
        writer.appendLine(toJson(mapOf("count" to run.tests.size)))
    }
}

internal fun readTimings(input: Any?): List<Long?>? {
    if (input !is List<*> || input.size != phases.size) return null
    return input.map { value ->
        when (value) {
            null -> null
            is String -> value.toLongOrNull()?.takeIf { it >= 0 } ?: return null
            else -> return null
        }
    }
}

internal fun readRun(file: File): MintRun {
    var task = "unknown"
    val tests = mutableListOf<MintResult>()
    val problems = mutableListOf<String>()
    val json = JsonSlurper()
    var finished = false
    var line = 0
    try {
        file.forEachLine { text ->
            line++
            require(!finished && text.endsWith('}'))
            val row = json.parseText(text) as Map<*, *>
            when {
                line == 1 -> {
                    require(row["schema"] == 1)
                    task = (row["task"] as String).also { require(it.isNotBlank()) }
                    (row["problems"] as List<*>).forEach { problems += it as String }
                }
                "count" in row -> {
                    require(row == mapOf("count" to tests.size))
                    finished = true
                }
                else -> {
                    val timings = readTimings(row["timings"])
                    if (row["timings"] != null && timings == null) problems += "Invalid timings on line $line"
                    tests += MintResult(
                        row["suite"] as String,
                        row["name"] as String,
                        row["outcome"] as String,
                        timings,
                        row["untimedReason"] as String?,
                    )
                }
            }
        }
        if (!finished) problems += "Missing end of recording in ${file.name}"
    } catch (_: Exception) {
        problems += "Missing or invalid recording in ${file.name} at line $line"
    }
    return MintRun(task, tests, problems)
}

private fun BigDecimal.ms() = movePointLeft(6).stripTrailingZeros().toPlainString() + " ms"
private fun List<Long?>?.complete() = this != null && size == phases.size && all { it != null }

internal fun inspectRun(run: MintRun): String = buildString {
    val timed = run.tests.count { it.timings.complete() }
    val failed = run.tests.count { it.outcome == "failed" }
    appendLine("${run.task} — ${run.tests.size} results, $timed fully timed, $failed failed")
    run.problems.forEach { appendLine("Incomplete — $it") }
    for (test in run.tests) {
        append("${test.suite} / ${test.name} — ${test.outcome}")
        if (test.timings == null) {
            append(" | ${test.untimedReason ?: "missing timings"}")
        } else {
            phases.forEachIndexed { index, phase ->
                append(" | $phase ${test.timings[index]?.toBigDecimal()?.ms() ?: "unknown"}")
            }
        }
        appendLine()
    }
}.trimEnd()

private fun List<MintResult>.summary(): String {
    val test = singleOrNull() ?: return "ambiguous (${joinToString { it.outcome }})"
    val timings = test.timings
    if (timings.complete()) return test.outcome
    if (timings == null || timings.all { it == null }) {
        return "${test.outcome} (${test.untimedReason ?: "missing timings"})"
    }
    val missing = phases.filterIndexed { index, _ -> timings[index] == null }
    return "${test.outcome} (missing ${missing.joinToString()})"
}

private fun List<MintResult>.sample() = singleOrNull()
    ?.takeIf { it.outcome == "passed" && it.timings.complete() }
    ?.timings?.requireNoNulls()

internal fun compareRuns(before: MintRun, after: MintRun): String = buildString {
    appendLine("${before.task} → ${after.task}")
    before.problems.forEach { appendLine("Incomplete before — $it") }
    after.problems.forEach { appendLine("Incomplete after — $it") }
    if (before.task != after.task && before.task != "unknown" && after.task != "unknown") {
        appendLine("Cannot compare different tasks")
        return@buildString
    }

    val old = before.tests.groupBy { it.suite to it.name }
    val new = after.tests.groupBy { it.suite to it.name }
    val changes = mutableListOf<Pair<String, List<BigDecimal>>>()
    for (key in old.keys + new.keys) {
        val name = "${key.first} / ${key.second}"
        val left = old[key]
        val right = new[key]
        val baseline = left?.sample()
        val current = right?.sample()
        val reason = when {
            left == null -> (if (before.problems.isEmpty()) "added" else "unknown before") + " (${right.orEmpty().summary()})"
            right == null -> (if (after.problems.isEmpty()) "removed" else "unknown after") + " (${left.summary()})"
            baseline == null || current == null -> "${left.summary()} → ${right.summary()}"
            before.problems.isNotEmpty() || after.problems.isNotEmpty() -> "incomplete recording"
            else -> {
                changes += name to baseline.zip(current) { a, b -> (b - a).toBigDecimal() }
                continue
            }
        }
        appendLine("$name — $reason")
    }
    appendLine("${changes.size} compared by setup change (after − before, sum of phases)")
    for ((name, deltas) in changes.sortedBy { it.second.first() }) {
        append(name)
        phases.forEachIndexed { index, phase -> appendDelta(phase, deltas[index]) }
        appendDelta("sum", deltas.reduce(BigDecimal::add))
        appendLine()
    }
}.trimEnd()

private fun StringBuilder.appendDelta(phase: String, delta: BigDecimal) {
    append(" | $phase ")
    if (delta.signum() > 0) append('+')
    append(delta.ms())
}
