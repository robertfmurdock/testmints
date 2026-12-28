import { expect, test } from "@playwright/test";
import { mint } from "../src/playwright.js";

const requested = { name: "Ada", locale: "en-GB" };
const stale = { name: "Grace", locale: "fr-FR" };

function profileSession(staleFields: Partial<typeof requested> = {}) {
	return {
		save: (profile: typeof requested) => ({ ...profile, ...staleFields }),
		readLocale: async (saved: typeof requested) => saved.locale,
		close: () => console.log("profile session closed"),
	};
}

async function verifySoftly(checks: () => void | Promise<void>) {
	const attempt = test.info();
	const before = attempt.errors.length;
	await checks();
	const failures = attempt.errors.length - before;
	if (failures > 0)
		throw new Error(`Playwright errors during verify: ${failures}`);
}

function checkProfile(
	saved: typeof requested,
	session: ReturnType<typeof profileSession>,
) {
	return verifySoftly(async () => {
		expect.soft(saved.name).toBe(requested.name);
		const locale = await session.readLocale(saved);
		expect.soft(locale).toBe(requested.locale);
	});
}

test("both saved fields match", () =>
	mint({
		setup: () => profileSession(),
		exercise: (session) => session.save(requested),
		verify: checkProfile,
	}));

test("both stale fields fail verify and the session closes once", () =>
	mint({
		setup: ({ scope }) =>
			scope.using(
				"profile session",
				() => profileSession(stale),
				(session) => session.close(),
			),
		exercise: (session) => session.save(requested),
		verify: checkProfile,
	}));

function checkConnections() {
	expect.soft("offline").toBe("online");
	expect.soft("disconnected").toBe("connected");
}

test("earlier failures fail Playwright while a correct save passes verify", async () => {
	checkConnections();
	await mint({
		setup: () => profileSession(),
		exercise: (session) => session.save(requested),
		verify: checkProfile,
	});
});

test("only the stale locale counts after two earlier failures", async () => {
	checkConnections();
	await mint({
		setup: () => profileSession({ locale: stale.locale }),
		exercise: (session) => session.save(requested),
		verify: checkProfile,
	});
});

test("a missing locale throws without hiding the stale name", () =>
	mint({
		setup: () => profileSession({ name: stale.name, locale: "" }),
		exercise: (session) => session.save(requested),
		verify: (saved) =>
			verifySoftly(() => {
				expect.soft(saved.name).toBe(requested.name);
				if (!saved.locale) throw new TypeError("missing locale");
			}),
	}));

test("a rejected locale request leaves the stale name visible", () =>
	mint({
		setup: () => ({
			...profileSession({ name: stale.name }),
			readLocale: async () => {
				throw new TypeError("locale request rejected");
			},
		}),
		exercise: (session) => session.save(requested),
		verify: checkProfile,
	}));

test("both stale fields remain visible when reset and close fail", () =>
	mint({
		setup: ({ scope }) =>
			scope.using(
				"profile session",
				() => ({
					...profileSession(stale),
					close: () => {
						throw new Error("session close failed");
					},
				}),
				(session) => session.close(),
			),
		exercise: (session) => session.save(requested),
		verify: checkProfile,
		teardown: () => {
			throw new Error("profile reset failed");
		},
	}));
