package com.zegreatrob.testmints.logs.plugin

import com.zegreatrob.testmints.setup
import org.gradle.testkit.runner.GradleRunner
import org.gradle.testkit.runner.TaskOutcome
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.CleanupMode
import org.junit.jupiter.api.io.TempDir
import java.io.File
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertFalse

class PluginFunctionalTest {

    @field:TempDir
    lateinit var projectDir: File

    private val buildFile by lazy { projectDir.resolve("build.gradle.kts") }
    private val settingsFile by lazy { projectDir.resolve("settings.gradle") }

    private val kotlinVersion = System.getenv("FIXTURE_KOTLIN_VERSION")
    private val releaseVersion = System.getenv("RELEASE_VERSION")

    @Test
    fun willConfigureKotlinJsNodeDefaults() {
        createSettingsFile()
        val testFile = projectDir.resolve("src/commonTest/kotlin/Test.kt")
        testFile.parentFile.mkdirs()
        testFile.writeBytes(
            this::class.java.getResourceAsStream("/Test.kt")!!.readAllBytes()
        )
        buildFile.writeText(
            """
            plugins {
                kotlin("multiplatform") version "$kotlinVersion"
                id("com.zegreatrob.testmints.logs.mint-logs")
            }
            
            repositories {
                mavenCentral()
            }
            
            kotlin {
                js {
                    nodejs()
                }
            }
            dependencies {
                "commonTestImplementation"(kotlin("test"))
                "commonTestImplementation"("com.zegreatrob.testmints:standard")
            }
            rootProject.extensions.findByType(org.jetbrains.kotlin.gradle.targets.js.nodejs.NodeJsEnvSpec::class.java).let {
                it?.version = "23.9.0"
            }
            """.trimIndent()
        )

        val runner = GradleRunner.create()
        runner.forwardOutput()
        runner.withArguments(
            buildArgs("jsTest")
        )
        runner.withProjectDir(projectDir)
        val result = runner.build()
        assertTrue(
            result.output.trim().contains(multiplatformNodeJsExpectedOutput)
        )
    }

    @Test
    fun willConfigureKotlinJsNodeEs2015() {
        createSettingsFile()
        val testFile = projectDir.resolve("src/commonTest/kotlin/Test.kt")
        testFile.parentFile.mkdirs()
        testFile.writeBytes(
            this::class.java.getResourceAsStream("/Test.kt")!!.readAllBytes()
        )
        buildFile.writeText(
            """
            plugins {
                kotlin("multiplatform") version "$kotlinVersion"
                id("com.zegreatrob.testmints.logs.mint-logs")
            }
            
            repositories {
                mavenCentral()
            }
            
            kotlin {
                js {
                    nodejs()
                    compilerOptions { target = "es2015" }
                }
            }
            dependencies {
                "commonTestImplementation"(kotlin("test"))
                "commonTestImplementation"("com.zegreatrob.testmints:standard")
            }
            rootProject.extensions.findByType(org.jetbrains.kotlin.gradle.targets.js.nodejs.NodeJsEnvSpec::class.java).let {
                it?.version = "23.9.0"
            }
            """.trimIndent()
        )

        val runner = GradleRunner.create()
        runner.forwardOutput()
        runner.withArguments(
            buildArgs("jsTest")
        )
        runner.withProjectDir(projectDir)
        val result = runner.build()
        assertTrue(
            result.output.trim().contains(multiplatformNodeJsExpectedOutput)
        )
    }


