# MINT-76 — Release Gradle plugins with retained library versions

## Goal

A release owner can publish a changed Gradle plugin without releasing
unrelated libraries. A consumer can apply the new plugin with its usual
declaration and resolve the runtime versions the plugin advertises.

## Flow

Start a stable release with a plugin-only change. Review the implementation,
marker and any affected BOM constraints. Deliver the approved artifacts to
their registries. Apply the marker from a clean consumer and exercise the
plugin against retained libraries.

## Constraints and acceptance evidence

- Rehearse a change to each plugin separately. Inspect marker coordinates,
  implementation metadata and the umbrella BOM. Verify no unrelated
  library upload and no request for a nonexistent candidate runtime.
- Run the existing plugin consumers against staged mixed versions. Exercise
  Action Mint processing and Mint Logs JS hooks. Reject a missing retained
  dependency before upload.
- Rehearse a Portal failure after Central accepts files. Resume only the
  outstanding delivery from the approved record. Local recovery cannot
  prove Portal availability. Check marker resolution on the next authorized
  hosted release.

## Plan

1. Add or reuse Fingerprint 6 planning and verified prior artifacts. Trace
   the plugin constraints through the published metadata and generated
   requests. Change the version wiring only where the consumer needs it.
2. Integrate signed staging, approval and recovery for plugin releases.
   Preserve npm delivery and the evidence needed for the next comparison.
3. Verify both consumer paths and document how to recover a partial release.

## Execution log

- 2027-01-01 — [Action Mint](../work_completed/MINT-8-action-mint-dependency-versions.md)
  and [Mint Logs](../work_completed/MINT-71-mint-logs-dependency.md)
  already derive requests from published constraints. Reuse that work when
  checking independently assigned versions.

## Outcome

2027-01-01 — Merged into [MINT-75](../work/MINT-75-selective-libraries.md).
Plugin delivery is still pending. The next stable release must support
library and plugin changes together, so their acceptance checks now
belong to the same card.
