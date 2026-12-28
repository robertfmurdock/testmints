# Publishing Testmints

[Build](../../.github/workflows/main.yml) owns the release on master. Tagger selects
one stable version for both implementations. For example, a Kotlin change can release
12.8.5 while npm stays on 0.0.20. A changed package at 12.8.6 goes straight to 12.8.6.
Branches and snapshots never publish npm packages.

Run these commands at the repository root to rehearse without publishing.

```sh
./gradlew assemble check -Pversion=12.8.5
./gradlew :javascript:verifyRelease -Pversion=12.8.5
cd javascript
RELEASE_VERSION=12.8.5 node scripts/release.mjs .release/*.tgz
```

The [release script](../scripts/release.mjs) prints `publish=true` or
`publish=false` during rehearsal. Only the gated npm job passes `--publish`.
It retries registry reads while the new version becomes visible. It checks
the published contents again before reporting success.

The aggregate fingerprint includes a sorted list of packed paths, executable bits
and SHA-256 digests. The final comparison reads npm latest once and downloads that
exact version. Both comparisons ignore the generated version and devDependencies
in package.json. The release candidate goes through an isolated consumer install
before tagging. The npm job downloads those verified bytes and checks the tag
against the original master push before publishing with provenance.

## Switch publishers

Keep `JAVASCRIPT_PUBLISH` unset until cutover. Freeze the sibling, compare its
main tip with the imported parent and bring across any intervening changes. Merge
the integration branch with a merge commit or fast-forward. Squashing and rebasing
lose the original ancestry. Verify the imported parent from a fresh master clone.

1. Before merging, disable the sibling release and updater workflows and wait for
   active jobs to finish. The [daily dependency job](../../.github/workflows/gradle-update.yml)
   starts managing npm on master as soon as the migration lands.
2. Move npm trusted publishing for `@continuous-excellence/testmints-js` to
   `robertfmurdock/testmints`, workflow `main.yml`. Set the repository variable
   `JAVASCRIPT_PUBLISH` to `true` for the first changed release.
3. Verify the remote tag, npm contents, provenance and a clean installation before
   archiving the sibling. If reverting the switch, disable the destination first
   and reconcile any accepted upload before restoring the previous publisher.

## Retry after tagging

Rerun the failed npm job. If the build failed after pushing its tag, dispatch Build
on master with the original master push run ID. This path only delivers npm from
that run's retained `npm-candidate` artifact. It never creates a tag or publishes
Maven artifacts. An existing matching version at latest succeeds without an upload.
Stop on registry errors, conflicting contents or inconsistent tags. Reconcile the
registry and GitHub release before retrying. If the candidate expired or the
published contents need correction, release a new version.
