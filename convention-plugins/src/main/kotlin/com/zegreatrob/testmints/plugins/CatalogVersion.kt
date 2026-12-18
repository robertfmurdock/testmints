package com.zegreatrob.testmints.plugins

private val rejectRegex = "^.*[0-9.]+[0-9](-RC.*|-M[0-9]*|.*-beta.*|.*-alpha.*)$".toRegex(RegexOption.IGNORE_CASE)

internal fun isAllowedCatalogVersion(version: String) = !rejectRegex.matches(version)
