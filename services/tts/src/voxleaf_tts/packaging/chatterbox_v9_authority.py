"""Admission authority for the published filelock and CCF-C05 refresh."""

from __future__ import annotations

import hashlib
from pathlib import Path
from typing import Final, NamedTuple, cast

from .chatterbox_authority import (
    CURRENT_MINIMUM_FREE_BYTES,
    REPRESENTATIVE_COLD_START_ROUNDED_SECONDS,
    load_acquisition_manifest,
    load_source_manifest,
    render_successor_authority,
)
from .chatterbox_integrity import (
    ReleaseChatterboxError,
    _commit_sha,
    _load_json,
    repository_root,
    sha256_file,
)
from .chatterbox_publication import publish_authority
from .chatterbox_sources import historical_sources, resolve_runtime_sources


class DeliveryPins(NamedTuple):
    commit: str
    release_id: int
    published_at: str
    asset_ids: tuple[int, int, int]


BUILD_COMMIT: Final = "1283448f9b9635a730cb86f9a2fd7948576786a6"
ORIGINAL_DELIVERY: Final = DeliveryPins(
    commit=BUILD_COMMIT,
    release_id=479_138_658,
    published_at="2026-12-12T04:17:25Z",
    asset_ids=(868_484_503, 868_506_292, 868_531_523),
)
DELIVERY: Final = DeliveryPins(
    commit="0193d32fc0643fe3045db4fe9d3ac5fb6f1efd30",
    release_id=482_046_135,
    published_at="2026-12-14T17:59:22Z",
    asset_ids=(880_909_518, 880_938_504, 880_970_641),
)
RELEASE_URL: Final = "https://github.com/mmjosedaniel/voxleaf/releases"
PREPARATION_REVIEW: Final = "P353-DIST-R1"
ARCHIVE_SHA256: Final = "84aeab013c82746531032f710a26c6993295f8bb16eb7118e97088815a8e7a62"
RUNTIME_SHA256: Final = "dc3a35119b505b44e1ec640d9b2ae099b35cb1211b7760f247f6870dced51e76"
SOURCE_SHA256: Final = "5e288f37ba638aadd67921664307cdf312f01d8269506a439ae03a31e3d0fdb3"
LOCK_SHA256: Final = "9e8384b06fe11075d463e5bd8058478648634cb66fff38111caebe40452843b1"
INSTALLED_BYTES: Final = 5_028_364_731
PARTS: Final = (
    (
        1_900_000_000,
        "ec0610db3462fe28434eb0e2f6d9605fe3ca0e5a5a1f751f128640bf2de3e421",
    ),
    (
        1_900_000_000,
        "64ecedf0f57e9d7e278e124b1bcf030808ff921bb65e1158fc667e6b39ca0be1",
    ),
    (
        1_231_935_515,
        "31df176b90870e740e6ac240b7101580c2b37397f34ddb3d2d66a62cbb55612c",
    ),
)
AUTHORITY_DIRECTORY: Final = "services/tts/release/optional/chatterbox"


