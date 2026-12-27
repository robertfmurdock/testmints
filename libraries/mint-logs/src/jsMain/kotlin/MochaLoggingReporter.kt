
import com.zegreatrob.testmints.logs.StructuredLoggingTestMintsReporter
import com.zegreatrob.testmints.logs.printTimingLine
import com.zegreatrob.testmints.report.MintReporterConfig
import com.zegreatrob.testmints.report.MintTimingReporter
import com.zegreatrob.testmints.report.MintTimings
import com.zegreatrob.testmints.report.PlaceholderMintReporter
import io.github.oshai.kotlinlogging.KotlinLogging
import kotlin.time.TimeSource

@JsName("MochaLoggingReporter")
@ExperimentalJsExport
@JsExport
object MochaLoggingReporter {
    private val logger by lazy { KotlinLogging.logger("testmints") }
    private val marker: String? = js("typeof process !== 'undefined' && process.env ? process.env.TESTMINTS_TIMING_MARKER : null")

    fun beforeAll() {
        if (marker == null) StructuredLoggingTestMintsReporter.initialize()
    }

    fun beforeEach(context: MochaContext?) {
        if (marker != null) {
            MintReporterConfig.reporter = MochaTimings(marker)
        } else {
            logger.atInfo {
                message = "setup-start"
                payload = mapOf(
                    "step" to "setup",
                    "state" to "start",
                    "name" to (context?.currentTest?.fullTitle()?.trim()?.replace(" ", ".") ?: "?"),
                )
            }
        }
    }

    fun afterEach() {
        if (marker != null) MintReporterConfig.reporter = PlaceholderMintReporter
    }
}

// Mocha ends the test before afterEach. Emit while its own event is still open.
private class MochaTimings(private val marker: String) : MintTimingReporter {
    private val start = TimeSource.Monotonic.markNow()
    override fun setupStart() = start

    override fun timingSink(): (MintTimings) -> Unit = {
        if (MintReporterConfig.reporter === this) it.printTimingLine(marker)
    }
}

external interface MochaContext {
    val test: MochaTest?
    val currentTest: MochaTest?
}

external interface MochaTest {
    val parent: MochaTest?
    fun fullTitle(): String
    val title: String
}
