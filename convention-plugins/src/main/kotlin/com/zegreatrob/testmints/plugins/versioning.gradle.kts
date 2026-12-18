package com.zegreatrob.testmints.plugins

import nl.littlerobots.vcu.plugin.versionSelector

plugins {
    id("nl.littlerobots.version-catalog-update")
}

versionCatalogUpdate {
    versionSelector { versionCandidate ->
        isAllowedCatalogVersion(versionCandidate.candidate.version)
    }
}
