import com.gradle.publish.PublishExistingTask
import com.zegreatrob.tools.dashboard.MergeJUnitCounts

plugins {
    base
    alias(libs.plugins.com.gradle.plugin.publish) apply false
    id("com.zegreatrob.testmints.plugins.sonatype-publishing")
    `maven-publish`
    alias(libs.plugins.nl.littlerobots.version.catalog.update)
    id("com.zegreatrob.testmints.plugins.versioning")
    alias(libs.plugins.com.zegreatrob.tools.fingerprint)
    alias(libs.plugins.com.zegreatrob.tools.dashboard.test.summary)
}

tasks {
    val closeAndReleaseSonatypeStagingRepository = getByName("closeAndReleaseSonatypeStagingRepository") {
        mustRunAfter(publish)
    }
    publish {
        mustRunAfter(check)
        dependsOn(
            provider { (getTasksByName("publish", true) - this).toList() },
        )
        finalizedBy(closeAndReleaseSonatypeStagingRepository)
    }
    val collectResults = register<Sync>("collectResults") {
        group = "verification"
        description = "Collects test reports and results."
        into(layout.buildDirectory.dir("test-output"))
    }
    subprojects {
        val reportPath = path.trimStart(':').replace(':', '/')
        pluginManager.withPlugin("com.zegreatrob.testmints.plugins.published-gradle-plugin") {
            val projectReports = tasks.named<Sync>("collectResults")
            collectResults.configure {
                from(projectReports.map { it.destinationDir }) { into("$reportPath/results") }
            }
        }
    }

    register("formatKotlin") {
        group = "formatting"
        description = "Formats Kotlin sources."
        dependsOn(provider { (getTasksByName("formatKotlin", true) - this).toList() })
    }
    register("lintKotlin") {
        group = "verification"
        description = "Checks Kotlin source formatting."
        dependsOn(provider { (getTasksByName("lintKotlin", true) - this).toList() })
    }
    check {
        dependsOn(provider { (getTasksByName("check", true) - this).toList() })
    }
    clean {
        dependsOn(provider { (getTasksByName("clean", true) - this).toList() })
    }
}

// A clean retry publishes the original signed implementation, including metadata.
providers.gradleProperty("approvedPluginRepository").orNull?.let { repository ->
    subprojects {
        pluginManager.withPlugin("com.gradle.plugin-publish") {
            val declaration = extensions.getByType<GradlePluginDevelopmentExtension>()
            tasks.register<PublishExistingTask>("submitApprovedPlugin") {
                val plugin = declaration.plugins.single()
                require(plugin.id == providers.gradleProperty("approvedPluginId").get())
                fileRepositoryRoot.set(file(repository))
                pluginId.set(plugin.id)
                pluginVersion.set(project.version.toString())
                pluginCoordinates.set("${project.group}:${project.name}:${project.version}")
                displayName.set(plugin.displayName)
                pluginDescription.set(plugin.description)
                tags.set(plugin.tags)
                website.set(declaration.website)
                vcsUrl.set(declaration.vcsUrl)
                pluginPortalUrl.set("https://plugins.gradle.org")
            }
        }
    }
}


group = "com.zegreatrob.testmints.dashboard"

configurations.consumable("dashboardBuildTestCountsElements") {
    attributes {
        attribute(Category.CATEGORY_ATTRIBUTE, objects.named(Category.VERIFICATION))
        attribute(VerificationType.VERIFICATION_TYPE_ATTRIBUTE, objects.named("dashboard-build-test-counts"))
    }
    outgoing.artifact(tasks.named<MergeJUnitCounts>("collectDashboardBuildTestCounts").flatMap { it.countsFile })
}

configurations.consumable("collectedReportsElements") {
    attributes {
        attribute(Category.CATEGORY_ATTRIBUTE, objects.named(Category.VERIFICATION))
        attribute(VerificationType.VERIFICATION_TYPE_ATTRIBUTE, objects.named("collected-test-reports"))
    }
    outgoing.artifact(tasks.named<Sync>("collectResults").map { it.destinationDir })
}
