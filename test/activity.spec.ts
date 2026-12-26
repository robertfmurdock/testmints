import { expect, type Page } from "@playwright/test";
import { readBoard, test } from "../examples/activity/fixture.js";

function requestListeners(page: Page) {
	if ("listenerCount" in page && typeof page.listenerCount === "function")
		return page.listenerCount("request");
	throw new Error("Cannot inspect page listeners");
}

test.describe("retry", () => {
	test.describe.configure({ retries: 1 });
	test.use({
		readUpdates: async ({ page }, use, info) => {
			await use(async (_, phase, edge) => {
				if (!info.retry && phase === "verify" && edge === "after")
					return new Promise<number>(() => {});
				return readBoard(page);
			});
		},
	});
	test("a stalled sample leaves the build assertion intact", async ({
		page,
		mint,
	}, info) => {
		const listeners = requestListeners(page);
		await page.setContent('<body data-updates="0">');
		try {
			await mint({
				setup: ({ scope }) => {
					scope.defer("close feed", () =>
						page.evaluate(() => {
							document.body.textContent = "closed";
						}),
					);
					return info.retry ? "Finished" : "Building";
				},
				exercise: async (status) => {
					await page.evaluate(() => {
						document.body.dataset.updates = "1";
					});
					return status;
				},
				verify: (status) => expect(status, "build status").toBe("Finished"),
			});
		} finally {
			expect(requestListeners(page)).toBe(listeners);
			await expect(page.locator("body")).toHaveText("closed");
		}
	});
});

test("an unavailable feed skips verification", ({ mint, page }) =>
	mint({
		setup: () => page.setContent('<body data-updates="">'),
		exercise: () => {
			throw new Error("offline");
		},
		verify: () => {
			throw new Error("unexpected verification");
		},
	}));

test("a hard timeout interrupts the attempt", ({ mint }, info) =>
	mint({
		setup: () => "feed",
		exercise: () => {
			info.setTimeout(info.duration + 300);
			return new Promise(() => {});
		},
		verify: () => {
			throw new Error("unexpected verification");
		},
	}));
