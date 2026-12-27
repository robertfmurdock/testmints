package com.zegreatrob.testmints.report

import kotlin.time.TimeMark
import kotlin.time.TimeSource

/** Elapsed nanoseconds for one mint. A phase that never started has no duration. */
data class MintTimings(
    val setupNanos: Long,
    val exerciseNanos: Long?,
    val verifyNanos: Long?,
    val cleanupNanos: Long?,
)

/** Opt in to measurements without receiving any additional context or result data. */
interface MintTimingReporter : MintReporter {
    /**
     * Called once on the invoking thread before async dispatch. Return null to skip this mint.
     * The returned function runs after cleanup, possibly on another thread.
     */
    fun timingSink(): ((MintTimings) -> Unit)?

    /** A runner can include eager setup by returning a mark taken at test entry. */
    fun setupStart(): TimeMark = TimeSource.Monotonic.markNow()
}

/** Bind one sink before dispatch. Ordinary reporters require no timer or clock reads. */
fun MintReporter.startTiming(): MintTimer? {
    val guarded = isolatingFailures() as? IsolatedReporter ?: return null
    val timings = guarded.reporter as? MintTimingReporter ?: return null
    guarded.report("timingSink") {
        val sink = timings.timingSink() ?: return null
        guarded.report("setupStart") { return MintTimer(guarded, timings.setupStart(), sink) }
    }
    return null
}

/** Phase boundaries shared by the standard and async executors for one invocation. */
class MintTimer internal constructor(
    private val reporter: IsolatedReporter,
    private val start: TimeMark,
    private val sink: (MintTimings) -> Unit,
) {
    private var exercise: Long? = null
    private var verify: Long? = null
    private var cleanup: Long? = null
    private var valid = true
    private var bodies = 0

    fun bodyStart() {
        // One set of phase boundaries cannot describe two invocations of a custom wrapper's body.
        if (++bodies > 1) valid = false
    }

    fun exerciseStart() {
        exercise = elapsed()
    }

    fun verifyStart() {
        verify = elapsed()
    }

    fun cleanupStart() {
        if (cleanup == null) cleanup = elapsed()
    }

    private fun elapsed(): Long? {
        if (!valid) return null
        reporter.report("elapsedNow") { return start.elapsedNow().inWholeNanoseconds }
        valid = false
        return null
    }

    fun finish() {
        val end = elapsed() ?: return
        reporter.report("timingSink") {
            sink(
                MintTimings(
                    setupNanos = exercise ?: cleanup ?: end,
                    exerciseNanos = exercise?.let { (verify ?: cleanup ?: end) - it },
                    verifyNanos = verify?.let { (cleanup ?: end) - it },
                    cleanupNanos = cleanup?.let { end - it },
                ),
            )
        }
    }
}
