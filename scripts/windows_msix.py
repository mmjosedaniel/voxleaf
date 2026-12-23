"""Build and recheck the local x64 MSIX against the locked Windows release inputs."""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import mmap
import os
import re
import struct
import subprocess
import tempfile
import zipfile
from pathlib import Path
from urllib.parse import unquote
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
TAURI = ROOT / "apps/desktop/src-tauri"
RELEASE = TAURI / "target/x86_64-pc-windows-msvc/release"
BINARY = RELEASE / "voxleaf-desktop.exe"
OUTPUT = RELEASE / "bundle/msix"
CORE = ROOT / "services/tts/release/core"
CORE_NAME = "voxleaf-piper-core-v1"
SDK = "10.0.26100.0"
NAME = "VoxLeaf.Alpha.Test"
PUBLISHER = "CN=VoxLeaf Local Test"
APP_ID = "VoxLeaf"


def require(condition: bool, reason: str) -> None:
    if not condition:
        raise ValueError(f"windows-msix:{reason}")


def digest(path: Path) -> str:
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def manifest(version: str) -> str:
    return rf"""<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"
 xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"
 xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"
 IgnorableNamespaces="uap rescap">
  <Identity Name="{NAME}" Publisher="{PUBLISHER}" Version="{version}" ProcessorArchitecture="x64" />
  <Properties>
    <DisplayName>VoxLeaf Alpha Test</DisplayName>
    <PublisherDisplayName>VoxLeaf Local Test</PublisherDisplayName>
    <Logo>Assets\Logo50.png</Logo>
  </Properties>
  <Dependencies>
    <TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.19041.0" MaxVersionTested="{SDK}" />
  </Dependencies>
  <Resources><Resource Language="en-US" /><Resource Language="es-ES" /></Resources>
  <Applications>
    <Application Id="{APP_ID}" Executable="{BINARY.name}" EntryPoint="Windows.FullTrustApplication">
      <uap:VisualElements DisplayName="VoxLeaf Alpha Test" Description="Local EPUB reader and narration"
       BackgroundColor="transparent" Square44x44Logo="Assets\Logo44.png" Square150x150Logo="Assets\Logo150.png" />
    </Application>
  </Applications>
  <Capabilities><rescap:Capability Name="runFullTrust" /></Capabilities>
</Package>
"""


def inputs(binary_hash: str, xml: Path) -> dict[str, Path]:
    require(digest(BINARY) == binary_hash, "binary-drift")
    with BINARY.open("rb") as exe:
        require(exe.read(2) == b"MZ", "executable")
        exe.seek(60)
        exe.seek(int.from_bytes(exe.read(4), "little"))
        require(exe.read(6) == b"PE\0\0\x64\x86", "architecture")
        with mmap.mmap(exe.fileno(), 0, access=mmap.ACCESS_READ) as image:
            require(image.find(b"com.voxleaf.desktop.msixtest") >= 0, "profile")
            require(
                image.find((CORE / "runtime-manifest-v1.json").read_bytes()) >= 0,
                "embedded-core",
            )
    files = {BINARY.name: BINARY, "AppxManifest.xml": xml}
    for size in (44, 50, 150):
        logo = TAURI / f"target/msix-assets/Logo{size}.png"
        header = logo.read_bytes()[:24]
        require(
            header[:8] == b"\x89PNG\r\n\x1a\n"
            and header[16:] == struct.pack(">II", size, size),
            "logo",
        )
        files[f"Assets/{logo.name}"] = logo

    # The release validator closes this mapping before Tauri runs. Expand only
    # the pinned core manifest, never an entire build or install directory.
    resources = json.loads((TAURI / "tauri.release.conf.json").read_bytes())["bundle"][
        "resources"
    ]
    for source, destination in resources.items():
        path = (TAURI / source).resolve(strict=True)
        if path != CORE / "dist" / CORE_NAME:
            require(path.is_file() and path.is_relative_to(ROOT), "resource")
            files[destination] = path
            continue
        tracked = CORE / "runtime-manifest-v1.json"
        inventory = json.loads(tracked.read_bytes())
        require(
            inventory["packageId"] == CORE_NAME
            and destination == f"resources/tts/{CORE_NAME}/",
            "core",
        )
        files[destination + tracked.name] = tracked
        for item in inventory["files"]:
            entry = path / item["path"]
            name = destination + item["path"]
            require(
                entry.resolve(strict=True).is_relative_to(path) and name not in files,
                "core-path",
            )
            require(
                entry.stat().st_size == item["sizeBytes"]
                and digest(entry) == item["sha256"],
                "core-content",
            )
            files[name] = entry
    require(
        f"resources/tts/{CORE_NAME}/runtime-manifest-v1.json" in files, "missing-core"
    )
    inventory = json.loads(
        files["resources/release/component-inventory-v1.json"].read_bytes()
    )
    for lock in inventory["lockIdentities"].values():
        require(digest(ROOT / lock["path"]) == lock["sha256"], "inventory-lock")
    return dict(sorted(files.items()))


