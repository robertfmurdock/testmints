set -eu
wrapper=$1
runConsumer() {
    "$wrapper" -p consumer --max-workers=3 -Dorg.gradle.jvmargs=-Xmx2304m -q clean "$@"
}
for version in 1.4 1.6; do
    runConsumer verifyActionResolvedClasspaths -PpluginVersion="$version"
    runConsumer verifyActionResolvedClasspaths -PpluginVersion="$version" -PchildMode
    runConsumer verifyMintLogsDependencies -PpluginVersion="$version" -PmintLogs
done
runConsumer verifyActionResolvedClasspaths -PpluginVersion=1.6 -PwithBom
