set -eu
wrapper=$1
publish() {
    "$wrapper" -q -Dorg.gradle.jvmargs=-Xmx2304m --no-configuration-cache --max-workers=3 -I local.gradle "$@"
}
pluginPublications=(
    :plugins:{action-mint-plugin,mint-logs-plugin}:publishAllPublicationsToFixtureRepository
    :libraries:action-processor:publish{KotlinMultiplatform,Jvm}PublicationToFixtureRepository
    :libraries:{mint-logs,standard,report}:publish{KotlinMultiplatform,Jvm,Js}PublicationToFixtureRepository
)
publish -Pversion=1.4 "${pluginPublications[@]}" \
    :libraries:{action,action-async,action-annotation}:publish{KotlinMultiplatform,Jvm,Js}PublicationToFixtureRepository \
    :libraries:testmints-bom:publishBomPublicationToFixtureRepository
publish -Pversion=1.5 "${pluginPublications[@]}" :libraries:testmints-bom:publishBomPublicationToFixtureRepository
publish -Pversion=1.7 :libraries:testmints-bom:publishBomPublicationToFixtureRepository
"$JAVA_HOME/bin/jar" --create --file "$2" --no-manifest --no-compress repository
