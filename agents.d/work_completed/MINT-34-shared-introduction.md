# MINT-34 — Introduce one testing idea from either README

## Goal

A reader arriving from GitHub or npm can explain why TestMints gives
phases names and find a first test in the language they use.

## Flow

Start at the [root](../../README.md) or the [package](../../javascript/README.md).
Follow the decisive input through one visible action to the result a caller
cares about. Switch languages and recognize the same decisions.

## Constraints and acceptance evidence

Keep the root's humor and the JavaScript incubation warning. Distinguish
Kotlin/JS from the npm package. Keep build and version details findable.
Check both routes from a checkout and check package links as rendered
outside the checkout. A reader should be able to say what would break
if the encoded plus became a space, even without knowing Vitest.

## Plan

1. Bring the [skill's opening question](../../skills/testmints/SKILL.md)
   into the introductions in everyday language. Give each route a clear
   way to reach the other implementation and the shared design guidance.
2. Link the actual [plusOne example](../../libraries/standard/src/commonTest/kotlin/com/zegreatrob/testmints/TestMintsTest.kt)
   and [member lookup](../../javascript/test/mint.test.ts). Check what
   each teaches and keep the first useful example close to the top.

## Execution log

- 2026-12-28 — Opened from [MINT-33](MINT-33-shared-philosophy.md).

- Checked both openings against the suites. Kept one Kotlin example in
  place of the commented and executable versions. Moved the build commands
  below the examples and linked to the package's version explanation.
- Compared both snippets with the test bodies. Node decoded `%2B` as
  `+` and a literal `+` as a space. Rendered both READMEs with Pandoc
  in GitHub Markdown mode, checked the headings and confirmed that the
  package introduction and suite links resolve independently of the
  checkout. This verifies the markup locally, without publishing to npm.
- Ran `git diff --check`, checked incoming links with
  `./gradlew findWorkCardReferences --card=MINT-34 -q` and searched the
  filename. Only MINT-33 linked here.

## Outcome

Both introductions lead with a behavior the reader can follow from input
to assertion. The root explains the shared phases and distinguishes
Kotlin/JS from the experimental npm package. Each guide links to its
executable example and the other language.
