import { mint } from "@continuous-excellence/testmints-js/playwright";
import Reporter from "@continuous-excellence/testmints-js/playwright/reporter";
import { expect, test } from "@playwright/test";

test("a member lookup decodes %2B as a plus sign in an email address", () =>
	mint({
		setup: () => "email=ada%2Breports%40example.test",
		exercise: (query) => new URLSearchParams(query).get("email"),
		verify: (email) => expect(email).toBe("ada+reports@example.test"),
	}));

// The config loads the reporter by name. Check its public constructor too.
new Reporter();
