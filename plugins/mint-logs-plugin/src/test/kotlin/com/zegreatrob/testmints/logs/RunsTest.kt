package com.zegreatrob.testmints.logs

import com.zegreatrob.testmints.setup
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.io.File
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue
import kotlin.time.Duration
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.nanoseconds

class RunsTest {
    private fun board(name: String, setup: Duration, exercise: Duration) = MintResult(
        "Boards", name, "passed", listOf(setup.inWholeNanoseconds, exercise.inWholeNanoseconds, 0, 5_000_000),
    )

    private val open = board("open", setup = 800.milliseconds, exercise = 20.milliseconds)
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
    fun largestSetupSavingComesFirstEvenWhenExerciseConsumesItAll() = setup(object {
        val before = runOf(
            board("edit", setup = 800.milliseconds, exercise = 20.milliseconds),
            board("open", setup = 800.milliseconds, exercise = 20.milliseconds),
        )
        val after = runOf(
            board("edit", setup = 600.milliseconds, exercise = 20.milliseconds),
            board("open", setup = 100.milliseconds, exercise = 720.milliseconds),
        )
    }) exercise {
        compareRuns(before, after)
    } verify { report ->
        val rows = report.lines().filter { "Boards /" in it }
        assertEquals(2, rows.size)
        assertContains(rows.first(), "Boards / open")
        assertContains(rows.first(), "setup -700 ms")
        assertContains(rows.first(), "exercise +700 ms")
        assertContains(rows.first(), "sum 0 ms")
        assertContains(rows.last(), "Boards / edit")
        assertContains(rows.last(), "setup -200 ms")
        assertContains(rows.last(), "sum -200 ms")
    }

    @Test
    fun reorderedRunsKeepTheNanosecondChangeWithTheRightSuite() = setup(object {
        val before = runOf(
            board("open", setup = 400.milliseconds, exercise = 20.milliseconds),
            save,
        )
        val after = runOf(
            save,
            open.copy(suite = "Profiles", outcome = "failed"),
            board("open", setup = 400.milliseconds + 1.nanoseconds, exercise = 20.milliseconds),
        )
    }) exercise {
        compareRuns(before, after)
    } verify { report ->
        assertContains(report, "Profiles / open — added (failed)")
        val original = report.lines().single { "Boards / open" in it }
        assertContains(original, "setup +0.000001 ms")
        assertContains(report.lines().single { "Boards / save" in it }, "setup 0 ms")
    }

    @Test
    fun partialTimingsNameTheMissingPhasesOnEachSideAndStayOutOfTheRankings() = setup(object {
        val before = runOf(
            board("edit", setup = 800.milliseconds, exercise = 20.milliseconds),
            open,
            save.copy(timings = listOf(null, null, 5_000, 0)),
        )
        val after = runOf(
            board("edit", setup = 600.milliseconds, exercise = 20.milliseconds),
            open.copy(timings = listOf(0, 32_000, null, null)),
            save,
        )
    }) exercise {
        compareRuns(before, after)
    } verify { report ->
        assertContains(report, "Boards / open — passed → passed (missing verify, cleanup)")
        assertContains(report, "Boards / save — passed (missing setup, exercise) → passed")
        assertContains(report, "1 compared by setup change")
        assertContains(report.lines().single { " | setup " in it }, "Boards / edit | setup -200 ms")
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
            edit.copy(outcome = "failed", timings = listOf(null, null, null, null)),
            share.copy(outcome = "skipped"),
            close.copy(outcome = "failed"),
        )
    }) exercise {
        compareRuns(before, after)
    } verify { report ->
        assertContains(report, "Boards / open — passed → ambiguous (failed, passed)")
        assertContains(report, "Boards / save — passed → retry")
        assertContains(report, "Boards / edit — passed (missing timings) → failed (missing timings)")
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
