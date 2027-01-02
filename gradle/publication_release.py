"""Read immutable GitHub releases and verify the signed Maven baseline."""
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from zipfile import ZipFile

from publication_inventory import digest, fetch_baseline, inventory, require

COLUMNS = "coordinate\tversion\taction\treason\tbuild\tproject\tpublication"


def assignments(directory):
    plan = (directory / "release.record").read_text().split("\n\n")[0]
    _, version, columns, *rows = plan.splitlines()
    require(columns == COLUMNS, columns)
    return version, [line.split("\t") for line in rows]


def restore(archive, approval, version, directory):
    require(digest(archive.read_bytes()) == approval, "Archive does not match approval")
    with ZipFile(archive) as source:
        for name in ("release.record", "staged.sha256"):
            (directory / name).write_bytes(source.read(name))
    inventory(directory / "release.record")
    require(assignments(directory)[0] == version, "Wrong approved version")


def output(*args):
    return subprocess.check_output(args, text=True).strip()


def latest():
    return output("gh", "api", f"repos/{os.environ['GITHUB_REPOSITORY']}/releases/latest", "--jq", ".tag_name")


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


def baseline(directory, previous):
    require(latest() == previous, "Refresh tags and review the previous version")
    commit = release_sha(previous)
    directory.mkdir(parents=True, exist_ok=True)
    require(not any(directory.iterdir()), "Use an empty publication baseline")
    approval = download(directory, previous, "publications.zip")
    restore(directory / "publications.zip", approval, previous, directory)
    comparison, = {line.split("\t")[1] for line in (directory / "release.record").read_text().splitlines()
                   if line.startswith("publication-fingerprints-v1\t")}
    require(re.fullmatch(r"\d+\.\d+\.\d+", comparison), comparison)
    fetch_baseline(directory, keyring(directory))
    with open(os.environ["GITHUB_ENV"], "a") as env:
        print(f"COMPARISON_VERSION={comparison}", file=env)
        print(f"ORG_GRADLE_PROJECT_publicationPreviousTag={previous}", file=env)
        print(f"ORG_GRADLE_PROJECT_publicationPreviousCommit={commit}", file=env)
        print(f"ORG_GRADLE_PROJECT_publicationBaseline={directory}", file=env)


if __name__ == "__main__":
    action, version, *args = sys.argv[1:]
    require(re.fullmatch(r"\d+\.\d+\.\d+", version), version)
    if action == "baseline":
        baseline(Path(args[0]), version)
    elif action == "preflight":
        require(latest() == version, "Release baseline changed during staging")
        require(output("git", "ls-remote", "origin", "refs/heads/master").split()[0]
                == output("git", "rev-parse", "HEAD") == os.environ["GITHUB_SHA"],
                "Master advanced during staging")
    elif action in ("download", "verify"):
        folder = Path(args[0])
        approval = download(folder, version, "publications.zip")
        if action == "verify":
            restore(folder / "publications.zip", approval, version, folder)
            files = fetch_baseline(folder, keyring(folder))
            print(f"Verified {len(files)} signed Central payloads and corresponding Portal publications")
        else:
            (folder / "approval").write_text(approval)
    else:
        raise ValueError(action)
