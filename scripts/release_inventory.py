from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
import tomllib
from pathlib import Path
from typing import Any, cast
from urllib.parse import unquote, urlsplit

REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
RELEASE_ROOT = REPOSITORY_ROOT / "services" / "tts" / "release"
INVENTORY_PATH = RELEASE_ROOT / "component-inventory-v1.json"
PYTHON_LICENSE_PATH = RELEASE_ROOT / "python-license-evidence.json"
CORE_LOCK = RELEASE_ROOT / "core" / "uv.lock"
CARGO_LOCK = REPOSITORY_ROOT / "apps" / "desktop" / "src-tauri" / "Cargo.lock"
PNPM_LOCK = REPOSITORY_ROOT / "pnpm-lock.yaml"
FONT_ROOT = REPOSITORY_ROOT / "apps" / "desktop" / "public" / "fonts"
AUDIT_POLICY = RELEASE_ROOT / "audit-policy.json"

_PYTHON_312_TAGS = ("py312", "py3", *(f"py3{minor}" for minor in range(11, -1, -1)))
_CORE_WHEEL_TAGS = (
    ("cp312", "cp312", "win_amd64"),
    ("cp312", "abi3", "win_amd64"),
    ("cp312", "none", "win_amd64"),
    *((f"cp3{minor}", "abi3", "win_amd64") for minor in range(11, 1, -1)),
    *((tag, "none", "win_amd64") for tag in _PYTHON_312_TAGS),
    ("cp312", "none", "any"),
    *((tag, "none", "any") for tag in _PYTHON_312_TAGS),
)

LICENSE_OVERRIDES = {
    "numpy": "BSD-3-Clause AND bundled-third-party-notices",
    "voxleaf-tts": "MIT",
}

CLASSIFIER_LICENSES = {
    "License :: OSI Approved :: Apache Software License": "Apache-2.0",
    "License :: OSI Approved :: BSD License": "BSD-3-Clause",
    "License :: OSI Approved :: ISC License (ISCL)": "ISC",
    "License :: OSI Approved :: MIT License": "MIT",
    "License :: OSI Approved :: Mozilla Public License 2.0 (MPL 2.0)": "MPL-2.0",
}


