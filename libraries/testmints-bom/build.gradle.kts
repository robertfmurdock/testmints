import com.zegreatrob.tools.publicationDependency

plugins {
    `java-platform`
    id("com.zegreatrob.testmints.plugins.publish")
}

dependencies {
    constraints {
        api(project(":minassert"))
        api(project(":standard"))
        api(project(":async"))
        api(project(":action"))
        api(project(":action-async"))
        api(project(":action-annotation"))
        api(project(":action-processor"))
        api(project(":minspy"))
        api(project(":mindiff"))
        api(project(":report"))
        api(project(":mint-logs"))
        api(publicationDependency("com.zegreatrob.testmints:mint-logs-plugin"))
        api(publicationDependency("com.zegreatrob.testmints:action-mint-plugin"))
    }
}

publishing {
    publications {
        create<MavenPublication>("bom") {
            from(components["javaPlatform"])
        }
    }
}
