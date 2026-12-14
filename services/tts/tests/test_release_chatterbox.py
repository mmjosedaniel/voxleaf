from __future__ import annotations

import hashlib
import json
import os
import shutil
import zipfile
from pathlib import Path
from urllib import request as urllib_request

import pytest

from voxleaf_tts import release_chatterbox
from voxleaf_tts.packaging.chatterbox_authority import load_acquisition_manifest
from voxleaf_tts.release_chatterbox import (
    PackageLayout,
    PackageVersion,
    ReleaseChatterboxError,
    _configure_embedded_python,
    _copy_runtime_modules,
    _copy_successor_license,
    _zip_package,
    build_runtime_manifest,
    load_source_manifest,
    render_manifest,
    repository_root,
    safe_relative_path,
    split_archive,
    verify_package_tree,
    verify_safe_model_load_sites,
)


@pytest.mark.parametrize("scenario", ["cache-file", "mkdir-denied", "cleanup-denied"])
def test_saf_download_preparation_preserves_classified_failure_without_network(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, scenario: str
) -> None:
    cache = tmp_path / "cache"
    if scenario == "cache-file":
        cache.write_bytes(b"unrelated-cache-file")
    else:
        original_mkdir = Path.mkdir

        def mkdir(path: Path, *args: object, **kwargs: object) -> None:
            if path == cache:
                raise PermissionError("synthetic preparation denial")
            original_mkdir(path, *args, **kwargs)  # type: ignore[arg-type]

        monkeypatch.setattr(Path, "mkdir", mkdir)
        if scenario == "cleanup-denied":
            original_unlink = Path.unlink

            def unlink(path: Path, *args: object, **kwargs: object) -> None:
                if path.parent == cache:
                    raise PermissionError("synthetic cleanup denial")
                original_unlink(path, *args, **kwargs)  # type: ignore[arg-type]

            monkeypatch.setattr(Path, "unlink", unlink)

    def no_download(*args: object, **kwargs: object) -> None:
        pytest.fail("download attempted before preparation succeeded")

    monkeypatch.setattr(urllib_request, "urlopen", no_download)
    with pytest.raises(ReleaseChatterboxError, match="^chatterbox-package-download-failed$"):
        release_chatterbox._download_artifact(
            {
                "filename": "synthetic.zip",
                "sha256": "a" * 64,
                "sizeBytes": 1,
                "url": "https://invalid.example/synthetic.zip",
            },
            cache,
        )
    if scenario == "cache-file":
        assert cache.read_bytes() == b"unrelated-cache-file"


@pytest.mark.parametrize("failure", ["missing", "tampered", "different-wheel"])
def test_successor_license_rejects_incomplete_or_mismatched_closure(
    tmp_path: Path, failure: str
) -> None:
    root = tmp_path / "repo"
    relative = "services/tts/release/optional/chatterbox/licenses/tokenizers-0.23.1-LICENSE.txt"
    source = root / relative
    source.parent.mkdir(parents=True)
    if failure != "missing":
        shutil.copyfile(repository_root() / relative, source)
    if failure == "tampered":
        source.write_bytes(source.read_bytes() + b"tampered")
    environment = tmp_path / "environment"
    (
        environment
        / (
            "tokenizers-0.22.2.dist-info"
            if failure == "different-wheel"
            else "tokenizers-0.23.1.dist-info"
        )
    ).mkdir(parents=True)
    notices = tmp_path / "notices"
    with pytest.raises(ReleaseChatterboxError, match="tokenizers-license-invalid"):
        _copy_successor_license(root, notices, environment)
    assert not notices.exists()


def test_successor_license_copies_exact_upstream_bytes(tmp_path: Path) -> None:
    environment = tmp_path / "environment"
    (environment / "tokenizers-0.23.1.dist-info").mkdir(parents=True)
    notices = tmp_path / "notices"
    _copy_successor_license(repository_root(), notices, environment)
    expected = (
        repository_root()
        / "services/tts/release/optional/chatterbox/licenses/tokenizers-0.23.1-LICENSE.txt"
    )
    assert (notices / "python/tokenizers-0.23.1/LICENSE").read_bytes() == expected.read_bytes()


def _successor_root(root: Path) -> Path:
    for relative in (
        "services/tts/release/optional/chatterbox/source-manifest-v2.json",
        "services/tts/release/optional/chatterbox/source-manifest-v3.json",
        "services/tts/release/profiles/chatterbox-v3/requirements.lock",
    ):
        target = root / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(repository_root() / relative, target)
    return root


@pytest.mark.parametrize("version,lock_version", [("4", "3"), ("8", "7"), ("9", "9")])
def test_supported_layouts_isolate_outputs_and_use_reviewed_locks(
    tmp_path: Path, version: PackageVersion, lock_version: PackageVersion
) -> None:
    layout = PackageLayout(version)
    assert (
        layout.dist(tmp_path)
        == tmp_path / f"services/tts/release/optional/chatterbox/dist/v{version}"
    )
    assert layout.dist(tmp_path, tmp_path / "short") == tmp_path / f"short/v{version}"
    assert (
        layout.lock_path
        == f"services/tts/release/profiles/chatterbox-v{lock_version}/requirements.lock"
    )
    assert layout.directory == f"voxleaf-chatterbox-v{version}"
    assert layout.archive == f"voxleaf-chatterbox-runtime-v{version}.zip"
    assert layout.runtime_manifest == f"runtime-manifest-v{version}.json"
    with pytest.raises(ReleaseChatterboxError, match="output-root-invalid"):
        layout.dist(tmp_path, Path("relative"))


