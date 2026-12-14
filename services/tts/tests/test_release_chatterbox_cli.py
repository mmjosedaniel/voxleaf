"""Supported selections preserve output and retired selections fail before dispatch."""

from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import Mock

import pytest

from voxleaf_tts import release_chatterbox as cli
from voxleaf_tts.packaging import chatterbox_authority, chatterbox_v9_authority


@pytest.mark.parametrize("version", ["4", "8", "9"])
@pytest.mark.parametrize("command", ["build", "check-source"])
def test_selection_preserves_dispatch_and_stdout(
    version: str,
    command: str,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    measurement = cli.PackageMeasurement("a" * 64, 10, 20, 3, "b" * 64, ())
    build = Mock(return_value=measurement)
    source = Mock()
    monkeypatch.setattr(cli, "build_package", build)
    monkeypatch.setattr(cli, "load_source_manifest", source)
    assert cli.main([command, "--package-version", version]) == 0
    output = capsys.readouterr()
    assert output.err == f"Chatterbox package selection: v{version}\n"
    if command == "build":
        build.assert_called_once_with(synchronise=True, package_version=version, output_root=None)
        expected = json.dumps(
            {
                "archiveSha256": "a" * 64,
                "compressedBytes": 10,
                "fileCount": 3,
                "installedBytes": 20,
                "runtimeManifestSha256": "b" * 64,
                "parts": [],
            },
            sort_keys=True,
        )
    else:
        source.assert_called_once_with(package_version=version)
        expected = "chatterbox-optional-source:current"
    assert output.out == expected + "\n"
    assert build.call_count == int(command == "build")
    assert source.call_count == int(command == "check-source")


@pytest.mark.parametrize("version", ["4", "8", "9"])
def test_local_status_and_output_root(
    version: str,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    check = Mock()
    monkeypatch.setattr(cli, "check_local_package", check)
    assert (
        cli.main(["check-local", "--package-version", version, "--output-root", str(tmp_path)]) == 0
    )
    check.assert_called_once_with(package_version=version, output_root=tmp_path)
    output = capsys.readouterr()
    expected = "current" if version == "9" else "current-unpublished-unadmitted"
    assert output.out == f"chatterbox-optional-v{version}-local:{expected}\n"
    assert output.err == ""


@pytest.mark.parametrize(
    "arguments",
    [
        ["check-source", "--package-version", "99"],
        ["check-source", "--package-version", "9", "--output-root", "unused"],
        ["write-source", "--package-version", "9", "--output-root", "unused"],
        ["check-acquisition", "--package-version", "4"],
        ["write-acquisition", "--package-version", "4", "--publication", "unused"],
        ["build"],
        ["check-source", "--package-version", "2"],
        ["write-source", "--package-version", "3"],
        ["check-local", "--package-version", "5"],
        ["check-acquisition", "--package-version", "6"],
        ["write-acquisition", "--package-version", "7", "--publication", "unused"],
    ],
)
def test_invalid_arguments_do_not_dispatch(
    arguments: list[str], monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    checker = Mock(side_effect=AssertionError("unexpected dispatch"))
    monkeypatch.setattr(cli, "load_source_manifest", checker)
    monkeypatch.setattr(cli, "build_package", checker)
    monkeypatch.setattr(cli, "check_local_package", checker)
    monkeypatch.setattr(cli, "write_local_source_manifest", checker)
    monkeypatch.setattr(cli, "write_provider_loss_source_manifest", checker)
    monkeypatch.setattr(cli, "write_security_source_manifest", checker)
    monkeypatch.setattr(chatterbox_v9_authority, "check_security_authority", checker)
    monkeypatch.setattr(chatterbox_v9_authority, "write_security_authority", checker)
    with pytest.raises(SystemExit) as error:
        cli.main(arguments)
    assert error.value.code == 2
    checker.assert_not_called()
    output = capsys.readouterr()
    assert output.out == ""
    assert "Chatterbox package selection:" not in output.err


def test_checker_failure_is_not_reported_as_success(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    failure = cli.ReleaseChatterboxError("synthetic-check-failure")
    monkeypatch.setattr(cli, "load_source_manifest", Mock(side_effect=failure))
    with pytest.raises(cli.ReleaseChatterboxError) as error:
        cli.main(["check-source", "--package-version", "9"])
    assert error.value is failure
    output = capsys.readouterr()
    assert output.out == ""
    assert output.err == "Chatterbox package selection: v9\n"


@pytest.mark.parametrize("version", ["2", "3", "5", "6", "7"])
def test_direct_calls_reject_retired_versions_before_io(
    version: cli.PackageVersion, monkeypatch: pytest.MonkeyPatch
) -> None:
    unexpected = Mock(side_effect=AssertionError("unexpected access"))
    monkeypatch.setattr(cli, "repository_root", unexpected)
    monkeypatch.setattr(chatterbox_authority, "repository_root", unexpected)
    with pytest.raises(cli.ReleaseChatterboxError, match="package-version-invalid"):
        cli.build_package(package_version=version)
    with pytest.raises(cli.ReleaseChatterboxError, match="package-version-invalid"):
        cli.check_local_package(package_version=version)
    with pytest.raises(cli.ReleaseChatterboxError, match="package-version-invalid"):
        chatterbox_authority.write_security_source_manifest(package_version=version)  # type: ignore[arg-type]
    root = Path("unused")
    with pytest.raises(cli.ReleaseChatterboxError, match="package-version-invalid"):
        cli.PackageLayout(version).dist(root)
    with pytest.raises(cli.ReleaseChatterboxError, match="package-version-invalid"):
        cli.build_runtime_manifest(root, package_version=version)
    with pytest.raises(cli.ReleaseChatterboxError, match="package-version-invalid"):
        cli.verify_package_tree(root, {}, package_version=version)


def test_package_scripts_select_only_supported_commands() -> None:
    root = Path(__file__).resolve().parents[3]
    scripts = json.loads((root / "package.json").read_text(encoding="utf-8"))["scripts"]
    prefix = "uv run --directory services/tts --locked python -m voxleaf_tts.release_chatterbox "
    expected = {}
    for version in ("4", "8", "9"):
        commands = ["build", "check-source", "write-source", "check-local"]
        if version == "9":
            commands.extend(["check-acquisition", "write-acquisition"])
        for command in commands:
            suffix = "" if command == "build" else f":{command}"
            expected[f"package:chatterbox-optional:v{version}{suffix}"] = (
                f"{prefix}{command} --package-version {version}"
            )
    actual = {
        key: value
        for key, value in scripts.items()
        if key.startswith("package:chatterbox-optional")
    }
    lock = actual.pop("package:chatterbox-optional:v9:lock")
    assert "chatterbox-v9/requirements.lock" in lock
    assert actual == expected
