package com.zegreatrob.testmints.logs

import com.zegreatrob.testmints.setup
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.io.File
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class RunsTest {
    private val open = MintResult("Boards", "open", "passed", listOf(800_000_000, 20_000_000, 0, 5_000_000))
    private val save = open.copy(name = "save")
    private fun runOf(vararg tests: MintResult) = MintRun(":test", tests.toList())

    @Test
    fun failedExerciseKeepsItsRunnerVerdictAndLeavesVerificationUnknown(@TempDir directory: File) = setup(object {
        val file = directory.resolve("run.jsonl")
        val run = runOf(
            open.copy(outcome = "failed", timings = listOf(0, 32_000, null, 5_000_000)),
            save.copy(timings = null, untimedReason = "multiple mints"),
        )
    }) exercise {
        writeRun(run, file)
        readRun(file)
    } verify { recorded ->
        assertEquals(run, recorded)
        assertContains(inspectRun(recorded), "Boards / save — passed | multiple mints")
        assertContains(inspectRun(recorded), "Boards / open — failed | setup 0 ms | exercise 0.032 ms | verify unknown | cleanup 5 ms")
    }

    @Test
    fun movingWorkFromSetupToExerciseShowsNoSavingInTheSum() = setup(object {
        val before = runOf(save, open)
        val after = runOf(
            open.copy(suite = "Profiles", outcome = "failed"),
            open.copy(timings = listOf(100_000_000, 720_000_000, 0, 5_000_000)),
            save.copy(timings = listOf(800_000_001, 20_000_000, 0, 5_000_000)),
        )
    }) exercise {
        compareRuns(before, after)
    } verify { report ->
        assertContains(report, "Profiles / open — added (failed)")
        val changes = report.lines().filter { " | setup " in it }
        assertEquals(2, changes.size)
        assertContains(changes.first(), "Boards / open | setup -700 ms | exercise +700 ms | verify 0 ms | cleanup 0 ms | sum 0 ms")
        assertContains(changes.last(), "Boards / save | setup +0.000001 ms")
    }

    @Test
    fun excludedTestsKeepTheOutcomesFromBothRuns() = setup(object {
        val edit = open.copy(name = "edit")
        val share = open.copy(name = "share")
        val close = open.copy(name = "close")
        val before = runOf(open, save, edit.copy(timings = null), share, close)
        val after = runOf(
            open.copy(outcome = "failed"),
            open,
            save.copy(outcome = "retry"),
            edit.copy(outcome = "failed"),
            share.copy(outcome = "skipped"),
            close.copy(outcome = "failed"),
        )
    }) exercise {
        compareRuns(before, after)
    } verify { report ->
        assertContains(report, "Boards / open — passed → ambiguous (failed, passed)")
        assertContains(report, "Boards / save — passed → retry")
        assertContains(report, "Boards / edit — passed (missing timings) → failed")
        assertContains(report, "Boards / share — passed → skipped")
        assertContains(report, "Boards / close — passed → failed")
        assertFalse(" | setup " in report)
    }

    @Test
    fun truncatedRunRetainsTheFailureAndLeavesAbsentTestsUnknown(@TempDir directory: File) = setup(directory.resolve("partial.jsonl")) {
        writeRun(runOf(open.copy(outcome = "failed"), save, open.copy(name = "close")), this)
        writeText(readLines().take(3).joinToString("\n"))
    } exercise {
        readRun(this)
    } verify { partial ->
        assertTrue(partial.problems.isNotEmpty())
        assertContains(inspectRun(partial), "Boards / open — failed")
        val comparison = compareRuns(runOf(open, save, open.copy(name = "close")), partial)
        assertContains(comparison, "Boards / close — unknown after")
        assertContains(comparison, "Boards / save — incomplete recording")
    }

    @Test
    fun overflowingTimingCannotCreateASavingOrHideAFailedTest(@TempDir directory: File) = setup(directory.resolve("corrupt.jsonl")) {
        writeRun(runOf(open, save.copy(outcome = "failed")), this)
        writeText(readText().replaceFirst("800000000", "18446744073709551617"))
    } exercise {
        readRun(this)
    } verify { damaged ->
        assertTrue(damaged.problems.isNotEmpty())
        assertContains(inspectRun(damaged), "Boards / save — failed")
        assertFalse(" | setup " in compareRuns(runOf(open, save), damaged))
    }

    @Test
    fun matchingNamesOnDifferentTargetsStaySeparate() = setup(MintRun(":jvmTest", listOf(open))) exercise {
        compareRuns(this, copy(task = ":jsNodeTest"))
    } verify { report ->
        assertContains(report, "different tasks")
        assertFalse(" | setup " in report)
    }
}