    @Test
    fun willConfigureKotlinJsBrowser() {
        createSettingsFile()
        val testFile = projectDir.resolve("src/commonTest/kotlin/Test.kt")
        testFile.parentFile.mkdirs()
        testFile.writeBytes(
            this::class.java.getResourceAsStream("/Test.kt")!!.readAllBytes()
        )
        buildFile.writeText(
            """
            plugins {
                kotlin("multiplatform") version "$kotlinVersion"
                id("com.zegreatrob.testmints.logs.mint-logs")
            }
            
            repositories {
                mavenCentral()
            }
            
            kotlin {
                js {
                    browser()
                }
            }
            dependencies {
                "commonTestImplementation"(kotlin("test"))
                "commonTestImplementation"("com.zegreatrob.testmints:standard")
            }
            """.trimIndent()
        )

        val runner = GradleRunner.create()
        runner.forwardOutput()
        runner.withArguments(
            buildArgs("jsTest")
        )
        runner.withProjectDir(projectDir)
        val result = runner.build()
        assertTrue(
            result.output.trim().contains(browserJsExpectedOutput)
        )
    }

    @Test
    fun willConfigureMultiplatform() {
        createSettingsFile()
        val testFile = projectDir.resolve("src/commonTest/kotlin/Test.kt")
        testFile.parentFile.mkdirs()
        testFile.writeBytes(
            this::class.java.getResourceAsStream("/Test.kt")!!.readAllBytes()
        )
        buildFile.writeText(
            """
            plugins {
                kotlin("multiplatform") version "$kotlinVersion"
                id("com.zegreatrob.testmints.logs.mint-logs")
            }
            
            repositories {
                mavenCentral()
            }
            
            kotlin {
                js {
                    nodejs()
                    browser()
                }
                jvm()
            }
            
            tasks {
                named("jvmTest", Test::class) {
                    useJUnitPlatform()
                }
            }
            
            dependencies {
                "commonTestImplementation"(kotlin("test"))
                "commonTestImplementation"("com.zegreatrob.testmints:standard")
                "jvmTestImplementation"("org.slf4j:slf4j-simple:2.0.6")
            }
            """.trimIndent()
        )

        val runner = GradleRunner.create()
        runner.forwardOutput()
        runner.withArguments(
            buildArgs("jsTest", "jvmTest")
        )
        runner.withProjectDir(projectDir)
        val result = runner.build()

        assertTrue(
            result.output.trim().contains(multiplatformNodeJsExpectedOutput),
            "Node Js did not have expected output"
        )
        assertTrue(
            result.output.trim().contains(browserJsExpectedOutput),
            "Browser Js did not have expected output"
        )
        assertOutputBlocksInOrder(result.output, multiplatformJvmExpectedOutput)
    }

    @Test
    fun willConfigureKotlinJvm() {
        createSettingsFile()
        val testFile = projectDir.resolve("src/test/kotlin/Test.kt")
        testFile.parentFile.mkdirs()
        testFile.writeBytes(
            this::class.java.getResourceAsStream("/Test.kt")!!.readAllBytes()
        )
        buildFile.writeText(
            """
            plugins {
                kotlin("jvm") version "$kotlinVersion"
                id("com.zegreatrob.testmints.logs.mint-logs")
            }
            repositories {
                mavenCentral()
            }
            tasks {
                named("test", Test::class) {
                    systemProperty("slf4j.provider", "org.slf4j.simple.SimpleServiceProvider")
                    systemProperty("slf4j.internal.verbosity", "WARN")
                    useJUnitPlatform()
                }
            }
            dependencies {
                testImplementation(kotlin("test"))
                testImplementation("com.zegreatrob.testmints:standard")
                testImplementation("org.slf4j:slf4j-simple:2.0.6")
            }
            """.trimIndent()
        )

        val runner = GradleRunner.create()
        runner.forwardOutput()
        runner.withArguments(
            buildArgs("test")
        )
        runner.withProjectDir(projectDir)
        val result = runner.build()

        assertTrue(
            result.output.trim().contains(jvmExpectedOutput)
        ) { "${result.output}\n did not contain \n$jvmExpectedOutput" }
    }

