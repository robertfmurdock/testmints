import { readFile } from "node:fs/promises";
import { type Download, expect, type Page, test } from "@playwright/test";

test("when storage is denied, the map maker sees a warning before exporting the same map as XML", async ({
	page,
}) => {
	await openEditorWithoutStorage(page);
	const mapName = "Cape of Lost Saves #7";
	await page.getByLabel("Map name").fill(mapName);
	await page.getByRole("button", { name: "Create map" }).click();

	const warning = page.getByRole("alert");
	await expect(warning).toHaveText("Save failed. Export a copy.");
	await expect(warning).toBeVisible();

	const [download] = await Promise.all([
		page.waitForEvent("download"),
		page.getByRole("link", { name: "Export XML" }).click(),
	]);
	expect(await readMapName(page, download)).toBe(mapName);
});

async function readMapName(page: Page, download: Download) {
	const xml = await readFile(await download.path(), "utf8");
	return page.evaluate((contents) => {
		const map = new DOMParser().parseFromString(contents, "application/xml");
		return map.querySelector("map:root")?.getAttribute("name");
	}, xml);
}

async function openEditorWithoutStorage(page: Page) {
	// A data URL has an opaque origin. Chromium denies access to localStorage.
	const editor = `
		<label>Map name <input></label>
		<button>Create map</button>
		<p role="alert"></p>
		<a download="map.xml">Export XML</a>
		<script>
			document.querySelector("button").onclick = () => {
				const name = document.querySelector("input").value;
				try {
					localStorage.setItem("map", name);
				} catch (error) {
					if (error.name !== "SecurityError") throw error;
					document.querySelector("p").textContent = "Save failed. Export a copy.";
				}
				const map = document.implementation.createDocument(null, "map");
				map.documentElement.setAttribute("name", name);
				const xml = new XMLSerializer().serializeToString(map);
				document.querySelector("a").href = "data:application/xml," + encodeURIComponent(xml);
			};
		</script>`;
	await page.goto(`data:text/html,${encodeURIComponent(editor)}`);
}