def security_acquisition_manifest(root: Path | None = None) -> dict[str, object]:
    base = root or repository_root()
    source = load_source_manifest(base, package_version="9")
    lock = cast(dict[str, object], source["chatterboxLock"])
    if (
        sha256_file(base / AUTHORITY_DIRECTORY / "source-manifest-v9.json") != SOURCE_SHA256
        or lock["sha256"] != LOCK_SHA256
        or sha256_file(base / cast(str, lock["path"])) != LOCK_SHA256
    ):
        raise ReleaseChatterboxError("chatterbox-security-preparation-drift")
    # Validate the corrected registry in addition to the v3 entry point and adapter.
    resolve_runtime_sources(base, source)
    # Validate the entire original v3 closure, including the registry replaced in v9.
    load_source_manifest(base, package_version="3")
    sources = historical_sources(base, "3")
    manifest = load_acquisition_manifest(base)
    manifest.pop("runtimeCorrection")
    manifest["provenance"] = source["provenance"]
    cast(dict[str, object], manifest["identity"])["packageVersion"] = "9"
    cast(dict[str, object], manifest["layout"])["installed"] = "cb/9"
    runtime = cast(dict[str, object], manifest["runtime"])
    runtime["adapterSha256"] = hashlib.sha256(sources["chatterbox_adapter.py"]).hexdigest()
    runtime["serviceSha256"] = hashlib.sha256(sources["chatterbox_service.py"]).hexdigest()
    runtime["releaseTag"] = "chatterbox-runtime-v9"
    runtime["dependencyLock"] = source["chatterboxLock"]
    manifest["runtimeArtifact"] = {
        "archiveSha256": ARCHIVE_SHA256,
        "installedBytes": INSTALLED_BYTES,
        "runtimeManifestSha256": RUNTIME_SHA256,
        "parts": [
            {
                "downloadBytes": size,
                "filename": f"voxleaf-chatterbox-runtime-v9.zip.part-{index:03}",
                "sha256": digest,
                "url": (
                    f"{RELEASE_URL}/download/"
                    f"chatterbox-runtime-v9/voxleaf-chatterbox-runtime-v9.zip.part-{index:03}"
                ),
            }
            for index, (size, digest) in enumerate(PARTS, start=1)
        ],
    }
    model_bytes = sum(
        cast(int, model["sizeBytes"])
        for model in cast(list[dict[str, object]], source["modelFiles"])
    )
    archive_bytes = sum(size for size, _ in PARTS)
    manifest["measurements"] = {
        "coldStartSeconds": REPRESENTATIVE_COLD_START_ROUNDED_SECONDS,
        "downloadBytes": archive_bytes + model_bytes,
        "installedBytes": INSTALLED_BYTES + model_bytes,
        "temporaryBytes": 2 * archive_bytes + model_bytes,
        "minimumFreeBytes": CURRENT_MINIMUM_FREE_BYTES,
    }
    return manifest


def _publication_record(
    receipt: dict[str, object], manifest: dict[str, object], *, resolved_tag_commit: object
) -> dict[str, object]:
    """Keep only verified public metadata; reject drafts and mismatched assets."""

    invalid = "chatterbox-publication-invalid"
    published_at = receipt.get("published_at")
    # Only the exact historical receipt predates independent tag evidence.
    if DELIVERY == ORIGINAL_DELIVERY:
        if resolved_tag_commit is not None:
            raise ReleaseChatterboxError(invalid)
    elif (
        DELIVERY.commit == BUILD_COMMIT
        or _commit_sha(resolved_tag_commit, invalid) != DELIVERY.commit
    ):
        raise ReleaseChatterboxError(invalid)
    if (
        receipt.get("tag_name") != "chatterbox-runtime-v9"
        or receipt.get("target_commitish") != DELIVERY.commit
        or receipt.get("resolved_tag_commit", resolved_tag_commit) != resolved_tag_commit
        or receipt.get("draft") is not False
        or receipt.get("prerelease") is not True
        or type(receipt.get("id")) is not int
        or receipt["id"] != DELIVERY.release_id
        or published_at != DELIVERY.published_at
        or receipt.get("html_url") != f"{RELEASE_URL}/tag/chatterbox-runtime-v9"
    ):
        raise ReleaseChatterboxError(invalid)
    assets = receipt.get("assets")
    parts = cast(dict[str, object], manifest["runtimeArtifact"])["parts"]
    if not isinstance(assets, list) or len(assets) != len(PARTS):
        raise ReleaseChatterboxError(invalid)
    expected = [
        {
            "id": asset_id,
            "name": part["filename"],
            "size": part["downloadBytes"],
            "digest": f"sha256:{part['sha256']}",
            "browser_download_url": part["url"],
            "state": "uploaded",
        }
        for asset_id, part in zip(
            DELIVERY.asset_ids, cast(list[dict[str, object]], parts), strict=True
        )
    ]
    actual: list[dict[str, object]] = []
    for asset in assets:
        if (
            not isinstance(asset, dict)
            or type(asset.get("id")) is not int
            or type(asset.get("size")) is not int
        ):
            raise ReleaseChatterboxError(invalid)
        actual.append({key: asset.get(key) for key in expected[0]})
    if sorted(actual, key=lambda asset: str(asset["name"])) != expected:
        raise ReleaseChatterboxError(invalid)
    return {
        "id": receipt["id"],
        "html_url": receipt["html_url"],
        "tag_name": receipt["tag_name"],
        "target_commitish": receipt["target_commitish"],
        **({"resolved_tag_commit": resolved_tag_commit} if resolved_tag_commit is not None else {}),
        "draft": False,
        "prerelease": True,
        "published_at": published_at,
        "assets": expected,
    }


