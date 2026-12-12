"""Distribution preparation for the v9 filelock and CCF-C05 refresh."""

from __future__ import annotations

import ast
import hashlib
import json
import re
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path
from typing import Any
from unittest.mock import Mock

import pytest

from voxleaf_tts import release_chatterbox as cli
from voxleaf_tts.packaging import chatterbox_authority, chatterbox_sources
from voxleaf_tts.packaging.chatterbox_integrity import (
    PackageLayout,
    ReleaseChatterboxError,
    repository_root,
    sha256_file,
)

SCHEMA_MODULE = "generated/protocol_schemas.py"
C05_COMMIT = "426ec7df2aa5d67d0aacfd2654035547985cdccd"
C05_DIGEST = "bd6cf2e3b0c49b3ca2ba9877bf2ccd6ea83bac1630b086c0b8f65f538d7e64b5"
PERTH_COMMIT = "ce86c49d029f42272c1902eccb675556b9ed2330"
PERTH_TREE = f"https://github.com/resemble-ai/Perth/tree/{PERTH_COMMIT}"


def test_v9_has_its_own_layout_and_preserves_the_v7_service(tmp_path: Path) -> None:
    root = repository_root()
    layout = PackageLayout("9")
    assert layout.dist(root, tmp_path) == tmp_path / "v9"
    assert layout.dist(root) == PackageLayout().dist(root) / "v9"
    assert layout.directory == "voxleaf-chatterbox-v9"
    assert layout.archive == "voxleaf-chatterbox-runtime-v9.zip"
    assert layout.runtime_manifest == "runtime-manifest-v9.json"
    assert layout.source_manifest == "source-manifest-v9.json"
    assert layout.lock_path == "services/tts/release/profiles/chatterbox-v9/requirements.lock"
    previous = cli.load_source_manifest(package_version="7")
    candidate = cli.load_source_manifest(package_version="9")
    provenance = previous["provenance"]
    assert isinstance(provenance, dict)
    assert candidate == previous | {
        "packageId": layout.directory,
        "packageVersion": "9",
        "provenance": provenance | {"perthSource": PERTH_TREE},
        "chatterboxLock": {
            "path": layout.lock_path,
            "sha256": sha256_file(root / layout.lock_path),
        },
        "runtimeRelease": {
            "maximumPartBytes": 1_900_000_000,
            "maximumParts": 4,
            "repository": "mmjosedaniel/voxleaf",
            "tag": "chatterbox-runtime-v9",
        },
    }
    sources = chatterbox_sources.resolve_runtime_sources(root, candidate)
    assert len(sources) == 9
    frozen = chatterbox_sources.historical_sources(root, "3")
    assert chatterbox_sources.resolve_runtime_sources(root, previous) == frozen
    schema = chatterbox_sources._read_git_blob(root, C05_COMMIT, SCHEMA_MODULE)
    assert len(schema) == 38_079 and hashlib.sha256(schema).hexdigest() == C05_DIGEST
    assert sources == frozen | {SCHEMA_MODULE: schema}
    runtime = cli.build_runtime_manifest(tmp_path, package_version="9")
    assert runtime["serviceModule"] == "voxleaf_tts.chatterbox_service"


def _schema_registry(blob: bytes) -> dict[str, Any]:
    # Read the registry as literal data without importing historical modules.
    (value,) = [
        node.value
        for node in ast.parse(blob).body
        if isinstance(node, ast.AnnAssign)
        and isinstance(node.target, ast.Name)
        and node.target.id == "_SCHEMA_REGISTRY_JSON"
    ]
    assert value is not None
    registry = json.loads(ast.literal_eval(value))
    assert isinstance(registry, dict)
    return registry


def _control_closure(registry: dict[str, Any]) -> set[str]:
    pending = ["urn:voxleaf:schema:tts-protocol-control:v1"]
    reachable: set[str] = set()
    while pending:
        key = pending.pop()
        if key not in reachable:
            reachable.add(key)
            pending.extend(re.findall(r'"\$ref":\s*"(urn:[^"#]+)', json.dumps(registry[key])))
    return reachable


