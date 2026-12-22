# MINT-4 — Adopt repository guidance for TestMints

## Goal

Give contributors a short route to the testing, library design and build decisions relevant to a change.

## Flow

Start at AGENTS.md and follow the task links. Use the existing six-heading card for delivery and review.

## Constraints and acceptance evidence

Limit edits to AGENTS.md and agents.d/. Keep the shared skill and public materials unchanged.
Check local links, card reports and the final set of changed files.

## Plan

Adapt the recommendations from [MINT-2](../work_completed/MINT-2-guidance-review.md)
and the self-testing lesson from [MINT-3](../work_completed/MINT-3-testing-guidance.md).

## Execution log

- No active cards. Requested MINT-4 and checked existing guidance and build entry points.
- Reviewed the combined guidance against the maintainer's scope. Preserved test naming and selection and kept the distributed skill unchanged.
- Checked local links and anchors, git diff whitespace, changed paths and all card IDs. No incoming references found. Gradle reported file watcher warnings but returned the reports.

## Outcome

[Repository guidance](../../AGENTS.md) routes contributors to task-specific guides.
The [testing guide](../context/TESTING.md) teaches self-testing and evidence review.
The [checklist](../context/WORK_CHECKLIST.md) adds scope, defect analysis and final review.
Only internal Markdown changed. No build or test run was needed.