def _runtime_evidence(
    publication: dict[str, object], manifest: dict[str, object]
) -> dict[str, object]:
    return {
        "schemaVersion": 9,
        "authority": {
            "runtimeBuildCommitSha": BUILD_COMMIT,
            "preparationReview": PREPARATION_REVIEW,
            "sourceManifestSha256": SOURCE_SHA256,
            "dependencyLockSha256": LOCK_SHA256,
            "publication": "publication-v9.json",
        },
        "distribution": {
            "published": True,
            "prerelease": True,
            "runtimeReleaseTag": "chatterbox-runtime-v9",
            "publishedAt": publication["published_at"],
            "releaseId": publication["id"],
            **(
                {"deliveryCommitSha": publication["resolved_tag_commit"]}
                if "resolved_tag_commit" in publication
                else {}
            ),
        },
        "measurements": {
            "archiveSha256": ARCHIVE_SHA256,
            "runtimeManifestSha256": RUNTIME_SHA256,
            "runtimeArchiveBytes": sum(size for size, _ in PARTS),
            "runtimeInstalledBytes": INSTALLED_BYTES,
            "fileCount": 13_140,
            "reproducibility": "one-exact-reviewed-assembly-no-cross-environment-claim",
            "acquisition": manifest["measurements"],
        },
        "measurementProvenance": {
            "runtimeIdentityAndSizes": "reviewed-local-build-evidence-v9-and-publication-readback",
            "coldStartSeconds": "historical-v2-profile-policy-not-new-v9-measurement",
            "hardwareGate": "unchanged-ADR-0052-profile-policy-requires-installed-validation",
            "installedAcceptance": "tracked-separately-in-security-refresh-ExecPlan",
        },
    }


def _authority_payloads(
    receipt: dict[str, object], manifest: dict[str, object]
) -> tuple[tuple[str, bytes], ...]:
    return tuple(
        (name, render_successor_authority(content))
        for name, content in (
            ("publication-v9.json", receipt),
            ("optional-package-manifest-v9.json", manifest),
            ("runtime-package-evidence-v9.json", _runtime_evidence(receipt, manifest)),
        )
    )


def write_security_authority(
    publication: Path, root: Path | None = None, *, resolved_tag_commit: str | None = None
) -> None:
    base = root or repository_root()
    manifest = security_acquisition_manifest(base)
    receipt = _publication_record(
        _load_json(publication, "chatterbox-publication-invalid"),
        manifest,
        resolved_tag_commit=resolved_tag_commit,
    )
    publish_authority(
        base / AUTHORITY_DIRECTORY, _authority_payloads(receipt, manifest), version="9"
    )


def check_security_authority(root: Path | None = None) -> None:
    base = root or repository_root()
    destination = base / AUTHORITY_DIRECTORY
    manifest = security_acquisition_manifest(base)
    stored = _load_json(destination / "publication-v9.json", "chatterbox-publication-invalid")
    receipt = _publication_record(
        stored, manifest, resolved_tag_commit=stored.get("resolved_tag_commit")
    )
    for name, expected in _authority_payloads(receipt, manifest):
        if (destination / name).read_bytes() != expected:
            raise ReleaseChatterboxError("chatterbox-security-authority-stale")