    @Test
    fun timingExistingTestsPreservesTheFailedVerdictAndShowsWhichPhaseWasSkipped() = setup {
        createSettingsFile()
        val sources = projectDir.resolve("src/commonTest/kotlin").apply { mkdirs() }
        sources.resolve("Test.kt").writeBytes(PluginFunctionalTest::class.java.getResourceAsStream("/Test.kt")!!.readAllBytes())
        sources.resolve("DirectoryTest.kt").writeText(
            """
            import com.zegreatrob.testmints.async.asyncSetup
            import kotlin.test.Test

            class DirectoryTest {
                @Test
                fun replayLog() = println("TESTMINTS_PHASES_V1 1 2 3 4")

                @Test
                fun lookup() = asyncSetup() exercise {
                    print("connecting")
                    error("directory offline")
                } verify {}
            }
            """.trimIndent()
        )
        configureJvmAndNode()
    } exercise {
        GradleRunner.create().withProjectDir(projectDir)
            .withArguments(buildArgs("jvmTest", "--tests", "Test.example"))
            .build()
        val recordings = projectDir.resolve("build/testmints")
        val unflaggedCount = recordings.listFiles().orEmpty().size
        val build = GradleRunner.create().withProjectDir(projectDir)
            .withArguments(buildArgs("jvmTest", "jsNodeTest", "--continue", "-PmintTimings"))
            .buildAndFail()
        val suites = listOf("jvmTest", "jsNodeTest").map { target ->
            val run = recordings.listFiles()!!.single { it.name.startsWith("$target-") }
            val report = GradleRunner.create().withProjectDir(projectDir)
                .withArguments(buildArgs("mintInspect", "--run=$run", "mintCompare", "--before=$run", "--after=$run"))
                .build().output
            RecordedSuite(build.task(":$target")?.outcome, report, run.readText())
        }
        unflaggedCount to suites
    } verify { (unflaggedCount, suites) ->
        assertEquals(0, unflaggedCount)
        for ((outcome, report, recording) in suites) {
            assertEquals(TaskOutcome.FAILED, outcome)
            val inspected = report.lines().filter { " | setup " in it && " — " in it }
            val lookup = inspected.single { " / lookup" in it }
            assertContains(lookup, "failed | setup ")
            assertContains(lookup, "verify unknown | cleanup ")
            val example = inspected.single { " / example" in it }
            assertContains(example, "passed | setup ")
            assertFalse("unknown" in example)
            assertContains(report, "1 compared by setup change")
            val replay = report.lines().single { " / replayLog" in it && " | " in it }
            assertContains(replay, "passed | missing timings")
            assertFalse("directory offline" in recording)
        }
    }

    private data class RecordedSuite(val outcome: TaskOutcome?, val report: String, val recording: String)

    private fun configureJvmAndNode() {
        buildFile.writeText(
            """
            plugins {
                kotlin("multiplatform") version "$kotlinVersion"
                id("com.zegreatrob.testmints.logs.mint-logs")
            }
            repositories { mavenCentral() }
            kotlin {
                jvm()
                js { nodejs() }
                sourceSets.commonTest.dependencies {
                    implementation(kotlin("test"))
                    implementation("com.zegreatrob.testmints:async")
                }
            }
            tasks.named<Test>("jvmTest") { useJUnitPlatform() }
            """.trimIndent()
        )
    }

    private fun assertOutputBlocksInOrder(output: String, expected: String) {
        val consoleOutput = "\n$output\n"
        var searchFrom = 0
        for (block in expected.split("\n\n")) {
            val delimitedBlock = "\n$block\n"
            val blockStart = consoleOutput.indexOf(delimitedBlock, startIndex = searchFrom)
            assertTrue(blockStart >= 0) { "Missing or out-of-order output block:\n$block" }
            searchFrom = blockStart + delimitedBlock.lastIndex
        }
    }

    private fun createSettingsFile() {
        settingsFile.writeText(
            """
                rootProject.name = "testmints-functional-test"
                // These checks observe console output from this invocation.
                gradle.beforeProject { project ->
                    project.tasks.withType(org.gradle.api.tasks.testing.AbstractTestTask).configureEach {
                        outputs.upToDateWhen { false }
                    }
                }
                includeBuild("${System.getenv("FIXTURE_ROOT")}/plugins")
                includeBuild("${System.getenv("FIXTURE_ROOT")}/libraries")
                """.trimIndent()
        )
    }

