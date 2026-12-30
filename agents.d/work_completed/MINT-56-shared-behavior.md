# MINT-56 — Give each shared feature one place to change

## Goal

A maintainer adding a runner should be able to reuse the lifecycle and
its feature examples, then demonstrate what the runner contributes.

## Flow

Follow one scoped resource from setup through a failing exercise. Identify
which code releases it and which code reports the failure to the runner.

## Constraints and acceptance evidence

Name a mistake a shared example can catch and one only a runner can expose.
Preserve target-specific evidence and the ability to run a common suite
on multiple platforms.

## Plan

Record the direction in the [testing guide](../context/TESTING.md) and
apply it to the three proposed JavaScript investigations.

## Execution log

- 2026-12-30 — Inspected the executor, template binding, both adapters,
  compiler examples and [Node recipe](../../javascript/examples/node-test/README.md).
  The executor already owns phase order and scoped cleanup. Configured
  mint construction is repeated. Cancellation policy needs a decision
  before sharing more behavior.

## Outcome

[Shared behavior and runner integration](../context/TESTING.md#shared-behavior-and-runner-integration)
now distinguishes the two sources of evidence. The follow-up cards leave
API and compatibility decisions open.
