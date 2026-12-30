rootProject.name = "javascript"

dependencyResolutionManagement {
    versionCatalogs {
        create("buildTools") { from(files("../convention-plugins/gradle/libs.versions.toml")) }
        create("libs") { from(files("../gradle/libs.versions.toml")) }
    }
}

includeBuild("../convention-plugins")
