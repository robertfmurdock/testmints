package com.zegreatrob.testmints.plugins

import com.zegreatrob.testmints.setup
import org.junit.Rule
import org.junit.rules.TemporaryFolder
import kotlin.test.Test
import kotlin.test.assertFailsWith
import kotlin.test.assertTrue

class PublicationMetadataTest {
    @get:Rule val directory = TemporaryFolder()

    @Test
    fun whenPortalOmitsPublisherMetadataItsMarkerAndImplementationMustStillMatchCentral() = setup(directory.newFolder()) {
        resolve("central.pom").writeText(marker("1.6", "<name>Action Mint</name>"))
        resolve("portal.pom").writeText(marker("1.6"))
        resolve("wrong-marker.pom").writeText(marker("1.6").replace("mint.action", "mint.other"))
        resolve("older.pom").writeText(marker("1.4"))
        resolve("publisher.pom").writeText(marker("1.6").replace("com.zegreatrob.testmints", "other.publisher"))
        resolve("other.pom").writeText(marker("1.6").replace("action-mint-plugin", "mint-logs-plugin"))
    } exercise {
        verifyPortalMarker(resolve("central.pom"), resolve("portal.pom"))
        listOf("older.pom", "other.pom", "publisher.pom", "wrong-marker.pom").map { name ->
            assertFailsWith<IllegalArgumentException> { verifyPortalMarker(resolve("central.pom"), resolve(name)) }
        }
    } verify { errors ->
        errors.forEach { assertTrue(it.message.orEmpty().contains("Unexpected Portal marker")) }
    }

    private fun marker(implementation: String, metadata: String = "") = """
        <project xmlns="http://maven.apache.org/POM/4.0.0">
          <modelVersion>4.0.0</modelVersion>
          <groupId>mint.action</groupId><artifactId>mint.action.gradle.plugin</artifactId>
          <version>1.6</version><packaging>pom</packaging>$metadata
          <dependencies><dependency>
            <groupId>com.zegreatrob.testmints</groupId>
            <artifactId>action-mint-plugin</artifactId><version>$implementation</version>
          </dependency></dependencies>
        </project>
    """.trimIndent()
}
