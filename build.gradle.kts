import com.zegreatrob.testmints.plugins.PublicationInventory
import com.zegreatrob.testmints.plugins.prepareBaseline
import com.zegreatrob.testmints.plugins.recordNpmDelivery
import com.zegreatrob.testmints.plugins.releaseEvidence
import com.zegreatrob.testmints.plugins.verifyPluginMetadata
import com.zegreatrob.testmints.plugins.verifyReleaseHead
import com.zegreatrob.tools.tagger.CalculateVersion
import com.zegreatrob.tools.tagger.TaggerExtension
import com.zegreatrob.testmints.plugins.distributeAfterPublication
import com.zegreatrob.testmints.plugins.distributeMaven
import com.zegreatrob.testmints.plugins.publishReleaseCandidate
import com.zegreatrob.tools.CompareReleaseTask
import com.zegreatrob.tools.archive.GitHubComparison
import com.zegreatrob.tools.includedPublicationManifest
import com.zegreatrob.tools.selectivePublication
import com.zegreatrob.tools.workcards.NextWorkCardTask
import nl.littlerobots.vcu.plugin.versionSelector
import java.nio.file.Files
import com.zegreatrob.testmints.plugins.PlanPublication
import com.zegreatrob.testmints.plugins.verifiedDigest

plugins {
    // Load Fingerprint first so the shared Tools package has its implementation version.
    alias(libs.plugins.com.zegreatrob.tools.fingerprint)
    id("com.zegreatrob.testmints.plugins.versioning")
    alias(libs.plugins.nl.littlerobots.version.catalog.update)
    alias(libs.plugins.com.zegreatrob.tools.tagger) apply false
    alias(libs.plugins.com.zegreatrob.tools.digger)
    alias(libs.plugins.com.zegreatrob.tools.dashboard.test.summary)
    alias(libs.plugins.com.zegreatrob.tools.work.cards)
    base
}

group = "com.zegreatrob.testmints"

workCards {
    exampleFile.set("agents.d/context/WORK_CARD_EXAMPLE.md")
}

tasks.named<NextWorkCardTask>("nextWorkCardId") {
    prefix.convention("MINT")
}

val includedBuildVerificationDependencies = configurations.dependencyScope("includedBuildVerificationDependencies")

val dashboardBuildTestCounts = configurations.resolvable("dashboardBuildTestCounts") {
    attributes {
        attribute(Category.CATEGORY_ATTRIBUTE, objects.named(Category.VERIFICATION))
        attribute(VerificationType.VERIFICATION_TYPE_ATTRIBUTE, objects.named("dashboard-build-test-counts"))
    }
}
dashboardBuildTestCounts.configure {
    extendsFrom(includedBuildVerificationDependencies)
}

val collectedReports = configurations.resolvable("collectedReports") {
    attributes {
        attribute(Category.CATEGORY_ATTRIBUTE, objects.named(Category.VERIFICATION))
        attribute(VerificationType.VERIFICATION_TYPE_ATTRIBUTE, objects.named("collected-test-reports"))
    }
}
collectedReports.configure {
    extendsFrom(includedBuildVerificationDependencies)
}

dependencies {
    add("includedBuildVerificationDependencies", "com.zegreatrob.testmints:testmints:1")
    add("includedBuildVerificationDependencies", "com.zegreatrob.testmints.dashboard:plugins:1")
    add("includedBuildVerificationDependencies", "com.zegreatrob.testmints.dashboard:plugins-test:1")
    add("includedBuildVerificationDependencies", "com.zegreatrob.testmints.dashboard:convention-plugins:1")
}

val javascriptBuild = gradle.includedBuild("javascript")

dashboardTestSummary {
    includedCounts.from(dashboardBuildTestCounts)
    reports.from(
        files(javascriptBuild.projectDir.resolve("check-results/vitest.junit.xml"))
            .builtBy(javascriptBuild.task(":npmCheck")),
    )
}