def test_v9_only_changes_the_canonical_identifier_in_v1_controls() -> None:
    root = repository_root()
    frozen = chatterbox_sources.historical_sources(root, "3")
    candidate = chatterbox_sources.resolve_runtime_sources(
        root, cli.load_source_manifest(package_version="9")
    )
    old, new = _schema_registry(frozen[SCHEMA_MODULE]), _schema_registry(candidate[SCHEMA_MODULE])
    primitive = "urn:voxleaf:schema:primitives:v1"
    host = "urn:voxleaf:schema:host-profile-compatibility-report:v1"
    reachable = _control_closure(old)
    assert len(reachable) == 9 and reachable == _control_closure(new)
    assert primitive in reachable and host not in reachable
    assert old.keys() == new.keys()
    assert {key for key in old if old[key] != new[key]} == {primitive, host}
    canonical = json.loads(
        (root / "packages/shared/schemas/primitives/v1.schema.json").read_bytes()
    )
    assert new[primitive] == canonical
    old[primitive]["$defs"]["identifier"] = canonical["$defs"]["identifier"]
    assert all(old[key] == new[key] for key in reachable)


@pytest.mark.parametrize("failure", ["missing", "same-size-corruption", "stale"])
def test_v9_rejects_bad_c05_blob_before_sync_or_output(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, failure: str
) -> None:
    read = chatterbox_sources._read_git_blob

    def replace(root: Path, commit: str, module: str) -> bytes:
        if commit != C05_COMMIT:
            return read(root, commit, module)
        assert module == SCHEMA_MODULE
        if failure == "missing":
            raise ReleaseChatterboxError("chatterbox-package-source-invalid")
        if failure == "stale":
            return read(root, chatterbox_sources.HISTORICAL_COMMITS["3"], module)
        return b"!" * 38_079

    monkeypatch.setattr(chatterbox_sources, "_read_git_blob", replace)
    monkeypatch.setattr(cli, "_synchronise_environment", Mock(side_effect=AssertionError))
    with pytest.raises(ReleaseChatterboxError, match="source-invalid"):
        cli.build_package(package_version="9", output_root=tmp_path)
    assert not (tmp_path / "v9").exists()


def test_identifier_probe_rejects_checkout_interpreter() -> None:
    result = subprocess.run(
        [
            sys.executable,
            "-I",
            "-B",
            str(repository_root() / "scripts/test-chatterbox-v9-identifiers.py"),
        ],
        timeout=10,
        capture_output=True,
        check=False,
    )
    assert result.returncode == 1
    assert json.loads(result.stdout) == {"result": "fail", "error": "v9-identifier-probe-failed"}
    assert result.stderr == b""


def test_only_filelock_and_its_hashes_change() -> None:
    root = repository_root()
    old = root / PackageLayout("7").lock_path
    new = root / PackageLayout("9").lock_path
    assert new.with_suffix(".in").read_text() == old.with_suffix(".in").read_text().replace(
        "filelock==4.2.1", "filelock==4.3.0"
    )

    def entries(path: Path) -> list[str]:
        lines = path.read_text().replace("\\\n    ", "").splitlines()
        return [line for line in lines if line and not line.lstrip().startswith("#")]

    original, candidate = entries(old), entries(new)
    assert len(original) == len(candidate) == 79
    assert sum(" @ " in line for line in candidate) == 4
    assert all(" --hash=sha256:" in line for line in candidate)
    changes = [(a, b) for a, b in zip(original, candidate, strict=True) if a != b]
    assert len(changes) == 1
    before, after = changes[0]
    assert before.startswith("filelock==4.2.1 ")
    assert after == (
        "filelock==4.3.0"
        " --hash=sha256:143407310acf479e82d88068e3b9a6486f45fb410c0ed8729fe7359eaabeb6f1"
        " --hash=sha256:f933f39f7e01249a4a49b9abab30edc6d4b874624c3de5dd0b0d137aa8adb979"
    )


def test_v9_perth_tree_matches_locked_archive_and_preserves_older_recipes() -> None:
    lock = repository_root() / PackageLayout("9").lock_path
    revisions = re.findall(
        r"^resemble-perth @ https://github\.com/resemble-ai/Perth/archive/([a-f0-9]{40})\.zip ",
        lock.read_text(encoding="utf-8"),
        re.MULTILINE,
    )
    assert revisions == [PERTH_COMMIT]
    for historical in (
        cli.load_source_manifest(package_version="7"),
        cli.load_source_manifest(package_version="8"),
    ):
        previous = historical["provenance"]
        assert isinstance(previous, dict)
        assert previous["perthSource"] == (
            "https://github.com/resemble-ai/perth/tree/ce86c2b567491eef3108ed3c137bd7bf1ddda52e"
        )
    generated = chatterbox_authority.security_source_manifest(package_version="9")
    assert generated == cli.load_source_manifest(package_version="9")
    source = generated["provenance"]
    assert isinstance(source, dict)
    assert source["perthSource"] == f"https://github.com/resemble-ai/Perth/tree/{revisions[0]}"


