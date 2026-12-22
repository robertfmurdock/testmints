# MINT-1 — Adopt Work Cards in Testmints

## Goal

A contributor or agent starting from a fresh checkout can find unfinished work,
resume it from the last verified step, and recover the decisions behind completed
work. Use this adoption as the first card to exercise the whole process.

## Flow

1. From the repository root, list active cards and read the goal of MINT-1.
2. Read the execution log to find the next unfinished step. Record decisions and
   verification results as the work progresses.
3. For new work, request the next MINT ID and use the Testmints example to write
   a card. Recheck the ID before merging because suggestions do not reserve IDs.
4. When the goal is met, record the outcome, check incoming links, move the card
   to the archive, and update affected links. The card remains readable by ID.

## Constraints and acceptance evidence

- Use one MINT sequence across the composite build. A fresh checkout with JDK 21
  and the Gradle wrapper must support the workflow without a global CLI install.
  Keep both card directories in Git even when empty.
- While this is the only card, run these commands from the root. Expect one
  active MINT-1, only the Goal section in the second report, and MINT-2 as the
  next available ID.

  ```sh
  ./gradlew listWorkCards -q
  ./gradlew explainWorkCard --card=MINT-1 --section=Goal -q
  ./gradlew nextWorkCardId --prefix=MINT -q
  ```

- Compare `./gradlew showWorkCardExample -q` with `work-cards example` using the
  standalone CLI. Both should print the same Testmints example.
- In a fresh agent session, ask for the goal of MINT-1. Verify that the agent
  discovers the project skill and reads the requested section through Gradle.
- After archiving, verify that the active list omits MINT-1, the archived list
  includes it, and lookup by ID still returns its outcome. Verify that the next
  suggested ID accounts for archived cards.
- Leave historical logs in place and link to them where relevant. Keep card
  management independent of CI, publishing, and routine automated updates.

## Plan

1. Create this card in `agents.d/work` and track `agents.d/work_completed`.
2. Pin the [Work Cards plugin](https://github.com/robertfmurdock/ze-great-tools/tree/main/tools/work-cards-plugin)
   in the [version catalog](../../gradle/libs.versions.toml) and apply it in the
   [root build](../../build.gradle.kts). Run the active-card checks above.
3. Write `agents.d/context/WORK_CHECKLIST.md` and `WORK_CARD_EXAMPLE.md` in the
   same directory. Use a Testmints behavior change to illustrate the six sections
   on this card and the [test naming and selection guidance](../../AGENTS.md).
   Point the Gradle extension and the root `.work-cards` file at that example.
4. Run `./gradlew installWorkCardsSkill` and include the generated project skill
   in Git. Add a short entry to AGENTS.md explaining how to resume or start
   substantive work and when routine updates or trivial edits can skip a card.
5. Verify the example and agent workflow. Record any friction and simplify the
   checklist where needed. Run `./gradlew findWorkCardReferences --card=MINT-1 -q`
   before moving this file. Complete the archive checks and record the results.

## Execution log

- 2026-12-22 — Agreed on the root Gradle plugin, the MINT prefix, and the
  upstream directory layout. Created this card before wiring in the tooling
  so the first listing and lookup can use real work.
- 2026-12-22 — Pinned 5.11.0 in the root build. The 5.11.1 plugin requested
  a work-cards-core artifact Gradle could not resolve. With JDK 21 the three
  active checks above returned one MINT-1, Goal alone and MINT-2.
- 2026-12-22 — Installed the project skill and linked the
  [checklist](../context/WORK_CHECKLIST.md) from AGENTS.md. Both tools read the
  [cleanup example](../context/WORK_CARD_EXAMPLE.md). A diff of the standalone
  JVM CLI and Gradle reports was empty. The reference task and a filename
  search found no incoming links to update.
- 2026-12-22 — A fresh agent found the project skill and used the Gradle
  Goal lookup with `--console=plain` to report lines 5–7 of the active card.
- 2026-12-22 — Tested the staged files in a fresh local checkout on JDK 21.
  Gradle listed zero active cards and one archived MINT-1, returned its
  Outcome by ID and still suggested MINT-2. The example matched the CLI.

## Outcome

The root wrapper supports one MINT sequence across the composite. Contributors
can resume work from the execution log and recover archived decisions by ID.
The standalone CLI is optional. CI and publishing are unchanged.