val recovery = providers.environmentVariable("GITHUB_EVENT_NAME").orNull == "workflow_dispatch"
val stable = !version.toString().endsWith("-SNAPSHOT")
val taggerEnabled = !recovery && (stable || !providers.gradleProperty("version").isPresent)
if (taggerEnabled) pluginManager.apply("com.zegreatrob.tools.tagger")
val npmCandidate = layout.projectDirectory.file(
    providers.gradleProperty("version").map { "javascript/.release/continuous-excellence-testmints-js-$it.tgz" },
)
if (!recovery && stable) publishReleaseCandidate(npmCandidate)
val publicationDirectory = layout.buildDirectory.dir(if (stable) "stable" else "rehearsal")
val approvedArchive = if (stable) layout.buildDirectory.file("publications.zip") else publicationDirectory.map { it.file("publications.zip") }
val stagedReceipt = publicationDirectory.map { it.file("staged") }
val checked = publicationDirectory.map { it.file("checked") }
val publicationBuild = providers.gradleProperty("publicationBuild").isPresent && !recovery

if (taggerEnabled) configure<TaggerExtension> {
    releaseBranch = "master"
    githubReleaseEnabled.set(true)
    githubReleaseDraft.set(true)
    if (stable) {
        githubReleaseAssets.from(approvedArchive)
        githubReleaseAssets.from(files(npmCandidate).builtBy(javascriptBuild.task(":verifyRelease")))
    }
    githubReleaseAssets.from(
        tasks.aggregateFingerprints.flatMap { it.outputFile },
        tasks.aggregateFingerprints.flatMap { it.outputManifestFile },
        tasks.aggregateFingerprints.flatMap { it.projectManifest },
        tasks.generatePublicationFingerprints.flatMap { it.manifest },
    )
}

abstract class PublicationTools {
    @get:Inject
    abstract val operations: ExecOperations
}
val operations = objects.newInstance<PublicationTools>().operations

val publicationBaseline = file(providers.gradleProperty("publicationBaseline").getOrElse("build/previous"))

// Fingerprint reports in a finalizer. Tagger must wait for that report, including on --continue.
if (providers.gradleProperty("fingerprintReleaseDecision").orNull == "true") {
    // The pinned merge identifies both the original second parent and its imported tree.
    val verifyImport = tasks.register<Exec>("verifyJavascriptImport") {
        commandLine("git", "merge-base", "--is-ancestor", "7c8a003c2a367d8bb5a14bdc8cd65f003dc60883", "HEAD")
    }
    tasks.named<CompareReleaseTask>("compareRelease") {
        github.convention(true)
        reports.convention(CompareReleaseTask.Reports.ALL)
    }
    tasks.named<CalculateVersion>("calculateVersion") {
        exportToGithubEnv.set(true)
        dependsOn(verifyImport)
        dependsOn("compareRelease", "prepareReleaseComparison", "reportReleaseComparison")
        val result = providers.environmentVariable("GITHUB_OUTPUT")
        forceSnapshot.set(result.map { path ->
            val lines = File(path).readLines()
            require(lines.all { it.matches(Regex("[A-Za-z_][A-Za-z0-9_-]*=.*")) }) { "Invalid GitHub output" }
            when (lines.singleOrNull { it.startsWith("decision=") }) {
                "decision=changed" -> false
                "decision=unchanged" -> true
                else -> error("Expected one changed or unchanged Fingerprint decision")
            }
        })
    }
}

val preparePublicationBaseline = tasks.register("preparePublicationBaseline") {
    group = "publishing"
    dependsOn("calculateVersion")
    val decision = providers.gradleProperty("fingerprintReleaseDecision")
    val previous = project.version.toString()
    val baseline = publicationBaseline
    val exec = operations
    inputs.property("previous", previous)
    outputs.dir(baseline)
    outputs.upToDateWhen { false }
    doLast {
        require(decision.orNull == "true") { "Supply -PfingerprintReleaseDecision=true" }
        exec.prepareBaseline(baseline, previous)
    }
}

tasks.register("determineReleaseVersion") {
    group = "versioning"
    description = "Compare the previous release, calculate the candidate and prepare its stable Maven baseline."
    dependsOn(preparePublicationBaseline)
}

