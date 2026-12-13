"""Model-free enforcement for the frozen bilingual v7 authority."""

from __future__ import annotations

import hashlib
from pathlib import Path
from typing import Final, cast

from benchmarks.v7_authority import (
    ADMITTED_CANDIDATE_IDS,
    CANDIDATES_SHA256,
    CHATTERBOX_LOCK_SHA256,
    CORPUS_SHA256,
    MOSS_LOCK_SHA256,
    NORMALIZATION_CORPUS_SHA256,
    PIPER_LOCK_SHA256,
    PROFILE_SHA256,
    RAW_SCHEMA_SHA256,
    REJECTED_CANDIDATE_ID,
    SUMMARY_SCHEMA_SHA256,
    load_frozen_v7_authority,
)

REPOSITORY_ROOT: Final = Path(__file__).resolve().parents[3]


def _sha256(path: str) -> str:
    return hashlib.sha256((REPOSITORY_ROOT / path).read_bytes()).hexdigest()


def test_v7_authority_is_byte_frozen_and_schema_valid() -> None:
    authority = load_frozen_v7_authority(REPOSITORY_ROOT)
    assert _sha256("benchmarks/tts/profile-v7.json") == PROFILE_SHA256
    assert _sha256("benchmarks/tts/candidates-v7.json") == CANDIDATES_SHA256
    assert _sha256("benchmarks/tts/normalization-corpus-v2.json") == NORMALIZATION_CORPUS_SHA256
    assert _sha256("benchmarks/tts/corpus-v7.json") == CORPUS_SHA256
    assert _sha256("benchmarks/tts/schemas/bilingual-raw-v7.schema.json") == RAW_SCHEMA_SHA256
    assert (
        _sha256("benchmarks/tts/schemas/bilingual-summary-v7.schema.json") == SUMMARY_SCHEMA_SHA256
    )
    assert authority.profile["status"] == (
        "frozen-before-v7-implementation-pilot-and-official-results"
    )


def test_v7_candidate_intake_is_exact_bounded_and_locked() -> None:
    authority = load_frozen_v7_authority(REPOSITORY_ROOT)
    candidates = cast(list[dict[str, object]], authority.candidates["candidates"])
    by_id = {cast(str, item["candidateId"]): item for item in candidates}
    assert set(by_id) == {*ADMITTED_CANDIDATE_IDS, REJECTED_CANDIDATE_ID}
    assert (
        cast(dict[str, object], by_id[ADMITTED_CANDIDATE_IDS[0]]["dependencyLock"])["sha256"]
        == PIPER_LOCK_SHA256
    )
    assert (
        cast(dict[str, object], by_id[ADMITTED_CANDIDATE_IDS[1]]["dependencyLock"])["sha256"]
        == CHATTERBOX_LOCK_SHA256
    )
    assert (
        cast(dict[str, object], by_id[ADMITTED_CANDIDATE_IDS[2]]["dependencyLock"])["sha256"]
        == MOSS_LOCK_SHA256
    )
    assert by_id[REJECTED_CANDIDATE_ID]["dependencyLock"] is None
    assert by_id[REJECTED_CANDIDATE_ID]["intakeDecision"] == ("rejected-before-environment-lock")


def test_v7_corpora_are_bilingual_counted_unique_and_synthetic() -> None:
    authority = load_frozen_v7_authority(REPOSITORY_ROOT)
    normalization_cases = cast(
        list[dict[str, object]],
        authority.normalization_corpus["cases"],
    )
    evaluation_cases = cast(list[dict[str, object]], authority.corpus["cases"])
    assert len(normalization_cases) == 16
    assert {case["language"] for case in normalization_cases} == {"es", "en"}
    assert len({case["caseId"] for case in normalization_cases}) == 16
    assert len(evaluation_cases) == 10
    assert [case["language"] for case in evaluation_cases].count("es") == 5
    assert [case["language"] for case in evaluation_cases].count("en") == 5
    assert len({case["caseId"] for case in evaluation_cases}) == 10
    assert authority.corpus["provenance"] == {
        "author": "VoxLeaf contributors",
        "createdAt": "2026-07-29",
        "kind": "repository-authored-synthetic",
        "license": "CC0-1.0",
        "sourceMaterial": "none",
    }
