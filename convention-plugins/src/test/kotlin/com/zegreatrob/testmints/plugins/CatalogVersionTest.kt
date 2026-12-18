package com.zegreatrob.testmints.plugins

import kotlin.test.Test
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class CatalogVersionTest {
    @Test
    fun lowercaseReleaseCandidateIsRejected() {
        assertFalse(isAllowedCatalogVersion("1.12.0-rc01"))
    }

    @Test
    fun stableReleaseIsAllowed() {
        assertTrue(isAllowedCatalogVersion("1.12.0"))
    }
}
