import type { RunAttempt } from "../../src/node.js";

declare const attempt: RunAttempt;
// @ts-expect-error Verification is recorded as "verify".
attempt.phases.find((phase) => phase.phase === "verification");