val mavenBuilds = listOf("libraries", "plugins")
fingerprintConfig {
    includedBuilds = mavenBuilds
}

require(!providers.gradleProperty("stageBeforeTag").isPresent && !providers.gradleProperty("selectiveDelivery").isPresent) {
    "Use the approved publication archive for stable delivery"
}

val comparison = providers.fileContents(layout.projectDirectory.file(publicationBaseline.resolve("comparison").absolutePath)).asText.map { it.lines() }
val previousTag = comparison.map { it[0] }
if (stable && publicationBuild) {
    selectivePublication(
        producers = mavenBuilds.toSet(),
        github = providers.provider {
            GitHubComparison(
                providers.environmentVariable("GITHUB_REPOSITORY").get(),
                previousTag.get(),
                comparison.get()[1],
                publicationBaseline,
            )
        },
        uniformManifestSha256 = "5dae060cc07caedcd5f80d7af81a1651005c53e9028b9316d956b6cf4e99e622",
    )
} else {
    selectivePublication(
        previous = publicationBaseline.resolve("release.record"),
        repository = publicationBaseline.resolve("repository"),
    )
}

tasks.register<PlanPublication>("planPublication") {
    group = "publishing"
    description = "Plan Maven versions, then stage and verify the signed archive."
    candidate.set(providers.gradleProperty("version"))
    baseline.set(publicationBaseline)
    offline.set(gradle.startParameter.isOffline)
    archive.set(approvedArchive)
    receipt.set(stagedReceipt)
    val proof = checked
    doFirst { Files.deleteIfExists(proof.get().asFile.toPath()) }
}

// Only Maven producers participate in the deployment plan.
fingerprintConfig.includedBuilds.add("javascript")

val publicKeyring = providers.gradleProperty("selectiveKeyring")
val selectiveDirectory = layout.buildDirectory.dir("selective")

fun inventoryTask(name: String, action: PublicationInventory.() -> Unit) = tasks.register(name) {
    group = "verification"
    val exec = operations
    val baseline = publicationBaseline
    val keyring = publicKeyring
    doLast { PublicationInventory(exec, baseline, File(keyring.get())).action() }
}
inventoryTask("fetchPublicationBaseline") { fetch() }
inventoryTask("verifyPublicationBaseline") { verify() }

tasks.named("planSelectivePublication") {
    val directory = selectiveDirectory
    doFirst { Files.deleteIfExists(directory.get().file("staged.sha256").asFile.toPath()) }
    doLast { logger.lifecycle(directory.get().file("plan.tsv").asFile.readText()) }
}
tasks.named("stageSelectivePublication") {
    val exec = operations
    val directory = selectiveDirectory.get().asFile
    val baseline = publicationBaseline
    val keyring = publicKeyring
    val verifySignatures = Action<Task> {
        PublicationInventory(exec, baseline, File(keyring.get())).review(directory)
    }
    // The included builds have staged their files when the root task begins.
    // Verify before Fingerprint seals the ZIP and records approval.
    if (publicationBuild) doFirst(verifySignatures) else doLast(verifySignatures)
}

