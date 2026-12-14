"""Versioned Chatterbox source and inherited acquisition authority."""

from __future__ import annotations

import copy
import re
from collections.abc import Mapping
from pathlib import Path
from typing import Final, Literal, cast

from .chatterbox_integrity import (
    MAXIMUM_PART_BYTES,
    PackageLayout,
    PackageVersion,
    ReleaseChatterboxError,
    _array,
    _artifact,
    _load_json,
    _object,
    _positive,
    _sha256,
    _text,
    render_manifest,
    repository_root,
    safe_relative_path,
    sha256_file,
)
from .chatterbox_sources import (
    LOCAL_RUNTIME_MODULES,
    PROVIDER_LOSS_RUNTIME_MODULES,
)

HISTORICAL_FIRST_RUNTIME_PART_URL: Final = "https://github.com/mmjosedaniel/voxleaf/releases/download/chatterbox-runtime-v2/voxleaf-chatterbox-runtime-v2.zip.part-001"
HISTORICAL_INSTALLED_BYTES: Final = 8_228_465_805
INSTALLED_BYTES_CORRECTION: Final = 37_504
CURRENT_INSTALLED_BYTES: Final = HISTORICAL_INSTALLED_BYTES + INSTALLED_BYTES_CORRECTION
CURRENT_DOWNLOAD_BYTES: Final = 8_231_893_387
CURRENT_TEMPORARY_BYTES: Final = 13_254_834_850
CURRENT_MINIMUM_FREE_BYTES: Final = 20_000_000_000
REPRESENTATIVE_COLD_START_ROUNDED_SECONDS: Final = 83
CHATTERBOX_SOURCE: Final = (
    "https://github.com/resemble-ai/chatterbox/tree/5de7a54aa4e5e2baadb0182dde554908b48b85c2"
)
MODEL_CARD_SOURCE: Final = (
    "https://huggingface.co/ResembleAI/chatterbox/tree/5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18"
)
PERTH_SOURCE: Final = (
    "https://github.com/resemble-ai/perth/tree/ce86c2b567491eef3108ed3c137bd7bf1ddda52e"
)
_V9_PERTH_REPOSITORY: Final = "https://github.com/resemble-ai/Perth"
_V9_PERTH_REVISION: Final = "ce86c49d029f42272c1902eccb675556b9ed2330"
_V9_PERTH_SOURCE: Final = f"{_V9_PERTH_REPOSITORY}/tree/{_V9_PERTH_REVISION}"