def normalize_unsigned_timestamps(candidate: Path) -> None:
    # MakeAppx stamps each entry with the wall clock. Only operate on our new,
    # unsigned SDK output, before validation, hashing or signing. Leave payload,
    # compression, offsets, ZIP64 extras and the block map intact.
    epoch = struct.pack("<HH", 0, 33)  # DOS time and date, 1980-01-01
    with zipfile.ZipFile(candidate) as archive:
        require("AppxSignature.p7x" not in archive.namelist(), "signed-input")
        directory = archive.start_dir
        entries = archive.infolist()
    with candidate.open("r+b") as stream, mmap.mmap(stream.fileno(), 0) as data:
        for entry in entries:
            local = entry.header_offset
            require(
                data[local : local + 4] == b"PK\x03\x04"
                and data[directory : directory + 4] == b"PK\x01\x02",
                "zip-layout",
            )
            data[local + 10 : local + 14] = epoch
            data[directory + 12 : directory + 16] = epoch
            directory += 46 + sum(struct.unpack_from("<HHH", data, directory + 28))


def verify_archive(package: Path, files: dict[str, Path]) -> None:
    # Recheck the exact paths, each uncompressed file and every 64 KiB block.
    # Never extract an archive supplied for verification.
    with zipfile.ZipFile(package) as archive:
        entries = {unquote(info.filename): info for info in archive.infolist()}
        require(len(entries) == len(archive.infolist()), "duplicate")
        require(
            entries.keys()
            == files.keys() | {"AppxBlockMap.xml", "[Content_Types].xml"},
            "file-set",
        )
        block_map = ElementTree.fromstring(archive.read("AppxBlockMap.xml"))
        require(
            block_map.get("HashMethod") == "http://www.w3.org/2001/04/xmlenc#sha256",
            "algorithm",
        )
        mapped = {entry.attrib["Name"].replace("\\", "/"): entry for entry in block_map}
        require(
            len(mapped) == len(block_map) and mapped.keys() == files.keys(), "block-map"
        )
        for name, source in files.items():
            size = source.stat().st_size
            require(
                entries[name].file_size == size == int(mapped[name].attrib["Size"]),
                "size",
            )
            with archive.open(entries[name]) as actual, source.open("rb") as expected:
                file_hash = hashlib.sha256()
                for block in mapped[name]:
                    if (
                        block.tag
                        == "{http://schemas.microsoft.com/appx/2021/blockmap}FileHash"
                    ):
                        require(
                            block.attrib["Hash"]
                            == base64.b64encode(file_hash.digest()).decode("ascii"),
                            "file-hash",
                        )
                        continue
                    require(
                        block.tag
                        == "{http://schemas.microsoft.com/appx/2010/blockmap}Block",
                        "block",
                    )
                    data = actual.read(65536)
                    require(bool(data) and data == expected.read(65536), "content")
                    file_hash.update(data)
                    hashed = base64.b64encode(hashlib.sha256(data).digest()).decode(
                        "ascii"
                    )
                    require(block.attrib["Hash"] == hashed, "block-hash")
                require(not actual.read(1) and not expected.read(1), "incomplete")


