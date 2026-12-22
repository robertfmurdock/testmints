"""Walk fixed-version edges in the staged repository, starting at a plugin marker."""
import json
from pathlib import Path
from xml.etree import ElementTree


def pom_edges(path):
    pom = ElementTree.parse(path)
    for section in (".", "./{*}dependencyManagement"):
        for dep in pom.findall(section + "/{*}dependencies/{*}dependency"):
            coordinate = tuple(dep.findtext("{*}" + key) for key in ("groupId", "artifactId", "version"))
            yield coordinate, section == "." or dep.findtext("{*}scope") == "import"


def module_edges(path):
    for variant in json.loads(path.read_text())["variants"]:
        for key in ("dependencies", "dependencyConstraints"):
            for dep in variant.get(key, []):
                version = dep.get("version", {})
                coordinate = dep["group"], dep["module"], version.get("requires") or version.get("strictly")
                yield coordinate, key == "dependencies"


def discover(repository, marker, prefer_module):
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
        if prefer_module and module.exists():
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
    return visited | constraints


plugin = "com.zegreatrob.testmints.action-mint"
for release, processor in (("1.4", "1.3"), ("1.6", "1.5")):
    marker = plugin, plugin + ".gradle.plugin", release
    for prefer_module in (False, True):
        graph = discover(Path("repository"), marker, prefer_module)
        expected_versions = {"action": "1.0", "action-async": "1.1", "action-annotation": "1.2", "action-processor": processor}
        for artifact, expected in expected_versions.items():
            versions = {v for g, a, v in graph if g == "com.zegreatrob.testmints" and a == artifact and v}
            if versions != {expected}:
                source = "Gradle metadata" if prefer_module else "POM"
                raise AssertionError(f"{source} from {marker} expected {artifact} {expected}, found {versions}")