def test_v7_release_target_and_v8_local_recipe_are_preserved() -> None:
    limits = {"maximumPartBytes": 1_900_000_000, "maximumParts": 4}
    assert cli.load_source_manifest(package_version="7")["runtimeRelease"] == {
        **limits,
        "repository": "mmjosedaniel/voxleaf",
        "tag": "chatterbox-runtime-v7",
    }
    assert cli.load_source_manifest(package_version="8")["runtimeRelease"] == {
        **limits,
        "published": False,
        "admitted": False,
    }


@pytest.mark.parametrize(
    "drift",
    [
        "model",
        "release",
        "release-local",
        "release-repository",
        "release-tag",
        "lock",
        "hash",
        "modules",
        "perth-stale",
        "perth-commit",
        "perth-url",
    ],
)
def test_v9_rejects_source_drift(tmp_path: Path, drift: str) -> None:
    root = repository_root()
    directory = Path("services/tts/release/optional/chatterbox")
    versions: tuple[cli.PackageVersion, ...] = ("2", "3", "5", "6", "7", "9")
    for version in versions:
        layout = PackageLayout(version)
        for relative in (directory / layout.source_manifest, Path(layout.lock_path)):
            target = tmp_path / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(root / relative, target)
    cli.load_source_manifest(tmp_path, package_version="9")
    recipe = tmp_path / directory / "source-manifest-v9.json"
    manifest = json.loads(recipe.read_bytes())
    if drift == "perth-stale":
        manifest["provenance"]["perthSource"] = cli.PERTH_SOURCE
    elif drift in {"perth-commit", "perth-url"}:
        lock = tmp_path / PackageLayout("9").lock_path
        original = lock.read_bytes()
        if drift == "perth-commit":
            lock.write_bytes(original.replace(PERTH_COMMIT.encode(), b"0" * 40))
        else:
            lock.write_bytes(
                original.replace(b"github.com/resemble-ai/Perth/", b"example.org/Perth/")
            )
        manifest["chatterboxLock"]["sha256"] = sha256_file(lock)
        with pytest.raises(ReleaseChatterboxError, match="source-manifest-invalid"):
            chatterbox_authority.security_source_manifest(tmp_path, package_version="9")
    elif drift == "lock":
        lock = tmp_path / PackageLayout("9").lock_path
        lock.write_bytes(lock.read_bytes() + b"\n# drift\n")
    elif drift == "hash":
        manifest["chatterboxLock"]["sha256"] = "0" * 64
    elif drift == "release":
        manifest["runtimeRelease"]["published"] = True
    elif drift == "release-local":
        manifest["runtimeRelease"] = cli.load_source_manifest(package_version="8")["runtimeRelease"]
    elif drift == "release-repository":
        manifest["runtimeRelease"]["repository"] = "other/voxleaf"
    elif drift == "release-tag":
        manifest["runtimeRelease"]["tag"] = "chatterbox-runtime-v7"
    elif drift == "modules":
        manifest["runtimeModules"].append("chatterbox_service_v2.py")
    else:
        manifest["modelFiles"][0]["sha256"] = "0" * 64
    recipe.write_bytes(cli.render_manifest(manifest))
    with pytest.raises(ReleaseChatterboxError, match="source-manifest-invalid"):
        cli.load_source_manifest(tmp_path, package_version="9")


