set -eu
wrapper=$1
publish() {
    "$wrapper" -q -Dorg.gradle.jvmargs=-Xmx2304m --no-configuration-cache --max-workers=3 -I local.gradle "$@"
}
processor=(:libraries:action-processor:publish{KotlinMultiplatform,Jvm}PublicationToFixtureRepository)
plugin=:plugins:action-mint-plugin:publishAllPublicationsToFixtureRepository
publish -Pversion=1.4 \
    :libraries:{action,action-async,action-annotation}:publish{KotlinMultiplatform,Jvm,Js}PublicationToFixtureRepository \
    :libraries:testmints-bom:publishBomPublicationToFixtureRepository "${processor[@]}" "$plugin"
publish -Pversion=1.6 "${processor[@]}" "$plugin"
"$JAVA_HOME/bin/jar" --create --file "$2" --no-manifest --no-compress repository