tasks {
    assemble {
        dependsOn(aggregateFingerprints)
        dependsOn(javascriptBuild.task(":assemble"))
    }
    val librariesBuild = gradle.includedBuild("libraries")
    val publishableBuilds = listOf(
        librariesBuild,
        gradle.includedBuild("plugins"),
    )
    val pluginsTestBuild = gradle.includedBuild("plugins-test")
    val catalogOwnerBuilds = publishableBuilds + gradle.includedBuild("convention-plugins")
    val includedBuilds = catalogOwnerBuilds + pluginsTestBuild
    val candidate = project.version.toString()
    val fresh = !recovery && stable
    val action = if (recovery) providers.environmentVariable("RELEASE_ACTION").getOrElse("") else "release"
    val release = if (taggerEnabled) named("release") else register("release")
    release.configure { group = "publishing" }
    // Fingerprint only installs its strict producer checks for an explicit release request.
    val releaseRequested = gradle.startParameter.taskNames.singleOrNull()?.removePrefix(":") == "release"
    if (releaseRequested) {
        require(gradle.startParameter.excludedTaskNames.isEmpty()) { "Request the complete release graph" }
        if (recovery || stable) {
            require(candidate.matches(Regex("""\d+\.\d+\.\d+""")) && System.getenv("GITHUB_REF") == "refs/heads/master") {
                "Stable releases and recovery require master and a stable version"
            }
            if (recovery) require(action in setOf("npm", "verify", "deliver", "staging-clear", "cleared", "accepted"))
            if (!System.getenv("NPM_RETRY_TARGET").isNullOrBlank()) {
                require(action == "npm" && System.getenv("GITHUB_RUN_ATTEMPT") == "1")
            }
        }
    }
    val npmSucceeded = objects.property(Boolean::class.java).convention(false)
    if (!stable && publicationBuild) {
        val rehearsal = register("verifyRehearsal") {
            val archive = approvedArchive
            val proof = checked
            inputs.files(archive, proof)
            inputs.property("candidate", candidate)
            doLast { verifiedDigest(archive.get().asFile, proof.get().asFile, candidate) }
        }
        releaseEvidence(checked, rehearsal)
    }
    val publish = register("publish") {
        group = "publishing"
        description = "Publishes snapshots or promotes npm after the approved stable release."
        if (stable) {
            dependsOn(javascriptBuild.task(":distributeReleaseNpm"))
            doLast { npmSucceeded.set(true) }
        } else {
            dependsOn(provider {
                require(publicationBuild) { "Check the rehearsal before publishing snapshots" }
                publishableBuilds.map { it.task(":publish") }
            })
        }
    }
    if (fresh) {
        val preflight = register("verifyReleaseHead") {
            val exec = operations
            val previous = previousTag
            inputs.file(approvedArchive)
            inputs.file(checked)
            inputs.property("previousTag", previous)
            val archive = approvedArchive
            val proof = checked
            doLast {
                require(releaseRequested && publicationBuild && System.getenv("GITHUB_REF") == "refs/heads/master")
                verifiedDigest(archive.get().asFile, proof.get().asFile, candidate)
                exec.verifyReleaseHead(previous.get())
            }
        }
        named("tag") { dependsOn(preflight, assemble, "validateGithubReleaseAssets") }
    }
    val npmRecovery = register("recoverNpm") {
        dependsOn(javascriptBuild.task(":distributeNpm"))
        doLast { npmSucceeded.set(true) }
    }
    val recordNpm = register("recordNpmDelivery") {
        val exec = operations
        val state = javascriptBuild.projectDir.resolve("build/npm/recovery")
        val success = npmSucceeded
        if (recovery) {
            inputs.files(files(state).builtBy(javascriptBuild.task(":prepareNpmRecovery")))
            mustRunAfter(npmRecovery)
            onlyIf { state.resolve("completed").takeIf { it.exists() }?.readText() == "false" }
        }
        doLast {
            require(releaseRequested && (fresh || recovery && action == "npm")) { "Request release or npm recovery" }
            val commit = if (recovery) state.resolve("commit").readText() else System.getenv("GITHUB_SHA")
            exec.recordNpmDelivery(candidate, commit, success.get())
        }
    }
    val mavenDelivery = register("distributeMaven") {
        group = "publishing"
        val exec = operations
        val archive = approvedArchive
        val proof = checked
        val plugin = providers.environmentVariable("PLUGIN_ID").orElse("")
        inputs.property("version", candidate)
        inputs.property("action", action)
        inputs.property("plugin", plugin)
        doLast {
            require(releaseRequested && (fresh || recovery && action != "npm")) { "Expected a Maven release or recovery" }
            val digest = if (fresh) verifiedDigest(archive.get().asFile, proof.get().asFile, candidate) else null
            exec.distributeMaven(candidate, action, plugin.get(), digest)
        }
    }
    release.configure {
        when {
            recovery && action == "npm" -> dependsOn(npmRecovery, recordNpm)
            recovery -> dependsOn(mavenDelivery)
            fresh -> finalizedBy(currentContributionData)
            else -> dependsOn(publish, currentContributionData)
        }
    }
    if (fresh) {
        distributeAfterPublication()
        currentContributionData { mustRunAfter("tag") }
    }
    register<Exec>("updateDependencies") {
        group = "build setup"
        description = "Updates Gradle catalogs, npm dependencies and Kotlin Yarn locks."
        dependsOn("versionCatalogUpdate")
        // Configure Kotlin again so Yarn resolves against the newly written catalogs.
        commandLine(rootDir.resolve("gradlew"), "kotlinUpgradeYarnLock")
    }
    "versionCatalogUpdate" {
        dependsOn(javascriptBuild.task(":updateDependencies"))
        dependsOn(provider { catalogOwnerBuilds.map { it.task(":versionCatalogUpdate") } })
    }
    register("kotlinUpgradeYarnLock") {
        group = "build setup"
        description = "Updates Yarn lockfiles for the included Kotlin builds."
        dependsOn(
            librariesBuild.task(":kotlinUpgradeYarnLock"),
            pluginsTestBuild.task(":kotlinUpgradeYarnLock"),
        )
    }
    register<Sync>("collectResults") {
        group = "verification"
        description = "Collects test reports and results."
        from(collectedReports)
        from("javascript/check-results") { into("javascript") }
        into(rootProject.layout.buildDirectory.dir("test-output/${project.path}".replace(":", "/")))
    }
    register("formatKotlin") {
        group = "formatting"
        description = "Formats Kotlin sources."
        dependsOn(provider { (getTasksByName("formatKotlin", true) - this).toList() })
        dependsOn(provider { includedBuilds.map { it.task(":formatKotlin") } })
    }
    register("lintKotlin") {
        group = "verification"
        description = "Checks Kotlin source formatting."
        dependsOn(provider { (getTasksByName("lintKotlin", true) - this).toList() })
        dependsOn(provider { includedBuilds.map { it.task(":lintKotlin") } })
    }
    check {
        dependsOn(assemble)
        if (providers.gradleProperty("version").isPresent && (stable || publicationBuild)) dependsOn(javascriptBuild.task(":verifyRelease"))
        if (publicationBuild) {
            val archive = approvedArchive
            val staged = stagedReceipt
            val proof = checked
            inputs.files(archive, staged)
            inputs.property("candidate", candidate)
            outputs.file(proof)
            outputs.upToDateWhen { false }
            doLast {
                verifiedDigest(archive.get().asFile, staged.get().asFile, candidate)
                staged.get().asFile.copyTo(proof.get().asFile, overwrite = true)
            }
        }
        dependsOn(javascriptBuild.task(":check"))
        dependsOn(provider { (getTasksByName("check", true) - this).toList() })
        dependsOn(provider { includedBuilds.map { it.task(":check") } })
        finalizedBy("dashboardTestSummary")
    }
    clean {
        dependsOn(javascriptBuild.task(":clean"))
        dependsOn(provider { includedBuilds.map { it.task(":clean") } })
    }
}

