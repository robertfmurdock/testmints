import { once } from "node:events";
import { createServer } from "node:http";
import { expect, test } from "vitest";
import { mint } from "../../src/vitest.js";

test(
	"the dashboard accepts connections",
	mint({
		setup: ({ scope }) =>
			scope.using(
				"dashboard",
				async () => {
					const server = createServer().listen(0, "127.0.0.1");
					await once(server, "listening");
					return { server, token: "private-dashboard-token" };
				},
				({ server }) => server[Symbol.asyncDispose](),
			),
		exercise: ({ server }) => server.listening,
		verify: (listening) => expect(listening).toBe(true),
	}),
);

test(
	"the dashboard history remembers a visit",
	mint({
		setup: ({ scope }) => {
			const history: string[] = [];
			scope.defer("clear history", () => history.splice(0));
			return history;
		},
		exercise: (history) => history.push("overview"),
		verify: (_, history) => expect(history).toEqual(["overview"]),
	}),
);
