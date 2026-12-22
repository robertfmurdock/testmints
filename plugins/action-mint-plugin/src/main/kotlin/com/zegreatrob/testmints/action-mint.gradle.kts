package com.zegreatrob.testmints

plugins {
    base
    id("com.google.devtools.ksp")
}

pluginManager.withPlugin("org.jetbrains.kotlin.multiplatform") {
    configurations.matching { it.name.startsWith("ksp") && it.name != "ksp" }.all {
        dependencies.add(project.dependencies.create(PluginVersions.processor))
    }
    PluginVersions.libraries.forEach { library ->
        dependencies.add("commonMainImplementation", library)
    }
}
