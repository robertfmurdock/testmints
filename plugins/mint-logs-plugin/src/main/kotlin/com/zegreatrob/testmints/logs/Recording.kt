package com.zegreatrob.testmints.logs

import org.gradle.api.DefaultTask
import org.gradle.api.file.RegularFileProperty
import org.gradle.api.logging.Logger
import org.gradle.api.tasks.InputFile
import org.gradle.api.tasks.PathSensitive
import org.gradle.api.tasks.PathSensitivity
import org.gradle.api.tasks.TaskAction
import org.gradle.api.tasks.options.Option
import org.gradle.api.tasks.testing.AbstractTestTask
import org.gradle.api.tasks.testing.TestDescriptor
import org.gradle.api.tasks.testing.TestListener
import org.gradle.api.tasks.testing.TestOutputEvent
import org.gradle.api.tasks.testing.TestOutputListener
import org.gradle.api.tasks.testing.TestResult
import org.gradle.work.DisableCachingByDefault
import java.io.File

internal fun AbstractTestTask.recordTimings(marker: String) {
    val destination = project.layout.buildDirectory.dir("testmints")
    outputs.upToDateWhen { false }
    doFirst {
        val recording = Recording(path, destination.get().asFile, logger, marker)
        (this as AbstractTestTask).addTestListener(recording)
        addTestOutputListener(recording)
    }
}

private class Recording(
    private val task: String,
    private val directory: File,
    private val logger: Logger,
    private val marker: String,
) : TestListener, TestOutputListener {
    private val results = mutableListOf<MintResult>()
    private val samples = mutableMapOf<TestDescriptor, MutableList<List<Long?>>>()
    private val problems = mutableListOf<String>()

    override fun onOutput(test: TestDescriptor, event: TestOutputEvent) {
        if (event.destination != TestOutputEvent.Destination.StdOut) return
        for (line in event.message.lineSequence()) {
            if (!line.startsWith("$marker ")) continue
            val fields = line.substringAfter(' ').split(' ').map { if (it == "-") null else it }
            val timings = readTimings(fields)
            if (timings == null) {
                problems += "Invalid timings for ${test.displayName}"
            } else {
                samples.getOrPut(test) { mutableListOf() }.add(timings)
            }
        }
    }

    override fun afterTest(test: TestDescriptor, result: TestResult) {
        val phases = samples.remove(test)
        val outcome = when (result.resultType) {
            TestResult.ResultType.SUCCESS -> "passed"
            TestResult.ResultType.FAILURE -> "failed"
            TestResult.ResultType.SKIPPED -> "skipped"
        }
        val reason = if (phases != null && phases.size > 1) "multiple mints" else null
        results += MintResult(test.className.orEmpty(), test.displayName, outcome, phases?.singleOrNull(), reason)
    }

    override fun afterSuite(suite: TestDescriptor, result: TestResult) {
        if (suite.parent != null) return
        if (samples.isNotEmpty()) problems += "Unmatched timing output"
        if (result.testCount != results.size.toLong()) problems += "Incomplete test results"
        if (result.resultType == TestResult.ResultType.FAILURE && results.none { it.outcome == "failed" }) {
            problems += "Runner failed outside a test"
        }
        try {
            directory.mkdirs()
            val file = File.createTempFile(task.substringAfterLast(':') + "-", ".jsonl", directory)
            writeRun(MintRun(task, results, problems), file)
            logger.lifecycle("TestMints saved ${results.count { it.timings != null }}/${results.size} timed tests in $file")
            problems.forEach { logger.warn("TestMints: $it") }
        } catch (failure: Exception) {
            logger.warn("TestMints could not save $task: ${failure.message}")
        }
    }
}

@DisableCachingByDefault(because = "Displays the selected recording on the console")
abstract class InspectMintRun : DefaultTask() {
    @get:InputFile
    @get:PathSensitive(PathSensitivity.NAME_ONLY)
    @get:Option(option = "run", description = "Saved TestMints run")
    abstract val run: RegularFileProperty

    @TaskAction
    fun inspect() = logger.quiet(inspectRun(readRun(run.get().asFile)))
}

@DisableCachingByDefault(because = "Displays the comparison on the console")
abstract class CompareMintRuns : DefaultTask() {
    @get:InputFile
    @get:PathSensitive(PathSensitivity.NAME_ONLY)
    @get:Option(option = "before", description = "Baseline TestMints run")
    abstract val before: RegularFileProperty

    @get:InputFile
    @get:PathSensitive(PathSensitivity.NAME_ONLY)
    @get:Option(option = "after", description = "New TestMints run")
    abstract val after: RegularFileProperty

    @TaskAction
    fun compare() = logger.quiet(compareRuns(readRun(before.get().asFile), readRun(after.get().asFile)))
}
