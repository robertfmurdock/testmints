import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

function biomeVersion() {
	const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
	return lock.packages["node_modules/@biomejs/biome"].version;
}

function npm(...args) {
	execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
		stdio: "inherit",
	});
}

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
npm("update", "--package-lock-only", "--ignore-scripts");

if (biomeVersion() !== previousBiome) {
	npm("ci", "--ignore-scripts");
	npm("exec", "--", "biome", "migrate", "--write");
	npm("exec", "--", "biome", "format", "--write", ".");
}
