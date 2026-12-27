# MINT-24 — Show the extra text when a repeated suffix overlaps the prefix

## Goal

A developer comparing `"aa"` with `"aaa"` should see the extra `a` at index 2.
A diagnostic must leave the original assertion failure visible.

## Flow

1. Compare those strings with [stringDiff](../../libraries/mindiff/src/commonMain/kotlin/com/zegreatrob/mindiff/StringDiff.kt).
   Check the index and which side contains the extra character together.
2. Compare `"ab"` with `"abab"`. The actual side should show `ab`.
3. Exercise [assertIsEqualTo](../../libraries/minassert/src/commonMain/kotlin/com/zegreatrob/minassert/Assertions.kt)
   with the longer string as actual. Inspect the failure the caller receives.

## Constraints and acceptance evidence

The first input currently throws. The second completes with both excerpts
empty, so simply preventing the exception is insufficient. Show the missing
text even if the diagnostic layout changes. Check the reverse direction
during verification. Keep the existing long-input and two-section examples
in [StringDiffTest](../../libraries/mindiff/src/commonTest/kotlin/com/zegreatrob/mindiff/StringDiffTest.kt).
A general redesign of how unequal excerpts align can be considered separately.

## Plan

1. Reproduce both losses in common tests. Keep index, expected and actual
   together so readers can recognize an insertion or deletion in one example.
2. Prevent the reverse scan from consuming text already matched at the
   front. Preserve ordinary unequal-length output where the ranges are valid.
3. Check that the public assertion reports an assertion failure with the
   useful diff. Run `:libraries:mindiff:jvmTest` and `:libraries:minassert:jvmTest`
   first, then follow [verification](../context/GRADLE.md#verification).

## Execution log

- At 12edc2a, both JVM suite tasks passed on JDK 21. A separate JVM probe
  of the compiled library threw StringIndexOutOfBoundsException for
  `aa → aaa` (range 2 to 1) and showed index 2 with empty excerpts in both
  directions for `ab ↔ abab`. The control `ab → abc` showed `c`.
- The shared end index subtracts the entire matching suffix from the
  longer length. The assertion builds the diff before calling Kotlin's
  assertEquals.
- Added two mindiff examples and one minassert caller. Against the original
  JVM implementation, `ab → abab` lost the actual excerpt, `aaab → aaaab`
  threw for range 3 to 1 despite neither string being a prefix, and
  `"aaa".assertIsEqualTo("aa")` threw an index exception instead of an
  assertion failure.
- Always limiting the suffix to the unmatched part of the shorter string
  changed the long `{noLink= }` example on all three targets. Its matching
  suffix also overlaps the prefix, but the existing excerpts are usable.
  Kept that shared cutoff where both excerpts are nonempty. Where a range
  is empty or reversed, the suffix can only consume unmatched text.
- JDK 21. Ran `jvmTest`, `jsNodeTest` and `wasmJsNodeTest` on both modules.
  All six tasks executed. XML reports showed 15 mindiff and 4 minassert
  tests per target, including the new examples. A reverse JVM probe showed
  `E: ab` with an empty actual excerpt for `abab → ab`.
- An independent JVM probe compared all 65,025 ordered pairs of strings
  over `a` and `b` through length seven. Index, equality and prefix-extension
  checks went from 1,520 failures (432 throws) to zero. No unequal pair
  produced two empty excerpts. This probe did not judge arbitrary
  replacements' excerpt alignment.
- Combined JDK 21 `./gradlew check -q --console=plain --no-daemon --max-workers=3 --continue` passed.
  All 15 mindiff and 4 minassert tests passed on each of JVM, JS Node,
  Wasm JS Node, macOS ARM64 and iOS Simulator ARM64.

## Outcome

Repeated text now appears on the correct side of the difference.
The public assertion reports an AssertionError with the extra character.
Existing long and two-section examples still pass.
