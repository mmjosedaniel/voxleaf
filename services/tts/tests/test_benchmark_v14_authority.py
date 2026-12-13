"""Check the frozen batch successor chain through the original v4 mechanics."""

from pathlib import Path

from benchmarks.v14_authority import load_v14_mechanics_authority


def test_batch_successors_bind_their_schemas_and_frozen_predecessor() -> None:
    mechanics = load_v14_mechanics_authority(Path(__file__).resolve().parents[3])
    assert mechanics.profile["profileVersion"] == "tts-short-segment-batch-profile-v4"
