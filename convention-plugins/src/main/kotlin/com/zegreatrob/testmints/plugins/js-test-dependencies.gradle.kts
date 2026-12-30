package com.zegreatrob.testmints.plugins

import groovy.json.JsonSlurper
import org.jetbrains.kotlin.gradle.targets.js.npm.tasks.RootPackageJsonTask
import org.jetbrains.kotlin.gradle.targets.js.yarn.YarnPlugin
import org.jetbrains.kotlin.gradle.targets.js.yarn.YarnRootEnvSpec
import org.jetbrains.kotlin.gradle.targets.js.yarn.YarnRootExtension

plugins.withType<YarnPlugin> {
    // Keep Kotlin's Mocha 11 reporter working until its runner resolves patched dependencies.
    val floors = file("../convention-plugins/gradle/kotlin-js-resolutions.json")
    val yarn = extensions.getByType<YarnRootExtension>()
    (JsonSlurper().parseText(floors.readText()) as Map<*, *>).forEach { (path, version) ->
        yarn.resolution(path as String, "^$version")
    }

    val resolutions = extensions.getByType<YarnRootEnvSpec>().resolutions.map { entries ->
        entries.map { "${it.path} include=${it.includedVersions} exclude=${it.excludedVersions}" }
    }
    tasks.withType<RootPackageJsonTask>().configureEach {
        inputs.property("yarnResolutions", resolutions)
    }
}
