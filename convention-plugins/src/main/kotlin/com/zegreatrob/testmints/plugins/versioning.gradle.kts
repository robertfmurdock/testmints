package com.zegreatrob.testmints.plugins

import nl.littlerobots.vcu.plugin.versionSelector

plugins {
    id("nl.littlerobots.version-catalog-update")
}

versionCatalogUpdate {
    val excludedVersions = gradle.includedBuild("convention-plugins").projectDir.resolve("../gradle/vcu-exclusions.txt")
        .readLines()
        .map { it.substringBefore('#').trim() }
        .toSet()
    versionSelector { versionCandidate ->
        isAllowedCatalogVersion(versionCandidate.candidate.version) &&
            versionCandidate.candidate.displayName !in excludedVersions
    }
}
