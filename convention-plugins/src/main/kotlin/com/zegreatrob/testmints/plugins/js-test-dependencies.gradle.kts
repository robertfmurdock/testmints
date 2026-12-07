package com.zegreatrob.testmints.plugins

import org.jetbrains.kotlin.gradle.targets.js.npm.tasks.RootPackageJsonTask
import org.jetbrains.kotlin.gradle.targets.js.yarn.YarnPlugin
import org.jetbrains.kotlin.gradle.targets.js.yarn.YarnRootEnvSpec
import org.jetbrains.kotlin.gradle.targets.js.yarn.YarnRootExtension

plugins.withType<YarnPlugin> {
    // Keep Kotlin's Mocha 11 reporter working until its runner resolves patched dependencies.
    extensions.getByType<YarnRootExtension>().apply {
        resolution("**/mocha/serialize-javascript", "^7.1.3")
        resolution("**/mocha/diff", "^8.0.3")
        resolution("**/mocha/glob", "^14.0.6")
        resolution("**/mocha/js-yaml", "^4.3.2")
        resolution("**/mocha/minimatch", "^11.0.8")
    }

    val resolutions = extensions.getByType<YarnRootEnvSpec>().resolutions.map { entries ->
        entries.map { "${it.path} include=${it.includedVersions} exclude=${it.excludedVersions}" }
    }
    tasks.withType<RootPackageJsonTask>().configureEach {
        inputs.property("yarnResolutions", resolutions)
    }
}
