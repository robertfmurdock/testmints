# Publishing Testmints

[Build](../../.github/workflows/main.yml) owns the release on master. Tagger selects
one stable version for both implementations. For example, a Kotlin change can release
12.8.5 while npm stays on 0.0.20. A changed package at 12.8.6 goes straight to 12.8.6.
Branches and snapshots never publish npm packages.

Run these commands at the repository root to rehearse without publishing.

```sh
./gradlew assemble check -Pversion=12.8.5
./gradlew :javascript:verifyRelease -Pversion=12.8.5
```

Every successful stable master build runs the npm job. The
[publish script](../scripts/publish.mjs) uploads changed packages directly
with provenance, retries registry reads while the new version becomes visible
and checks the published contents before reporting success. A failed npm job
fails the workflow.

The aggregate fingerprint includes a sorted list of packed paths, executable bits
and SHA-256 digests. The final comparison reads npm latest once and downloads that
exact version. Both comparisons ignore the generated version and devDependencies
in package.json. The release candidate goes through an isolated consumer install
before tagging. The npm job downloads those verified bytes and checks the tag
against the original master push before publishing with provenance.

## Trusted publishing

The npm package `@continuous-excellence/testmints-js` trusts GitHub Actions
in `robertfmurdock/testmints`, workflow `main.yml`, with no environment and
permission for direct `npm publish`. Keep that configuration in sync if the
repository or workflow is renamed.

## Retry after tagging

Rerun the failed npm job. If the build failed after pushing its tag, dispatch Build
on master with the original master push run ID. This path only delivers npm from
that run's retained `npm-candidate` artifact. It never creates a tag or publishes
Maven artifacts. An existing matching version at latest succeeds without an upload.
Stop on registry errors, conflicting contents or inconsistent tags. Reconcile the
registry and GitHub release before retrying. If the candidate expired or the
published contents need correction, release a new version.
