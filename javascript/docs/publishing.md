# Publishing Testmints

[Build](../../.github/workflows/main.yml) calls the root Gradle `release` task on master.
Tagger selects a shared release version. For example,
a Kotlin change can release 12.8.5 while npm stays on 0.0.20. A changed package at 12.8.6 goes straight to 12.8.6.
Branches and snapshots never publish npm packages. Snapshot checks strip
`-SNAPSHOT` from the local tarball version and run the same consumers.

Run this command at the repository root to rehearse without publishing.

```sh
./gradlew check -Pversion=12.8.5
```

Before tagging, the [tarball check](../scripts/verify-release-package.mjs)
installs the candidate into isolated projects. Each compiles and runs
a [TypeScript consumer](../scripts/consumers). The executor, saved-run reader
and CLI run without a runner. The Vitest and Playwright Test projects each
install just their own runner. Check the consumer's dependency tree first
if verification reports an unexpected runner. Installing every runner together
would hide a required peer that npm added automatically.

For a stable version, the release workflow invokes Gradle with the release
action and attaches the verified tarball to the GitHub release. Once GitHub publication succeeds,
Gradle runs the applicable registry publishers. npm delivery checks that the
remote tag identifies the tested master commit and the tarball matches
the GitHub asset's SHA-256 digest.

Use the full `release` task name. Stable tagging requires the explicit
`release` request and the checked archive. Running `publish` alone cannot create a tag.
Gradle wires `:javascript:distributeReleaseNpm` to the tarball produced by
the GitHub publication step. For a retry, use [npm recovery](#retry-npm-delivery).

The Tools npm plugin checks the exact target, compares against the exact npm
version behind `latest` and publishes changed packages with provenance.
The Gradle delivery log reports the actual retained or delivered version.
Tools checks the target's SHA-512 integrity after submission. A failed
upload or an unconfirmed read ends delivery. Use the recovery workflow
to check for acceptance once npm's metadata is available.

Tools generates the aggregate npm fingerprint locally from the packed paths,
executable masks and SHA-256 digests. Both comparison paths ignore the generated
version and top-level `devDependencies` in `package.json`. The first comparison
after migration sees the new manifest serialization. Removing the obsolete
`release:publish` and `release:manifest` commands also changes the packed
`package.json`, which counts as a content change on rollout.

To inspect the Tools comparison with a saved baseline tarball, run:

```sh
./gradlew :javascript:compareLocalNpmPackages \
  -PnpmBaselineTarball=/absolute/path/to/previous.tgz
```

Read `javascript/build/npm/local-changes.json`. This comparison needs no
published release or npm registry metadata.

## Trusted publishing

The npm package `@continuous-excellence/testmints-js` trusts GitHub Actions
in `robertfmurdock/testmints`, workflow `main.yml`, with no environment and
permission for direct `npm publish`. Keep that configuration in sync if the
repository or workflow is renamed.

## Retry npm delivery

Dispatch Build on master with the published release version, for example
`12.8.9`. Choose `npm` recovery to run Gradle with the verified tarball from
the immutable GitHub release. The default
recovery verifies the exact release version, even if npm's `latest` moved.
If the exact target is missing, review the original delivery log and the
registry. An intentional skip is recorded in the original delivery log.
Rule out an intentional skip before authorizing a retry. Confirm that the
original run stopped before submitting, or that npm definitively neither
accepted the submission nor has one pending. Provide the exact target in
the workflow input, for
example `@continuous-excellence/testmints-js@12.8.9`. A cleared run compares
again before submitting any changed package. It reports the retained version
if the candidate matches npm latest. A release with recorded npm success
cannot be cleared again. A clearance is only valid for its original dispatch.
Re-running that workflow cannot reuse the clearance.
If the result is still uncertain, wait or investigate before authorizing
another submission. Conflicting bytes stop recovery.

Recovery requires an immutable GitHub release with a verified tarball.
Older releases that stored candidates only as Actions artifacts cannot use
this path. If the release is still a draft, finish GitHub publication first.
