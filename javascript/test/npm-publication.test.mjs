import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { publishAndConfirm } from "../scripts/npm-registry.mjs";
import { mint } from "../src/vitest.js";
import { captureOutcome, failureOf } from "./capture-outcome.js";

const name = "@continuous-excellence/testmints-js";
const candidate = {
	name,
	version: "12.8.8",
	dist: { integrity: "sha512-tested" },
};
const previous = { ...candidate, version: "12.8.7" };

beforeEach(() => {
	vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
	vi.spyOn(console, "log").mockImplementation(() => {});
	vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

function registry(latest) {
	const upload = vi.fn();
	const read = vi.fn(async (url, { signal }) => {
		if (
			url !==
			"https://registry.npmjs.org/%40continuous-excellence%2Ftestmints-js/latest"
		)
			throw new Error(`Unexpected registry URL: ${url}`);
		return latest(signal);
	});
	vi.stubGlobal("fetch", read);
	return { upload, read };
}

async function publish({ upload }) {
	const result = captureOutcome(() =>
		publishAndConfirm("12.8.8", "sha512-tested", upload),
	);
	await vi.runAllTimersAsync();
	return result;
}

test(
	"when npm latest takes five minutes to catch up, the release succeeds with one upload",
	mint({
		setup: () =>
			registry(() => {
				if (performance.now() === 0)
					return Response.json(candidate, { status: 503 });
				return Response.json(
					performance.now() < 300_000 ? previous : candidate,
				);
			}),
		exercise: publish,
		verify: (result, { upload, read }) => {
			expect(result).toEqual({ ok: true, value: undefined });
			expect(upload).toHaveBeenCalledOnce();
			expect(upload).toHaveBeenCalledBefore(read);
			expect(performance.now()).toBeGreaterThanOrEqual(300_000);
			expect(performance.now()).toBeLessThan(315_000);
		},
	}),
);

test(
	"a two-minute upload leaves the full 15 minutes to confirm a release visible with ten seconds left",
	mint({
		setup: () => {
			const uploadMs = 120_000;
			const npm = registry(() =>
				Response.json(
					performance.now() - uploadMs < 890_000 ? previous : candidate,
				),
			);
			npm.upload.mockImplementation(() => vi.advanceTimersByTime(uploadMs));
			return { ...npm, uploadMs };
		},
		exercise: publish,
		verify: (result, { uploadMs }) => {
			expect(result.ok).toBe(true);
			const elapsed = performance.now() - uploadMs;
			expect(elapsed).toBeGreaterThanOrEqual(890_000);
			expect(elapsed).toBeLessThan(900_000);
		},
	}),
);

test(
	"when a read stalls in the last five seconds, confirmation stops at 15 minutes without another upload",
	mint({
		setup: () => {
			// Node's native AbortSignal timeout uses a clock outside Vitest.
			vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
				const controller = new AbortController();
				setTimeout(() => controller.abort(), ms);
				return controller.signal;
			});
			const aborted = vi.fn();
			const npm = registry((signal) => {
				if (performance.now() < 895_000) return Response.json(previous);
				return new Promise((_, reject) => {
					signal.addEventListener("abort", () => {
						aborted(performance.now());
						reject(signal.reason);
					});
				});
			});
			return { ...npm, aborted };
		},
		exercise: publish,
		verify: (result, { upload, aborted }) => {
			expect(failureOf(result).message).toContain(
				"Could not confirm @continuous-excellence/testmints-js@12.8.8",
			);
			expect(aborted).toHaveBeenCalledWith(900_000);
			expect(performance.now()).toBe(900_000);
			expect(upload).toHaveBeenCalledOnce();
		},
	}),
);

test(
	"when matching metadata arrives after the deadline, confirmation fails",
	mint({
		setup: () =>
			registry(async () => {
				if (performance.now() < 895_000) return Response.json(previous);
				// Simulate a delayed response winning the race with the abort handler.
				await new Promise((resolve) => setTimeout(resolve, 6000));
				return Response.json(candidate);
			}),
		exercise: publish,
		verify: (result) => {
			expect(performance.now()).toBeGreaterThan(900_000);
			expect(failureOf(result).message).toContain(
				"Could not confirm @continuous-excellence/testmints-js@12.8.8",
			);
		},
	}),
);

for (const [conflict, metadata] of [
	["different bytes", { ...candidate, dist: { integrity: "sha512-other" } }],
	["no integrity metadata", { ...candidate, dist: {} }],
	["a different package name", { ...candidate, name: "another-package" }],
]) {
	test(
		`when npm reports the expected version with ${conflict}, the release fails immediately`,
		mint({
			setup: () => registry(() => Response.json(metadata)),
			exercise: publish,
			verify: (result, { read }) => {
				expect(failureOf(result).message).toContain(
					"Conflicting npm version 12.8.8",
				);
				expect(read).toHaveBeenCalledOnce();
				expect(performance.now()).toBe(0);
			},
		}),
	);
}