def load_source_manifest(
    root: Path | None = None, *, package_version: PackageVersion
) -> dict[str, object]:
    base = root or repository_root()
    layout = PackageLayout(package_version)
    manifest = _load_json(
        base / f"services/tts/release/optional/chatterbox/{layout.source_manifest}",
        "chatterbox-package-source-manifest-invalid",
    )
    expected = {
        "schemaVersion",
        "packageId",
        "packageVersion",
        "platform",
        "profileId",
        "python",
        "chatterboxLock",
        "modelFiles",
        "runtimeModules",
        "runtimeRelease",
        "provenance",
    }
    if set(manifest) != expected:
        raise ReleaseChatterboxError("chatterbox-package-source-manifest-invalid")
    if (
        manifest["schemaVersion"] != 2
        or manifest["packageId"] != layout.directory
        or manifest["packageVersion"] != layout.version
        or manifest["platform"] != "windows-x86_64"
        or manifest["profileId"] != "chatterbox-multilingual-v3-cuda-bf16-default-v4"
    ):
        raise ReleaseChatterboxError("chatterbox-package-source-manifest-invalid")
    python = _object(manifest["python"], "chatterbox-package-source-manifest-invalid")
    if set(python) != {"version", "artifact"} or python["version"] != "3.12.10":
        raise ReleaseChatterboxError("chatterbox-package-source-manifest-invalid")
    _artifact(python["artifact"])
    lock = _object(manifest["chatterboxLock"], "chatterbox-package-source-manifest-invalid")
    if set(lock) != {"path", "sha256"}:
        raise ReleaseChatterboxError("chatterbox-package-source-manifest-invalid")
    if lock["path"] != layout.lock_path:
        raise ReleaseChatterboxError("chatterbox-package-source-manifest-invalid")
    _sha256(lock["sha256"], "chatterbox-package-source-manifest-invalid")
    model_files = _array(manifest["modelFiles"], "chatterbox-package-source-manifest-invalid")
    expected_model_files = {
        "t3_mtl23ls_v3.safetensors",
        "s3gen.pt",
        "ve.pt",
        "conds.pt",
        "grapheme_mtl_merged_expanded_v1.json",
        "Cangjie5_TC.json",
    }
    if len(model_files) != len(expected_model_files):
        raise ReleaseChatterboxError("chatterbox-package-source-manifest-invalid")
    names: set[str] = set()
    for raw_file in model_files:
        artifact = _object(raw_file, "chatterbox-package-source-manifest-invalid")
        if set(artifact) != {"filename", "sha256", "sizeBytes", "url"}:
            raise ReleaseChatterboxError("chatterbox-package-source-manifest-invalid")
        filename = _text(artifact["filename"], "chatterbox-package-source-manifest-invalid")
        safe_relative_path(filename)
        names.add(filename)
        _sha256(artifact["sha256"], "chatterbox-package-source-manifest-invalid")
        _positive(artifact["sizeBytes"], "chatterbox-package-source-manifest-invalid")
        expected_url = (
            "https://huggingface.co/ResembleAI/chatterbox/resolve/"
            "5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18/"
            f"{filename}"
        )
        if artifact["url"] != expected_url:
            raise ReleaseChatterboxError("chatterbox-package-source-manifest-invalid")
    if names != expected_model_files:
        raise ReleaseChatterboxError("chatterbox-package-source-manifest-invalid")
    provenance = _object(manifest["provenance"], "chatterbox-package-source-manifest-invalid")
    if provenance != {
        "chatterboxSource": CHATTERBOX_SOURCE,
        "modelCard": MODEL_CARD_SOURCE,
        "perthSource": _V9_PERTH_SOURCE if package_version == "9" else PERTH_SOURCE,
    }:
        raise ReleaseChatterboxError("chatterbox-package-source-manifest-invalid")
    modules = _array(manifest["runtimeModules"], "chatterbox-package-source-manifest-invalid")
    if not modules or any(not isinstance(module, str) for module in modules):
        raise ReleaseChatterboxError("chatterbox-package-source-manifest-invalid")
    if len(set(cast(list[str], modules))) != len(modules):
        raise ReleaseChatterboxError("chatterbox-package-source-manifest-invalid")
    release = _object(manifest["runtimeRelease"], "chatterbox-package-source-manifest-invalid")
    expected_release: dict[str, object] = {
        "maximumPartBytes": MAXIMUM_PART_BYTES,
        "maximumParts": 4,
        "repository": HISTORICAL_FIRST_RUNTIME_PART_URL.removeprefix(
            "https://github.com/"
        ).partition("/releases/download/")[0],
        "tag": f"chatterbox-runtime-v{layout.version}",
    }
    if package_version in {"4", "8"}:
        expected_release = _local_release()
    if release != expected_release:
        raise ReleaseChatterboxError("chatterbox-package-source-manifest-invalid")
    if package_version == "3" and manifest != successor_source_manifest(base):
        raise ReleaseChatterboxError("chatterbox-package-source-manifest-invalid")
    if package_version == "4" and manifest != local_source_manifest(base):
        raise ReleaseChatterboxError("chatterbox-package-source-manifest-invalid")
    if package_version == "8" and manifest != provider_loss_source_manifest(base):
        raise ReleaseChatterboxError("chatterbox-package-source-manifest-invalid")
    if package_version in {"5", "6", "7", "9"} and manifest != security_source_manifest(
        base, package_version=package_version
    ):
        raise ReleaseChatterboxError("chatterbox-package-source-manifest-invalid")
    return manifest