def test_unknown_package_layout_fails() -> None:
    with pytest.raises(ReleaseChatterboxError, match="chatterbox-package-version-invalid"):
        PackageLayout("10")  # type: ignore[arg-type]


def test_successor_input_changes_only_the_three_security_pins() -> None:
    profiles = repository_root() / "services/tts/release/profiles"
    original = (profiles / "chatterbox/requirements.in").read_text().splitlines()
    successor = (profiles / "chatterbox-v3/requirements.in").read_text().splitlines()
    expected = {
        "transformers==5.5.0": "transformers==5.17.0",
        "tokenizers==0.22.2": "tokenizers==0.23.1",
        "urllib3==2.7.0": "urllib3==2.8.0",
    }
    assert successor == [expected.get(line, line) for line in original]


def test_successor_source_preserves_provenance_and_adds_generated_closure(tmp_path: Path) -> None:
    root = _successor_root(tmp_path)
    original = load_source_manifest(root, package_version="2")
    original_bytes = (
        root / "services/tts/release/optional/chatterbox/source-manifest-v2.json"
    ).read_bytes()
    successor = load_source_manifest(root, package_version="3")
    assert successor["schemaVersion"] == 2
    assert successor["packageVersion"] == "3"
    assert successor["packageId"] == "voxleaf-chatterbox-v3"
    for field in ("modelFiles", "python", "profileId", "platform", "provenance"):
        assert successor[field] == original[field]
    assert successor["runtimeModules"] == original["runtimeModules"] + [  # type: ignore[operator]
        "generated/__init__.py",
        "generated/protocol_schemas.py",
    ]
    assert (
        root / "services/tts/release/optional/chatterbox/source-manifest-v2.json"
    ).read_bytes() == original_bytes


@pytest.mark.parametrize(
    "field,value", [("packageVersion", "2"), ("modelFiles", []), ("runtimeModules", ["service.py"])]
)
def test_successor_source_rejects_version_provenance_and_closure_tampering(
    tmp_path: Path, field: str, value: object
) -> None:
    root = _successor_root(tmp_path)
    path = root / "services/tts/release/optional/chatterbox/source-manifest-v3.json"
    manifest = json.loads(path.read_bytes())
    manifest[field] = value
    path.write_bytes(render_manifest(manifest))
    with pytest.raises(ReleaseChatterboxError, match="source-manifest-invalid"):
        load_source_manifest(root, package_version="3")


def test_successor_source_rejects_lock_drift(tmp_path: Path) -> None:
    root = _successor_root(tmp_path)
    lock = root / PackageLayout("3").lock_path
    lock.write_bytes(lock.read_bytes() + b"\n# changed\n")
    with pytest.raises(ReleaseChatterboxError, match="source-manifest-invalid"):
        load_source_manifest(root, package_version="3")


