import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { delimiter, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { expect, test } from "vitest";
import type { ResourceScope } from "../src/index.js";
import { mint } from "../src/vitest.js";
import { captureOutcome, failureOf } from "./capture-outcome.js";
import { temporaryDirectory } from "./temporary-directory.js";

const run = promisify(execFile);
const script = fileURLToPath(
	new URL("../scripts/verify-release-asset.mjs", import.meta.url),
);
const version = "12.9.4";
const name = `continuous-excellence-testmints-js-${version}.tgz`;
const releaseCommit = "a".repeat(40);
const nextCommit = "b".repeat(40);
const releasedBytes = Buffer.from([0x1f, 0x8b, 0x00, 0xff]);
const assetSha256 = createHash("sha256").update(releasedBytes).digest("hex");

type Release = {
	fetchedCommit: string;
	checkedOutCommit: string;
	recoveryCommit: string;
	onMaster: boolean;
	draft: boolean;
	prerelease: boolean;
	immutable: boolean;
	previousApproval: boolean;
	localBytes: Buffer | string;
	remoteBytes: Buffer | string;
	source: "local" | "github";
};

async function fixture(scope: ResourceScope, changes: Partial<Release> = {}) {
	const checkout = await temporaryDirectory(scope, "release evidence");
	const release: Release = {
		fetchedCommit: releaseCommit,
		checkedOutCommit: releaseCommit,
		recoveryCommit: releaseCommit,
		onMaster: true,
		draft: false,
		prerelease: false,
		immutable: true,
		previousApproval: false,
		localBytes: releasedBytes,
		remoteBytes: releasedBytes,
		source: "local",
		...changes,
	};
	const candidate = join(checkout, name);
	const publishedAsset = join(checkout, "published.tgz");
	const approval = join(checkout, "approval");
	const metadata = JSON.stringify({
		tagName: version,
		isDraft: release.draft,
		isPrerelease: release.prerelease,
		isImmutable: release.immutable,
		assets: [{ name, state: "uploaded", digest: `sha256:${assetSha256}` }],
	});
	if (release.previousApproval) {
		await mkdir(approval);
		await writeFile(join(approval, "approved.tgz"), releasedBytes);
		await writeFile(join(approval, "approved.sha256"), `${assetSha256}\n`);
	}
	await Promise.all([
		writeFile(candidate, release.localBytes),
		writeFile(publishedAsset, release.remoteBytes),
		writeFile(
			join(checkout, "git"),
			`#!/bin/sh
case "$*" in
  "fetch --no-tags origin refs/tags/$RELEASE_VERSION") echo "$MOCK_FETCHED_COMMIT" > mock-fetch-head ;;
  "rev-parse FETCH_HEAD^{commit}") cat mock-fetch-head ;;
  "rev-parse --verify refs/tags/$RELEASE_VERSION^{commit}") echo "$MOCK_LOCAL_TAG" ;;
  "rev-parse HEAD") echo "$MOCK_HEAD" ;;
  "merge-base --is-ancestor $MOCK_LOCAL_TAG origin/master") [ "$MOCK_ON_MASTER" = true ] ;;
  *) exit 1 ;;
esac
`,
			{ mode: 0o755 },
		),
		writeFile(
			join(checkout, "gh"),
			`#!/bin/sh
case "$1 $2 $3" in
  "release view $RELEASE_VERSION") echo "$MOCK_RELEASE" ;;
  "release download $RELEASE_VERSION") cp "$MOCK_ASSET" "$7/$5" ;;
  *) exit 1 ;;
esac
`,
			{ mode: 0o755 },
		),
	]);
	return {
		approval,
		args: [
			script,
			approval,
			...(release.source === "local" ? [candidate] : []),
		],
		options: {
			cwd: checkout,
			env: {
				...process.env,
				PATH: [checkout, process.env.PATH].join(delimiter),
				RELEASE_VERSION: version,
				RELEASE_SHA: release.recoveryCommit,
				MOCK_FETCHED_COMMIT: release.fetchedCommit,
				MOCK_LOCAL_TAG: releaseCommit,
				MOCK_HEAD: release.checkedOutCommit,
				MOCK_ON_MASTER: String(release.onMaster),
				MOCK_RELEASE: metadata,
				MOCK_ASSET: publishedAsset,
			},
		},
	};
}

test(
	"the tested checkout and published asset produce one approved copy",
	mint({
		setup: ({ scope }) => fixture(scope),
		exercise: ({ args, options }) => run(process.execPath, args, options),
		verify: async (_, { approval }) => {
			expect(await readFile(join(approval, "approved.tgz"))).toEqual(
				releasedBytes,
			);
			expect(await readFile(join(approval, "approved.sha256"), "utf8")).toBe(
				`${assetSha256}\n`,
			);
		},
	}),
);

test(
	"recovery downloads the release asset when the checkout has moved ahead",
	mint({
		setup: ({ scope }) =>
			fixture(scope, {
				source: "github",
				checkedOutCommit: nextCommit,
				localBytes: "rebuilt later",
			}),
		exercise: ({ args, options }) => run(process.execPath, args, options),
		verify: async (_, { approval }) => {
			expect(await readFile(join(approval, "approved.tgz"))).toEqual(
				releasedBytes,
			);
		},
	}),
);

const rejected: [string, Partial<Release>, string][] = [
	[
		"a fetched tag that moved stops recovery",
		{ source: "github", fetchedCommit: nextCommit },
		"differs from the local release tag",
	],
	[
		"matching Git tags that differ from the approved commit stop recovery",
		{ source: "github", recoveryCommit: nextCommit },
		"differs from the recovery commit",
	],
	[
		"a fresh checkout at a different commit cannot approve its tarball",
		{ checkedOutCommit: nextCommit },
		"does not match the checkout",
	],
	[
		"a release tag outside master cannot approve a recovery tarball",
		{ source: "github", onMaster: false },
		"is not on origin/master",
	],
	[
		"a fresh local tarball that changed clears the previous approval",
		{ localBytes: "stale build", previousApproval: true },
		"Candidate differs from GitHub release",
	],
	[
		"a published prerelease cannot approve a fresh tarball",
		{ prerelease: true },
		"Missing published npm asset",
	],
	[
		"a draft cannot approve a fresh tarball",
		{ draft: true },
		"Missing published npm asset",
	],
	[
		"a mutable published release cannot approve a recovery tarball",
		{ immutable: false, source: "github" },
		"Missing published npm asset",
	],
	[
		"a downloaded tarball that differs from the GitHub digest stops recovery",
		{ source: "github", remoteBytes: "substituted bytes" },
		"Candidate differs from GitHub release",
	],
];

for (const [name, scenario, message] of rejected) {
	test(
		name,
		mint({
			setup: ({ scope }) => fixture(scope, scenario),
			exercise: ({ args, options }) =>
				captureOutcome(() => run(process.execPath, args, options)),
			verify: async (result, { approval }) => {
				expect(failureOf(result)).toMatchObject({
					stderr: expect.stringContaining(message),
				});
				for (const receipt of ["approved.sha256", "approved.tgz"]) {
					await expect(readFile(join(approval, receipt))).rejects.toMatchObject(
						{
							code: "ENOENT",
						},
					);
				}
			},
		}),
	);
}
