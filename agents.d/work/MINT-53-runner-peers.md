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

## Outcome

Pending reproduction and packaged consumer checks.