def successor_source_manifest(root: Path | None = None) -> dict[str, object]:
    """Derive v3 from immutable v2 provenance and the measured successor lock."""

    base = root or repository_root()
    layout = PackageLayout("3")
    manifest = copy.deepcopy(load_source_manifest(base, package_version="2"))
    manifest["packageId"] = layout.directory
    manifest["packageVersion"] = layout.version
    manifest["chatterboxLock"] = {
        "path": layout.lock_path,
        "sha256": sha256_file(base / layout.lock_path),
    }
    modules = cast(list[str], manifest["runtimeModules"])
    manifest["runtimeModules"] = modules + [
        "generated/__init__.py",
        "generated/protocol_schemas.py",
    ]
    release = cast(dict[str, object], manifest["runtimeRelease"])
    release["tag"] = "chatterbox-runtime-v3"
    return manifest


def _check_v9_perth_archive(lock: Path) -> None:
    """Bind the v9 tree to the one approved direct archive in the generated lock."""

    try:
        lines = lock.read_text(encoding="utf-8").splitlines()
    except (OSError, UnicodeError):
        raise ReleaseChatterboxError("chatterbox-package-source-manifest-invalid") from None
    entries = [line for line in lines if re.match(r"\s*resemble[-_.]+perth\b", line, re.IGNORECASE)]
    archive = f"{_V9_PERTH_REPOSITORY}/archive/{_V9_PERTH_REVISION}.zip"
    if entries != [f"resemble-perth @ {archive} \\"]:
        raise ReleaseChatterboxError("chatterbox-package-source-manifest-invalid")


def security_source_manifest(
    root: Path | None = None, *, package_version: Literal["5", "6", "7", "9"]
) -> dict[str, object]:
    """Keep the frozen runtime/model closure with an independent security lock."""

    base = root or repository_root()
    predecessors: dict[str, PackageVersion] = {"5": "3", "6": "5", "7": "6", "9": "7"}
    if package_version not in predecessors:
        raise ReleaseChatterboxError("chatterbox-package-version-invalid")
    layout = PackageLayout(package_version)
    previous_version = predecessors[package_version]
    manifest = copy.deepcopy(load_source_manifest(base, package_version=previous_version))
    manifest["packageId"] = layout.directory
    manifest["packageVersion"] = layout.version
    manifest["chatterboxLock"] = {
        "path": layout.lock_path,
        "sha256": sha256_file(base / layout.lock_path),
    }
    if package_version == "9":
        _check_v9_perth_archive(base / layout.lock_path)
        cast(dict[str, object], manifest["provenance"])["perthSource"] = _V9_PERTH_SOURCE
    cast(dict[str, object], manifest["runtimeRelease"])["tag"] = (
        f"chatterbox-runtime-v{package_version}"
    )
    return manifest


def write_security_source_manifest(
    root: Path | None = None, *, package_version: Literal["9"]
) -> Path:
    if package_version != "9":
        raise ReleaseChatterboxError("chatterbox-package-version-invalid")
    base = root or repository_root()
    manifest = security_source_manifest(base, package_version=package_version)
    target = base / "services/tts/release/optional/chatterbox/source-manifest-v9.json"
    target.write_bytes(render_manifest(manifest))
    return target


def local_source_manifest(root: Path | None = None) -> dict[str, object]:
    """Keep the v3 lock/models while describing only an unpublished local v4."""

    manifest = successor_source_manifest(root)
    manifest["packageId"] = PackageLayout("4").directory
    manifest["packageVersion"] = "4"
    manifest["runtimeModules"] = list(LOCAL_RUNTIME_MODULES)
    manifest["runtimeRelease"] = _local_release()
    return manifest


def _local_release() -> dict[str, object]:
    return {
        "maximumPartBytes": MAXIMUM_PART_BYTES,
        "maximumParts": 4,
        "published": False,
        "admitted": False,
    }


