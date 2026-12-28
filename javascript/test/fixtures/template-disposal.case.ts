import { afterAll, expect, test, vi } from "vitest";
import { createMint } from "../../src/vitest.js";

export interface AdminPages {
	pages: { page: string; teardownMs: number }[];
	clientCloseMs: number;
	clientCloseError: string;
	serviceCloseMs: number;
}

const suite: AdminPages = process.env.ADMIN_PAGES
	? JSON.parse(process.env.ADMIN_PAGES)
	: {
			pages: [{ page: "profiles", teardownMs: 0 }],
			clientCloseMs: 0,
			clientCloseError: "admin client close failed",
			serviceCloseMs: 0,
		};
vi.useFakeTimers({ toFake: ["performance"] });
afterAll(() => vi.useRealTimers());

const serviceMint = createMint(
	{
		shared: ({ scope }) =>
			scope.using(
				"profile service",
				() => ({ port: 3000 }),
				() => {
					vi.advanceTimersByTime(suite.serviceCloseMs);
				},
			),
	},
	afterAll,
);

const adminMint = serviceMint.extend({
	shared: ({ port }, { scope }) =>
		scope.using(
			"admin client",
			() => new URL(`http://localhost:${port}/admin/`),
			() => {
				vi.advanceTimersByTime(suite.clientCloseMs);
				throw new Error(suite.clientCloseError);
			},
		),
});

serviceMint.extend({
	shared: (_, { scope }) =>
		scope.using(
			"unused client",
			() => ({}),
			() => undefined,
		),
});

for (const { page, teardownMs } of suite.pages) {
	test(
		`builds the admin URL for ${page}`,
		adminMint({
			setup: (client) => ({ client, page }),
			exercise: ({ client, page }) => new URL(page, client),
			verify: (url, { page }) => expect(url.pathname).toBe(`/admin/${page}`),
			teardown: () => {
				vi.advanceTimersByTime(teardownMs);
			},
		}),
	);
}
