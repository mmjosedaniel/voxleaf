"""Public v9 acquisition is exact, transactional and independent of retained authorities."""

from __future__ import annotations

import json
from pathlib import Path
from typing import cast
from unittest.mock import Mock

import pytest

from voxleaf_tts import release_chatterbox as cli
from voxleaf_tts.packaging import chatterbox_v7_authority
from voxleaf_tts.packaging import chatterbox_v9_authority as security
from voxleaf_tts.packaging.chatterbox_authority import render_successor_authority
from voxleaf_tts.packaging.chatterbox_integrity import (
    ReleaseChatterboxError,
    repository_root,
    sha256_file,
)

APPROVED = repository_root() / security.AUTHORITY_DIRECTORY
REPUBLICATION = security.DeliveryPins(
    commit="a" * 40,
    release_id=11,
    published_at="2030-01-01T00:00:00Z",
    asset_ids=(21, 22, 23),
)


def test_v9_admission_preserves_models_and_limits_and_corrects_perth() -> None:
    security.check_security_authority()
    old = chatterbox_v7_authority.security_acquisition_manifest()
    current = security.security_acquisition_manifest()
    for key in ("modelArtifacts", "limits", "requirements", "licences", "languages"):
        assert current[key] == old[key]
    provenance = cast(dict[str, object], old["provenance"])
    assert current["provenance"] == {
        **provenance,
        "perthSource": (
            "https://github.com/resemble-ai/Perth/tree/ce86c49d029f42272c1902eccb675556b9ed2330"
        ),
    }
    assert cast(dict[str, object], current["identity"])["packageVersion"] == "9"
    assert cast(dict[str, object], current["layout"])["installed"] == "cb/9"
    assert "runtimeCorrection" not in current
    assert current["measurements"] == {
        "coldStartSeconds": 83,
        "downloadBytes": 8_240_887_439,
        "installedBytes": 8_237_316_655,
        "temporaryBytes": 13_272_822_954,
        "minimumFreeBytes": 20_000_000_000,
    }
    assert current["runtime"] == {
        **cast(dict[str, object], old["runtime"]),
        "releaseTag": "chatterbox-runtime-v9",
        "dependencyLock": {
            "path": "services/tts/release/profiles/chatterbox-v9/requirements.lock",
            "sha256": "9e8384b06fe11075d463e5bd8058478648634cb66fff38111caebe40452843b1",
        },
    }


