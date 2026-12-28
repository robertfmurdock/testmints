import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

function biomeVersion() {
	const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
	return lock.packages["node_modules/@biomejs/biome"].version;
}

function npm(...args) {
	execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
		stdio: "inherit",
	});
}

function latestStable(current, versions) {
	const stable = /^\d+\.\d+\.\d+$/;
	if (!stable.test(current))
		throw new Error(`Expected an exact version, got ${current}`);
	const major = current.split(".")[0];
	const candidates = versions.filter(
		(version) => stable.test(version) && version.startsWith(`${major}.`),
	);
	if (!candidates.length)
		throw new Error(`No stable releases found for ${major}.x`);
	return [current, ...candidates]
		.sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
		.at(-1);
}

const response = await fetch("https://nodejs.org/dist/index.json", {
	signal: AbortSignal.timeout(30_000),
});
if (!response.ok)
	throw new Error(`Node release lookup failed with HTTP ${response.status}`);
const releases = await response.json();
const currentNode = readFileSync(".node-version", "utf8").trim();
const nodeVersion = latestStable(
	currentNode,
	releases.filter(({ lts }) => lts).map(({ version }) => version.slice(1)),
);
const { packageManager } = JSON.parse(readFileSync("package.json", "utf8"));
const npmVersion = latestStable(
	packageManager.replace(/^npm@/, ""),
	JSON.parse(
		execFileSync(process.execPath, [
			process.env.npm_execpath,
			"view",
			"npm",
			"versions",
			"--json",
			"--prefer-online",
		]),
	),
);

const previousBiome = biomeVersion();
npm(
	"exec",
	"--yes",
	"--ignore-scripts",
	"--package=npm-check-updates@23.1.1",
	"--",
	"ncu",
	"--dep",
	"dev",
	"--upgrade",
);
if (packageManager !== `npm@${npmVersion}`) {
	npm("pkg", "set", `packageManager=npm@${npmVersion}`);
}
if (nodeVersion !== currentNode)
	writeFileSync(".node-version", `${nodeVersion}\n`);
npm("update", "--package-lock-only", "--ignore-scripts");

if (biomeVersion() !== previousBiome) {
	npm("ci", "--ignore-scripts");
	npm("exec", "--", "biome", "migrate", "--write");
	npm("exec", "--", "biome", "format", "--write", ".");
}
