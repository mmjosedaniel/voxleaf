"""Verify the original two admitted benchmark profiles."""

from __future__ import annotations

from pathlib import Path
from typing import Final

import pytest

from benchmarks.adapters.manifest import (
    QWEN_CANDIDATE_ID,
    SUPERTONIC_CANDIDATE_ID,
    AdapterConfigurationError,
    load_candidate_profile,
)

REPOSITORY_ROOT: Final = Path(__file__).resolve().parents[3]
MANIFEST_PATH: Final = REPOSITORY_ROOT / "benchmarks" / "tts" / "candidates-v1.json"


def test_manifest_loads_only_the_two_exact_admitted_profiles() -> None:
    qwen = load_candidate_profile(MANIFEST_PATH, QWEN_CANDIDATE_ID)
    assert qwen.role == "balanced"
    assert qwen.provider == "pytorch-cuda"
    assert qwen.precision == "bfloat16"
    assert qwen.voice_id == "Aiden"
    assert qwen.artifacts[0].relative_path == "model.safetensors"

    supertonic = load_candidate_profile(MANIFEST_PATH, SUPERTONIC_CANDIDATE_ID)
    assert supertonic.role == "compatibility"
    assert supertonic.provider == "onnxruntime-cpu"
    assert supertonic.precision == "float32"
    assert supertonic.voice_id == "F1"
    assert supertonic.output_sample_rate_hz == 44_100
    assert len(supertonic.artifacts) == 5

    with pytest.raises(
        AdapterConfigurationError,
        match=r"^tts-benchmark-adapter:candidate$",
    ):
        load_candidate_profile(MANIFEST_PATH, "not-admitted")
