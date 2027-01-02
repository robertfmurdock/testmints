"""External writes for the approved release. Called once per durable transition."""
import base64
import json
import os
import re
import subprocess
import sys
import time
import uuid
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.error import HTTPError
from urllib.request import urlopen
from zipfile import ZipFile

from publication_inventory import inventory, is_marker, require, verify_marker
from publication_release import assignments, release_sha, restore

DEFERRED = "Awaiting first submission"
CLEARED = "Tools Portal retry cleared"


def history(version, sha):
    path = f"repos/{os.environ['GITHUB_REPOSITORY']}/commits/{sha}/statuses?per_page=100"
    pages = json.loads(subprocess.check_output(["gh", "api", "--paginate", "--slurp", path]))
    require(isinstance(pages, list) and pages, "Incomplete commit status history")
    prefix = f"distribution/{version}/"
    states = {}
    for page in pages:
        require(isinstance(page, list), "Invalid status page")
        for row in page:
            context = row["context"]
            if not context.startswith(prefix):
                continue
            name = context[len(prefix):]
            state = row["state"]
            require(state in ("pending", "success", "failure", "error"), "Unknown commit status")
            if state in ("failure", "error"):
                state = "FAILED"
            elif state == "pending":
                if row.get("description") == DEFERRED:
                    state = "DEFERRED"
                elif name.startswith("Portal/") and row.get("description") == CLEARED:
                    state = "CLEARED"
            # The REST API returns newest first, including across page boundaries.
            states.setdefault(name, state.upper())
    return states


def record(version, sha, name, state):
    path = f"repos/{os.environ['GITHUB_REPOSITORY']}/statuses/{sha}"
    fields = ["-f", f"context=distribution/{version}/{name}"]
    if state in ("DEFERRED", "CLEARED"):
        fields.extend(["-f", "description=" + (CLEARED if state == "CLEARED" else DEFERRED)])
        state = "PENDING"
    subprocess.run(["gh", "api", path, "--silent", *fields, "-f", f"state={state.lower()}"], check=True)


def central(directory):
    auth = base64.b64encode(f"{os.environ['SONATYPE_USERNAME']}:{os.environ['SONATYPE_PASSWORD']}".encode()).decode()

    def post(path, *args):
        return subprocess.check_output(["curl", "-q", "-fsS", "--max-time", "300", "-X", "POST", "-H", "@-",
                                        *args, "https://central.sonatype.com/api/v1/publisher/" + path],
                                       input=f"Authorization: Bearer {auth}\n".encode())

    deployment = uuid.UUID(post("upload?publishingType=AUTOMATIC", "-F", f"bundle=@{directory / 'central.zip'}").decode().strip())
    print("Inspect Central deployment", deployment, flush=True)
    for _ in range(90):
        status = json.loads(post(f"status?id={deployment}"))
        require(status["deploymentId"] == str(deployment), status)
        if status["deploymentState"] == "PUBLISHED":
            return
        require(status["deploymentState"] in ("PENDING", "VALIDATING", "PUBLISHING"), status)
        time.sleep(10)
    raise TimeoutError(f"Inspect deployment {deployment} and propagation before retry")


def portal(directory, version, plugin, action):
    archive = directory / "publications.zip"
    approval = os.environ["PUBLICATION_APPROVAL"]
    restore(archive, approval, version, directory)
    _, rows = assignments(directory)
    marker = f"{plugin}:{plugin}.gradle.plugin"
    project, = [row[5] for row in rows if row[0] == marker and row[1:3] == [version, "advance"]]
    implementation, = [row[0] for row in rows if row[4:] == [":plugins", project, "pluginMaven"]
                       and row[1:3] == [version, "advance"]]
    require(implementation == "com.zegreatrob.testmints" + project, implementation)
    with TemporaryDirectory(dir=directory) as temp, ZipFile(archive) as source:
        root = Path(temp)
        for path, (change, plugin_file, _) in inventory(directory / "release.record").items():
            group, artifact, _, _ = path.rsplit("/", 3)
            if not plugin_file or change != "advance" or group.replace("/", ".") + ":" + artifact not in (marker, implementation):
                continue
            for file in ([path] if is_marker(path) else [path, path + ".asc"]):
                local = root / file
                local.parent.mkdir(parents=True, exist_ok=True)
                local.write_bytes(source.read("repository/" + file))
                if action == "portal":
                    continue
                try:
                    with urlopen("https://plugins.gradle.org/m2/" + file, timeout=60) as response:
                        require(action == "present" and response.status == 200, f"Already visible: {file}")
                        remote = response.read()
                except HTTPError as error:
                    if error.code == 404 and action == "absent":
                        continue
                    raise
                if is_marker(file):
                    (root / "remote.pom").write_bytes(remote)
                    verify_marker(local, root / "remote.pom")
                else:
                    require(remote == local.read_bytes(), f"Conflicting Portal bytes: {file}")
        if action == "portal":
            subprocess.run(["./gradlew", "-p", "plugins", "--no-configuration-cache", f"-Pversion={version}",
                            f"-PapprovedPluginRepository={root}", f"-PapprovedPluginId={plugin}",
                            f"{project}:submitApprovedPlugin"], check=True)


if __name__ == "__main__":
    folder, command, *arguments = sys.argv[1:]
    location = Path(folder)
    release = os.environ["RELEASE_VERSION"]
    require(re.fullmatch(r"\d+\.\d+\.\d+", release), release)
    if command == "history":
        sha = release_sha(release)
        states = history(release, sha)
        (location / "commit").write_text(sha)
        (location / "history").write_text("".join(f"{name}\t{state}\n" for name, state in states.items()))
    elif command == "npm-check":
        sha = release_sha(release)
        completed = history(release, sha).get("npm") == "SUCCESS"
        if os.environ.get("NPM_RETRY_TARGET"):
            require(not completed, "npm delivery already completed")
            require(os.environ["GITHUB_RUN_ATTEMPT"] == "1", "Authorize a retry in a new dispatch")
        with open(os.environ["GITHUB_ENV"], "a") as env:
            print(f"RELEASE_SHA={sha}", file=env)
            print(f"NPM_COMPLETED={str(completed).lower()}", file=env)
    elif command == "record":
        record(release, os.environ["RELEASE_SHA"], *arguments)
    elif command == "central":
        central(location)
    elif command in ("portal", "present", "absent"):
        portal(location, release, arguments[0], command)
    else:
        raise ValueError(command)
