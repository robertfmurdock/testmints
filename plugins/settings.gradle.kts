rootProject.name = "plugins"

dependencyResolutionManagement {
    versionCatalogs {
        create("buildTools") { from(files("../convention-plugins/gradle/libs.versions.toml")) }
        create("libraryLibs") {
            from(files("../libraries/gradle/libs.versions.toml"))
        }
    }
    repositories {
        mavenCentral()
    }
}

include("action-mint-plugin")
include("mint-logs-plugin")

includeBuild("../convention-plugins")