def provider_loss_source_manifest(root: Path | None = None) -> dict[str, object]:
    """Prepare a distinct producer with the exact v7 dependencies and model sources."""

    manifest = load_source_manifest(root, package_version="7")
    layout = PackageLayout("8")
    manifest["packageId"] = layout.directory
    manifest["packageVersion"] = layout.version
    manifest["runtimeModules"] = list(PROVIDER_LOSS_RUNTIME_MODULES)
    manifest["runtimeRelease"] = _local_release()
    return manifest


def write_local_source_manifest(root: Path | None = None) -> Path:
    base = root or repository_root()
    target = base / "services/tts/release/optional/chatterbox/source-manifest-v4.json"
    target.write_bytes(render_manifest(local_source_manifest(base)))
    return target


def write_provider_loss_source_manifest(root: Path | None = None) -> Path:
    base = root or repository_root()
    target = base / "services/tts/release/optional/chatterbox/source-manifest-v8.json"
    target.write_bytes(render_manifest(provider_loss_source_manifest(base)))
    return target


def render_successor_authority(manifest: Mapping[str, object]) -> bytes:
    """Keep the closed two-language authority compatible with repository formatting."""

    return render_manifest(manifest).replace(
        b'"languages": [\n    "en",\n    "es"\n  ]', b'"languages": ["en", "es"]'
    )