def _normalize_name(name: str) -> str:
    return re.sub(r"[-_.]+", "-", name).lower()


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for block in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def _run_json(command: list[str]) -> Any:
    executable = command[0]
    if sys.platform == "win32" and executable == "pnpm":
        executable = "pnpm.cmd"
    completed = subprocess.run(
        [executable, *command[1:]],
        cwd=REPOSITORY_ROOT,
        check=True,
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    return json.loads(completed.stdout)


def _metadata_script() -> str:
    return (
        "import importlib.metadata as m,json;"
        "print(json.dumps([{'name':d.metadata.get('Name'),'version':d.version,"
        "'expression':d.metadata.get('License-Expression') or '',"
        "'license':d.metadata.get('License') or '',"
        "'classifiers':[v for v in d.metadata.get_all('Classifier',[]) "
        "if v.startswith('License ::')],"
        "'homePage':d.metadata.get('Home-page') or d.metadata.get('Project-URL') or ''} "
        "for d in m.distributions()]))"
    )


def _normalize_license(record: dict[str, Any]) -> tuple[str, str]:
    name = _normalize_name(cast(str, record["name"]))
    if name in LICENSE_OVERRIDES:
        return LICENSE_OVERRIDES[name], "reviewed package metadata/source licence"
    expression = cast(str, record.get("expression", "")).strip()
    if expression:
        return expression, "installed package License-Expression"
    for classifier in cast(list[str], record.get("classifiers", [])):
        if classifier in CLASSIFIER_LICENSES:
            return CLASSIFIER_LICENSES[
                classifier
            ], "installed package licence classifier"
    raw = cast(str, record.get("license", "")).strip()
    known = {
        "3-Clause BSD License": "BSD-3-Clause",
        "Apache 2.0": "Apache-2.0",
        "Apache 2.0 License": "Apache-2.0",
        "Apache-2.0": "Apache-2.0",
        "Apache2.0": "Apache-2.0",
        "BSD": "BSD-3-Clause",
        "BSD 3-Clause License": "BSD-3-Clause",
        "BSD-2-Clause": "BSD-2-Clause",
        "BSD-3-Clause": "BSD-3-Clause",
        "GPL-3.0-or-later": "GPL-3.0-or-later",
        "ISC": "ISC",
        "ISC License": "ISC",
        "LGPL-2.1-or-later": "LGPL-2.1-or-later",
        "MIT": "MIT",
        "MIT License": "MIT",
        "MIT-0": "MIT-0",
        "MPL-2.0": "MPL-2.0",
        "MPL-2.0 AND MIT": "MPL-2.0 AND MIT",
        "PSF-2.0": "PSF-2.0",
    }
    if raw in known:
        return known[raw], "installed package License field"
    raise ValueError(f"Unresolved Python licence metadata for {name}")


def capture_python_licenses(interpreters: list[Path]) -> None:
    required: set[str] = set()
    for package in cast(
        list[dict[str, Any]],
        tomllib.loads(CORE_LOCK.read_text(encoding="utf-8"))["package"],
    ):
        name = _normalize_name(cast(str, package["name"]))
        if name != "voxleaf-release-core-runtime":
            required.add(f"{name}=={package['version']}")
    records: dict[str, dict[str, str]] = {}
    for interpreter in interpreters:
        completed = subprocess.run(
            [str(interpreter), "-c", _metadata_script()],
            check=True,
            capture_output=True,
            text=True,
            encoding="utf-8",
        )
        for raw_record in cast(list[dict[str, Any]], json.loads(completed.stdout)):
            name = _normalize_name(cast(str, raw_record["name"]))
            version = cast(str, raw_record["version"])
            identity = f"{name}=={version}"
            if identity not in required:
                continue
            license_expression, evidence = _normalize_license(raw_record)
            records[identity] = {
                "name": name,
                "version": version,
                "license": license_expression,
                "evidence": evidence,
            }
    records["voxleaf-tts==0.0.0"] = {
        "name": "voxleaf-tts",
        "version": "0.0.0",
        "license": "MIT",
        "evidence": "repository LICENSE",
    }
    missing = required - records.keys()
    if missing:
        raise ValueError(
            "Missing Python licence evidence for: " + ", ".join(sorted(missing))
        )
    PYTHON_LICENSE_PATH.write_text(
        json.dumps(
            {
                "schemaVersion": 1,
                "records": [records[identity] for identity in sorted(records)],
            },
            indent=2,
            sort_keys=True,
        )
        + "\n",
        encoding="utf-8",
        newline="\n",
    )


def _python_licenses() -> dict[str, dict[str, str]]:
    parsed = json.loads(PYTHON_LICENSE_PATH.read_text(encoding="utf-8"))
    return {
        f"{record['name']}=={record['version']}": record for record in parsed["records"]
    }


def _component(
    *,
    component_id: str,
    scope: str,
    ecosystem: str,
    name: str,
    version: str,
    source: str,
    license_expression: str,
    license_evidence: str,
    integrity: dict[str, Any] | None,
    purpose: str,
    process_boundary: str,
    audit_ref: str,
    artifact_state: str,
    redistribution_status: str = "pending M011 licence/provenance fulfillment",
    runtime_reachability: str = "required by the frozen release graph",
) -> dict[str, Any]:
    return {
        "id": component_id,
        "scope": scope,
        "ecosystem": ecosystem,
        "name": name,
        "versionOrRevision": version,
        "platform": "Windows x64",
        "source": source,
        "integrity": integrity,
        "license": {
            "expression": license_expression,
            "evidence": license_evidence,
            "noticeOwner": "M011 release notices",
            "redistributionStatus": redistribution_status,
        },
        "provenance": {
            "humanIdentityDeclared": False,
            "voiceOrModel": ecosystem == "model-artifact",
        },
        "inclusion": {
            "purpose": purpose,
            "runtimeReachability": runtime_reachability,
            "processBoundary": process_boundary,
        },
        "auditRef": audit_ref,
        "artifactState": artifact_state,
        "ownership": {
            "installOrStagingOwner": "VoxLeaf native release boundary",
            "removalOwner": "VoxLeaf installer or native profile manager",
        },
    }


def _core_wheel_rank(url: str) -> int | None:
    filename = unquote(urlsplit(url).path.rsplit("/", 1)[-1])
    if not filename.endswith(".whl"):
        return None
    parts = filename.removesuffix(".whl").rsplit("-", 3)
    if len(parts) != 4:
        return None
    python_tags, abi_tags, platform_tags = (
        set(part.lower().split(".")) for part in parts[1:]
    )
    return next(
        (
            rank
            for rank, (python, abi, platform) in enumerate(_CORE_WHEEL_TAGS)
            if python in python_tags and abi in abi_tags and platform in platform_tags
        ),
        None,
    )


def _select_core_wheel(name: str, wheels: list[dict[str, Any]]) -> dict[str, Any]:
    compatible = [
        (rank, wheel)
        for wheel in wheels
        if (rank := _core_wheel_rank(cast(str, wheel["url"]))) is not None
    ]
    if not compatible:
        raise ValueError(f"release-component-inventory:no-compatible-wheel:{name}")
    best_rank = min(rank for rank, _ in compatible)
    best = {
        (wheel["url"], wheel["hash"], wheel.get("size")): wheel
        for rank, wheel in compatible
        if rank == best_rank
    }
    if len(best) != 1:
        raise ValueError(f"release-component-inventory:ambiguous-wheel:{name}")
    return next(iter(best.values()))


def _uv_components(licenses: dict[str, dict[str, str]]) -> list[dict[str, Any]]:
    parsed = tomllib.loads(CORE_LOCK.read_text(encoding="utf-8"))
    components: list[dict[str, Any]] = []
    for package in cast(list[dict[str, Any]], parsed["package"]):
        name = _normalize_name(cast(str, package["name"]))
        if name == "voxleaf-release-core-runtime":
            continue
        version = cast(str, package["version"])
        license_record = licenses[f"{name}=={version}"]
        source_data = cast(dict[str, Any], package.get("source", {}))
        registry = "registry" in source_data
        source = (
            f"https://pypi.org/project/{name}/{version}/"
            if registry
            else "repository:services/tts"
        )
        artifact = cast(dict[str, Any] | None, package.get("sdist"))
        if artifact is None:
            wheels = cast(list[dict[str, Any]], package.get("wheels", []))
            if registry or wheels:
                artifact = _select_core_wheel(name, wheels)
        integrity = None
        if artifact is not None:
            integrity = {
                "algorithm": "SHA-256",
                "value": cast(str, artifact["hash"]).removeprefix("sha256:"),
                "lockedArtifact": artifact.get("url"),
                "sizeBytes": artifact.get("size"),
                "lock": "services/tts/release/core/uv.lock",
            }
        components.append(
            _component(
                component_id=f"pypi:{name}@{version}",
                scope="core",
                ecosystem="python",
                name=name,
                version=version,
                source=source,
                license_expression=license_record["license"],
                license_evidence=license_record["evidence"],
                integrity=integrity,
                purpose="Minimal private local-service and Piper runtime graph.",
                process_boundary="private local TTS child",
                audit_ref="piper-core",
                artifact_state="packaged in the deterministic Piper core payload",
                redistribution_status="fulfilled in the Piper core notices and exact source bundle",
            )
        )
    return components


def _node_components() -> list[dict[str, Any]]:
    grouped = cast(
        dict[str, list[dict[str, Any]]],
        _run_json(["pnpm", "licenses", "list", "--prod", "--json"]),
    )
    lock_text = PNPM_LOCK.read_text(encoding="utf-8")
    components: list[dict[str, Any]] = []
    for entries in grouped.values():
        for entry in entries:
            name = cast(str, entry["name"])
            for version in cast(list[str], entry["versions"]):
                marker = f"  {name}@{version}:"
                quoted_marker = f"  '{name}@{version}':"
                position = lock_text.find(marker)
                if position < 0:
                    position = lock_text.find(quoted_marker)
                block = lock_text[position : position + 500]
                match = re.search(r"integrity: ([^},]+)", block)
                integrity = (
                    {
                        "algorithm": "SHA-512",
                        "value": match.group(1).removeprefix("sha512-"),
                        "lock": "pnpm-lock.yaml",
                    }
                    if match is not None
                    else None
                )
                components.append(
                    _component(
                        component_id=f"npm:{name}@{version}",
                        scope="core",
                        ecosystem="node",
                        name=name,
                        version=version,
                        source=cast(
                            str,
                            entry.get("homepage")
                            or f"https://www.npmjs.com/package/{name}/v/{version}",
                        ),
                        license_expression=cast(str, entry["license"]),
                        license_evidence="pnpm production licence metadata",
                        integrity=integrity,
                        purpose="Production reader/desktop renderer dependency.",
                        process_boundary="Tauri WebView renderer",
                        audit_ref="production-node",
                        artifact_state="production lock closed; final bundled asset hash belongs to packaging",
                    )
                )
    return components


def _rust_components() -> list[dict[str, Any]]:
    manifest_args = [
        "--locked",
        "--manifest-path",
        "apps/desktop/src-tauri/Cargo.toml",
        "--features",
        "release-locked-runtime",
    ]
    target = "x86_64-pc-windows-msvc"
    metadata = cast(
        dict[str, Any],
        _run_json(
            [
                "cargo",
                "metadata",
                "--format-version",
                "1",
                *manifest_args,
                "--filter-platform",
                target,
            ]
        ),
    )
    cargo_lock = tomllib.loads(CARGO_LOCK.read_text(encoding="utf-8"))
    checksums = {
        (package["name"], package["version"], package.get("source")): package.get(
            "checksum"
        )
        for package in cast(list[dict[str, Any]], cargo_lock["package"])
    }
    packages = cast(list[dict[str, Any]], metadata["packages"])
    identities = {(p["name"], p["version"]): p["id"] for p in packages}
    if len(identities) != len(packages):
        raise ValueError("Ambiguous Cargo inventory identity")
    tree = subprocess.run(
        [
            "cargo",
            "tree",
            *manifest_args,
            "--target",
            target,
            "--edges",
            "normal,build",
            "--prefix",
            "none",
            "--format",
            "{p}",
        ],
        cwd=REPOSITORY_ROOT,
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    reachable = set()
    for line in tree.stdout.splitlines():
        match = re.fullmatch(r"(\S+) v(\S+)(?: .*)?", line)
        if not match or match.groups() not in identities:
            raise ValueError("Unrecognized Cargo release graph entry")
        reachable.add(identities[match.groups()])
    if metadata["resolve"]["root"] not in reachable:
        raise ValueError("Missing Cargo release graph root")
    components: list[dict[str, Any]] = []
    for package in packages:
        name = cast(str, package["name"])
        version = cast(str, package["version"])
        source = cast(str | None, package.get("source"))
        checksum = checksums[(name, version, source)]
        required = package["id"] in reachable
        components.append(
            _component(
                component_id=f"cargo:{name}@{version}",
                scope="core",
                ecosystem="rust",
                name=name,
                version=version,
                source=(
                    f"https://crates.io/crates/{name}/{version}"
                    if source and source.startswith("registry+")
                    else (source or "repository:apps/desktop/src-tauri")
                ),
                license_expression=cast(str | None, package.get("license")) or "MIT",
                license_evidence="Cargo package metadata",
                integrity=(
                    {
                        "algorithm": "SHA-256",
                        "value": checksum,
                        "lock": "apps/desktop/src-tauri/Cargo.lock",
                    }
                    if checksum
                    else None
                ),
                purpose="Windows x64 desktop runtime or build dependency."
                if required
                else "Retained Cargo lock and licence evidence.",
                runtime_reachability="required by the frozen release graph"
                if required
                else "outside the Windows release normal/build graph",
                process_boundary="native Tauri desktop/build boundary",
                audit_ref="production-rust",
                artifact_state="Windows target lock closed; final executable hash belongs to packaging",
            )
        )
    return components


def _model_artifacts() -> list[dict[str, Any]]:
    artifacts = [
        (
            "core",
            "piper-davefx-onnx",
            "es_ES-davefx-medium.onnx",
            "0d907f158acc877ddeebcbf827659ee13bea8bcd",
            63201294,
            "6658b03b1a6c316ee4c265a9896abc1393353c2d9e1bca7d66c2c442e222a917",
            "MIT repository licence; CC0-1.0 training-data provenance",
        ),
        (
            "core",
            "piper-davefx-config",
            "es_ES-davefx-medium.onnx.json",
            "0d907f158acc877ddeebcbf827659ee13bea8bcd",
            4817,
            "0e0dda87c732f6f38771ff274a6380d9252f327dca77aa2963d5fbdf9ec54842",
            "MIT repository licence; CC0-1.0 training-data provenance",
        ),
        (
            "core",
            "piper-davefx-card",
            "MODEL_CARD",
            "0d907f158acc877ddeebcbf827659ee13bea8bcd",
            276,
            "420703b5d8ea239b729f13d83f31eea9bae5fcb89447de23ebc94aa8a4768f95",
            "MIT repository licence; CC0-1.0 training-data provenance",
        ),
        (
            "core",
            "piper-joe-onnx",
            "en_US-joe-medium.onnx",
            "0d907f158acc877ddeebcbf827659ee13bea8bcd",
            63201294,
            "58afce0321b8d9c46d7cdf9c16500cc55a793b4220212dba6b70fb788b3baf06",
            "MIT repository licence; CC0-1.0 training-data provenance",
        ),
        (
            "core",
            "piper-joe-config",
            "en_US-joe-medium.onnx.json",
            "0d907f158acc877ddeebcbf827659ee13bea8bcd",
            4794,
            "3d6d5410b3795cb1950595247ef8f06190719e6fdbfa3a2356d8ec368e1aad33",
            "MIT repository licence; CC0-1.0 training-data provenance",
        ),
        (
            "core",
            "piper-joe-card",
            "MODEL_CARD",
            "0d907f158acc877ddeebcbf827659ee13bea8bcd",
            281,
            "d2caa63aca0fccb155105e959e393e5c0c0f03a1f388ef5ba217b83ef860c760",
            "MIT repository licence; CC0-1.0 training-data provenance",
        ),
    ]
    result: list[dict[str, Any]] = []
    for (
        scope,
        component_id,
        filename,
        revision,
        size,
        digest,
        license_expression,
    ) in artifacts:
        result.append(
            _component(
                component_id=f"artifact:{component_id}@{revision}",
                scope=scope,
                ecosystem="model-artifact",
                name=filename,
                version=revision,
                source="https://huggingface.co/rhasspy/piper-voices/tree/0d907f158acc877ddeebcbf827659ee13bea8bcd",
                license_expression=license_expression,
                license_evidence="exact adapter allowlist and upstream model card",
                integrity={"algorithm": "SHA-256", "value": digest, "sizeBytes": size},
                purpose="Frozen local narration voice/model artifact.",
                process_boundary="private local TTS child",
                audit_ref="piper-core",
                artifact_state="packaged in the deterministic Piper core payload",
                redistribution_status="fulfilled by exact repository licence declaration and bundled model cards",
            )
        )
    return result


def _core_distribution_artifacts() -> list[dict[str, Any]]:
    artifacts = [
        (
            "cpython-embedded",
            "python-3.12.10-embed-amd64.zip",
            "3.12.10",
            "https://www.python.org/ftp/python/3.12.10/python-3.12.10-embed-amd64.zip",
            11133606,
            "4acbed6dd1c744b0376e3b1cf57ce906f9dc9e95e68824584c8099a63025a3c3",
            "PSF-2.0",
            "official CPython embedded distribution and bundled licence",
            "Private embedded interpreter extracted into the core runtime.",
            "runtime executable and standard library",
        ),
        (
            "piper-corresponding-source",
            "piper1-gpl-d6975e21-source.tar.gz",
            "d6975e21a440c0d8b6e5fb7c41027409af13d44d",
            "https://codeload.github.com/OHF-Voice/piper1-gpl/tar.gz/d6975e21a440c0d8b6e5fb7c41027409af13d44d",
            4836428,
            "ebf535912b5760e33ff5c01a483bfc9c58b13c18c7c6ccfb4cec0184dc14f747",
            "GPL-3.0-or-later",
            "exact upstream source archive and bundled GPL notice",
            "Exact Piper corresponding source included with the binary core.",
            "compliance source; not executable",
        ),
        (
            "espeak-ng-corresponding-source",
            "espeak-ng-212928b-source.tar.gz",
            "212928b394a96e8fd2096616bfd54e17845c48f6",
            "https://codeload.github.com/espeak-ng/espeak-ng/tar.gz/212928b394a96e8fd2096616bfd54e17845c48f6",
            17815706,
            "1f201cabc73e569a7cb434d40d3b30980f923010f8ecd4d1c4ae94691ac2888a",
            "GPL-3.0-or-later",
            "exact upstream source archive and bundled GPL notice",
            "Exact phonemizer corresponding source included with the binary core.",
            "compliance source; not executable",
        ),
        (
            "piper-voices-licence-declaration",
            "piper-voices repository README",
            "0d907f158acc877ddeebcbf827659ee13bea8bcd",
            "https://huggingface.co/rhasspy/piper-voices/blob/0d907f158acc877ddeebcbf827659ee13bea8bcd/README.md",
            497,
            "33e93643fce5180886300f9f0070eeeab8af148efb8e84361f8904def80fd9fb",
            "MIT",
            "exact upstream repository licence declaration bundled with the core",
            "Voice repository licence and provenance evidence.",
            "compliance evidence; not executable",
        ),
    ]
    return [
        _component(
            component_id=f"release:{component_id}@{version}",
            scope="core",
            ecosystem="release-artifact",
            name=name,
            version=version,
            source=source,
            license_expression=license_expression,
            license_evidence=license_evidence,
            integrity={"algorithm": "SHA-256", "value": digest, "sizeBytes": size},
            purpose=purpose,
            process_boundary="private local TTS child",
            audit_ref="piper-core",
            artifact_state="included in the deterministic Piper core distribution",
            redistribution_status="fulfilled in the Piper core notices and exact source bundle",
            runtime_reachability=runtime_reachability,
        )
        for (
            component_id,
            name,
            version,
            source,
            size,
            digest,
            license_expression,
            license_evidence,
            purpose,
            runtime_reachability,
        ) in artifacts
    ]


def _reader_fonts() -> list[dict[str, Any]]:
    manifest = json.loads((FONT_ROOT / "provenance.json").read_text(encoding="utf-8"))
    revision = manifest["revision"]
    if (
        manifest["schemaVersion"] != 1
        or manifest["repository"] != "https://github.com/google/fonts"
        or not re.fullmatch(r"[a-f0-9]{40}", revision)
    ):
        raise ValueError("Expected pinned Google Fonts provenance")
    components = []
    expected = {"provenance.json"}
    for family in manifest["families"]:
        directory = family["directory"]
        if not re.fullmatch(r"[a-z0-9]+", directory) or sorted(
            item["style"] for item in family["files"]
        ) != ["italic", "license", "normal"]:
            raise ValueError("Expected two variable faces and one licence per family")
        for item in family["files"]:
            name = Path(item["path"]).name
            relative = f"{directory}/{name}"
            if (
                item["path"] != f"ofl/{relative}"
                or relative in expected
                or not (
                    name == "OFL.txt"
                    if item["style"] == "license"
                    else name.endswith(".ttf")
                )
                or (FONT_ROOT / relative).stat().st_size != item["bytes"]
                or _sha256(FONT_ROOT / relative) != item["sha256"]
            ):
                raise ValueError(f"Invalid reader font asset: {relative}")
            expected.add(relative)
        component = _component(
            component_id=f"font:{family['id']}@{revision}",
            scope="reader",
            ecosystem="font",
            name=family["name"],
            version=revision,
            source=f"{manifest['repository']}/tree/{revision}/ofl/{directory}",
            license_expression="OFL-1.1",
            license_evidence=f"apps/desktop/public/fonts/{directory}/OFL.txt",
            integrity={"files": family["files"]},
            purpose="Optional offline reader typeface",
            process_boundary="Desktop frontend",
            audit_ref="reader-fonts",
            artifact_state="Original variable faces embedded in the frontend",
            redistribution_status=f"Full notice at resources/notices/fonts/{directory}/OFL.txt",
            runtime_reachability="Loaded on selection in the reader",
        )
        component["provenance"].update(
            {k: v for k, v in family.items() if k != "files"}
        )
        components.append(component)
    actual = {
        p.relative_to(FONT_ROOT).as_posix() for p in FONT_ROOT.rglob("*") if p.is_file()
    }
    if actual != expected:
        raise ValueError("Reader font files differ from provenance")
    return components


def build_inventory() -> dict[str, Any]:
    licenses = _python_licenses()
    audit_policy = json.loads(AUDIT_POLICY.read_text(encoding="utf-8"))
    components = [
        *_node_components(),
        *_rust_components(),
        *_uv_components(licenses),
        *_model_artifacts(),
        *_core_distribution_artifacts(),
        *_reader_fonts(),
    ]
    components.sort(key=lambda component: cast(str, component["id"]))
    return {
        "schemaVersion": 1,
        "inventoryDate": "2026-12-15",
        "formatDecision": "Repository-owned JSON is used because release scope, reachability, ownership, profile state, and pending package-artifact fields are not represented proportionately by one ecosystem SBOM tool. Exact ecosystem locks remain the machine authority.",
        "target": "Windows x64 / Python 3.12",
        "lockIdentities": {
            "pnpm": {"path": "pnpm-lock.yaml", "sha256": _sha256(PNPM_LOCK)},
            "cargo": {
                "path": "apps/desktop/src-tauri/Cargo.lock",
                "sha256": _sha256(CARGO_LOCK),
            },
            "piperCore": {
                "path": "services/tts/release/core/uv.lock",
                "sha256": _sha256(CORE_LOCK),
            },
        },
        "audits": {
            "date": audit_policy["auditDate"],
            "tools": audit_policy["tools"],
            "result": "Production Node threshold: high and critical. RustSec and Python checks require zero reported vulnerabilities, with reviewed Rust informational notices.",
            "policy": "services/tts/release/audit-policy.json",
        },
        "limitations": [
            "Package-source hashes close dependency identity; the Piper runtime/archive identity is closed by M011 Milestone 3 and the final installer identity belongs to Milestone 5.",
        ],
        "components": components,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--write", action="store_true")
    group.add_argument("--check", action="store_true")
    group.add_argument("--capture-python-licenses", action="store_true")
    parser.add_argument("--python", action="append", type=Path, default=[])
    args = parser.parse_args()
    if args.capture_python_licenses:
        if not args.python:
            parser.error("--capture-python-licenses requires at least one --python")
        capture_python_licenses(args.python)
        return 0
    # Use the workspace formatter for both generation and byte-for-byte checks.
    rendered = subprocess.run(
        [
            "node",
            "node_modules/prettier/bin/prettier.cjs",
            "--stdin-filepath",
            str(INVENTORY_PATH),
        ],
        cwd=REPOSITORY_ROOT,
        input=json.dumps(build_inventory(), indent=2, sort_keys=True),
        stdout=subprocess.PIPE,
        check=True,
        encoding="utf-8",
    ).stdout
    if args.write:
        INVENTORY_PATH.write_text(rendered, encoding="utf-8", newline="\n")
        return 0
    if (
        not INVENTORY_PATH.is_file()
        or INVENTORY_PATH.read_bytes().decode("utf-8") != rendered
    ):
        print("release-component-inventory:stale", file=sys.stderr)
        return 1
    print("release-component-inventory:current")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
