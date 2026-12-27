package com.zegreatrob.testmints.logs

import com.zegreatrob.testmints.report.MintTimings

internal fun MintTimings.printTimingLine(marker: String) {
    // A test may have written a partial line with print().
    println("\n$marker $setupNanos ${exerciseNanos ?: "-"} ${verifyNanos ?: "-"} ${cleanupNanos ?: "-"}")
}
