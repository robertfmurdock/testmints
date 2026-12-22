package com.zegreatrob.testmints

object PluginVersions {
    val bomVersion: String = "@TESTMINTS_BOM_VERSION@"
    internal val processor = "@action-processor@"
    internal val libraries = listOf("@action@", "@action-async@", "@action-annotation@")
}
