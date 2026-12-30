import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { copyFile, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);
const [tarball] = process.argv.slice(2);
const version = process.env.RELEASE_VERSION;

if (tarball === undefined)
	throw new Error("A release tarball path is required.");
if (version === undefined || !/^\d+\.\d+\.\d+$/.test(version)) {
	throw new Error("RELEASE_VERSION must be a stable semantic version.");
}

const { packages } = JSON.parse(await readFile("package-lock.json", "utf8"));

await verifyConsumer("core", [], async (run) => {
	await run(process.execPath, ["consumer.test.mjs"]);
	await assert.rejects(run("node_modules/.bin/testmints", []), {
		code: 2,
		stderr: /testmints inspect/,
	});
});
await verifyConsumer("vitest", ["vitest"], (run) =>
	run("node_modules/.bin/vitest", [
		"run",
		"--config",
		"vitest.config.mjs",
		"consumer.test.mjs",
	]),
);
await verifyConsumer("playwright", ["@playwright/test"], (run) =>
	run("node_modules/.bin/playwright", [
		"test",
		"--config",
		"playwright.config.mjs",
		"consumer.test.mjs",
	]),
);

function lockedVersion(name) {
	return `${name}@${packages[`node_modules/${name}`].version}`;
}

async function verifyConsumer(name, runners, check) {
	const directory = await mkdtemp(resolve(tmpdir(), `testmints-${name}-`));
	const run = (file, args) => exec(file, args, { cwd: directory });
	try {
		await run("npm", [
			"install",
			"--ignore-scripts",
			"--prefer-offline",
			"--no-audit",
			"--no-fund",
			resolve(tarball),
			...["@types/node", ...runners].map(lockedVersion),
		]);
		const installed = JSON.parse(
			await readFile(resolve(directory, "package-lock.json"), "utf8"),
		).packages;
		assert.equal(
			installed["node_modules/@continuous-excellence/testmints-js"]?.version,
			version,
		);
		const paths = Object.keys(installed);
		const installedRunners = ["vitest", "@playwright/test"].filter((runner) =>
			paths.some((path) => path.endsWith(`node_modules/${runner}`)),
		);
		assert.deepEqual(
			installedRunners,
			runners,
			`Unexpected runners in ${name} consumer`,
		);

		await copyFile(
			`scripts/consumers/${name}.mts`,
			resolve(directory, "consumer.test.mts"),
		);
		const sources = ["consumer.test.mts"];
		if (runners.length) {
			const config = `${name}.config.mts`;
			await copyFile(`scripts/consumers/${config}`, resolve(directory, config));
			sources.push(config);
		}
		await run(resolve("node_modules/.bin/tsc"), [
			"--strict",
			"--module",
			"nodenext",
			"--types",
			"node",
			...sources,
		]);
		await check(run);
		if (runners.length) {
			const [recording] = await readdir(resolve(directory, ".testmints"));
			const { stdout } = await run("node_modules/.bin/testmints", [
				"inspect",
				`.testmints/${recording}`,
			]);
			assert.match(stdout, /member lookup.*\[attempt /);
			assert.match(stdout, /verify.*passed/);
		}
		console.log(
			`Verified @continuous-excellence/testmints-js@${version} with ${name}.`,
		);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
}
