import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isDeepStrictEqual, promisify } from "node:util";
import { packageContents } from "./package-contents.mjs";

const exec = promisify(execFile);
const registry = "https://registry.npmjs.org";
const stableVersion = /^\d+\.\d+\.\d+$/;

async function latestVersion(packageName) {
	const response = await fetch(
		`${registry}/${encodeURIComponent(packageName)}`,
		{
			signal: AbortSignal.timeout(30_000),
		},
	);

	if (!response.ok) {
		throw new Error(`npm registry lookup failed with HTTP ${response.status}`);
	}
	const metadata = await response.json();
	const version = metadata["dist-tags"]?.latest;
	if (
		!stableVersion.test(version) ||
		!Object.hasOwn(metadata.versions, version)
	) {
		throw new Error(`npm latest points to an unknown version: ${version}`);
	}
	return { latest: version, versions: metadata.versions };
}

async function publishedContents(packageName, version) {
	const directory = await mkdtemp(join(tmpdir(), "testmints-baseline-"));
	try {
		const { stdout } = await exec("npm", [
			"pack",
			`${packageName}@${version}`,
			"--json",
			"--ignore-scripts",
			"--prefer-online",
			`--registry=${registry}`,
			"--pack-destination",
			directory,
		]);
		const [baseline] = JSON.parse(stdout);
		return await packageContents(join(directory, baseline.filename), version);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
}

async function shouldPublish(packageName, candidate) {
	const version = process.env.RELEASE_VERSION;
	if (!stableVersion.test(version))
		throw new Error("Expected stable RELEASE_VERSION");
	const current = await packageContents(candidate, version);
	const { latest, versions } = await latestVersion(packageName);
	const exists = Object.hasOwn(versions, version);
	const baseline = exists ? version : latest;
	console.error(`Comparing with ${packageName}@${baseline}`);
	const previous = await publishedContents(packageName, baseline);
	const paths = new Set([...current.keys(), ...previous.keys()]);
	const changed = [...paths]
		.sort()
		.filter(
			(path) => !isDeepStrictEqual(current.get(path), previous.get(path)),
		);
	for (const path of changed) {
		console.error(`Changed package path: ${JSON.stringify(path)}`);
	}
	if (exists && changed.length)
		throw new Error(`Conflicting npm version ${version}`);
	if (version.localeCompare(latest, "en", { numeric: true }) < 0)
		throw new Error("Refusing to roll back npm latest");
	if (exists && latest !== version)
		throw new Error("Published version exists but latest is behind");
	if (changed.length === 0) {
		console.error("Package contents match. Skipping the release.");
	}
	return changed.length > 0;
}

const [packageName, candidate] = process.argv.slice(2);
if (process.argv.length !== 4) {
	throw new Error(
		"Usage: node scripts/compare-release.mjs <package> <tarball>",
	);
}
console.log(`publish=${await shouldPublish(packageName, candidate)}`);