def load_acquisition_manifest(root: Path | None = None) -> dict[str, object]:
    """Validate the checked-in native v2 acquisition authority without networking."""

    base = root or repository_root()
    source = load_source_manifest(base, package_version="2")
    manifest = _load_json(
        base / "services/tts/release/optional/chatterbox/optional-package-manifest-v2.json",
        "chatterbox-acquisition-manifest-invalid",
    )
    availability = manifest.get("availability")
    if (
        manifest.get("schemaVersion") != 2
        or not isinstance(availability, str)
        or availability not in {"withheld", "downloadable"}
        or manifest.get("languages") != ["en", "es"]
    ):
        raise ReleaseChatterboxError("chatterbox-acquisition-manifest-invalid")
    identity = _object(manifest.get("identity"), "chatterbox-acquisition-manifest-invalid")
    runtime = _object(manifest.get("runtime"), "chatterbox-acquisition-manifest-invalid")
    requirements = _object(manifest.get("requirements"), "chatterbox-acquisition-manifest-invalid")
    if (
        identity.get("packageVersion") != "2"
        or identity.get("profileId") != source["profileId"]
        or identity.get("modelRevision") != "5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18"
        or runtime.get("releaseTag") != "chatterbox-runtime-v2"
    ):
        raise ReleaseChatterboxError("chatterbox-acquisition-manifest-invalid")
    if requirements != {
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
    }:
        raise ReleaseChatterboxError("chatterbox-acquisition-manifest-invalid")
    source_models: dict[str, dict[str, object]] = {}
    for value in _array(source["modelFiles"], "chatterbox-acquisition-manifest-invalid"):
        source_artifact = _object(value, "chatterbox-acquisition-manifest-invalid")
        filename = _text(source_artifact.get("filename"), "chatterbox-acquisition-manifest-invalid")
        source_models[filename] = source_artifact
    acquired = _array(manifest.get("modelArtifacts"), "chatterbox-acquisition-manifest-invalid")
    if len(acquired) != len(source_models):
        raise ReleaseChatterboxError("chatterbox-acquisition-manifest-invalid")
    for value in acquired:
        artifact = _object(value, "chatterbox-acquisition-manifest-invalid")
        acquired_filename = _text(
            artifact.get("filename"), "chatterbox-acquisition-manifest-invalid"
        )
        matching_source = source_models.get(acquired_filename)
        if matching_source is None or artifact != {
            "downloadBytes": matching_source["sizeBytes"],
            "filename": acquired_filename,
            "sha256": matching_source["sha256"],
            "url": matching_source["url"],
        }:
            raise ReleaseChatterboxError("chatterbox-acquisition-manifest-invalid")
    runtime_artifact = manifest.get("runtimeArtifact")
    runtime_correction = manifest.get("runtimeCorrection")
    if runtime_correction != {
        "acceptedRuntimeManifestSha256": (
            "cb5055580a28a0c97e50535a8317ea506081230b70e0099d8fe0194591e1c635"
        ),
        "files": [
            {
                "path": "runtime/Lib/site-packages/voxleaf_tts/generated/__init__.py",
                "sha256": "17a64d50b529456f687df12500bd11c344b421ca33d87e3aedc21c1cdad14033",
                "sizeBytes": 62,
            },
            {
                "path": ("runtime/Lib/site-packages/voxleaf_tts/generated/protocol_schemas.py"),
                "sha256": "6a00feebccaf7584f8304bd796661790c90efaa30b641b96d20fcd858a5f8650",
                "sizeBytes": 37_039,
            },
        ],
    }:
        raise ReleaseChatterboxError("chatterbox-acquisition-manifest-invalid")
    expected_runtime_artifact = {
        "archiveSha256": "af6b4f46f6b21df02d30cdfe992f77f9bda68111edd9042cd32a619c6376aee6",
        "installedBytes": 5_019_551_385,
        "parts": [
            {
                "downloadBytes": 1_900_000_000,
                "filename": "voxleaf-chatterbox-runtime-v2.zip.part-001",
                "sha256": "168f46ae0d11c132ef414732064e81337390be9f578a8f14346b2bdab7bd386b",
                "url": HISTORICAL_FIRST_RUNTIME_PART_URL,
            },
            {
                "downloadBytes": 1_900_000_000,
                "filename": "voxleaf-chatterbox-runtime-v2.zip.part-002",
                "sha256": "35a23ce31119f1ccd386b7b9a2e3dca48b6b2d8d66d83cf0c4d649a085967bee",
                "url": "https://github.com/mmjosedaniel/voxleaf/releases/download/chatterbox-runtime-v2/voxleaf-chatterbox-runtime-v2.zip.part-002",
            },
            {
                "downloadBytes": 1_222_941_463,
                "filename": "voxleaf-chatterbox-runtime-v2.zip.part-003",
                "sha256": "9959167239073cd14f84388e5965576b4caa6c2e28e02927aa4efd71c8e14101",
                "url": "https://github.com/mmjosedaniel/voxleaf/releases/download/chatterbox-runtime-v2/voxleaf-chatterbox-runtime-v2.zip.part-003",
            },
        ],
        "runtimeManifestSha256": "1bca3c4e5706771877ad837398e7930206c8f74eb03e9804a093a4c78f0b6262",
    }
    expected_measurements = {
        "coldStartSeconds": REPRESENTATIVE_COLD_START_ROUNDED_SECONDS,
        "downloadBytes": CURRENT_DOWNLOAD_BYTES,
        "installedBytes": CURRENT_INSTALLED_BYTES,
        "minimumFreeBytes": CURRENT_MINIMUM_FREE_BYTES,
        "temporaryBytes": CURRENT_TEMPORARY_BYTES,
    }
    withholding_reason = manifest.get("withholdingReason")
    if availability == "withheld":
        initial_withholding = (
            runtime_artifact is None
            and manifest.get("measurements") is None
            and withholding_reason == "runtime-artifacts-not-published"
        )
        published_withholding = (
            runtime_artifact == expected_runtime_artifact
            and manifest.get("measurements") is None
            and withholding_reason == "clean-host-validation-pending"
        )
        if not initial_withholding and not published_withholding:
            raise ReleaseChatterboxError("chatterbox-acquisition-manifest-invalid")
    elif (
        runtime_artifact != expected_runtime_artifact
        or manifest.get("measurements") != expected_measurements
        or "withholdingReason" in manifest
    ):
        raise ReleaseChatterboxError("chatterbox-acquisition-manifest-invalid")
    return manifest
