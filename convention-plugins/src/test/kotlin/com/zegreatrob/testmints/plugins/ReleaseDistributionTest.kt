package com.zegreatrob.testmints.plugins

import com.zegreatrob.testmints.setup
import org.gradle.testkit.runner.GradleRunner
import org.gradle.testkit.runner.TaskOutcome
import org.junit.Rule
import org.junit.rules.TemporaryFolder
import kotlin.test.Test
import kotlin.test.assertEquals

class ReleaseDistributionTest {
    @get:Rule
    val directory = TemporaryFolder()

    @Test
    fun whenGitHubPublishesRegistryWritersRunAfterPublication() = setup {
        releaseBuild()
    } exercise {
        runner.build()
    } verify { result ->
        assertEquals(listOf("release", "githubRelease", "githubReleasePublish"), history.take(3))
        assertEquals(writers.sorted(), history.drop(3).dropLast(2).sorted())
        assertEquals(listOf("recordNpmDelivery", "distributeMaven"), history.takeLast(2))
        assertEquals(TaskOutcome.SUCCESS, result.task(":registries:distributeReleaseNpm")?.outcome)
    }

    @Test
    fun whenNpmFailsMavenStillFollowsTheNpmAttemptWithContinue() = setup {
        releaseBuild("distributeReleaseNpm")
    } exercise {
        runner.buildAndFail()
    } verify { result ->
        assertEquals(TaskOutcome.FAILED, result.task(":registries:distributeReleaseNpm")?.outcome)
        assertEquals(
            listOf("distributeReleaseNpm", "recordNpmDelivery", "distributeMaven"),
            history.filter { it in setOf("distributeReleaseNpm", "recordNpmDelivery", "distributeMaven") },
        )
    }

    @Test
    fun whenReleaseFailsNoRegistryWritesEvenWithContinue() = setup {
        releaseBuild("release")
    } exercise {
        runner.buildAndFail()
    } verify { result ->
        assertEquals(TaskOutcome.FAILED, result.task(":release")?.outcome)
        assertEquals(listOf("release"), history)
    }

    @Test
    fun whenGitHubPublicationFailsNoRegistryWritesEvenWithContinue() = setup {
        releaseBuild("githubReleasePublish")
    } exercise {
        runner.buildAndFail()
    } verify { result ->
        assertEquals(TaskOutcome.FAILED, result.task(":githubReleasePublish")?.outcome)
        assertEquals(listOf("release", "githubRelease", "githubReleasePublish"), history)
    }

    private val writers = listOf(
        "initializeSonatypeStagingRepository",
        "closeSonatypeStagingRepository",
        "releaseSonatypeStagingRepository",
        "publishJvmPublicationToSonatypeRepository",
        "publishJsPublicationToSonatypeRepository",
        "publishPlugins",
        "distributeReleaseNpm",
    )
    private val history get() = directory.root.resolve("history").readLines()
    private lateinit var runner: GradleRunner

    private fun releaseBuild(failAt: String = "") {
        val root = directory.root
        root.resolve("settings.gradle").writeText("""
            rootProject.name = 'testmints-root'
            includeBuild('.')
            includeBuild('registries')
        """.trimIndent())
        root.resolve("candidate.tgz").writeText("verified package")
        root.resolve("build.gradle").writeText("""
            plugins { id 'com.zegreatrob.testmints.plugins.release-consumer' apply false }
            group = 'com.zegreatrob.testmints'
            def history = file('history')
            def writers = gradle.includedBuild('registries').task(':publish')
            def publish = tasks.register('publish') { dependsOn writers }
            def release = tasks.register('release') {
                finalizedBy 'githubReleasePublish', publish
            }
            def create = tasks.register('githubRelease')
            tasks.register('githubReleasePublish') { dependsOn create }
            tasks.register('recordNpmDelivery') { doLast { history << 'recordNpmDelivery\n' } }
            tasks.register('distributeMaven') { doLast { history << 'distributeMaven\n' } }
            com.zegreatrob.testmints.plugins.ReleaseDistributionKt.distributeAfterPublication(project)
            ['release', 'githubRelease', 'githubReleasePublish'].each { step ->
                tasks.named(step) {
                    doLast {
                        history << step + '\n'
                        if (step == '$failAt') throw new GradleException('planned failure')
                    }
                }
            }
            com.zegreatrob.testmints.plugins.ReleaseDistributionKt.publishReleaseCandidate(
                project, layout.projectDirectory.file(providers.provider { 'candidate.tgz' }))
        """.trimIndent())
        val included = directory.newFolder("registries")
        included.resolve("module").mkdir()
        included.resolve("settings.gradle").writeText("rootProject.name = 'registries'\ninclude 'module'")
        included.resolve("build.gradle").writeText("""
            plugins { id 'com.zegreatrob.testmints.plugins.release-consumer' }
            def history = file('../history')
            def writers = [${writers.joinToString { "'$it'" }}].collect { writer ->
                def owner = writer.startsWith('publish') ? project(':module') : project
                owner.tasks.register(writer) {
                    doLast {
                        history << writer + '\n'
                        if (writer == '$failAt') throw new GradleException('planned failure')
                        if (writer == 'distributeReleaseNpm') assert inputs.files.singleFile.text == 'verified package'
                    }
                }
            }
            tasks.register('publish') { dependsOn writers }
        """.trimIndent())
        runner = GradleRunner.create().withProjectDir(root).withPluginClasspath()
            .withArguments("release", "-Pversion=1.2.3", "--continue", "--offline", "--max-workers=1")
    }
}
