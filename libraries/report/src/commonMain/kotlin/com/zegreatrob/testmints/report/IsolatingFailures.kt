package com.zegreatrob.testmints.report

/**
 * Standard and async mints isolate reporter failures automatically. Supply [onFailure]
 * to direct diagnostics to a separate destination, for example a CI artifact.
 * It receives the callback name and the original throwable on the calling thread.
 * If absent or throwing, diagnostics go to standard output on a best-effort basis.
 *
 * Wrapping again preserves the handler unless you supply a new one.
 */
fun MintReporter.isolatingFailures(onFailure: ((callback: String, cause: Throwable) -> Unit)? = null): MintReporter = when {
    this === PlaceholderMintReporter -> this
    this is IsolatedReporter -> if (onFailure == null) this else IsolatedReporter(reporter, onFailure)
    else -> IsolatedReporter(this, onFailure)
}

internal class IsolatedReporter(
    val reporter: MintReporter,
    private val onFailure: ((String, Throwable) -> Unit)?,
) : MintReporter {
    override fun exerciseStart(context: Any) = report("exerciseStart") { reporter.exerciseStart(context) }
    override fun exerciseFinish() = report("exerciseFinish") { reporter.exerciseFinish() }
    override fun verifyStart(payload: Any?) = report("verifyStart") { reporter.verifyStart(payload) }
    override fun verifyFinish() = report("verifyFinish") { reporter.verifyFinish() }
    override fun teardownStart() = report("teardownStart") { reporter.teardownStart() }
    override fun teardownFinish() = report("teardownFinish") { reporter.teardownFinish() }

    internal inline fun report(callback: String, notify: () -> Unit) {
        try {
            notify()
        } catch (failure: Throwable) {
            diagnose(callback, failure)
        }
    }

    private fun diagnose(callback: String, failure: Throwable) {
        if (onFailure != null && runCatching { onFailure(callback, failure) }.isSuccess) return
        try {
            println("TestMints reporter failed in $callback: $failure")
        } catch (_: Throwable) {
            // The last available destination failed. Keep the test verdict intact.
        }
    }
}
