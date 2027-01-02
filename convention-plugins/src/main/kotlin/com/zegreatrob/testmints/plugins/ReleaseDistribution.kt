package com.zegreatrob.testmints.plugins

import org.gradle.api.Project
import org.gradle.api.artifacts.Configuration
import org.gradle.api.attributes.Category
import org.gradle.api.attributes.VerificationType
import org.gradle.api.file.RegularFile
import org.gradle.api.provider.Provider
import org.gradle.kotlin.dsl.named

private fun Project.releaseAttributes(configuration: Configuration) {
    configuration.attributes.attribute(Category.CATEGORY_ATTRIBUTE, objects.named(Category.VERIFICATION))
    configuration.attributes.attribute(VerificationType.VERIFICATION_TYPE_ATTRIBUTE, objects.named("published-npm-candidate"))
}

fun Project.publishReleaseCandidate(candidate: Provider<RegularFile>) {
    val release = tasks.named("release")
    // Tagger finalizes release with GitHub publication, even when release fails.
    tasks.named("githubRelease").configure { dependsOn(release) }
    configurations.consumable("publishedReleaseElements") {
        releaseAttributes(this)
        outgoing.artifact(candidate) { builtBy(tasks.named("githubReleasePublish")) }
    }
}

// With --continue, a failed npm attempt still leaves the Maven release deliverable.
// A failed GitHub publication must block both the status writer and Maven.
fun Project.distributeAfterPublication() {
    tasks.named("recordNpmDelivery").configure {
        dependsOn("githubReleasePublish")
        mustRunAfter("publish")
    }
    tasks.named("distributeMaven").configure {
        dependsOn("githubReleasePublish")
        mustRunAfter("recordNpmDelivery")
    }
    tasks.named("release").configure { finalizedBy("recordNpmDelivery", "distributeMaven") }
}

fun Project.publishedRelease(): Provider<out Configuration> {
    val dependencies = configurations.dependencyScope("releaseDependencies")
    this.dependencies.add(dependencies.name, "com.zegreatrob.testmints:testmints-root:$version")
    return configurations.resolvable("publishedRelease") {
        releaseAttributes(this)
        extendsFrom(dependencies)
    }
}
