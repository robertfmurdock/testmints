# MINT-33 — Investigate how readers discover the shared TestMints philosophy

## Goal

Decide which repository changes would help Kotlin and JavaScript readers
recognize the same approach to test design and carry it between languages.

## Flow

1. Enter through the repository README and through the JavaScript package.
2. Follow each route to an example and the reasoning behind it.
3. Compare what a contributor learns when deciding where a new rule belongs.

## Constraints and acceptance evidence

Support each opportunity with current files from both sides and a way to
check the reader's experience. Distinguish shared choices from runtime and
API differences. Deliver independently useful cards. Leave adoption and
edits to the guides, skill and libraries open.

## Plan

1. Check prior decisions and map the reading paths.
2. Compare examples against the implementation and contributor guidance.
3. File distinct opportunities and verify the queue and links.

## Execution log

- 2026-12-28 — Listed active cards. MINT-29 and MINT-30 cover separate
  lifecycle concerns. Requested MINT-33 with the root wrapper.
- Read [the migration outcome](MINT-28-migrate-testmints-js.md), both
  READMEs, the tracked skill and the two contributor paths. The root
  introduces TypeScript through runners, checks and release gaps. Its
  Kotlin example explains why comments lose intent. The package starts
  with a member lookup and links straight to the running example. Its
  Versions section links back to the repository for release information.
- Traced failed setup through standard Setup.kt and core.ts. Kotlin's
  close count and JavaScript's ordered call list protect acquired resources
  at different points. Both examples check the original error by identity.
- Compared the phase guides with RunsTest and compare.test.ts. Both guides
  move 700 ms between phases. The JavaScript suite goes further and shows
  a net loss of 200 ms. Kept these distinct in MINT-36.
- Compared the review questions in TESTING.md and the package philosophy
  with the [skill design](../../docs/design/testmints-skill/README.md).
  Both value an example as teaching and evidence. A contributor following
  root guidance alone can miss the package discussion of which behavior
  deserves to become permanent.
- Checked incoming references and the filename before archiving. Checked
  active, archived and combined Gradle lists, the outcome and local links.
  This was a source and documentation review. No reader study or runtime
  changes were involved.

## Outcome

The strongest common idea is that a test teaches a behavior worth keeping.
Its phases let readers locate the action, see who owns its effects and
understand what happened when it ran. The shared skill already says why
the behavior matters. The two public entry points leave readers to make
much of that connection themselves.

Start with [MINT-34](MINT-34-shared-introduction.md) because it
reaches readers before they choose a language. Two independent examples
can show why phases matter under pressure, through
[failed setup](MINT-35-ownership-examples.md) and
[misleading timing savings](MINT-36-phase-comparison.md).
[Contributor guidance](MINT-37-shared-review-guidance.md) addresses
where to maintain the principle as both libraries evolve. These are
proposals. None requires matching APIs or a new philosophy document.
