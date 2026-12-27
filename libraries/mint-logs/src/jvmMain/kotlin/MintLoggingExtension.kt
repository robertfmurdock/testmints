package com.zegreatrob.testmints.logs

import com.zegreatrob.testmints.report.MintReporterConfig
import com.zegreatrob.testmints.report.MintTimingReporter
import com.zegreatrob.testmints.report.MintTimings
import io.github.oshai.kotlinlogging.KotlinLogging
import org.junit.jupiter.api.extension.AfterTestExecutionCallback
import org.junit.jupiter.api.extension.BeforeAllCallback
import org.junit.jupiter.api.extension.BeforeTestExecutionCallback
import org.junit.jupiter.api.extension.ExtensionContext
import java.util.concurrent.ConcurrentLinkedQueue
import kotlin.jvm.optionals.getOrNull
import kotlin.time.TimeMark
import kotlin.time.TimeSource

class MintLoggingExtension :
    BeforeAllCallback,
    BeforeTestExecutionCallback,
    AfterTestExecutionCallback {

    private val logger by lazy { KotlinLogging.logger("testmints") }
    private val marker = System.getProperty("testmints.timingMarker")

    override fun beforeAll(context: ExtensionContext) {
        if (marker != null) MintReporterConfig.reporter = junitTimings else StructuredLoggingTestMintsReporter.initialize()
    }

    override fun beforeTestExecution(context: ExtensionContext) {
        if (marker != null) return junitTimings.startTest()
        logger.atInfo {
            message = "test-start"
            payload = mapOf(
                "step" to "test",
                "state" to "start",
            )
        }
        logger.atInfo {
            message = "setup-start"
            payload = mapOf("step" to "setup", "state" to "start", "name" to context.testName())
        }
    }

    private fun ExtensionContext?.testName() = "${this?.parent?.getOrNull()?.displayName}.${this?.displayName}"

    override fun afterTestExecution(context: ExtensionContext) {
        if (marker != null) {
            try {
                junitTimings.finishTest().forEach { it.printTimingLine(marker) }
            } catch (_: Throwable) {
                // A broken output stream leaves timings unavailable. Preserve the runner verdict.
            }
        } else {
            logger.atInfo {
                message = "test-finish"
                payload = mapOf("step" to "test", "state" to "finish")
            }
        }
    }
}

private val junitTimings = JUnitTimings()

// Gradle associates stdout with the JUnit thread. A mint may complete on a coroutine worker.
internal class JUnitTimings(private val clock: TimeSource = TimeSource.Monotonic) : MintTimingReporter {
    private class RunningTest(val start: TimeMark) {
        val completed = ConcurrentLinkedQueue<MintTimings>()
    }

    private val current = ThreadLocal<RunningTest>()

    fun startTest() = current.set(RunningTest(clock.markNow()))

    override fun setupStart(): TimeMark = checkNotNull(current.get()).start

    override fun timingSink(): ((MintTimings) -> Unit)? {
        val owner = current.get() ?: return null
        return { owner.completed.add(it) }
    }

    fun finishTest(): List<MintTimings> {
        val owner = current.get() ?: return emptyList()
        current.remove()
        return owner.completed.toList()
    }
}
