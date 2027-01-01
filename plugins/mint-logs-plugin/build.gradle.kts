import com.zegreatrob.tools.publicationDependency

plugins {
    `java-gradle-plugin`
    `kotlin-dsl`
    alias(libs.plugins.com.gradle.plugin.publish)
    base
    id("com.zegreatrob.testmints.plugins.published-gradle-plugin")
}

kotlin {
    jvmToolchain(21)
    compilerOptions {
        allWarningsAsErrors = true
    }
}

gradlePlugin {
    plugins {
        named("com.zegreatrob.testmints.logs.mint-logs") {
            displayName = "Testmints Mint-Logs Plugin"
            description = "Log TestMints phases and compare timings across test runs."
            tags.addAll("testing", "logging", "testmints", "kotlin")
        }
    }
}

dependencies {
    implementation(platform("org.jetbrains.kotlin:kotlin-bom:$embeddedKotlinVersion"))
    implementation(kotlin("gradle-plugin", embeddedKotlinVersion))
    implementation(kotlin("test", embeddedKotlinVersion))

    testImplementation(platform(libs.junit.bom))
    testImplementation(libs.testmints.standard)
    testImplementation("org.junit.jupiter:junit-jupiter")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

val mintLogs = dependencies.constraints.add("runtimeOnly", publicationDependency("com.zegreatrob.testmints:mint-logs"))

tasks.named<Copy>("copyTemplates") {
    val coordinate = "${mintLogs.group}:${mintLogs.name}:${mintLogs.version}"
    inputs.property("mintLogs", coordinate)
    filter<org.apache.tools.ant.filters.ReplaceTokens>("tokens" to mapOf("mint-logs" to coordinate))
}

val fixtureBuildInputs = listOf(".", "../libraries", "../convention-plugins").map { buildPath ->
    rootProject.fileTree(buildPath) {
        include("**/src/**", "**/*.gradle.kts", "**/gradle.properties", "**/gradle/*.toml", "**/kotlin-js-store/**")
        include("**/gradle/kotlin-js-resolutions.json")
        // The fixture supplies its own tests and consumes production code from the included builds.
        exclude("**/build/**", "**/.*/**", "**/src/test/**", "**/src/*Test/**")
    }
}
val fixtureKotlinVersion = libraryLibs.versions.kotlin.toolchain.get()

tasks.named<Test>("functionalTest") {
    val onGitHub = providers.environmentVariable("GITHUB_ACTIONS").orNull == "true"
    jvmArgumentProviders += TestKitHome(if (onGitHub) gradle.gradleUserHomeDir.resolve("testmints-test-kit") else null)
    inputs.files(fixtureBuildInputs)
        .withPropertyName("fixtureBuildInputs")
        .withPathSensitivity(PathSensitivity.RELATIVE)
    inputs.property("fixtureKotlinVersion", fixtureKotlinVersion)
    inputs.property("fixtureReleaseVersion", rootProject.version.toString())
    environment("FIXTURE_KOTLIN_VERSION", fixtureKotlinVersion)
}

// The location of TestKit's caches does not change what the consumers verify.
class TestKitHome(@get:Internal val directory: File?) : CommandLineArgumentProvider {
    override fun asArguments() = if (directory == null) emptyList() else listOf("-Dorg.gradle.testkit.dir=$directory")
}
