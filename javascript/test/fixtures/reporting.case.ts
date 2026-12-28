import { expect, test } from "vitest";
import { mint } from "../../src/vitest.js";

test(
	"downloads a member report",
	mint({
		setup: () => {
			const member = "Zoë";
			return { member, response: new Response(`Member: ${member}`) };
		},
		exercise: ({ response }) => response.text(),
		verify: (report, { member }) => expect(report).toContain(member),
	}),
);
