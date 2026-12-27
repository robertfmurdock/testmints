import { expect, test, vi } from "vitest";
import { createMint } from "../../src/vitest.js";

export interface ProfileTest {
	login: string;
	request: "passes" | "offline once";
}

const profiles: ProfileTest[] = JSON.parse(process.env.PROFILE_TESTS ?? "[]");

for (const { login, request } of profiles) {
	let signIns = 0;
	const profileMint = createMint({
		shared: () => {
			signIns++;
			return { role: login };
		},
	});
	const loadProfile = vi.fn((role: string) => role);
	if (request === "offline once")
		loadProfile.mockImplementationOnce(() => {
			throw new Error("Temporarily offline");
		});

	test(
		`loads the ${login} profile`,
		{ retry: 1 },
		profileMint({
			setup: ({ role }) => role,
			exercise: loadProfile,
			verify: (role) => {
				expect(role).toBe(login);
				expect(signIns).toBe(1);
			},
		}),
	);
}
