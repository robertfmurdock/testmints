package com.zegreatrob.testmints.plugins

val published = publishedRelease()

// Gate the writers themselves. Included builds can run ahead of a lifecycle task.
allprojects {
    tasks.configureEach {
        if (name == "distributeReleaseNpm") {
            inputs.files(published).withPropertyName("publishedCandidate")
        } else if (name.endsWith("SonatypeStagingRepository") || name.endsWith("ToSonatypeRepository") || name == "publishPlugins") {
            dependsOn(published)
        }
    }
}
