import assert from "node:assert/strict";
import { open, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "vitest";
import {
	executeDefinition,
	type ResourceScope,
	validateDefinition,
} from "../src/index.js";
import { mint, runMint } from "../src/vitest.js";
import { captureOutcome, failureOf } from "./capture-outcome.js";
import { temporaryDirectory } from "./temporary-directory.js";

test(
	"a member lookup decodes %2B as a plus sign in an email address",
	mint({
		setup: () => "email=ada%2Breports%40example.test",
		exercise: (query) => new URLSearchParams(query).get("email"),
		verify: (email) => expect(email).toBe("ada+reports@example.test"),
	}),
);

test(
	"a report is ready to read when the write completes",
	mint({
		setup: async ({ scope }) => ({
			path: await reportPath(scope),
			member: "Zoë",
		}),
		exercise: ({ path, member }) => writeFile(path, member, "utf8"),
		verify: async (result, { path, member }) => {
			expect(result).toBeUndefined();
			expect(await readFile(path, "utf8")).toBe(member);
		},
	}),
);

test(
	"an open report stays readable through verification",
	mint({
		setup: async ({ scope }) => {
			const path = await reportPath(scope);
			const text = "Member: Ada";
			await writeFile(path, text);
			return { path, text };
		},
		exercise: ({ path }, { scope }) =>
			scope.using(
				"member report",
				() => open(path, "r"),
				(file) => file.close(),
			),
		verify: async (file, { text }) =>
			expect(await file.readFile("utf8")).toBe(text),
	}),
);

test(
	"opening a missing report identifies the requested file",
	mint({
		setup: ({ scope }) => reportPath(scope),
		exercise: (path) => captureOutcome(() => readFile(path, "utf8")),
		verify: (outcome, path) => {
			expect(outcome).toMatchObject({
				ok: false,
				error: { code: "ENOENT", path },
			});
		},
	}),
);

async function reportPath(scope: ResourceScope) {
	const directory = await temporaryDirectory(scope, "member reports");
	return join(directory, "members.txt");
}

test(
	"teardown flushes the welcome email before the attempt completes",
	mint({
		setup: async ({ scope }) => {
			const directory = await temporaryDirectory(scope, "outgoing mail");
			const outbox = join(directory, "sent.txt");
			return {
				outbox,
				recipient: "ada@example.test",
				mailer: recordingMailer(outbox),
			};
		},
		exercise: ({ recipient, mailer }) =>
			executeDefinition(
				validateDefinition({
					setup: () => ({ recipient, mailer }),
					exercise: ({ recipient, mailer }) => mailer.welcome(recipient),
					verify: (_, { recipient, mailer }) =>
						expect(mailer.messages).toEqual([`Welcome ${recipient}`]),
					teardown: ({ mailer }) => mailer.close(),
				}),
			),
		verify: async (_, { outbox, recipient, mailer }) => {
			expect(mailer.closed).toBe(true);
			expect(await readFile(outbox, "utf8")).toBe(`Welcome ${recipient}`);
		},
	}),
);

function recordingMailer(outbox: string) {
	const messages: string[] = [];
	return {
		messages,
		closed: false,
		welcome(email: string) {
			messages.push(`Welcome ${email}`);
		},
		async close() {
			await writeFile(outbox, messages.join("\n"));
			this.closed = true;
		},
	};
}

test(
	"a failed Node assertion preserves the actual and expected member names",
	mint({
		setup: () => ({ actual: "Grace", expected: "Ada" }),
		exercise: ({ actual, expected }) =>
			captureOutcome(() =>
				executeDefinition(
					validateDefinition({
						setup: () => new Response(actual),
						exercise: (response) => response.text(),
						verify: (name) => assert.equal(name, expected),
					}),
				),
			),
		verify: (outcome, { actual, expected }) => {
			// Record unexpected success even if a broken executor swallows verification failures.
			expect.soft(outcome.ok).toBe(false);
			const error = failureOf(outcome);
			expect.soft(error).toBeInstanceOf(assert.AssertionError);
			expect.soft(error).toMatchObject({ actual, expected });
		},
	}),
);

test(
	"mint rejects a definition missing verification at registration",
	mint({
		setup: () => ({ setup: () => undefined, exercise: () => undefined }),
		exercise: (definition) =>
			captureOutcome(() => {
				// @ts-expect-error A JavaScript caller can omit verify.
				return mint(definition);
			}),
		verify: (outcome) => {
			expect(failureOf(outcome)).toEqual(
				new TypeError("Testmint definition requires a callable verify phase."),
			);
		},
	}),
);

// Only the native callback receives the runner-owned context.
test("explicit execution uses the active Vitest context", async (context) => {
	await runMint(
		{
			setup: () => 21,
			exercise: (input, { signal }) => ({ value: input * 2, signal }),
			verify: (output) => {
				expect(output.value).toBe(42);
				expect(output.signal).toBe(context.signal);
			},
		},
		context,
	);
});