    private fun buildArgs(vararg tasks: String): List<String> {
        return tasks.asList() + listOf(
            "--info",
            "--configuration-cache",
            "--no-watch-fs",
            "--build-cache",
            "-P",
            "org.gradle.kotlin.dsl.allWarningsAsErrors=true",
            "-Pversion=$releaseVersion"
        )
    }

    private val jvmExpectedOutput = """
Test > example() STANDARD_ERROR
    [Test worker] INFO testmints - step=test state=start test-start
    [Test worker] INFO testmints - step=setup state=start name=Test.example() setup-start

Test > example() STANDARD_OUT
    setup

Test > example() STANDARD_ERROR
    [Test worker] INFO testmints - step=setup state=finish setup-finish
    [Test worker] INFO testmints - step=exercise state=start exercise-start

Test > example() STANDARD_OUT
    exercise

Test > example() STANDARD_ERROR
    [Test worker] INFO testmints - step=exercise state=finish exercise-finish
    [Test worker] INFO testmints - step=verify state=start payload=kotlin.Unit verify-start

Test > example() STANDARD_OUT
    verify

Test > example() STANDARD_ERROR
    [Test worker] INFO testmints - step=verify state=finish verify-finish
    [Test worker] INFO testmints - step=test state=finish test-finish
    """.trim()

    private val multiplatformJvmExpectedOutput = """
Test[jvm] > example()[jvm] STANDARD_ERROR
    [Test worker] INFO testmints - step=test state=start test-start
    [Test worker] INFO testmints - step=setup state=start name=Test.example() setup-start

Test[jvm] > example()[jvm] STANDARD_OUT
    setup

Test[jvm] > example()[jvm] STANDARD_ERROR
    [Test worker] INFO testmints - step=setup state=finish setup-finish
    [Test worker] INFO testmints - step=exercise state=start exercise-start

Test[jvm] > example()[jvm] STANDARD_OUT
    exercise

Test[jvm] > example()[jvm] STANDARD_ERROR
    [Test worker] INFO testmints - step=exercise state=finish exercise-finish
    [Test worker] INFO testmints - step=verify state=start payload=kotlin.Unit verify-start

Test[jvm] > example()[jvm] STANDARD_OUT
    verify

Test[jvm] > example()[jvm] STANDARD_ERROR
    [Test worker] INFO testmints - step=verify state=finish verify-finish
    [Test worker] INFO testmints - step=test state=finish test-finish
    """.trim()

    private val multiplatformNodeJsExpectedOutput = """
Test.example[js, node] STANDARD_OUT
    kotlin-logging: initializing... active logger factory: DirectLoggerFactory
    INFO: [testmints] setup-start {step=setup, state=start, name=Test.example}
    setup
    [info] INFO: [testmints] setup-finish {step=setup, state=finish}
    [info] INFO: [testmints] exercise-start {step=exercise, state=start}
    exercise
    [info] INFO: [testmints] exercise-finish {step=exercise, state=finish}
    [info] INFO: [testmints] verify-start {step=verify, state=start, payload=kotlin.Unit}
    verify
    [info] INFO: [testmints] verify-finish {step=verify, state=finish}
    """.trim()

    private val browserJsExpectedOutput = """
    INFO: [testmints] setup-start {step=setup, state=start, name=Test.example}
    [log] setup
    [info] INFO: [testmints] setup-finish {step=setup, state=finish}
    [info] INFO: [testmints] exercise-start {step=exercise, state=start}
    [log] exercise
    [info] INFO: [testmints] exercise-finish {step=exercise, state=finish}
    [info] INFO: [testmints] verify-start {step=verify, state=start, payload=kotlin.Unit}
    [log] verify
    [info] INFO: [testmints] verify-finish {step=verify, state=finish}
    """.trim()


}
