# MINT-74 — Preview which publications would change

## Goal

A release owner can review the proposed Maven and Gradle plugin versions
and the reason for each change before deciding whether to publish.

## Flow

From a clean checkout, supply a verified previous release and a candidate
version to the root `planSelectivePublication` task. Read
`build/selective/plan.tsv` for each coordinate, producer, action, version
and reason. Stop before staging or uploading.

## Constraints and acceptance evidence

- Compare plan coverage to the publish graph, including multiplatform
  variants, both plugin markers and the umbrella BOM. Keep npm outside
  the Maven plan.
- Replay unchanged, then change one library. Check an unrelated coordinate
  retains its version and trace each dependent that advances to a published
  dependency or constraint. Verify a BOM-only edit separately.
- Remove a retained artifact from a disposable repository. The preview
  must expose the missing evidence. A plan cannot prove registry delivery.

## Plan

1. Add or reuse Fingerprint 6 planning across the composite. Capture a
   uniform release locally if no selective record exists. Verify retained
   files and account for generated inputs and published constraints.
2. Document and exercise the commands from a fresh checkout without
   publish credentials. Include how to obtain the comparison inputs,
   read the reasons and rerun after correcting missing evidence.
3. Verify the preview leaves release tasks and destinations untouched.

## Execution log

- 2027-01-01 — [MINT-70](../work_completed/MINT-70-fingerprint-readiness.md)
  verified BOM sensitivity. A changed digest alone does not identify which
  versions consumers need. The [Tools 6 guide](https://github.com/robertfmurdock/ze-great-tools/blob/6.0.0/docs/fingerprint-plugin-bom.md)
  describes the planner and a TestMints rehearsal.

## Outcome

Pending.
