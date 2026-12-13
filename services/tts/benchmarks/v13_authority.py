"""Verify frozen batch v13 profile, schema digests and predecessor."""

from __future__ import annotations

from pathlib import Path
from typing import Final

from benchmarks.v4_authority import (
    PROFILE_SHA256 as V4_PROFILE_SHA256,
)
from benchmarks.v4_authority import (
    FrozenV4Authority,
    _load_object,
    _sha256,
    load_frozen_v4_mechanics_authority,
)

PROFILE_VERSION: Final = "tts-short-segment-batch-profile-v13"
PROFILE_SHA256: Final = "6eea5f2a688f0298f41a0cc0c48bad3852eca21a83c99ffd9e6bc37479cb3648"
PROFILE_PATH: Final = Path("benchmarks/tts/profile-v13.json")
RAW_SCHEMA_PATH: Final = Path("benchmarks/tts/schemas/short-segment-batch-raw-v13.schema.json")
SUMMARY_SCHEMA_PATH: Final = Path(
    "benchmarks/tts/schemas/short-segment-batch-summary-v13.schema.json"
)


class V13AuthorityError(ValueError):
    def __init__(self, code: str) -> None:
        super().__init__(f"tts-benchmark-v13-authority:{code}")
        self.code = code


def load_v13_mechanics_authority(root: Path) -> FrozenV4Authority:
    if _sha256(root / PROFILE_PATH) != PROFILE_SHA256:
        raise V13AuthorityError("authority-drift")
    profile = _load_object(root / PROFILE_PATH)
    if profile.get("profileVersion") != PROFILE_VERSION or profile.get("predecessorMechanics") != {
        "path": "benchmarks/tts/profile-v4.json",
        "sha256": V4_PROFILE_SHA256,
    }:
        raise V13AuthorityError("profile-identity")
    for name, path in (
        ("privateRawSchema", RAW_SCHEMA_PATH),
        ("contentSafeSummarySchema", SUMMARY_SCHEMA_PATH),
    ):
        digest = _sha256(root / path)
        if profile.get(name) != {"path": path.as_posix(), "sha256": digest}:
            raise V13AuthorityError("authority-drift")
    return load_frozen_v4_mechanics_authority(root)
