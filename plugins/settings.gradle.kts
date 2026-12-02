rootProject.name = "plugins"

dependencyResolutionManagement {
    versionCatalogs {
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
