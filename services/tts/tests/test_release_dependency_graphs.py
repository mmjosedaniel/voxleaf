from __future__ import annotations

import hashlib
import importlib.util
import json
import tomllib
from pathlib import Path
from types import ModuleType, SimpleNamespace
from typing import cast

import pytest

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
RELEASE_ROOT = REPOSITORY_ROOT / "services" / "tts" / "release"
CORE_PROJECT = RELEASE_ROOT / "core" / "pyproject.toml"
CORE_LOCK = RELEASE_ROOT / "core" / "uv.lock"
AUDIT_POLICY = RELEASE_ROOT / "audit-policy.json"
COMPONENT_INVENTORY = RELEASE_ROOT / "component-inventory-v1.json"
PYTHON_LICENSE_EVIDENCE = RELEASE_ROOT / "python-license-evidence.json"
ONNX_WINDOWS_WHEEL = (
    "https://files.pythonhosted.org/packages/be/ed/"
    "b12cea136ccd7b03d924f46b8393faf7ceac21115c0c50e729faa248cf23/"
    "onnxruntime-1.31.0-cp312-cp312-win_amd64.whl"
)
ONNX_WINDOWS_INTEGRITY = {
    "algorithm": "SHA-256",
    "value": "09d56445c1753e66e0912de69d3f0184016ad9a191dcd6925bf5dd570d2bfbe5",
    "lockedArtifact": ONNX_WINDOWS_WHEEL,
    "sizeBytes": 14_888_841,
    "lock": "services/tts/release/core/uv.lock",
}


@pytest.fixture
def inventory_tool() -> ModuleType:
    spec = importlib.util.spec_from_file_location(
        "release_inventory", REPOSITORY_ROOT / "scripts/release_inventory.py"
    )
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_five_pass_3_4_onnx_identifies_exact_windows_artifact(inventory_tool: ModuleType) -> None:
    components = inventory_tool._uv_components(inventory_tool._python_licenses())
    onnx = next(component for component in components if component["name"] == "onnxruntime")
    assert onnx["integrity"] == ONNX_WINDOWS_INTEGRITY


def _wheel_url(filename: str) -> str:
    return f"https://example.invalid/{filename}"


def _synthetic_core_component(
    inventory_tool: ModuleType,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    wheels: tuple[str, ...],
    *,
    sdist: str | None = None,
    registry: bool = True,
) -> dict[str, object]:
    lock = tmp_path / "uv.lock"

    def artifact(url: str) -> str:
        digest = hashlib.sha256(url.encode()).hexdigest()
        return f'{{ url = {json.dumps(url)}, hash = "sha256:{digest}", size = 42 }}'

    source = '{ registry = "https://pypi.org/simple" }' if registry else '{ editable = "../../" }'
    rows = ", ".join(artifact(url) for url in wheels)
    lock.write_text(
        f'[[package]]\nname = "example"\nversion = "1"\nsource = {source}\n'
        + (f"sdist = {artifact(sdist)}\n" if sdist is not None else "")
        + f"wheels = [{rows}]\n",
        encoding="utf-8",
    )
    monkeypatch.setattr(inventory_tool, "CORE_LOCK", lock)
    licenses = {"example==1": {"license": "MIT", "evidence": "synthetic"}}
    return cast(dict[str, object], inventory_tool._uv_components(licenses)[0])


