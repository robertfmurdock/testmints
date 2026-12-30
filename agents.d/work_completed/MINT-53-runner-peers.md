# MINT-53 — Keep the consumer's Playwright CLI aligned with its browser

[Adoption report #711](https://github.com/robertfmurdock/testmints/issues/711)

## Goal

A team can install the JavaScript executor or saved-run reader without
installing unused runners or changing which browser its tests download.

## Flow

Start with a clean npm project pinned to playwright 1.66.0. Record the
local CLI version, imported version and Chromium shell dry run. Install
the release tarball with ordinary peer resolution and repeat. The report
saw CLI 1.66.1 select shell 1260 while the library expected 1259.

## Constraints and acceptance evidence

- First show the mismatch with a reproducible dependency tree. Compare
  against the consumer's baseline so future browser revisions can change.
  Use the local binary. A dry run proves selection only.
- Check the installed tree for both unwanted runners. Run a mint and
  import readRun without either. Compile a typed consumer too, so a
  declaration importing an absent runner cannot escape a runtime check.
- In separate consumers install only Vitest or only Playwright Test.
  Check the corresponding adapter and its types, including the Playwright
  reporter. Preserve supported peer ranges and existing adapter coverage.

## Plan

1. Extend the [tarball check](../../javascript/scripts/verify-release-package.mjs)
   to distinguish consumer configurations. Keep the mismatch reproduction
   local if a live resolver would make release verification unstable.
2. Try optional peers in the [package](../../javascript/package.json).
   Check staged metadata, lockfile and install instructions together.
   Run package checks and verify the packed candidate without publishing.

## Execution log

- 2026-12-30 — Both peers are required. The release check installs one
  tarball and imports both adapters together, so automatic installation
  satisfies the check. The reported revision split awaits reproduction.
- Reproduced with Node 26.15.1, npm 11.21.3 and the cached published
  12.8.9 tarball on macOS arm64. With playwright pinned to 1.66.0,
  `npm ls` showed @playwright/test 1.66.1 and vitest 5.1.2 installed
  automatically. The local Playwright CLI switched to 1.66.1 and
  `install --only-shell chromium --dry-run` switched from 1259 to 1260.
  The imported library stayed at 1.66.0.
- Removed the offline examples' peer bypass. The ranking example failed
  requesting Playwright Test from an empty cache. The new release check
  independently caught Vitest in the core consumer on an old tarball.
  Marked both peers optional, preserving the ranges. The ranking example
  passed. A staged candidate added one package in the pinned project.
  The local CLI and imported library stayed at 1.66.0 and selected 1259.
- Compiled and ran [three isolated consumers](../../javascript/scripts/consumers).
  Pointing the compiler at the repository's type roots duplicated Chai
  declarations, so each consumer now installs its own locked Node types.
  Both Vitest 5.0.0 and 5.1.2 export Plugin from vitest/config, which
  also augments Vite config. Removed the redundant local augmentation.
- A direct ESM import masked a second packaging defect. Playwright
  resolves reporter names with require.resolve, which rejected the
  import-only export. Gave just the reporter a default condition pointing
  to the same ESM file. The documented config and the Vitest plugin
  each produced a run with a passing verify phase in `testmints inspect`.
- In disposable candidates, requiring Playwright Test again failed the
  installed-runner assertion. A stray Vitest import in the core declarations
  failed strict compilation. Removing the CLI produced ENOENT instead of
  usage and exit 2. Restoring the old reporter export failed in Playwright
  with ERR_PACKAGE_PATH_NOT_EXPORTED.
- Ran `npm run check` (185 tests across 18 files), strict offline
  `npm run release:verify` on a temporary 12.8.5 candidate and
  `git diff --check`. No package was published. These checks cover
  the locked runners and cached dependency resolution on this host.
- Checked this slice separately with `npm run check` (184 tests). The
  185-test run also included MINT-54. A reused Gradle daemon could not
  write npm’s cache during packing. Repeated `:javascript:verifyRelease`
  with `-Pversion=12.8.5 --no-daemon` on JDK 21. All three passed.

## Outcome

Core and saved-run users can install without either runner. Each adapter
ran with only its own runner installed. The browser check establishes
download selection, not a fresh download or hosted CI behavior.
