# MINT-55 — Preserve the first useful failure in a browser journey

[Adoption report #711](https://github.com/robertfmurdock/testmints/issues/711)

## Goal

Help a reviewer decide when to keep an ordered journey intact and when
separate examples make each promise clearer without losing evidence.

## Flow

With storage denied, a map maker creates a map, sees a warning and
exports the same map as XML. Compare the original journey with a conversion
that captures warning text during exercise and checks it after export.
Make the warning wrong and have the download reject in the same run.

## Constraints and acceptance evidence

- Observe the first native failure and whether export started. A wrong
  warning should stop the ordered journey before download. With the right
  warning, expose a rejected download and catch incorrect XML on success.
  Keep the download action visible and check cleanup on failure.
- Compare separate warning and export examples. Can they prove the same
  map survived denied storage through export? Independent cases can show
  both failures but cannot establish their order in one session.
- Keep the original plain test if it expresses the contract best. Preserve
  the executor's skip-on-failure rule. Soft assertions inside verify cannot
  recover an observation when verify never runs.

## Plan

1. Run the competing examples with controlled faults and compare what a
   reader can diagnose. Account for every original assertion.
2. Record a recommendation with the executable example. Check whether
   [existing guidance](../../skills/testmints/SKILL.md#find-the-behavior-and-its-owner)
   suffices before proposing a change. Use the report's short synchronous
   movement test and missed vertical paste error as review checks. Extra
   callbacks earn their place only if they help, and a horizontal check
   alone cannot establish grid alignment.

## Execution log

- 2026-12-30 — The [executor](../../javascript/src/core.ts) skips verify
  after exercise rejects. Deferring the warning assertion until verify
  explains the lost diagnostic. The reported conversion needs comparison
  with the original before recommending a pattern.
- 2026-12-30 — Modeled the report in Chromium using a data URL so the
  browser itself denies local storage. Compared the [ordered journey](../../javascript/test/journey.spec.ts)
  with temporary Playwright cases for a single mint and two separate
  tests. All four passed without faults. Recorded downloads and page and
  context closures independently of the assertions.
- Changed the alert to “Map saved!” and set `acceptDownloads: false`.
  The ordered test failed at the warning before any download. The mint
  captured the alert text, then failed at `download.path()` in exercise.
  Its phase attachment showed verify skipped and teardown passed. With
  downloads enabled, the same mint reported the bad warning in verify.
  The separate tests exposed both failures in different sessions. Each
  page and context closed, including on failure.
- With the right warning, the ordered test surfaced the rejected download.
  Exporting Atlantis instead of Cape of Lost Saves failed the XML name
  check. Renaming the input to Rock & Roll Shoals passed through XML
  escaping. In this editor the name is the map's entire content.
- A reader questioned visibility. A clipped alert with zero width and
  height passed the text check. Adding `toBeVisible()` caught it before
  export. Playwright still counts a fully transparent alert as visible,
  confirmed with `opacity: 0`. This example checks ordinary Playwright
  visibility and message order, without claiming a visual audit.
- Repeated the two-fault comparison after that change and removed the
  temporary cases. From `javascript`, Biome and TypeScript passed and
  `npx playwright test test/journey.spec.ts -c test/playwright.config.ts --retries=0`
  passed in the primary configuration.
- Ran `npm run check` on this slice in an isolated checkout with a clean
  offline install. Lint, types and all 184 tests passed.

## Outcome

Keep the native journey. The warning is what tells the map maker to export
a copy. Checking it before clicking preserves that decision and its first
failure. Separate tests suit independent promises but cannot show the
warning followed by recovery in one session. The existing skill already
asks what a split loses. No change to the executor or skill is needed.

The same review leaves the short synchronous movement test alone. For
paste, move a point off the grid vertically and check both coordinates.
Adding phase callbacks cannot make a horizontal check detect that fault.
