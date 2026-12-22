set -eu
wrapper=$1
verify() {
    "$wrapper" -p consumer --max-workers=3 -Dorg.gradle.jvmargs=-Xmx2304m -q clean verifyAction "$@"
}
for version in 1.4 1.6; do
    verify -PpluginVersion="$version"
    verify -PpluginVersion="$version" -PchildMode
done
verify -PpluginVersion=1.6 -PwithBom