def test_v9_rejects_unsynchronised_build_before_access(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(cli, "repository_root", Mock(side_effect=AssertionError("early access")))
    with pytest.raises(ReleaseChatterboxError, match="security-sync-required"):
        cli.main(["build", "--package-version", "9", "--no-sync"])


def test_v9_rejects_corrupt_frozen_blob_before_sync_or_output(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(chatterbox_sources, "_read_git_blob", Mock(return_value=b"corrupt"))
    monkeypatch.setattr(cli, "_synchronise_environment", Mock(side_effect=AssertionError))
    with pytest.raises(ReleaseChatterboxError, match="source-invalid"):
        cli.build_package(package_version="9", output_root=tmp_path)
    assert not (tmp_path / "v9").exists()


def test_v9_sync_requires_its_own_hashed_lock(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    run = Mock()
    monkeypatch.setattr(subprocess, "run", run)
    environment = tmp_path / "environment"
    cli._synchronise_environment(tmp_path, environment, package_version="9")
    assert run.call_args.args[0] == [
        "uv",
        "pip",
        "sync",
        "--python",
        str(environment / "Scripts/python.exe"),
        str(tmp_path / PackageLayout("9").lock_path),
        "--require-hashes",
    ]


def test_v9_local_receipt_binds_frozen_sources_lock_and_parts(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    """Exercise real staging and verification with synthetic Python and loader inputs."""
    root = repository_root()
    layout = PackageLayout("9")
    dist = layout.dist(root, tmp_path)
    python = tmp_path / "embedded.zip"
    with zipfile.ZipFile(python, "w") as archive:
        archive.writestr("python.exe", b"synthetic")
        archive.writestr("python312._pth", b"")

    def sync(root: Path, environment: Path, *, package_version: str) -> None:
        assert package_version == "9"
        site = environment / "Lib/site-packages"
        (site / "tokenizers-0.23.1.dist-info").mkdir(parents=True)
        (site / "chatterbox").mkdir()
        (site / "chatterbox/mtl_tts.py").write_text(
            "torch.load('a', weights_only=True)\n" * 3 + "load_safetensors('b')\n"
        )

    monkeypatch.setattr(cli, "_synchronise_environment", sync)
    monkeypatch.setattr(cli, "_download_artifact", Mock(return_value=python))
    measurement = cli.build_package(package_version="9", output_root=tmp_path)
    path = dist / "local-build-evidence-v9.json"
    receipt = json.loads(path.read_bytes())
    assert receipt["distribution"] == {"published": False, "admitted": False}
    assert receipt["authority"]["dependencyLockSha256"] == sha256_file(root / layout.lock_path)
    assert receipt["measurements"]["archiveSha256"] == measurement.archive_sha256
    assert len(receipt["sources"]) == 9
    assert receipt["parts"][0]["filename"] == layout.archive + ".part-001"
    args = ["check-local", "--package-version", "9", "--output-root", str(tmp_path)]
    assert cli.main(args) == 0
    assert (
        capsys.readouterr().out.strip()
        == "chatterbox-optional-v9-local:current-unpublished-unadmitted"
    )
    receipt["distribution"]["admitted"] = True
    path.write_bytes(cli.render_manifest(receipt))
    with pytest.raises(ReleaseChatterboxError, match="runtime-invalid"):
        cli.main(args)
    receipt["distribution"]["admitted"] = False
    path.write_bytes(cli.render_manifest(receipt))
    (dist / receipt["parts"][0]["filename"]).write_bytes(b"tampered")
    with pytest.raises(ReleaseChatterboxError, match="archive-failed"):
        cli.main(args)


@pytest.mark.parametrize(
    "command", ["check-acquisition", "write-acquisition", "reconcile-evidence"]
)
def test_v9_has_no_acquisition_dispatch(
    command: str, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    for name in ("load_acquisition_manifest", "reconcile_runtime_evidence"):
        monkeypatch.setattr(cli, name, Mock(side_effect=AssertionError("historical dispatch")))
    with pytest.raises(SystemExit) as exc:
        cli.main([command, "--package-version", "9", "--publication", "unused"])
    assert exc.value.code == 2
    assert "version 9 is local-only and has no acquisition authority" in capsys.readouterr().err


@pytest.mark.parametrize(
    "script,arguments,reason",
    [
        (
            "test-chatterbox-v6-security.py",
            ["--baseline", "--v9", "--temporary-root"],
            "not allowed",
        ),
        (
            "test-chatterbox-runtime-smoke.py",
            ["--language", "es", "--package-version", "10", "--models"],
            "invalid choice",
        ),
    ],
)
def test_invalid_probe_arguments_fail_before_work(
    tmp_path: Path, script: str, arguments: list[str], reason: str
) -> None:
    result = subprocess.run(
        [
            sys.executable,
            "-I",
            "-B",
            str(repository_root() / "scripts" / script),
            *arguments,
            str(tmp_path),
        ],
        timeout=10,
        capture_output=True,
        check=False,
    )
    assert result.returncode == 2
    assert reason in result.stderr.decode()
    assert not list(tmp_path.iterdir())
