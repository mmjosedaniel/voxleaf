"""Verify the frozen Piper CPU evaluation inputs and published result."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Final, cast

import pytest
from jsonschema import Draft202012Validator

from benchmarks.adapters.manifest import (
    PIPER_CPU_CANDIDATE_ID,
    PROFILE_V6_CONFIGURATION_SHA256,
    PROFILE_V6_SHA256,
    AdapterConfigurationError,
    CpuFallbackEvaluationAuthority,
    load_v6_candidate_profile,
)
from benchmarks.summary import load_schema, schema_registry

REPOSITORY_ROOT: Final = Path(__file__).resolve().parents[3]
PROFILE_PATH: Final = REPOSITORY_ROOT / "benchmarks" / "tts" / "profile-v6.json"
CORPUS_PATH: Final = REPOSITORY_ROOT / "benchmarks" / "tts" / "corpus-v6.json"
RAW_SCHEMA_PATH: Final = (
    REPOSITORY_ROOT / "benchmarks" / "tts" / "schemas" / "cpu-fallback-raw-v6.schema.json"
)
SUMMARY_SCHEMA_PATH: Final = (
    REPOSITORY_ROOT / "benchmarks" / "tts" / "schemas" / "cpu-fallback-summary-v6.schema.json"
)
RESULT_PATH: Final = REPOSITORY_ROOT / "benchmarks" / "tts" / "cpu-fallback-result-v6.json"


def test_v6_profile_binds_exact_candidate_lock_corpus_and_schemas(
    benchmark_v6_repository: Path,
) -> None:
    profile = load_v6_candidate_profile(benchmark_v6_repository, PIPER_CPU_CANDIDATE_ID)
    authority = profile.authority
    assert hashlib.sha256(PROFILE_PATH.read_bytes()).hexdigest() == PROFILE_V6_SHA256
    assert profile.role == "compatibility"
    assert profile.provider == "onnxruntime-cpu"
    assert profile.voice_id == "es_ES-davefx-medium"
    assert profile.output_sample_rate_hz == 22_050
    assert tuple(item.relative_path for item in profile.artifacts) == (
        "es_ES-davefx-medium.onnx",
        "es_ES-davefx-medium.onnx.json",
        "MODEL_CARD",
    )
    assert isinstance(authority, CpuFallbackEvaluationAuthority)
    assert authority.configuration_identity_sha256 == PROFILE_V6_CONFIGURATION_SHA256
    assert authority.corpus_path == "benchmarks/tts/corpus-v6.json"
    assert authority.automatic_retries == 0
    assert authority.maximum_published_chunk_milliseconds == 250

    for path in (RAW_SCHEMA_PATH, SUMMARY_SCHEMA_PATH):
        schema = cast(
            dict[str, object],
            json.loads(path.read_text(encoding="utf-8")),
        )
        Draft202012Validator.check_schema(schema)
        Draft202012Validator(schema, registry=schema_registry())


@pytest.mark.parametrize("replacement", ["current", "tampered", "missing"])
def test_v6_authority_rejects_changed_or_missing_normalizer(
    benchmark_v6_repository: Path,
    replacement: str,
) -> None:
    relative = Path("packages/epub/src/narration/narration-normalizer.ts")
    target = benchmark_v6_repository / relative
    if replacement == "current":
        target.write_bytes((REPOSITORY_ROOT / relative).read_bytes())
    elif replacement == "tampered":
        target.write_bytes(target.read_bytes() + b"\n// altered authority\n")
    else:
        target.unlink()
    with pytest.raises(AdapterConfigurationError, match="^tts-benchmark-adapter:authority$"):
        load_v6_candidate_profile(benchmark_v6_repository, PIPER_CPU_CANDIDATE_ID)


def test_v6_corpus_declares_exact_sizes_and_orders_each_case_once() -> None:
    corpus = cast(
        dict[str, object],
        json.loads(CORPUS_PATH.read_text(encoding="utf-8")),
    )
    cases = cast(list[dict[str, object]], corpus["cases"])
    by_id = {cast(str, case["caseId"]): case for case in cases}
    assert len(cases) == 8
    assert set(cast(list[str], corpus["performanceOrder"])) == set(by_id)
    assert set(cast(list[str], corpus["sustainedSequence"])) == set(by_id)
    for case in cases:
        text = cast(str, case["text"])
        assert len(text) == case["codePointCount"]
        assert len(text.encode("utf-8")) == case["utf8ByteCount"]


def test_committed_v6_result_is_schema_valid_and_passes_every_gate() -> None:
    result = cast(
        dict[str, object],
        json.loads(RESULT_PATH.read_text(encoding="utf-8")),
    )
    schema = load_schema(SUMMARY_SCHEMA_PATH)
    errors = tuple(Draft202012Validator(schema, registry=schema_registry()).iter_errors(result))
    assert errors == (), tuple(error.message for error in errors)
    assert result["authorityCommitSha"] == "9a2f74845853e84635b419a4e65170c9a2c207ee"
    assert result["executionCommitSha"] == "d9f2929be40e40b2fa85078816ea854fad9a6c69"
    assert result["profileSha256"] == PROFILE_V6_SHA256
    assert result["gateEvaluation"] == {"failedGates": [], "outcome": "pass"}
    quality = cast(dict[str, object], result["quality"])
    assert quality["meaningChangingDefects"] == 0
