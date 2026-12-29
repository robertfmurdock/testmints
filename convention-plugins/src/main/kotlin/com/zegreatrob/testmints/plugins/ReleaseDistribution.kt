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

fun Project.publishedRelease(): Provider<out Configuration> {
    val dependencies = configurations.dependencyScope("releaseDependencies")
    this.dependencies.add(dependencies.name, "com.zegreatrob.testmints:testmints-root:$version")
    return configurations.resolvable("publishedRelease") {
        releaseAttributes(this)
        extendsFrom(dependencies)
    }
}
