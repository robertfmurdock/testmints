plugins {
    id("com.gradle.develocity") version "4.0.2"
}

dependencyResolutionManagement {
    repositories {
        mavenCentral()
    }
}

rootProject.name = "testmints-root"

// Expose the published release variant to the included builds.
includeBuild(".")
includeBuild("libraries")
includeBuild("javascript")
includeBuild("plugins")
includeBuild("plugins-test")
includeBuild("convention-plugins")

develocity {
    buildScan {
        publishing.onlyIf { System.getenv("CI").isNullOrBlank().not() }
        termsOfUseUrl = "https://gradle.com/help/legal-terms-of-use"
        termsOfUseAgree = "yes"
        tag("CI")
    }
}

buildCache {
    local { isEnabled = true }
}
