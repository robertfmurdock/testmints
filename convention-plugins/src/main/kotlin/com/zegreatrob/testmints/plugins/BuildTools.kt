package com.zegreatrob.testmints.plugins

import org.gradle.api.Project
import org.gradle.api.artifacts.VersionCatalogsExtension
import org.gradle.kotlin.dsl.the

internal fun Project.buildTool(alias: String) =
    the<VersionCatalogsExtension>().named("buildTools").findLibrary(alias).orElseThrow().get()
