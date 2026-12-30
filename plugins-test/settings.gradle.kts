rootProject.name = "plugins-test"

dependencyResolutionManagement {
    repositories {
        mavenCentral()
    }
    versionCatalogs {
        create("buildTools") { from(files("../convention-plugins/gradle/libs.versions.toml")) }
        create("libs") {
            from(files("../libraries/gradle/libs.versions.toml"))
        }
    }
}

includeBuild("../libraries")
includeBuild("../plugins")
includeBuild("../convention-plugins")

include("mint-action-test")