abstract class StagePluginPublication : Exec() {
    @get:OutputFile
    abstract val repositoryArchive: RegularFileProperty

    @get:Inject
    abstract val fileOperations: FileSystemOperations
}

val stagePluginPublication = tasks.register<StagePluginPublication>("stagePluginPublication") {
    val scripts = fileTree("plugins-test/publication") {
        include("settings.gradle", "local.gradle", "stage.sh")
    }
    val sources = fileTree(".") {
        include("gradle.properties", "gradle/vcu-exclusions.txt", "gradle/libs.versions.toml")
        listOf("convention-plugins", "libraries", "plugins").forEach {
            include(
                "$it/*.kts",
                "$it/gradle/**",
                "$it/src/main/**",
                "$it/*/*.kts",
                "$it/*/src/main/**",
                "$it/*/src/*Main/**"
            )
        }
    }
    val javaHome = System.getProperty("java.home")
    inputs.files(scripts, sources, "gradlew", "gradle/wrapper")
    inputs.property("javaHome", javaHome)
    inputs.property("javaVersion", System.getProperty("java.runtime.version"))
    repositoryArchive.set(layout.buildDirectory.file("plugin-repository.zip"))

    // Stage both releases in a private workspace with no old artifacts.
    val workspace = temporaryDir
    val operations = fileOperations
    doFirst {
        operations.sync {
            from(sources, scripts)
            into(workspace)
        }
    }
    environment("JAVA_HOME", javaHome)
    workingDir(workspace)
    commandLine("bash", "stage.sh", rootDir.resolve("gradlew"), repositoryArchive.get().asFile)
}

