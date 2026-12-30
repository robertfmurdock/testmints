import { mint } from "@continuous-excellence/testmints-js/vitest";
import { expect, test } from "vitest";

test(
	"a member lookup decodes %2B as a plus sign in an email address",
	mint({
		setup: () => "email=ada%2Breports%40example.test",
		exercise: (query) => new URLSearchParams(query).get("email"),
		verify: (email) => expect(email).toBe("ada+reports@example.test"),
	}),
);
