# MINT-75 — Release changed libraries to Maven Central

## Goal

A release owner can ship a changed library to Maven Central while consumers
using the TestMints BOM keep verified versions of unrelated libraries.

## Flow

For a stable release, compare against the last delivered versions. Stage
the changed library and affected dependents, review the assigned versions,
then deliver the approved signed files through the release workflow.
A clean consumer resolves the new BOM and gets the intended mix of versions.

## Constraints and acceptance evidence

- Change one leaf library. Inspect the staged POMs, Gradle module metadata,
  multiplatform variants and BOM. Resolve changed and retained libraries
  from a fresh consumer and check the upload set excludes retained files.
- Refuse unverified retained files. Rehearse interruption and retry against
  a local destination without duplicating accepted uploads.
- Preserve npm delivery, plugin compatibility and the next clean comparison.
  Local staging proves selection and consumption. Confirm actual availability
  from Central on the next authorized release, independently of GitHub assets.

## Plan

1. Add or reuse Fingerprint 6, a verified starting inventory and selective
   planning. Exercise a library-only change without requiring a Portal
   upload. Keep plugin constraints aligned with the versions actually shipped.
2. Wire selection, signing, approval and retry into the stable release path.
   Keep the uniform comparison evidence separate from the mixed release
   record and proof. Exercise a second release using that record.
3. Document recovery and verify the consumer and delivery checks above.

## Execution log

- 2027-01-01 — [MINT-70](../work_completed/MINT-70-fingerprint-readiness.md)
  identified the gap between release assets and registry delivery.
  The [umbrella BOM](../../libraries/testmints-bom/build.gradle.kts) currently
  assigns both plugin constraints the root version.

## Outcome

Pending.
