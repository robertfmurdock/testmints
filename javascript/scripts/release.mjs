import { execFile, execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { isDeepStrictEqual, promisify } from "node:util";
import { packageContents, packageName } from "./package-contents.mjs";

const exec = promisify(execFile);
const registry = "https://registry.npmjs.org";
const stableVersion = /^\d+\.\d+\.\d+$/;

async function registryState() {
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

async function publishedContents(version) {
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

async function differsFrom(current, baseline) {
	console.error(`Comparing with ${packageName}@${baseline}`);
	const previous = await publishedContents(baseline);
	const paths = new Set([...current.keys(), ...previous.keys()]);
	const changed = [...paths]
		.sort()
		.filter(
			(path) => !isDeepStrictEqual(current.get(path), previous.get(path)),
		);
	for (const path of changed) {
		console.error(`Changed package path: ${JSON.stringify(path)}`);
	}
	return changed.length > 0;
}

async function verifyPublished(current, version) {
	if (await differsFrom(current, version))
		throw new Error(`Conflicting npm version ${version}`);
	console.error(`Verified ${packageName}@${version} on npm.`);
}

async function shouldPublish(current, version) {
	const { latest, versions } = await registryState();
	if (version.localeCompare(latest, "en", { numeric: true }) < 0)
		throw new Error("Refusing to roll back npm latest");
	if (Object.hasOwn(versions, version)) {
		if (latest !== version)
			throw new Error("Published version exists but latest is behind");
		await verifyPublished(current, version);
		return false;
	}
	return differsFrom(current, latest);
}

async function publish(candidate, current, version) {
	execFileSync(
		"npm",
		[
			"publish",
			candidate,
			"--access",
			"public",
			"--provenance",
			"--ignore-scripts",
			`--registry=${registry}`,
		],
		{ stdio: "inherit" },
	);
	// Registry replicas may lag an accepted upload. Retry reads only.
	for (let attempt = 0; attempt < 30; attempt++) {
		if (attempt > 0) await delay(5000);
		const state = await registryState().catch((error) => {
			console.error(error.message);
		});
		if (state?.latest === version) return verifyPublished(current, version);
	}
	throw new Error(`npm latest did not reach ${version}`);
}

const [candidate, flag] = process.argv.slice(2);
if (
	!candidate ||
	process.argv.length > 4 ||
	(flag !== undefined && flag !== "--publish")
)
	throw new Error("Usage: node scripts/release.mjs <tarball> [--publish]");
const version = process.env.RELEASE_VERSION;
if (!stableVersion.test(version))
	throw new Error("Expected stable RELEASE_VERSION");
const current = await packageContents(candidate, version);
const changed = await shouldPublish(current, version);
console.log(`publish=${changed}`);
if (changed && flag === "--publish") await publish(candidate, current, version);
