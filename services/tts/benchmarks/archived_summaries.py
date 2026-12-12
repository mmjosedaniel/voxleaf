"""Closed evidence for summary pairs verified before the standalone export."""

from __future__ import annotations

import hashlib
import json
from collections.abc import Mapping
from pathlib import Path
from typing import Final

# Execution SHA -> file and its exact SHA-256. The pinned bytes include both commits.
ARCHIVED_SUMMARIES: Final = {
    "65edbb64644a439437d0d4c93beac5b88daebadf": (
        "chatterbox-bilingual-screen-result-v8.json",
        "e2b6b301ba8d8b80fb3a1f979c7f207ddcebf3a78d0007b40480577f3608ad09",
    ),
    "c0b446132a88fb504b0d8bb5c5f931513952c145": (
        "moss-bilingual-screen-result-v8.json",
        "4b4caace4e75429832e75ca7b03ac03e1a70476e71dd48210766591f03a19b6e",
    ),
    "bcf6521e13984a65157d8486d77fb6212b0aaa90": (
        "piper-english-result-v8.json",
        "b0144e3cacc0916c02dcb6b56c6bb6af4cfafe19b9c203da1a95ea8ba208b7aa",
    ),
    "1e93f97f0632b7c677160e5254326a9984348509": (
        "qwen-aiden-english-control-result-v8.json",
        "ac0321bbbc0626ee0026254ff05a5a58c9629088736f7f8509b88e3a08e62f73",
    ),
    "5d821b9351a7335cc2cf205bccbb58974161f22f": (
        "qwen-serena-spanish-control-result-v8.json",
        "fef771409d1edb24bd6f02302f5b11317044903ea9e103e3a679511ac1d9b8f4",
    ),
    "0af833179e99f542bdf4eb11c56434f780a5d6ba": (
        "short-segment-batch-result-v4-cpu.json",
        "d3766ae87bdebc806210d04d974081b6f79f976bf9793a184c4d021273f85234",
    ),
    "3eb16351d2bb7e06cc16a1f1981ba757408ca6e7": (
        "short-segment-batch-result-v4.json",
        "9ce8141fa5987878ab29bf472f6f16dc3a6370dd4ffcc1141b30964914c62e32",
    ),
}


def matches_archived_summary(
    repository_root: Path, execution: str, result: Mapping[str, object]
) -> bool:
    """Require the complete approved summary, including the original authority SHA."""

    filename, digest = ARCHIVED_SUMMARIES[execution]
    try:
        payload = (repository_root / "benchmarks/tts" / filename).read_bytes()
    except OSError:
        return False
    if hashlib.sha256(payload).hexdigest() != digest:
        return False
    # Compare JSON, preserving numeric and boolean distinctions that dict equality loses.
    return json.dumps(result, sort_keys=True) == json.dumps(json.loads(payload), sort_keys=True)