@pytest.fixture
def publication(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> tuple[Path, Path]:
    manifest = json.loads((APPROVED / "optional-package-manifest-v9.json").read_bytes())
    monkeypatch.setattr(security, "security_acquisition_manifest", lambda _root: manifest)
    destination = tmp_path / security.AUTHORITY_DIRECTORY
    destination.mkdir(parents=True)
    (destination / "publication-v7.json").write_bytes(b"retained")
    path = tmp_path / "public.json"
    receipt = json.loads((APPROVED / "publication-v9.json").read_bytes())
    receipt["assets"].reverse()
    receipt["author"] = {"unneeded": True}
    path.write_text(json.dumps(receipt))
    return path, destination


@pytest.fixture
def republication(
    publication: tuple[Path, Path], monkeypatch: pytest.MonkeyPatch
) -> tuple[Path, Path]:
    monkeypatch.setattr(security, "DELIVERY", REPUBLICATION)
    path, destination = publication
    receipt = json.loads(path.read_bytes())
    receipt.pop("resolved_tag_commit", None)
    receipt.update(
        target_commitish=REPUBLICATION.commit,
        id=REPUBLICATION.release_id,
        published_at=REPUBLICATION.published_at,
    )
    for asset, asset_id in zip(reversed(receipt["assets"]), REPUBLICATION.asset_ids, strict=True):
        asset["id"] = asset_id
    path.write_text(json.dumps(receipt))
    return path, destination


def test_republication_keeps_build_and_checks_independent_tag_offline(
    tmp_path: Path, republication: tuple[Path, Path], monkeypatch: pytest.MonkeyPatch
) -> None:
    path, destination = republication
    monkeypatch.setattr(security, "repository_root", lambda: tmp_path)
    arguments = [
        "write-acquisition",
        "--package-version",
        "9",
        "--publication",
        str(path),
        "--resolved-tag-commit",
        REPUBLICATION.commit,
    ]
    assert cli.main(arguments) == 0
    security.check_security_authority(tmp_path)
    manifest = "optional-package-manifest-v9.json"
    assert (destination / manifest).read_bytes() == (APPROVED / manifest).read_bytes()
    evidence = "runtime-package-evidence-v9.json"
    original = json.loads((APPROVED / evidence).read_bytes())
    current = json.loads((destination / evidence).read_bytes())
    assert current["authority"] == original["authority"]
    assert current["measurements"] == original["measurements"]
    assert current["distribution"]["deliveryCommitSha"] == REPUBLICATION.commit
    assert current["distribution"]["releaseId"] == REPUBLICATION.release_id
    stored = destination / "publication-v9.json"
    receipt = json.loads(stored.read_bytes())
    assert "author" not in receipt
    assert tuple(asset["id"] for asset in receipt["assets"]) == REPUBLICATION.asset_ids
    assert receipt["resolved_tag_commit"] == receipt["target_commitish"] == REPUBLICATION.commit
    receipt["resolved_tag_commit"] = security.BUILD_COMMIT
    stored.write_bytes(render_successor_authority(receipt))
    with pytest.raises(ReleaseChatterboxError, match="publication-invalid"):
        security.check_security_authority(tmp_path)


@pytest.mark.parametrize(
    "field,replacement",
    [
        ("draft", True),
        ("prerelease", False),
        ("id", security.ORIGINAL_DELIVERY.release_id),
        ("id", float(REPUBLICATION.release_id)),
        ("html_url", "https://example.invalid/release"),
        ("target_commitish", "main"),
        ("target_commitish", security.BUILD_COMMIT),
        ("tag_name", "chatterbox-runtime-v7"),
        ("resolved_tag_commit", security.BUILD_COMMIT),
        ("resolved_tag_commit", None),
        ("published_at", "2026-12-12T04:17:26Z"),
        ("asset.id", security.ORIGINAL_DELIVERY.asset_ids[2]),
        ("asset.id", float(REPUBLICATION.asset_ids[2])),
        ("swapped", None),
        ("asset.name", "unexpected.zip"),
        ("asset.size", 1231935515.0),
        ("asset.size", 1231935514),
        ("asset.digest", "sha256:" + "0" * 64),
        ("asset.browser_download_url", "https://example.invalid/part"),
        ("asset.state", "starter"),
        ("missing", None),
        ("extra", None),
        ("duplicate", None),
    ],
)
def test_publication_drift_prevents_all_writes(
    tmp_path: Path, republication: tuple[Path, Path], field: str, replacement: object
) -> None:
    path, destination = republication
    receipt = json.loads(path.read_bytes())
    assets = receipt["assets"]
    resolved: str | None = REPUBLICATION.commit
    if field.startswith("asset."):
        assets[0][field.removeprefix("asset.")] = replacement
    elif field == "resolved_tag_commit":
        # The release response cannot supply its own independent tag proof.
        receipt[field] = REPUBLICATION.commit
        resolved = cast(str | None, replacement)
    elif field == "swapped":
        assets[1]["id"], assets[2]["id"] = assets[2]["id"], assets[1]["id"]
    elif field == "missing":
        assets.pop()
    elif field == "extra":
        assets.append(assets[0])
    elif field == "duplicate":
        assets[1] = assets[0]
    else:
        receipt[field] = replacement
    path.write_text(json.dumps(receipt))
    with pytest.raises(ReleaseChatterboxError, match="publication-invalid"):
        security.write_security_authority(path, tmp_path, resolved_tag_commit=resolved)
    assert list(destination.iterdir()) == [destination / "publication-v7.json"]
    assert (destination / "publication-v7.json").read_bytes() == b"retained"


def test_write_reproduces_all_records_and_check_rejects_tampering(
    tmp_path: Path, publication: tuple[Path, Path]
) -> None:
    path, destination = publication
    resolved = None if security.DELIVERY == security.ORIGINAL_DELIVERY else security.DELIVERY.commit
    security.write_security_authority(path, tmp_path, resolved_tag_commit=resolved)
    security.check_security_authority(tmp_path)
    for name in ("publication", "optional-package-manifest", "runtime-package-evidence"):
        filename = f"{name}-v9.json"
        assert (destination / filename).read_bytes() == (APPROVED / filename).read_bytes()
    assert (destination / "publication-v7.json").read_bytes() == b"retained"
    active = destination / "optional-package-manifest-v9.json"
    manifest = json.loads(active.read_bytes())
    manifest["identity"]["packageVersion"] = "8"
    tampered = render_successor_authority(manifest)
    assert len(tampered) == active.stat().st_size
    active.write_bytes(tampered)
    with pytest.raises(ReleaseChatterboxError, match="security-authority-stale"):
        security.check_security_authority(tmp_path)


def test_failed_v9_write_restores_previous_set(
    tmp_path: Path, republication: tuple[Path, Path], monkeypatch: pytest.MonkeyPatch
) -> None:
    path, destination = republication
    (destination / "publication-v9.json").write_bytes(b"previous")
    replace = Path.replace

    def fail_after_move(candidate: Path, target: Path) -> Path:
        moved = replace(candidate, target)
        if candidate.name == "candidate-runtime-package-evidence-v9.json":
            raise OSError("synthetic failure")
        return moved

    with monkeypatch.context() as failure:
        failure.setattr(Path, "replace", fail_after_move)
        with pytest.raises(OSError, match="synthetic failure"):
            security.write_security_authority(
                path, tmp_path, resolved_tag_commit=REPUBLICATION.commit
            )
    assert {item.name: item.read_bytes() for item in destination.iterdir()} == {
        "publication-v7.json": b"retained",
        "publication-v9.json": b"previous",
    }
    security.write_security_authority(path, tmp_path, resolved_tag_commit=REPUBLICATION.commit)
    security.check_security_authority(tmp_path)


@pytest.mark.parametrize("changed", ["source-manifest-v9.json", "requirements.lock"])
def test_changed_preparation_cannot_generate_acquisition(
    changed: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    def altered_hash(path: Path) -> str:
        return "0" * 64 if path.name == changed else sha256_file(path)

    monkeypatch.setattr(security, "sha256_file", altered_hash)
    with pytest.raises(ReleaseChatterboxError, match="preparation-drift"):
        security.security_acquisition_manifest()


@pytest.mark.parametrize("command", ["check-acquisition", "write-acquisition"])
def test_v9_cli_selects_only_its_own_authority(
    command: str, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    for owner in (chatterbox_v7_authority, cli):
        monkeypatch.setattr(owner, "check_security_authority", Mock(side_effect=AssertionError))
        monkeypatch.setattr(owner, "write_security_authority", Mock(side_effect=AssertionError))
    check = Mock()
    write = Mock()
    monkeypatch.setattr(security, "check_security_authority", check)
    monkeypatch.setattr(security, "write_security_authority", write)
    arguments = [command, "--package-version", "9"]
    if command == "write-acquisition":
        arguments += ["--publication", "public.json"]
    assert cli.main(arguments) == 0
    output = capsys.readouterr()
    if command == "write-acquisition":
        write.assert_called_once_with(Path("public.json"), resolved_tag_commit=None)
        check.assert_not_called()
        assert output.err == ""
        assert output.out == "chatterbox-v9-acquisition:written\n"
    else:
        check.assert_called_once_with()
        write.assert_not_called()
        assert output.err == "Chatterbox package selection: v9\n"
        assert output.out == "chatterbox-v9-acquisition:current\n"