def build_inputs(files: dict[str, Path]) -> dict[str, str]:
    # The manifest already pins every core member. Record all other inputs
    # directly, including the exact packagers and channel-specific assets.
    records = {
        path.relative_to(ROOT).as_posix(): digest(path)
        for path in (
            TAURI / "tauri.conf.json",
            TAURI / "tauri.release.conf.json",
            TAURI / "tauri.msix.conf.json",
            TAURI / "Cargo.lock",
            CORE / "runtime-manifest-v1.json",
            ROOT / "scripts/build-windows-release.ps1",
            ROOT / "scripts/windows-msix.ps1",
            Path(__file__).resolve(),
            ROOT / "apps/desktop/scripts/windows-release.mjs",
        )
    }
    for name, source in files.items():
        if not name.startswith("resources/tts/"):
            records[name] = digest(source)
    return records


def run(operation: str, version: str, binary_hash: str) -> None:
    require(
        re.fullmatch(r"[1-9][0-9]{0,4}\.[0-9]{1,5}\.[0-9]{1,5}\.0", version)
        is not None,
        "version",
    )
    product = json.loads((ROOT / "package.json").read_bytes())["version"]
    OUTPUT.mkdir(parents=True, exist_ok=True)
    name = f"{NAME}_{version}_x64.msix"
    with tempfile.TemporaryDirectory(dir=OUTPUT) as work:
        xml = Path(work) / "AppxManifest.xml"
        xml.write_text(manifest(version), encoding="utf-8", newline="\n")
        files = inputs(binary_hash, xml)
        provenance = build_inputs(files)
        key = hashlib.sha256(
            json.dumps(provenance, sort_keys=True).encode()
        ).hexdigest()[:20]
        destination = OUTPUT / f"{version}-{key}"
        artifact = destination / name
        candidate = artifact
        if operation == "build":
            candidate = Path(work) / "ready" / name
            candidate.parent.mkdir()
            sdk = (
                Path(os.environ["ProgramFiles(x86)"])
                / "Windows Kits/10/bin"
                / SDK
                / "x64/MakeAppx.exe"
            )
            mapping = Path(work) / "files.txt"
            lines = [f'"{source}" "{Path(dest)}"' for dest, source in files.items()]
            mapping.write_text(
                "[Files]\n" + "\n".join(lines) + "\n", encoding="utf-8-sig"
            )
            # Parallel writers can reorder small assets in the SDK block map.
            subprocess.run(
                [sdk, "pack", "/np", "/h", "SHA256", "/f", mapping, "/p", candidate],
                stdout=subprocess.DEVNULL,
                check=True,
            )
            normalize_unsigned_timestamps(candidate)
        package_hash = digest(candidate)
        verify_archive(candidate, files)
        require(
            digest(candidate) == package_hash and build_inputs(files) == provenance,
            "artifact-drift",
        )
        evidence = {
            "schemaVersion": 1,
            "name": NAME,
            "publisher": PUBLISHER,
            "applicationId": APP_ID,
            "productVersion": product,
            "msixVersion": version,
            "sdk": SDK,
            "target": "x86_64-pc-windows-msvc",
            "feature": "release-locked-runtime",
            "signature": "unsigned-local-test",
            "binarySha256": binary_hash,
            "packageSha256": package_hash,
            "packageBytes": candidate.stat().st_size,
            "payloadBytes": sum(file.stat().st_size for file in files.values()),
            "files": len(files),
            "inputs": provenance,
        }
        expected = f"{package_hash} *{name}\n".encode("ascii")
        receipt = f"{name}.build-authority.json"
        checksum = f"{name}.sha256"
        if operation == "build" and not destination.exists():
            # Publish the verified set as a unit. Never overwrite an earlier build.
            (candidate.parent / receipt).write_text(
                json.dumps(evidence, indent=2) + "\n", encoding="utf-8"
            )
            (candidate.parent / checksum).write_bytes(expected)
            candidate.parent.rename(destination)
        require(
            digest(artifact) == package_hash
            and json.loads((destination / receipt).read_bytes()) == evidence
            and (destination / checksum).read_bytes() == expected,
            "provenance",
        )
        print(
            f"windows-msix:{operation} {destination.name}/{name} {evidence['packageBytes']} bytes, {len(files)} files"
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("operation", choices=["build", "verify"])
    parser.add_argument("version")
    parser.add_argument("binary_hash")
    run(**vars(parser.parse_args()))
