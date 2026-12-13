"""Verify frozen batch v14 profile, schema digests and predecessor."""

from __future__ import annotations

from pathlib import Path
from typing import Final

from benchmarks import v13_authority
from benchmarks.v4_authority import (
    FrozenV4Authority,
    _load_object,
    _sha256,
)

PROFILE_VERSION: Final = "tts-short-segment-batch-profile-v14"
PROFILE_SHA256: Final = "fae48cf08e2cf34f90e47a63f23e7b8ce0cd00f145ca1901a7e452e0e8ee2c67"
PROFILE_PATH: Final = Path("benchmarks/tts/profile-v14.json")
RAW_SCHEMA_PATH: Final = Path("benchmarks/tts/schemas/short-segment-batch-raw-v14.schema.json")
SUMMARY_SCHEMA_PATH: Final = Path(
    "benchmarks/tts/schemas/short-segment-batch-summary-v14.schema.json"
)


class V14AuthorityError(ValueError):
    def __init__(self, code: str) -> None:
        super().__init__(f"tts-benchmark-v14-authority:{code}")
        self.code = code


def load_v14_mechanics_authority(root: Path) -> FrozenV4Authority:
    if _sha256(root / PROFILE_PATH) != PROFILE_SHA256:
        raise V14AuthorityError("authority-drift")
    profile = _load_object(root / PROFILE_PATH)
    if profile.get("profileVersion") != PROFILE_VERSION or profile.get("predecessor") != {
        "path": v13_authority.PROFILE_PATH.as_posix(),
        "sha256": v13_authority.PROFILE_SHA256,
    }:
        raise V14AuthorityError("profile-identity")
    for name, path in (
        ("privateRawSchema", RAW_SCHEMA_PATH),
        ("contentSafeSummarySchema", SUMMARY_SCHEMA_PATH),
    ):
        digest = _sha256(root / path)
        if profile.get(name) != {"path": path.as_posix(), "sha256": digest}:
            raise V14AuthorityError("authority-drift")
    return v13_authority.load_v13_mechanics_authority(root)