val publicationFixture = tasks.register<Sync>("preparePluginPublication") {
    from(zipTree(stagePluginPublication.flatMap { it.repositoryArchive }))
    from("plugins-test/publication") { include("consumer/**", "consume.sh") }
    into(layout.buildDirectory.dir("plugin-publication"))
    // Remove extra files too, even if the archive and previous outputs are unchanged.
    outputs.upToDateWhen { false }
}

val checkPluginMetadata = tasks.register("checkPluginMetadata") {
    group = "verification"
    dependsOn(publicationFixture)
    val repository = layout.buildDirectory.dir("plugin-publication/repository")
    doLast { verifyPluginMetadata(repository.get().asFile) }
}

val checkPluginConsumer = tasks.register<Exec>("checkPluginConsumer") {
    group = "verification"
    dependsOn(publicationFixture)
    environment("JAVA_HOME", System.getProperty("java.home"))
    workingDir(publicationFixture.map { it.destinationDir })
    commandLine("bash", "consume.sh", rootDir.resolve("gradlew"))
}

tasks.check {
    dependsOn(checkPluginMetadata, checkPluginConsumer)
}

// Exercise Fingerprint's real descriptor traversal against the same producers as release.
// Only path presence matters to the planner. Signed bytes are checked separately at staging.
val checkPublicationSelection = tasks.register<com.zegreatrob.tools.PlanSelectivePublication>("checkPublicationSelection") {
    group = "verification"
    description = "Trace an Action processor change across the two Maven builds."
    for (producer in mavenBuilds) {
        roots.put(producer, gradle.includedBuild(producer).projectDir.absolutePath)
        inventories.from(project.includedPublicationManifest(producer))
    }
    val scratch = temporaryDir
    val baseline = scratch.resolve("previous")
    val local = scratch.resolve("repository")
    previous.set(baseline)
    repository.set(local)
    output.set(layout.buildDirectory.dir("selection-check"))
    uniformVersion.set(project.version.toString())
    candidate.set("next-release")
    outputs.upToDateWhen { false }
    doFirst {
        baseline.mkdirs()
        roots.get().forEach { (build, root) ->
            val manifest = inventories.files.single { it.parentFile.parentFile == File(root) }
            val lines = manifest.readLines()
            baseline.resolve("$build.tsv").printWriter().use { writer ->
                writer.println(lines.first())
                lines.drop(1).forEach { line ->
                    val row = line.split('\t')
                    val (_, _, _, group, artifact) = row
                    val version = row[5]
                    val classifier = row[7].takeIf(String::isNotEmpty)?.let { "-$it" }.orEmpty()
                    val directory = local.resolve("${group.replace('.', '/')}/$artifact/$version")
                    directory.mkdirs()
                    directory.resolve("$artifact-$version$classifier.${row[6]}").createNewFile()
                    writer.println(if (artifact == "action-processor-jvm" && row[6] == "jar" && classifier.isEmpty()) {
                        line.substringBeforeLast('\t') + "\t" + "0".repeat(64)
                    } else line)
                }
            }
        }
    }
    doLast {
        val advanced = output.file("plan.tsv").get().asFile.readLines().drop(1)
            .map { it.split('\t') }.filter { it[2] == "advance" }.map { it[0].substringAfter(':') }.toSet()
        check(advanced == setOf(
            "action-processor-jvm", "action-processor", "action-mint-plugin",
            "com.zegreatrob.testmints.action-mint.gradle.plugin", "testmints-bom",
        )) { "Unexpected processor release: $advanced" }
    }
}
tasks.check { dependsOn(checkPublicationSelection) }
