"""Result-blind checks for the Chatterbox CUDA v10 authority."""

from __future__ import annotations

from pathlib import Path
from typing import Final, cast

from benchmarks.v10_authority import load_frozen_v10_authority

REPOSITORY_ROOT: Final = Path(__file__).resolve().parents[3]


def test_v10_authority_freezes_the_cuda_wheel_correction() -> None:
    authority = load_frozen_v10_authority(REPOSITORY_ROOT)
    candidate = cast(dict[str, object], authority.candidates["profile"])
    runtime = cast(dict[str, object], candidate["runtime"])
    assert runtime["torch"] == "2.6.0+cu124"
    assert runtime["provider"] == "cuda"
    assert authority.candidates["preservesV9MossEvidence"] is True
