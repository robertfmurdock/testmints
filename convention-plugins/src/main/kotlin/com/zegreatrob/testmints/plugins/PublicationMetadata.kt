package com.zegreatrob.testmints.plugins

import groovy.json.JsonSlurper
import org.w3c.dom.Element
import java.io.File
import javax.xml.parsers.DocumentBuilderFactory

private const val maven = "http://maven.apache.org/POM/4.0.0"

private fun File.pom() = DocumentBuilderFactory.newNSInstance().apply {
    setFeature("http://apache.org/xml/features/disallow-doctype-decl", true)
}.newDocumentBuilder().parse(this).documentElement

private fun Element.children() = (0 until childNodes.length).mapNotNull { childNodes.item(it) as? Element }

private fun Element.elements(name: String) = children().filter { it.namespaceURI == maven && it.localName == name }

private fun Element.field(name: String) = elements(name).singleOrNull()?.textContent

private data class Coordinate(val group: String, val artifact: String, val version: String?) {
    fun file(root: File, extension: String) =
        root.resolve("${group.replace('.', '/')}/$artifact/$version/$artifact-$version.$extension")
}

private fun Element.coordinate() = Coordinate(requireNotNull(field("groupId")), requireNotNull(field("artifactId")), field("version"))

// Portal generates a minimal, unsigned marker. Compare its complete shape with the signed Central target.
internal fun verifyPortalMarker(central: File, portal: File) {
    val signed = central.pom()
    val target = signed.elements("dependencies").single().elements("dependency").single()
    fun Element.requireFields(vararg fields: String) {
        require(children().map { it.localName } == fields.toList() && children().all {
            it.namespaceURI == maven && (it.localName in setOf("dependencies", "dependency") || it.children().isEmpty())
        }) {
            "Unexpected Portal marker $portal"
        }
    }
    val marker = portal.pom()
    require(marker.namespaceURI == maven && marker.localName == "project")
    marker.requireFields("modelVersion", "groupId", "artifactId", "version", "packaging", "dependencies")
    val dependencies = marker.elements("dependencies").single()
    dependencies.requireFields("dependency")
    val dependency = dependencies.elements("dependency").single()
    dependency.requireFields("groupId", "artifactId", "version")
    require(marker.field("modelVersion") == "4.0.0" && marker.field("packaging") == "pom" &&
        marker.coordinate() == signed.coordinate() && dependency.coordinate() == target.coordinate()
    ) { "Unexpected Portal marker $portal" }
}

private data class Edge(val coordinate: Coordinate, val follow: Boolean)

private fun File.pomEdges(): List<Edge> {
    val root = pom()
    return (listOf(root) + root.elements("dependencyManagement")).flatMap { section ->
        section.elements("dependencies").flatMap { dependencies ->
            dependencies.elements("dependency").map {
                Edge(it.coordinate(), section == root || it.field("scope") == "import")
            }
        }
    }
}

private fun File.moduleEdges(variant: String): List<Edge> {
    val variants = (JsonSlurper().parse(this) as Map<*, *>)["variants"] as List<*>
    return variants.map { it as Map<*, *> }.filter { it["name"] == variant }.flatMap { entry ->
        listOf("dependencies", "dependencyConstraints").flatMap { key ->
            (entry[key] as List<*>?).orEmpty().map { row ->
                val dep = row as Map<*, *>
                val version = dep["version"] as Map<*, *>?
                val required = version?.get("requires") ?: version?.get("strictly")
                Edge(Coordinate(dep["group"] as String, dep["module"] as String, required as String?), key == "dependencies")
            }
        }
    }
}

private const val group = "com.zegreatrob.testmints"

private fun File.verifyConstraints(plugin: String, release: String, expected: Map<String, String>) {
    val marker = Coordinate(plugin, "$plugin.gradle.plugin", release)
    for (format in listOf("pom", "module")) {
        val dependencies = mutableSetOf<Coordinate>()
        val constraints = mutableSetOf<Coordinate>()
        fun visit(node: Coordinate) {
            if (!dependencies.add(node) || node.version == null) return
            val pom = node == marker || format == "pom"
            val file = node.file(this, if (pom) "pom" else "module")
            if (!file.exists()) return
            val edges = if (pom) file.pomEdges() else file.moduleEdges("runtimeElements")
            edges.forEach { if (it.follow) visit(it.coordinate) else constraints.add(it.coordinate) }
        }
        visit(marker)
        expected.forEach { (name, version) ->
            fun matches(item: Coordinate) = item.group == group && item.artifact == name
            val found = constraints.filter(::matches).map { it.version }
            check(found == listOf(version)) { "$format from $marker expected $name constraint $version, found $found" }
            check(dependencies.none(::matches)) { "$format from $marker declares a dependency on $name" }
        }
    }
}

fun verifyPluginMetadata(repository: File) {
    for ((release, logs) in listOf("1.4" to "1.3", "1.6" to "1.3.1")) {
        repository.verifyConstraints("$group.logs.mint-logs", release, mapOf("mint-logs" to logs))
    }
    for ((release, processor) in listOf("1.4" to "1.3", "1.6" to "1.5")) {
        repository.verifyConstraints(
            "$group.action-mint", release,
            mapOf("action" to "1.0", "action-async" to "1.1", "action-annotation" to "1.2", "action-processor" to processor),
        )
    }
    val bom = Coordinate(group, "testmints-bom", "1.7")
    val module = bom.file(repository, "module")
    val expected = setOf(Coordinate(group, "action-mint-plugin", "1.6"), Coordinate(group, "mint-logs-plugin", "1.4"))
    for (format in listOf("pom", "apiElements", "runtimeElements")) {
        val edges = if (format == "pom") bom.file(repository, format).pomEdges() else module.moduleEdges(format)
        val plugins = edges.filter { !it.follow && it.coordinate.artifact.endsWith("-plugin") }.map { it.coordinate }.toSet()
        check(plugins == expected) { "BOM 1.7 $format expected $expected, found $plugins" }
    }
}
