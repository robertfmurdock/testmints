# Publishing Testmints

[Build](../../.github/workflows/main.yml) calls the root Gradle `release` task on master.
Tagger selects one stable version for both implementations. For example,
a Kotlin change can release 12.8.5 while npm stays on 0.0.20. A changed package at 12.8.6 goes straight to 12.8.6.
Branches and snapshots never publish npm packages.

Run these commands at the repository root to rehearse without publishing.

```sh
./gradlew assemble check -Pversion=12.8.5
./gradlew :javascript:verifyRelease -Pversion=12.8.5
```

Before tagging, the [tarball check](../scripts/verify-release-package.mjs)
installs the candidate into three separate projects. Each compiles and runs
a [TypeScript consumer](../scripts/consumers). The executor, saved-run reader
and CLI need neither runner. The Vitest and Playwright Test projects each
install just their own runner. Check the consumer's dependency tree first
if verification reports an unexpected runner. Installing both together
would hide a required peer that npm added automatically.

For a stable version, `./gradlew release -Pversion="$TAGGER_VERSION"`
attaches the verified tarball to the GitHub release. Once GitHub publication succeeds,
Gradle runs the applicable registry publishers. npm delivery checks that the
remote tag identifies the tested master commit and the tarball matches
the GitHub asset's SHA-256 digest.

Use the full `release` task name. Stable tagging requires an explicit
`release` or `tag` request. Running `publish` alone cannot create a tag.
Gradle wires `:javascript:distributeReleaseNpm` to the tarball produced by
the GitHub publication step. For a retry, use [npm recovery](#retry-npm-delivery).

The [publish script](../scripts/publish.mjs) uploads changed packages with
provenance. It allows up to 15 minutes for npm's `latest` metadata to report
the expected version and checks its SHA-512 integrity against the tarball.
Only [registry reads](../scripts/npm-registry.mjs) are retried. The wait grows
from 5 to 10 to 15 seconds and returns to 5 seconds near the deadline.
A timeout means the build could not confirm publication. Check npm before
retrying, since the upload may already have succeeded.

The aggregate fingerprint includes a sorted list of packed paths, executable bits
and SHA-256 digests. The final comparison reads npm latest once and downloads that
exact version. Both comparisons ignore the generated version and devDependencies
in package.json.

## Trusted publishing

The npm package `@continuous-excellence/testmints-js` trusts GitHub Actions
in `robertfmurdock/testmints`, workflow `main.yml`, with no environment and
permission for direct `npm publish`. Keep that configuration in sync if the
repository or workflow is renamed.

## Retry npm delivery

Dispatch Build on master with the published release version, for example
`12.8.9`. This runs `./gradlew :javascript:distributeNpm -Pversion=12.8.9`
using the tarball from that GitHub release. It does not rebuild, tag or
publish Maven artifacts. A matching version at npm latest skips the upload.

Recovery requires a published GitHub release with a verified tarball.
Older releases that stored candidates only as Actions artifacts cannot use
this path. If the release is still a draft, finish GitHub publication first.
Reconcile conflicting tags or package contents before retrying.
