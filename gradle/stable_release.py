"""Plan and distribute in one checked build. Recover from the immutable GitHub release."""
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from publication_inventory import digest, fetch_baseline, require
from publication_release import prepare, restore
from registry import history, record


def output(*args):
    return subprocess.check_output(args, text=True).strip()


def latest():
    version = output("gh", "api", f"repos/{os.environ['GITHUB_REPOSITORY']}/releases/latest", "--jq", ".tag_name")
    require(version == output("./gradlew", "previousVersion", "-q"), "Refresh tags and review the previous version")
    return version


def release_sha(version):
    sha = output("git", "rev-parse", "--verify", f"refs/tags/{version}^{{commit}}")
    require(re.fullmatch("[0-9a-f]{40}", sha), "Invalid release commit")
    return sha


def download(directory, version, filename):
    release = json.loads(output("gh", "api", f"repos/{os.environ['GITHUB_REPOSITORY']}/releases/tags/{version}"))
    require(release["tag_name"] == version and release["immutable"] and not release["draft"]
            and not release["prerelease"] and release["published_at"], f"Expected immutable stable release {version}")
    asset, = [item for item in release["assets"] if item["name"] == filename]
    subprocess.run(["gh", "release", "download", version, "--pattern", filename, "--dir", directory], check=True)
    approval = digest((directory / filename).read_bytes())
    require(asset["digest"] == "sha256:" + approval, f"Wrong release asset {filename}")
    return approval


def keyring(directory):
    target = directory / "release.gpg"
    subprocess.run(["gpg", "--dearmor", "--output", target, "gradle/publication-key.asc"], check=True)
    return target


def publish(version):
    previous = latest()
    with TemporaryDirectory() as workspace:
        baseline = Path(workspace)
        previous_commit = release_sha(previous)
        approval = download(baseline, previous, "publications.zip")
        restore(baseline / "publications.zip", approval, previous, baseline)
        comparison_args = [
            f"-PpublicationPreviousTag={previous}",
            f"-PpublicationPreviousCommit={previous_commit}",
        ]
        approval = prepare(previous, version, baseline, keyring(baseline), comparison_args)
        require(latest() == previous, "Release baseline changed during staging")
        require(output("git", "ls-remote", "origin", "refs/heads/master").split()[0] == output("git", "rev-parse", "HEAD"),
                "Master advanced during staging")
        # Tools launches npm by name. Start Gradle with the workflow's pinned npm on PATH.
        result = subprocess.run(["./gradlew", "release", f"-Pversion={version}", "--no-configuration-cache", "--no-daemon",
                                 f"-PpublicationBaseline={baseline}", *comparison_args],
                                env={**os.environ, "PUBLICATION_APPROVAL": approval, "TESTMINTS_NPM_DELIVERY": "fresh"})
    return approval, result


def stable(directory, version, action):
    require(re.fullmatch(r"\d+\.\d+\.\d+", version), version)
    if action == "npm":
        sha = release_sha(version)
        completed = history(version, sha).get("npm") == "SUCCESS"
        require(not (completed and os.environ.get("NPM_RETRY_TARGET")), "npm delivery already completed")
        result = subprocess.run(["./gradlew", ":javascript:distributeNpm", f"-Pversion={version}",
                                 "--no-configuration-cache", "--no-daemon"],
                                env={**os.environ, "TESTMINTS_NPM_DELIVERY": "recover", "RELEASE_SHA": sha})
        # An intentional skip has no exact npm version for a later verification to find.
        if not completed:
            record(version, sha, "npm", "SUCCESS" if result.returncode == 0 else "FAILURE")
        result.check_returncode()
        return

    if action == "release":
        expected, result = publish(version)
    approval = download(directory, version, "publications.zip")
    restore(directory / "publications.zip", approval, version, directory)
    if action == "verify":
        files = fetch_baseline(directory, keyring(directory))
        print(f"Verified {len(files)} signed Central payloads and corresponding Portal publications")
        return

    sha = release_sha(version)
    if action == "release":
        require(approval == expected and sha == output("git", "rev-parse", "HEAD"), "Published release changed")
        record(version, sha, "npm", "SUCCESS" if result.returncode == 0 else "FAILURE")

    states = history(version, sha)
    (directory / "history").write_text("".join(f"{name}\t{state}\n" for name, state in states.items()))
    paused = output("./gradlew", ":publicationPaused", "-q")
    require(paused in ("true", "false"), paused)
    subprocess.run(["./gradlew", "-p", "convention-plugins", "prepareDelivery"], check=True)
    subprocess.run(["java", "-cp", "convention-plugins/build/delivery/*",
                    "com.zegreatrob.testmints.plugins.DeliveryKt", directory, version, approval, action,
                    os.environ.get("PLUGIN_ID", ""), paused], check=True,
                   env={**os.environ, "PUBLICATION_APPROVAL": approval, "RELEASE_SHA": sha})
    if action == "release":
        result.check_returncode()


if __name__ == "__main__":
    with TemporaryDirectory() as workspace:
        stable(Path(workspace), os.environ["RELEASE_VERSION"], sys.argv[1])
