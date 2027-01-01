"""Walk fixed-version edges in the staged repository, starting at a plugin marker."""
import json
from tempfile import TemporaryDirectory
from unittest.mock import patch
from pathlib import Path
from xml.etree import ElementTree

import publication_inventory


def pom_edges(path):
    pom = ElementTree.parse(path)
    for section in (".", "./{*}dependencyManagement"):
        for dep in pom.findall(section + "/{*}dependencies/{*}dependency"):
            coordinate = tuple(dep.findtext("{*}" + key) for key in ("groupId", "artifactId", "version"))
            yield coordinate, section == "." or dep.findtext("{*}scope") == "import"


def module_edges(path, name="runtimeElements"):
    for variant in json.loads(path.read_text())["variants"]:
        if variant["name"] != name:
            continue
        for key in ("dependencies", "dependencyConstraints"):
            for dep in variant.get(key, []):
                version = dep.get("version", {})
                coordinate = dep["group"], dep["module"], version.get("requires") or version.get("strictly")
                yield coordinate, key == "dependencies"


def discover(repository, marker, use_module):
    pending = [marker]
    visited = set()
    constraints = set()
    while pending:
        coordinate = pending.pop()
        if coordinate in visited:
            continue
        visited.add(coordinate)
        group, name, version = coordinate
        if not version:
            continue
        directory = repository / group.replace(".", "/") / name / version
        module = directory / f"{name}-{version}.module"
        pom = directory / f"{name}-{version}.pom"
        # Marker publications only have a POM. Verify each implementation format independently.
        if use_module and coordinate != marker:
            if not module.exists():
                continue
            edges = module_edges(module)
        elif pom.exists():
            edges = pom_edges(pom)
        else:
            continue
        # A constraint declares a version without bringing in that module's dependencies.
        for target, follow in edges:
            if follow:
                pending.append(target)
            else:
                constraints.add(target)
    return visited, constraints


def verify_plugin_constraints(plugin, release, expected_versions):
    marker = plugin, plugin + ".gradle.plugin", release
    for use_module in (False, True):
        source = "Gradle metadata" if use_module else "POM"
        dependencies, constraints = discover(Path("repository"), marker, use_module)
        for artifact, expected in expected_versions.items():
            module = ("com.zegreatrob.testmints", artifact)
            versions = {v for g, a, v in constraints if (g, a) == module}
            if versions != {expected}:
                raise AssertionError(f"{source} from {marker} expected {artifact} constraint {expected}, found {versions}")
            if any((g, a) == module for g, a, _ in dependencies):
                raise AssertionError(f"{source} from {marker} declares a dependency on {artifact}")


for release, logs in (("1.4", "1.3"), ("1.6", "1.3.1")):
    verify_plugin_constraints("com.zegreatrob.testmints.logs.mint-logs", release, {"mint-logs": logs})

for release, processor in (("1.4", "1.3"), ("1.6", "1.5")):
    verify_plugin_constraints("com.zegreatrob.testmints.action-mint", release, {
        "action": "1.0", "action-async": "1.1", "action-annotation": "1.2", "action-processor": processor,
    })


def verify_bom_retains_independent_plugin_versions():
    directory = Path("repository/com/zegreatrob/testmints/testmints-bom/1.7")
    module = directory / "testmints-bom-1.7.module"
    expected = {
        ("com.zegreatrob.testmints", "action-mint-plugin", "1.6"),
        ("com.zegreatrob.testmints", "mint-logs-plugin", "1.4"),
    }
    for source, edges in (
        ("POM", pom_edges(directory / "testmints-bom-1.7.pom")),
        ("apiElements", module_edges(module, "apiElements")),
        ("runtimeElements", module_edges(module, "runtimeElements")),
    ):
        plugins = {coordinate for coordinate, direct in edges
                   if not direct and coordinate[1].endswith("-plugin")}
        if plugins != expected:
            raise AssertionError(f"BOM 1.7 {source} expected {expected}, found {plugins}")


verify_bom_retains_independent_plugin_versions()


def verify_portal_marker_targets_the_same_implementation_as_central():
    plugin = "com.zegreatrob.testmints.action-mint"
    marker = plugin + ".gradle.plugin"
    path = f"com/zegreatrob/testmints/action-mint/{marker}/1.6/{marker}-1.6.pom"
    signed = (Path("repository") / path).read_bytes()
    sha = publication_inventory.digest(signed)

    # The Portal emits a minimal marker without publisher metadata.
    def portal(version):
        return f"""<project xmlns="http://maven.apache.org/POM/4.0.0">
          <modelVersion>4.0.0</modelVersion>
          <groupId>{plugin}</groupId><artifactId>{marker}</artifactId>
          <version>1.6</version><packaging>pom</packaging>
          <dependencies><dependency>
            <groupId>com.zegreatrob.testmints</groupId>
            <artifactId>action-mint-plugin</artifactId><version>{version}</version>
          </dependency></dependencies>
        </project>"""

    # The file fixture publishes unsigned. Supply the verified Central result
    # and let the baseline reader decide how to check the Portal copy.
    with TemporaryDirectory() as temp:
        baseline = Path(temp)
        central = baseline / "repository" / path
        remote = baseline / "portal" / path
        central.parent.mkdir(parents=True)
        central.write_bytes(signed)
        remote.parent.mkdir(parents=True)
        with patch.object(publication_inventory, "inventory", return_value={path: ("retain", True, sha)}), \
                patch.object(publication_inventory, "signed_file", return_value=sha):
            remote.write_text(portal("1.6"))
            publication_inventory.verify_baseline(baseline, None)
            remote.write_text(portal("1.4"))
            try:
                publication_inventory.verify_baseline(baseline, None)
            except ValueError as error:
                if "Unexpected Portal marker" not in str(error):
                    raise
            else:
                raise AssertionError("Accepted an older implementation behind the 1.6 marker")


verify_portal_marker_targets_the_same_implementation_as_central()