def test_v9_copies_generated_modules_and_verifies_archive_identity(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    root = tmp_path / "repo"
    source = load_source_manifest(package_version="9")
    modules = source["runtimeModules"]
    assert isinstance(modules, list)
    for module in modules:
        assert isinstance(module, str)
        _write_tree(root / "services/tts/src/voxleaf_tts", {module: module.encode()})
    monkeypatch.setattr(
        release_chatterbox,
        "resolve_runtime_sources",
        lambda _root, _manifest: {module: module.encode() for module in modules},
    )
    staging = tmp_path / "staging"
    _copy_runtime_modules(root, staging, source)
    manifest = build_runtime_manifest(staging, package_version="9")
    (staging / "runtime-manifest-v9.json").write_bytes(render_manifest(manifest))
    verify_package_tree(staging, manifest, package_version="9")
    archive = tmp_path / "runtime.zip"
    _zip_package(staging, archive, package_version="9")
    with zipfile.ZipFile(archive) as opened:
        assert all(name.startswith("voxleaf-chatterbox-v9/") for name in opened.namelist())
        assert any(name.endswith("generated/protocol_schemas.py") for name in opened.namelist())
    (staging / "runtime/Lib/site-packages/voxleaf_tts/generated/protocol_schemas.py").write_bytes(
        b"tampered"
    )
    with pytest.raises(ReleaseChatterboxError, match="runtime-invalid"):
        verify_package_tree(staging, manifest, package_version="9")


def _sha256(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


@pytest.fixture
def ncc_package_builder(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """Run real verification/promotion with tiny files, without sync or downloads."""

    def synchronise(root: Path, environment: Path, *, package_version: str) -> None:
        (environment / "Lib/site-packages").mkdir(parents=True, exist_ok=True)

    def extract(archive: Path, target: Path) -> None:
        _write_tree(target, {"python.exe": b"new synthetic runtime"})

    monkeypatch.setattr(release_chatterbox, "_synchronise_environment", synchronise)
    monkeypatch.setattr(release_chatterbox, "verify_safe_model_load_sites", lambda *a: None)
    monkeypatch.setattr(
        release_chatterbox, "_download_artifact", lambda *a: tmp_path / "unused.zip"
    )
    monkeypatch.setattr(release_chatterbox, "_extract_embedded_python", extract)

    def notices(
        root: Path, staging: Path, _site: Path, _source: object, *, package_version: PackageVersion
    ) -> None:
        layout = PackageLayout(package_version)
        _write_tree(
            staging,
            {
                layout.source_manifest: (
                    root / "services/tts/release/optional/chatterbox" / layout.source_manifest
                ).read_bytes(),
                "notices/requirements.lock": (root / layout.lock_path).read_bytes(),
                "notices/python/tokenizers-0.23.1/LICENSE": (
                    root
                    / "services/tts/release/optional/chatterbox/licenses"
                    / "tokenizers-0.23.1-LICENSE.txt"
                ).read_bytes(),
            },
        )

    monkeypatch.setattr(release_chatterbox, "_copy_notices", notices)
    for name in (
        "_configure_embedded_python",
        "_copy_tree",
    ):
        monkeypatch.setattr(release_chatterbox, name, lambda *a, **kw: None)
    return tmp_path / "output"


def test_ncc_promotion_failure_restores_previous_package(
    ncc_package_builder: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    dist = PackageLayout("9").dist(repository_root(), ncc_package_builder)
    target = dist / PackageLayout("9").directory
    previous = dist / f".{target.name}.previous"
    _write_tree(target, {"old.txt": b"previous valid tree"})
    replace = Path.replace

    def fail_promotion(path: Path, destination: Path) -> Path:
        if path.parent.name == ".s" and destination == target:
            raise OSError("injected promotion failure")
        return replace(path, destination)

    monkeypatch.setattr(Path, "replace", fail_promotion)
    with pytest.raises(OSError, match="injected promotion failure"):
        release_chatterbox.build_package(package_version="9", output_root=ncc_package_builder)
    assert (target / "old.txt").read_bytes() == b"previous valid tree"
    assert not previous.exists()
    assert not (dist / ".s").exists()


def test_ncc_failed_restore_preserves_backup_across_retry(
    ncc_package_builder: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    dist = PackageLayout("9").dist(repository_root(), ncc_package_builder)
    target = dist / PackageLayout("9").directory
    previous = dist / f".{target.name}.previous"
    _write_tree(target, {"old.txt": b"sole surviving tree"})
    replace = Path.replace
    restore_blocked = True

    def fail_moves(path: Path, destination: Path) -> Path:
        if path.parent.name == ".s" and destination == target:
            raise OSError("injected promotion failure")
        if path == previous and restore_blocked:
            raise OSError("injected restoration failure")
        return replace(path, destination)

    monkeypatch.setattr(Path, "replace", fail_moves)
    for _ in range(2):
        with pytest.raises(OSError):
            release_chatterbox.build_package(package_version="9", output_root=ncc_package_builder)
        assert not target.exists()
        assert (previous / "old.txt").read_bytes() == b"sole surviving tree"
    restore_blocked = False
    with pytest.raises(OSError, match="injected promotion failure"):
        release_chatterbox.build_package(package_version="9", output_root=ncc_package_builder)
    assert (target / "old.txt").read_bytes() == b"sole surviving tree"
    assert not previous.exists()


def test_ncc_successful_promotion_preserves_unrelated_tree(ncc_package_builder: Path) -> None:
    dist = PackageLayout("9").dist(repository_root(), ncc_package_builder)
    target = dist / PackageLayout("9").directory
    _write_tree(target, {"old.txt": b"previous tree"})
    _write_tree(dist, {"sentinel/keep.txt": b"unrelated"})
    result = release_chatterbox.build_package(package_version="9", output_root=ncc_package_builder)
    assert result.file_count > 0
    assert (target / "runtime/python.exe").read_bytes() == b"new synthetic runtime"
    assert not (target / "old.txt").exists()
    assert not (dist / f".{target.name}.previous").exists()
    assert (dist / "sentinel/keep.txt").read_bytes() == b"unrelated"


def _write_tree(root: Path, files: dict[str, bytes]) -> None:
    for relative, value in files.items():
        target = root / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(value)


def _manifest(files: dict[str, bytes]) -> dict[str, object]:
    return {
        "files": [
            {"path": path, "sha256": _sha256(value), "sizeBytes": len(value)}
            for path, value in sorted(files.items())
        ]
    }


@pytest.mark.parametrize("package_version", ["4", "8", "9"])
def test_runtime_module_copy_keeps_the_current_allowlist_and_excludes_nested_helpers(
    tmp_path: Path, package_version: PackageVersion, monkeypatch: pytest.MonkeyPatch
) -> None:
    manifest = load_source_manifest(package_version=package_version)
    modules = manifest["runtimeModules"]
    assert isinstance(modules, list)
    files = {module: module.encode() for module in modules}
    monkeypatch.setattr(
        release_chatterbox, "resolve_runtime_sources", lambda _root, _manifest: files
    )
    root, staging = tmp_path / "repo", tmp_path / "staging"
    _write_tree(root / "services/tts/src/voxleaf_tts", files)
    _write_tree(
        root / "services/tts/src/voxleaf_tts",
        {
            "packaging/chatterbox_integrity.py": b"maintainer integrity",
            "packaging/chatterbox_authority.py": b"maintainer authority",
            "packaging/nested/unlisted.py": b"nested maintainer helper",
        },
    )
    _copy_runtime_modules(root, staging, manifest)
    target = staging / "runtime/Lib/site-packages/voxleaf_tts"
    assert not (target / "packaging").exists()
    assert {
        path.relative_to(target).as_posix(): path.read_bytes()
        for path in target.rglob("*")
        if path.is_file()
    } == files


@pytest.mark.parametrize(
    "package_version,expected_size,expected_sha256",
    [
        # Fixed inputs rendered by the original builder at 7780331.
        ("4", 678, "47578876ba190f07c0f9fbbf223f3a0bfa37ccb821cbdd933be243fcd6d80e6e"),
        ("8", 681, "f522c73861355e8304262ccb9bcbc1dfbb247a08a9bfa8bc4b9e96a31dcdddf2"),
        ("9", 678, "38aebdde9cd49734bb88c947c8a10beb4b5f7384075d7e74507081157262c05a"),
    ],
)
def test_fixed_input_runtime_manifest_matches_versioned_baseline_bytes(
    tmp_path: Path, package_version: PackageVersion, expected_size: int, expected_sha256: str
) -> None:
    _write_tree(
        tmp_path,
        {
            "runtime/python.exe": b"python",
            "runtime/Lib/site-packages/voxleaf_tts/service.py": b"service",
        },
    )
    rendered = render_manifest(build_runtime_manifest(tmp_path, package_version=package_version))
    assert len(rendered) == expected_size
    assert _sha256(rendered) == expected_sha256


def test_source_manifest_closes_the_one_optional_profile_and_six_model_files() -> None:
    manifest = load_source_manifest(package_version="2")
    assert manifest["packageId"] == "voxleaf-chatterbox-v2"
    assert manifest["packageVersion"] == "2"
    assert manifest["profileId"] == "chatterbox-multilingual-v3-cuda-bf16-default-v4"
    assert manifest["platform"] == "windows-x86_64"
    model_files = manifest["modelFiles"]
    assert isinstance(model_files, list)
    assert len(model_files) == 6
    assert all(
        isinstance(artifact, dict)
        and str(artifact["url"]).startswith(
            "https://huggingface.co/ResembleAI/chatterbox/resolve/"
            "5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18/"
        )
        for artifact in model_files
    )


def test_acquisition_manifest_matches_the_runtime_and_official_model_authority() -> None:
    manifest = load_acquisition_manifest()
    assert manifest["schemaVersion"] == 2
    assert manifest["availability"] == "downloadable"
    runtime = manifest["runtimeArtifact"]
    assert isinstance(runtime, dict)
    assert len(runtime["parts"]) == 3
    assert sum(part["downloadBytes"] for part in runtime["parts"]) == 5_022_941_463
    assert manifest["measurements"] == {
        "coldStartSeconds": 83,
        "downloadBytes": 8_231_893_387,
        "installedBytes": 8_228_503_309,
        "minimumFreeBytes": 20_000_000_000,
        "temporaryBytes": 13_254_834_850,
    }
    assert "withholdingReason" not in manifest
    layout = manifest["layout"]
    assert isinstance(layout, dict)
    assert layout["installed"] == "cb/2"
    correction = manifest["runtimeCorrection"]
    assert isinstance(correction, dict)
    assert correction["acceptedRuntimeManifestSha256"] == (
        "cb5055580a28a0c97e50535a8317ea506081230b70e0099d8fe0194591e1c635"
    )
    correction_files = correction["files"]
    assert isinstance(correction_files, list)
    assert all(isinstance(record, dict) for record in correction_files)
    assert [record["path"] for record in correction_files if isinstance(record, dict)] == [
        "runtime/Lib/site-packages/voxleaf_tts/generated/__init__.py",
        "runtime/Lib/site-packages/voxleaf_tts/generated/protocol_schemas.py",
    ]
    assert manifest["requirements"] == {
        "measuredPeakDedicatedVramMiB": 3_644,
        "minimumAvailableDedicatedVramMiB": 4_668,
        "minimumAvailableRamMiB": 4_096,
        "minimumLogicalProcessors": 8,
        "minimumTotalDedicatedVramMiB": 5_632,
        "minimumTotalRamMiB": 24_576,
        "platform": "windows-x86_64",
        "precision": "bfloat16",
        "provider": "cuda",
        "recommendedTotalDedicatedVramMiB": 7_680,
    }


def test_published_withheld_manifest_rejects_runtime_identity_drift(tmp_path: Path) -> None:
    root = Path(__file__).resolve().parents[3]
    relative_files = (
        "services/tts/release/optional/chatterbox/source-manifest-v2.json",
        "services/tts/release/optional/chatterbox/optional-package-manifest-v2.json",
        "services/tts/release/profiles/chatterbox/requirements.lock",
    )
    for relative in relative_files:
        target = tmp_path / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes((root / relative).read_bytes())
    manifest_path = (
        tmp_path / "services/tts/release/optional/chatterbox/optional-package-manifest-v2.json"
    )
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["runtimeArtifact"]["parts"][0]["sha256"] = "0" * 64
    manifest_path.write_text(json.dumps(manifest), encoding="utf-8")

    with pytest.raises(
        ReleaseChatterboxError,
        match="^chatterbox-acquisition-manifest-invalid$",
    ):
        load_acquisition_manifest(tmp_path)


@pytest.mark.parametrize(
    "value",
    ["", ".", "../runtime/python.exe", "/runtime/python.exe", "C:/python.exe", "a\\b"],
)
def test_optional_runtime_paths_reject_unsafe_input(value: str) -> None:
    with pytest.raises(ReleaseChatterboxError, match="^chatterbox-package-invalid-path$"):
        safe_relative_path(value)


def test_optional_runtime_tree_accepts_only_the_exact_verified_files(tmp_path: Path) -> None:
    files = {
        "runtime/python.exe": b"python",
        "runtime/Lib/site-packages/voxleaf_tts/chatterbox_service.py": b"service",
        "models/s3gen.pt": b"model",
    }
    _write_tree(tmp_path, files)
    verify_package_tree(tmp_path, _manifest(files), package_version="9")

    (tmp_path / "stale.txt").write_text("stale", encoding="utf-8")
    with pytest.raises(ReleaseChatterboxError, match="^chatterbox-package-runtime-invalid$"):
        verify_package_tree(tmp_path, _manifest(files), package_version="9")


def test_generated_runtime_manifest_is_canonical_and_content_free(tmp_path: Path) -> None:
    _write_tree(
        tmp_path,
        {
            "runtime/python.exe": b"python",
            "models/t3_mtl23ls_v3.safetensors": b"model",
        },
    )
    rendered = render_manifest(build_runtime_manifest(tmp_path, package_version="9"))
    manifest = json.loads(rendered)
    assert rendered.endswith(b"\n")
    assert manifest["serviceModule"] == "voxleaf_tts.chatterbox_service"
    assert b"private-user-name" not in rendered
    assert b"Desktop" not in rendered


def test_runtime_archive_is_split_into_bounded_ordered_verified_parts(tmp_path: Path) -> None:
    archive = tmp_path / "voxleaf-chatterbox-runtime-v9.zip"
    archive.write_bytes(b"abcdefghij")

    parts = split_archive(archive, maximum_part_bytes=4)

    assert [part.filename for part in parts] == [
        "voxleaf-chatterbox-runtime-v9.zip.part-001",
        "voxleaf-chatterbox-runtime-v9.zip.part-002",
        "voxleaf-chatterbox-runtime-v9.zip.part-003",
    ]
    assert [part.size_bytes for part in parts] == [4, 4, 2]
    assert b"".join((tmp_path / part.filename).read_bytes() for part in parts) == b"abcdefghij"
    assert all(
        part.sha256 == hashlib.sha256((tmp_path / part.filename).read_bytes()).hexdigest()
        for part in parts
    )


def test_safe_model_loader_requires_safetensors_and_weights_only(tmp_path: Path) -> None:
    loader = tmp_path / "chatterbox/mtl_tts.py"
    loader.parent.mkdir(parents=True)
    loader.write_text(
        "\n".join(
            (
                "import torch",
                "from safetensors.torch import load_file as load_safetensors",
                "a = torch.load('conds.pt', weights_only=True)",
                "b = torch.load('ve.pt', weights_only=True)",
                "c = torch.load('s3gen.pt', weights_only=True)",
                "d = load_safetensors('t3.safetensors')",
            )
        ),
        encoding="utf-8",
    )
    verify_safe_model_load_sites(tmp_path)

    loader.write_text("import torch\na = torch.load('conds.pt')\n", encoding="utf-8")
    with pytest.raises(ReleaseChatterboxError, match="^chatterbox-package-safe-loader-invalid$"):
        verify_safe_model_load_sites(tmp_path)


def test_embedded_runtime_enables_only_its_private_site_packages(tmp_path: Path) -> None:
    pth = tmp_path / "python312._pth"
    pth.write_text("python312.zip\n.\n#import site\n", encoding="utf-8")

    _configure_embedded_python(tmp_path)

    assert pth.read_text(encoding="utf-8") == (
        "python312.zip\n.\nLib\\site-packages\nimport site\n"
    )


@pytest.mark.parametrize(
    "stage", ["zip", "receipt", "promote-archive", "promote-part", "promote-receipt"]
)
def test_spm_chatterbox_preserves_previous_set(
    ncc_package_builder: Path, monkeypatch: pytest.MonkeyPatch, stage: str
) -> None:
    layout = PackageLayout("9")
    dist = layout.dist(repository_root(), ncc_package_builder)
    target = dist / layout.directory
    _write_tree(target, {"old.txt": b"old runtime"})
    files = {
        layout.archive: b"old zip",
        f"{layout.archive}.part-001": b"old part",
        "local-build-evidence-v9.json": b"old evidence",
    }
    _write_tree(dist, files | {"unrelated.txt": b"keep"})
    replace = Path.replace

    def fail(*args: object, **kwargs: object) -> None:
        raise OSError("injected failure")

    if stage == "zip":
        monkeypatch.setattr(release_chatterbox, "_zip_package", fail)
    elif stage == "receipt":
        monkeypatch.setattr(release_chatterbox, "_local_package_receipt", fail)
    else:
        name = {
            "promote-archive": layout.archive,
            "promote-part": f"{layout.archive}.part-001",
            "promote-receipt": "local-build-evidence-v9.json",
        }[stage]

        def fail_replace(path: Path, destination: Path) -> Path:
            if destination == dist / name and not path.name.endswith(".previous"):
                fail()
            return replace(path, destination)

        monkeypatch.setattr(Path, "replace", fail_replace)
    with pytest.raises((OSError, ReleaseChatterboxError)):
        release_chatterbox.build_package(package_version="9", output_root=ncc_package_builder)
    assert (target / "old.txt").read_bytes() == b"old runtime"
    assert {name: (dist / name).read_bytes() for name in files} == files
    assert (dist / "unrelated.txt").read_bytes() == b"keep"


@pytest.mark.parametrize("payload", [b"", b"12345"])
def test_spm_split_rejects_invalid_count_without_removing_parts(
    tmp_path: Path, payload: bytes
) -> None:
    archive = tmp_path / "runtime.zip"
    archive.write_bytes(payload)
    part = tmp_path / "runtime.zip.part-001"
    part.write_bytes(b"old")
    with pytest.raises(ReleaseChatterboxError, match="runtime-too-large"):
        split_archive(archive, maximum_part_bytes=1)
    assert part.read_bytes() == b"old"


@pytest.mark.parametrize("operation", ["read", "write"])
def test_spm_split_io_failure_preserves_previous_parts(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, operation: str
) -> None:
    archive = tmp_path / "runtime.zip"
    archive.write_bytes(b"12345678")
    _write_tree(tmp_path, {"runtime.zip.part-001": b"old one", "runtime.zip.part-002": b"old two"})
    original = Path.open

    def fail_open(path: Path, mode: str = "r", *args: object, **kwargs: object) -> object:
        if (operation == "read" and path == archive and mode == "rb") or (
            operation == "write" and path.name.endswith("part-002") and path.parent != tmp_path
        ):
            raise OSError("injected part IO failure")
        return original(path, mode, *args, **kwargs)  # type: ignore[call-overload]

    monkeypatch.setattr(Path, "open", fail_open)
    with pytest.raises(ReleaseChatterboxError):
        split_archive(archive, maximum_part_bytes=4)
    assert (tmp_path / "runtime.zip.part-001").read_bytes() == b"old one"
    assert (tmp_path / "runtime.zip.part-002").read_bytes() == b"old two"


def _snapshot(root: Path) -> dict[str, str]:
    return {
        path.relative_to(root).as_posix(): (
            hashlib.sha256(path.read_bytes()).hexdigest() if path.is_file() else "directory"
        )
        for path in root.rglob("*")
    }


def test_spm_split_success_removes_stale_parts_only_after_preparation(tmp_path: Path) -> None:
    archive = tmp_path / "runtime.zip"
    archive.write_bytes(b"new")
    _write_tree(
        tmp_path,
        {
            "runtime.zip.part-001": b"old",
            "runtime.zip.part-004": b"stale",
            "runtime.zip.part-001.bak": b"backup",
            "runtime.zip.part-notes/keep": b"notes",
            "sentinel": b"keep",
        },
    )
    expected = _snapshot(tmp_path)
    del expected["runtime.zip.part-004"]
    expected["runtime.zip.part-001"] = expected["runtime.zip"]
    parts = split_archive(archive, maximum_part_bytes=4)
    assert len(parts) == 1
    assert parts[0].filename == "runtime.zip.part-001"
    assert _snapshot(tmp_path) == expected


@pytest.mark.parametrize("conflict", ["part", "stale", "backup", "workspace"])
def test_split_refuses_unowned_directory_before_replacement(tmp_path: Path, conflict: str) -> None:
    archive = tmp_path / "runtime.zip"
    archive.write_bytes(b"new")
    obstacle = (
        tmp_path
        / {
            "part": "runtime.zip.part-001",
            "stale": "runtime.zip.part-004",
            "backup": ".runtime.zip.part-002.previous",
            "workspace": f".runtime.zip.parts-{os.getpid()}",
        }[conflict]
    )
    _write_tree(obstacle, {"keep": b"unrelated"})
    if conflict != "part":
        (tmp_path / "runtime.zip.part-001").write_bytes(b"old")
    before = _snapshot(tmp_path)
    reason = "archive-failed" if conflict == "workspace" else "recovery-required"
    try:
        with pytest.raises(ReleaseChatterboxError, match=reason):
            split_archive(archive)
    finally:
        assert _snapshot(tmp_path) == before

    obstacle.rename(tmp_path / "saved")
    expected = _snapshot(tmp_path)
    expected["runtime.zip.part-001"] = expected["runtime.zip"]
    split_archive(archive)
    assert _snapshot(tmp_path) == expected


@pytest.mark.parametrize("conflict", ["lookalikes", "part", "workspace"])
def test_builder_refuses_ambiguous_outputs_before_replacement(
    ncc_package_builder: Path, conflict: str
) -> None:
    layout = PackageLayout("9")
    dist = layout.dist(repository_root(), ncc_package_builder)

    def build() -> None:
        release_chatterbox.build_package(package_version="9", output_root=ncc_package_builder)

    build()
    original = _snapshot(dist)
    if conflict == "lookalikes":
        obstacles = [dist / f"{layout.archive}.part-001.bak", dist / f"{layout.archive}.part-notes"]
        obstacles[0].write_bytes(b"backup")
        _write_tree(obstacles[1], {"keep": b"notes"})
        with pytest.raises(ReleaseChatterboxError, match="archive-failed"):
            release_chatterbox.check_local_package(
                package_version="9", output_root=ncc_package_builder
            )
    else:
        obstacles = [dist / (".s" if conflict == "workspace" else f"{layout.archive}.part-004")]
        _write_tree(obstacles[0], {"keep": b"another owner"})
    before = _snapshot(dist)
    try:
        with pytest.raises(ReleaseChatterboxError, match="staging-failed|recovery-required"):
            build()
    finally:
        assert _snapshot(dist) == before

    for obstacle in obstacles:
        obstacle.rename(ncc_package_builder / obstacle.name)
    (dist / f"{layout.archive}.part-004").write_bytes(b"stale")
    build()
    assert _snapshot(dist) == original
    release_chatterbox.check_local_package(package_version="9", output_root=ncc_package_builder)


@pytest.mark.parametrize(
    "version,fault",
    [
        ("9", "mismatch"),
        ("8", "mismatch"),
        ("9", "backed-mismatch"),
        ("8", "missing-tree"),
        ("9", "invalid-zip"),
        ("9", "tree-only-mismatch"),
        ("8", "zip-directory"),
    ],
)
def test_builder_preflights_recovery_before_any_move(
    ncc_package_builder: Path,
    monkeypatch: pytest.MonkeyPatch,
    version: PackageVersion,
    fault: str,
) -> None:
    layout = PackageLayout(version)
    dist = layout.dist(repository_root(), ncc_package_builder)
    tree = dist / layout.directory
    archive = dist / layout.archive
    _write_tree(tree, {"marker": b"good"})
    release_chatterbox._zip_package(tree, archive, package_version=version)
    payload = archive.read_bytes()
    limit = (len(payload) + 1) // 2
    if fault == "invalid-zip":
        archive.write_bytes(b"?" * len(payload))
    first, second = split_archive(archive, maximum_part_bytes=limit)
    restores: list[tuple[Path, Path]] = []

    def back_up(target: Path) -> Path:
        backup = target.with_name(f".{target.name}.previous")
        target.rename(backup)
        restores.append((backup, target))
        return backup

    if fault in {"backed-mismatch", "tree-only-mismatch"}:
        tree = back_up(tree)
    if fault == "backed-mismatch":
        archive = back_up(archive)
    last = dist / second.filename
    if fault not in {"tree-only-mismatch", "zip-directory"}:
        last = back_up(last)
    assert (dist / first.filename).read_bytes() + last.read_bytes() == archive.read_bytes()
    saved = ncc_package_builder / "saved"
    if fault.endswith("mismatch"):
        (tree / "marker").write_bytes(b"evil")
    elif fault == "missing-tree":
        tree.rename(saved)
    elif fault == "zip-directory":
        archive.rename(saved)
        _write_tree(archive, {"keep": b"unrelated"})

    moves: list[tuple[Path, Path]] = []
    replace = Path.replace

    def observe(path: Path, destination: Path) -> Path:
        moves.append((path, destination))
        return replace(path, destination)

    monkeypatch.setattr(Path, "replace", observe)
    before = _snapshot(dist)
    try:
        with pytest.raises(ReleaseChatterboxError, match="^chatterbox-package-recovery-required$"):
            release_chatterbox.build_package(
                package_version=version, output_root=ncc_package_builder
            )
    finally:
        assert (moves, _snapshot(dist)) == ([], before)

    if fault.endswith("mismatch"):
        (tree / "marker").write_bytes(b"good")
    elif fault == "missing-tree":
        saved.rename(tree)
    elif fault == "zip-directory":
        archive.rename(ncc_package_builder / "unrelated")
        saved.rename(archive)
    else:
        archive.write_bytes(payload)
        (dist / first.filename).write_bytes(payload[:limit])
        last.write_bytes(payload[limit:])
    release_chatterbox.build_package(package_version=version, output_root=ncc_package_builder)
    assert set(restores) <= set(moves)
    assert not list(dist.glob(".*.previous"))
    release_chatterbox.check_local_package(package_version=version, output_root=ncc_package_builder)


def test_builder_preserves_orphan_receipt_backup(
    ncc_package_builder: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    dist = PackageLayout("9").dist(repository_root(), ncc_package_builder)
    receipt = dist / ".local-build-evidence-v9.json.previous"
    _write_tree(dist, {receipt.name: b"sole receipt"})
    before = _snapshot(dist)
    moves: list[Path] = []
    replace = Path.replace

    def observe(path: Path, destination: Path) -> Path:
        moves.append(path)
        return replace(path, destination)

    with monkeypatch.context() as patch:
        patch.setattr(Path, "replace", observe)
        try:
            with pytest.raises(
                ReleaseChatterboxError, match="^chatterbox-package-recovery-required$"
            ):
                release_chatterbox.build_package(
                    package_version="9", output_root=ncc_package_builder
                )
        finally:
            assert (moves, _snapshot(dist)) == ([], before)

    saved = receipt.rename(ncc_package_builder / "saved")
    release_chatterbox.build_package(package_version="9", output_root=ncc_package_builder)
    release_chatterbox.check_local_package(package_version="9", output_root=ncc_package_builder)
    assert saved.read_bytes() == b"sole receipt"


def test_spm_chatterbox_receipt_matches_promoted_outputs(ncc_package_builder: Path) -> None:
    for _ in range(2):
        release_chatterbox.build_package(package_version="9", output_root=ncc_package_builder)
        release_chatterbox.check_local_package(package_version="9", output_root=ncc_package_builder)


@pytest.mark.parametrize("stage", ["rollback", "cleanup"])
def test_spm_chatterbox_retains_backup_with_truthful_commit_status(
    ncc_package_builder: Path, monkeypatch: pytest.MonkeyPatch, stage: str
) -> None:
    layout = PackageLayout("9")
    dist = layout.dist(repository_root(), ncc_package_builder)
    target = dist / layout.directory
    _write_tree(target, {"old.txt": b"old"})
    backup = dist / f".{target.name}.previous"
    replace = Path.replace
    remove = release_chatterbox._remove_output

    def fail_replace(path: Path, destination: Path) -> Path:
        if destination == dist / layout.archive or path == backup:
            raise OSError("injected rollback failure")
        return replace(path, destination)

    def fail_remove(path: Path) -> None:
        if path == backup:
            raise OSError("injected cleanup failure")
        remove(path)

    if stage == "rollback":
        monkeypatch.setattr(Path, "replace", fail_replace)
    else:
        monkeypatch.setattr(release_chatterbox, "_remove_output", fail_remove)
    with pytest.raises((OSError, ReleaseChatterboxError)) as error:
        release_chatterbox.build_package(package_version="9", output_root=ncc_package_builder)
    assert (backup / "old.txt").read_bytes() == b"old"
    if stage == "cleanup":
        assert "after-commit" in str(error.value)
        release_chatterbox.check_local_package(package_version="9", output_root=ncc_package_builder)
    else:
        assert not target.exists()


def test_spm_split_preserves_ambiguous_sole_stale_part_backup(tmp_path: Path) -> None:
    archive = tmp_path / "runtime.zip"
    archive.write_bytes(b"new")
    backup = tmp_path / ".runtime.zip.part-004.previous"
    backup.write_bytes(b"old fourth")
    with pytest.raises(ReleaseChatterboxError, match="recovery-required"):
        split_archive(archive, maximum_part_bytes=4)
    assert backup.read_bytes() == b"old fourth"
    assert not (tmp_path / "runtime.zip.part-004").exists()
    assert not (tmp_path / "runtime.zip.part-001").exists()


def test_rcf_04_receiptless_retired_part_cannot_rejoin_committed_archive(tmp_path: Path) -> None:
    archive = tmp_path / "runtime.zip"
    archive.write_bytes(b"new committed bytes")
    parts = split_archive(archive, maximum_part_bytes=7)
    backup = tmp_path / ".runtime.zip.part-004.previous"
    backup.write_bytes(b"old fourth")
    before = {path.name: path.read_bytes() for path in tmp_path.iterdir() if path.is_file()}
    with pytest.raises(ReleaseChatterboxError, match="recovery-required"):
        split_archive(archive, maximum_part_bytes=7)
    assert before == {path.name: path.read_bytes() for path in tmp_path.iterdir() if path.is_file()}
    assert (
        b"".join((tmp_path / part.filename).read_bytes() for part in parts) == archive.read_bytes()
    )


def test_rcf_04_restoration_failure_preserves_preflight_set(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    archive = tmp_path / "runtime.zip"
    archive.write_bytes(b"synthetic complete archive")
    parts = split_archive(archive, maximum_part_bytes=8)
    targets = [tmp_path / part.filename for part in parts]
    for target in targets[:2]:
        target.replace(target.with_name(f".{target.name}.previous"))
    before = {path.name: path.read_bytes() for path in tmp_path.iterdir()}
    replace = Path.replace

    def fail_second(path: Path, destination: Path) -> Path:
        if path.name.endswith("part-002.previous"):
            raise OSError("injected second restoration failure")
        return replace(path, destination)

    monkeypatch.setattr(Path, "replace", fail_second)
    with pytest.raises(OSError, match="second restoration"):
        release_chatterbox._recover_outputs(targets)
    assert before == {path.name: path.read_bytes() for path in tmp_path.iterdir()}


def test_rcf_04_recovers_only_coherent_missing_archive_parts(tmp_path: Path) -> None:
    archive = tmp_path / "runtime.zip"
    archive.write_bytes(b"synthetic complete archive")
    parts = split_archive(archive, maximum_part_bytes=8)
    missing = tmp_path / parts[1].filename
    backup = missing.with_name(f".{missing.name}.previous")
    missing.replace(backup)
    split_archive(archive, maximum_part_bytes=8)
    assert not backup.exists()
    assert (
        b"".join((tmp_path / part.filename).read_bytes() for part in parts) == archive.read_bytes()
    )


@pytest.mark.parametrize("retired_index", [2, 3, 4])
def test_raf_11_late_retired_backup_cleanup_retry_preserves_committed_set(
    ncc_package_builder: Path,
    monkeypatch: pytest.MonkeyPatch,
    retired_index: int,
) -> None:
    version: PackageVersion = "9"
    layout = PackageLayout(version)
    dist = layout.dist(repository_root(), ncc_package_builder)
    _write_tree(dist / layout.directory, {"old.txt": b"old"})
    _write_tree(dist, {layout.archive: b"old zip", "local-build-evidence-v9.json": b"old receipt"})
    for index in range(1, 5):
        (dist / f"{layout.archive}.part-{index:03d}").write_bytes(b"old part")
    retired = dist / f"{layout.archive}.part-{retired_index:03d}"
    backup = retired.with_name(f".{retired.name}.previous")
    remove = release_chatterbox._remove_output

    def fail_late_cleanup(path: Path) -> None:
        if path == backup:
            raise OSError("synthetic late cleanup failure")
        remove(path)

    with monkeypatch.context() as patch:
        patch.setattr(release_chatterbox, "_remove_output", fail_late_cleanup)
        with pytest.raises(ReleaseChatterboxError, match="cleanup-failed-after-commit"):
            release_chatterbox.build_package(
                package_version=version, output_root=ncc_package_builder
            )
    release_chatterbox.check_local_package(package_version=version, output_root=ncc_package_builder)
    before = {
        path.relative_to(dist): path.read_bytes() for path in dist.rglob("*") if path.is_file()
    }
    with pytest.raises(ReleaseChatterboxError, match="recovery-required"):
        release_chatterbox.build_package(package_version=version, output_root=ncc_package_builder)
    assert not retired.exists()
    assert before == {
        path.relative_to(dist): path.read_bytes() for path in dist.rglob("*") if path.is_file()
    }
    release_chatterbox.check_local_package(package_version=version, output_root=ncc_package_builder)