def test_five_pass_3_4_preference_is_independent_of_lock_order(
    inventory_tool: ModuleType, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    windows = _wheel_url("example-1-cp312-cp312-win_amd64.whl")
    wheels = (
        _wheel_url("example-1-cp312-cp312-macosx_11_0_arm64.whl"),
        _wheel_url("example-1-py3-none-any.whl"),
        windows,
        _wheel_url("example-1-cp311-abi3-win_amd64.whl"),
    )
    for order in (wheels, tuple(reversed(wheels))):
        component = _synthetic_core_component(inventory_tool, tmp_path, monkeypatch, order)
        assert cast(dict[str, object], component["integrity"])["lockedArtifact"] == windows


@pytest.mark.parametrize(
    ("preferred", "alternate"),
    [
        ("cp311.cp312-abi3.cp312-win32.win_amd64.whl", "cp312-abi3-win_amd64.whl"),
        ("cp312-none-win_amd64.whl", "cp311-abi3-win_amd64.whl"),
        ("cp310-abi3-win_amd64.whl", "py312-none-win_amd64.whl"),
        ("py312-none-win_amd64.whl", "cp312-none-any.whl"),
        ("cp312-none-any.whl", "py312-none-any.whl"),
        ("py2%2Epy3-none-any.whl?download=1", "py311-none-any.whl"),
    ],
)
def test_five_pass_3_4_fixed_target_ranks_compatible_compound_and_fallback_tags(
    inventory_tool: ModuleType,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    preferred: str,
    alternate: str,
) -> None:
    best = _wheel_url(f"example-1-{preferred}")
    component = _synthetic_core_component(
        inventory_tool, tmp_path, monkeypatch, (_wheel_url(f"example-1-{alternate}"), best)
    )
    assert cast(dict[str, object], component["integrity"])["lockedArtifact"] == best


def test_five_pass_3_4_rejects_distinct_best_ties_but_ignores_lower_ties_and_duplicates(
    inventory_tool: ModuleType, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    first = _wheel_url("example-1-1-cp312-abi3-win_amd64.whl")
    second = _wheel_url("example-1-2-cp312-abi3-win_amd64.whl")
    best = _wheel_url("example-1-cp312-cp312-win_amd64.whl")
    for order in ((first, second), (second, first)):
        with pytest.raises(ValueError, match=":ambiguous-wheel:example$"):
            _synthetic_core_component(inventory_tool, tmp_path, monkeypatch, order)
        component = _synthetic_core_component(
            inventory_tool, tmp_path, monkeypatch, (*order, best, best)
        )
        assert cast(dict[str, object], component["integrity"])["lockedArtifact"] == best


@pytest.mark.parametrize(
    "wheel",
    [
        None,
        "cp312-cp312-manylinux_2_17_x86_64.whl",
        "cp312-cp312-win_arm64.whl",
        "cp311-cp311-win_amd64.whl",
        "cp313-abi3-win_amd64.whl",
        "cp312-cp312t-win_amd64.whl",
        "py313-none-any.whl",
        "py3-abi3-any.whl",
        "py3-none-any.zip",
    ],
)
def test_five_pass_3_4_rejects_unsupported_or_missing_registry_wheel(
    inventory_tool: ModuleType,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    wheel: str | None,
) -> None:
    wheels = () if wheel is None else (_wheel_url(f"example-1-{wheel}"),)
    with pytest.raises(ValueError, match=":no-compatible-wheel:example$"):
        _synthetic_core_component(inventory_tool, tmp_path, monkeypatch, wheels)


def test_five_pass_3_4_preserves_source_and_local_provenance(
    inventory_tool: ModuleType, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    wheels = (_wheel_url("example-1-cp312-cp312-win_amd64.whl"),)
    sdist = _wheel_url("example-1.tar.gz")
    registry = _synthetic_core_component(inventory_tool, tmp_path, monkeypatch, wheels, sdist=sdist)
    assert cast(dict[str, object], registry["integrity"])["lockedArtifact"] == sdist
    local = _synthetic_core_component(inventory_tool, tmp_path, monkeypatch, (), registry=False)
    assert local["source"] == "repository:services/tts"
    assert local["integrity"] is None
    local_with_sdist = _synthetic_core_component(
        inventory_tool, tmp_path, monkeypatch, wheels, sdist=sdist, registry=False
    )
    assert local_with_sdist["source"] == "repository:services/tts"
    assert cast(dict[str, object], local_with_sdist["integrity"])["lockedArtifact"] == sdist


WEB_AND_DEVELOPMENT_PACKAGES = {
    "fastapi",
    "gradio",
    "matplotlib",
    "pandas",
    "pre-commit",
    "pyloudnorm",
    "starlette",
    "tensorboard",
    "uvicorn",
}


def _locked_python_packages(path: Path) -> set[str]:
    parsed = tomllib.loads(path.read_text(encoding="utf-8"))
    packages = cast(list[dict[str, object]], parsed["package"])
    return {cast(str, package["name"]) for package in packages}


def test_core_release_graph_is_minimal_and_exact() -> None:
    project = tomllib.loads(CORE_PROJECT.read_text(encoding="utf-8"))
    assert project["project"]["requires-python"] == ">=3.12,<3.13"
    assert project["project"]["dependencies"] == [
        "onnxruntime==1.31.0",
        "piper-tts==1.8.0",
        "voxleaf-tts",
    ]
    assert _locked_python_packages(CORE_LOCK) == {
        "attrs",
        "flatbuffers",
        "jsonschema",
        "jsonschema-specifications",
        "numpy",
        "onnxruntime",
        "packaging",
        "pathvalidate",
        "piper-tts",
        "protobuf",
        "referencing",
        "rpds-py",
        "typing-extensions",
        "voxleaf-release-core-runtime",
        "voxleaf-tts",
    }
    assert not WEB_AND_DEVELOPMENT_PACKAGES & _locked_python_packages(CORE_LOCK)


def test_release_audit_policy_never_treats_unknown_url_packages_as_clean() -> None:
    policy = json.loads(AUDIT_POLICY.read_text(encoding="utf-8"))
    graphs = {graph["id"]: graph for graph in policy["pythonGraphs"]}
    assert set(graphs) == {"base-service", "piper-core"}
    assert graphs["base-service"]["expectedBlindSpots"] == []
    assert graphs["piper-core"]["expectedBlindSpots"] == []
    assert policy["rustInformationalWarnings"]
    assert all("windowsReachable" in warning for warning in policy["rustInformationalWarnings"])


def test_nov23_windows_rust_inventory_retains_lock_only_licensing() -> None:
    rows = {
        c["name"]: c
        for c in json.loads(COMPONENT_INVENTORY.read_bytes())["components"]
        if c["ecosystem"] == "rust"
    }
    assert (
        rows["chrono"]["inclusion"]["runtimeReachability"]
        == "outside the Windows release normal/build graph"
    )
    assert rows["chrono"]["license"]["expression"] and rows["chrono"]["integrity"]["value"]
    assert "zip" not in rows


@pytest.mark.parametrize("graph", ["", "unknown v0.1.0", "ambiguous"])
def test_nov23_windows_inventory_requires_unambiguous_graph(
    inventory_tool: ModuleType, monkeypatch: pytest.MonkeyPatch, graph: str
) -> None:
    package = {"name": "fixture", "version": "0.1.0", "id": "synthetic-source-a"}
    packages = [package]
    if graph == "ambiguous":
        packages.append({**package, "id": "synthetic-source-b"})
    monkeypatch.setattr(
        inventory_tool,
        "_run_json",
        lambda _: {"packages": packages, "resolve": {"root": package["id"]}},
    )
    monkeypatch.setattr(
        inventory_tool.subprocess, "run", lambda *a, **kw: SimpleNamespace(stdout=graph)
    )
    with pytest.raises(ValueError, match="Cargo"):
        inventory_tool._rust_components()


def test_release_component_inventory_is_complete_and_content_safe() -> None:
    inventory = json.loads(COMPONENT_INVENTORY.read_text(encoding="utf-8"))
    components = inventory["components"]
    assert sum(component["scope"] == "core" for component in components) == 302
    fonts = [component for component in components if component["scope"] == "reader"]
    assert len(fonts) == 4
    assert {component["name"] for component in fonts} == {
        "Literata",
        "EB Garamond",
        "Source Sans 3",
        "Atkinson Hyperlegible Next",
    }
    assert all(
        component["auditRef"] == "reader-fonts"
        and component["license"]["expression"] == "OFL-1.1"
        and len(component["integrity"]["files"]) == 3
        for component in fonts
    )
    assert len({component["id"] for component in components}) == len(components)
    onnx = next(
        component for component in components if component["id"] == "pypi:onnxruntime@1.31.0"
    )
    assert onnx["integrity"] == ONNX_WINDOWS_INTEGRITY
    assert {
        component["id"]
        for component in components
        if component["ecosystem"] == "node"
        and component["name"] in {"@tauri-apps/api", "@zip.js/zip.js", "react", "react-dom"}
    } == {
        "npm:@tauri-apps/api@2.13.0",
        "npm:@zip.js/zip.js@2.25.1",
        "npm:react@19.3.1",
        "npm:react-dom@19.3.1",
    }
    assert {
        component["id"]
        for component in components
        if component["ecosystem"] == "rust" and component["name"] in {"reqwest", "base64"}
    } == {"cargo:base64@0.22.1"}
    assert {
        component["id"]
        for component in components
        if component["ecosystem"] == "rust" and component["name"] == "windows"
    } == {"cargo:windows@0.61.3", "cargo:windows@0.101.0"}
    assert {
        component["id"]
        for component in components
        if component["ecosystem"] == "rust"
        and component["name"]
        in {"zip", "typed-path", "zlib-rs", "constant_time_eq", "rustversion", "zeroize_derive"}
    } == set()
    assert {
        component["id"]
        for component in components
        if component["ecosystem"] == "rust" and component["name"] in {"sha2", "digest"}
    } == {
        "cargo:sha2@0.10.9",
        "cargo:sha2@0.11.3",
        "cargo:digest@0.10.7",
        "cargo:digest@0.11.3",
    }
    assert {component["scope"] for component in components} == {"core", "reader"}
    required_fields = {
        "id",
        "scope",
        "ecosystem",
        "name",
        "versionOrRevision",
        "platform",
        "source",
        "integrity",
        "license",
        "provenance",
        "inclusion",
        "auditRef",
        "artifactState",
        "ownership",
    }
    assert all(required_fields <= component.keys() for component in components)
    assert all(component["license"]["expression"] for component in components)
    assert all("book" not in json.dumps(component).lower() for component in components)
    assert inventory["lockIdentities"]["piperCore"]["sha256"] == _sha256(CORE_LOCK)


def test_python_licence_evidence_contains_only_exact_release_components() -> None:
    inventory = json.loads(COMPONENT_INVENTORY.read_text(encoding="utf-8"))
    evidence = json.loads(PYTHON_LICENSE_EVIDENCE.read_text(encoding="utf-8"))
    records = evidence["records"]
    identities = [f"{record['name']}=={record['version']}" for record in records]
    expected = {
        f"{component['name']}=={component['versionOrRevision']}"
        for component in inventory["components"]
        if component["ecosystem"] == "python"
    }
    assert evidence["schemaVersion"] == 1
    assert len(records) == 14
    assert identities == sorted(identities)
    assert set(identities) == expected


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()
