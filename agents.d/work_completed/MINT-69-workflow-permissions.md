# MINT-69 — Limit the built-in token for repository automation

## Goal

Maintainers can keep automated updates and rebases without relying on
repository defaults for GitHub token permissions.

## Flow

Both update jobs check out the repository and use TESTMINTS_PAT to open
and merge pull requests. AutoRebase receives the same secret directly.
The retry job dispatches another run with the built-in token.

## Constraints and acceptance evidence

Check each job's permissions and lint the workflows. Local checks cannot
confirm hosted token access or close alerts on GitHub.

## Plan

Compare the alert locations with master, limit the remaining jobs and
verify that release and retry permissions stay intact.

## Execution log

- 2026-12-30 — Queried code-scanning alerts and analyses with `gh api`.
  All five alerts refer to f7d03448. At 51931f4e the Linux job already
  declares permissions (#1) and the Mac job is gone (#5).
- Removed built-in token access for AutoRebase (#2) and limited dependency
  and wrapper updates (#3 and #4) to reading contents for checkout.
  Left the separate PAT and the retry job's actions write grant unchanged.
- Ran actionlint 1.7.12 across all workflows and inspected every job's
  parsed permissions. Both checks and `git diff --check` passed.
- The sandboxed daemon could not lock the Kotlin/Native cache. A fresh
  JDK 21 run of `./gradlew check -q --console=plain --no-daemon` passed.

## Outcome

All jobs declare explicit permissions. GitHub still needs a fresh Actions
scan on master to verify closure. `gh workflow list --all` showed CodeQL
Advanced manually disabled and the default setup API reported no configured
scan. Left the repository's scanning settings unchanged.
