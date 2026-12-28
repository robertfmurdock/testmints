# JMIN-12 — Check the December 23–25 agent changes

Review requested by RoB on December 25, 2026. The 42 commits in `d40ed47..d849abe`
include [JMIN-2](../work_completed/JMIN-2-compare-runs.md),
[JMIN-11](../work_completed/JMIN-11-vitest-result-file.md), review guidance,
dependency updates and release automation.

## Kind

Delivery

## Goal

Check the combined behavior and clean up the parts that made it harder to trust or explain.

## Flow

A producer fails twice, a second run starts, fails and finishes, and the first producer
fails again. Each run should retain one diagnostic and an incomplete manifest. Restarting that same run should
allow a fresh diagnostic.

## Constraints and acceptance evidence

- Exercise overlapping runs in one process. A process-wide reset would log the same error twice.
- Check the cards launcher offline with an empty npm cache after installing dependencies.
- Rehearse tagging in a disposable clone without publishing or pushing.

## Plan

1. Compare the changes with their claims and exercise the failure paths.
2. Simplify the reporting and comparison code, then check the examples and build.

## Execution log

### December 25, 2026

The strongest example in the batch inserts a test above one that became skipped. It shows
why recording the file matters. A reader sees one changed outcome instead of a misleading
removal. The comparison examples also distinguish genuine savings from work moved into another
phase. I kept those cases and put each exclusion reason beside its priority in the script.

The repeated reviews found real issues, but the reporting suite grew harder to read.
Several examples did all the work in setup. The weakest one promised that a failed manifest
write would resolve, then discarded the captured rejection. It now awaits completion directly.
Shared helpers handle console restoration and sample events.

- The first run logged twice before the fix and once afterward. Failure tracking
  now resets only for the producer in the affected run. Failed marker writes remain retryable.
  A temporary global reset at completion went undetected until the other run also finished
  before the third failure. The example then caught the duplicate log. Restored the scoped reset.
  Also tried suppressing every producer after the first failure. Giving the second run a failing
  write of its own caught the false `complete` status. Restored the per-producer lookup.
- A fresh reader suggested clearing discovered producer files on a directory read error. That
  fault passed the old unreadable-root example. Saving an event first made the example fail on
  the missing filename. Removed the fault.
- Commit `0face73` changed only instructions. With an empty cache, the offline launcher failed
  with `ENOTCACHED`. Installed the same Work Cards 5.22.2 as a development dependency and ran
  its local executable. The offline check listed all seven active cards before this one was added.
- Rehearsed 0.0.16 at `d849abe` in a clone with only the preceding 0.0.15 tag. Tagger selected
  only `refs/tags/0.0.16` and left the tag list unchanged. Documented the step in
  [publishing](../../docs/publishing.md). This checks tag selection. Registry permissions and
  the actual push remain outside this local review.
- `npm run build`, `npm run check` (144 tests across 10 files) and `git diff --check` passed.
  The Playwright fixture required running the check outside the sandbox.
