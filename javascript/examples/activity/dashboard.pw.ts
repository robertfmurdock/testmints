import { once } from "node:events";
import { createServer, type ServerResponse } from "node:http";
import { expect } from "@playwright/test";
import { readBoard, test } from "./fixture.js";

for (const mode of ["quiet", "active", "active with a missing sample"]) {
	test.describe(mode, () => {
		test.use({
			readUpdates: async ({ page }, use) => {
				await use(async (_, phase, edge) => {
					if (
						mode === "active with a missing sample" &&
						phase === "verify" &&
						edge === "before"
					)
						throw new Error("Counter unavailable");
					return readBoard(page);
				});
			},
		});

		test("finished builds stay visible through two polls", async ({
			page,
			mint,
		}) => {
			let hold!: (response: ServerResponse) => void;
			const pending = new Promise<ServerResponse>((resolve) => {
				hold = resolve;
			});
			const server = createServer((request, response) => {
				if (request.url === "/finish") return hold(response);
				if (request.url === "/poll") return response.end("Finished");
				response.setHeader("Content-Type", "text/html");
				response.end(`<link rel="icon" href="data:,"><body data-updates="0"><main>Building</main>
					<button>Finish</button><script>
					const board = document.querySelector("main");
					function render(text) {
						board.textContent = text;
						document.body.dataset.updates++;
					}
					document.querySelector("button").onclick = () => {
						render("Finished");
						window.done = fetch("/finish").then(async () => {
							for (let i = 0; i < 2; i++) {
								const text = await (await fetch("/poll")).text();
								if (${mode !== "quiet"} || board.textContent !== text) render(text);
							}
						});
					};
					</script>`);
			});
			server.listen(0, "127.0.0.1");
			await once(server, "listening");
			try {
				const address = server.address();
				if (!address || typeof address === "string")
					throw new Error("Missing port");
				await page.goto(`http://127.0.0.1:${address.port}`);
				await mint({
					setup: () => page.getByRole("button", { name: "Finish" }),
					exercise: async (button) => {
						await Promise.all([
							page.waitForRequest((request) =>
								request.url().endsWith("/finish"),
							),
							button.click(),
						]);
						return pending;
					},
					verify: async (response) => {
						response.end();
						await page.evaluate("window.done");
						await expect(page.getByRole("main")).toHaveText("Finished");
					},
					teardown: () => page.evaluate('render("")'),
				});
			} finally {
				server.close();
				server.closeAllConnections();
			}
		});
	});
}
