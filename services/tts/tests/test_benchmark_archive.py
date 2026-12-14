"""Check the published records locally. No trial producer or pre-export Git history is needed."""

import hashlib
import json
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator
from referencing import Registry, Resource

ROOT = Path(__file__).resolve().parents[3]
ARCHIVE = ROOT / "benchmarks/tts"
NORMALIZER = Path(__file__).parent / "fixtures/v6/narration-normalizer.ts.txt"

# The verified profiles carry the digests of their own inputs, including pinned Markdown.
PROFILES = {
    3: "7d062a4f662ed95b1cb5ff0a21fc40864f4ac3858cea4314ee612b84c2e08dbe",
    4: "836895786f4cc041ce1b3818a5f74635cbc1edcd1e2a57f3ebddf84bd1ed3b68",
    5: "74148d1f86c5a12c05e412a345b2523d98eef49ffce1e81b6d9bd83a5234bcf5",
    6: "ec0ef6aceedfc2ed4df199cc276b5c8365f979921311a7d2cd3d813546e1bd48",
    7: "aa524172b817c1748b2085066a7ada69c48a9f8b097da749b3b40ff14b9d99ef",
    8: "84448e70e8b8b2782f22c0e3d874b1b30531084732e0416ab9e83e1ad1e7525a",
    9: "39499a63ba6194803ae3e8e88c2e3a77390454310a059e2aaa9ca7f5874ba3d5",
    10: "d6abd95698f81d5e868b1e59296f4be22830d7070bc7a5596c881e1b57adfc8b",
    11: "a48d5fd8c9624b0c8e7a394a45d050377990ff233486f9f0a96082ab675599c4",
    12: "b4144299538225bdac86983493b3a64b8cf2a8c291403aca21dfafe7d33cc267",
}
OTHER_INPUTS = {
    "candidates-v1.json": "581fead797f02905549a35de5a4721c71894d299fd3d6a379ea52e1634b1fd6c",
    "customvoice-spanish-screen-v1.json": (
        "462105e09610a8604682f4f904a7f87e7eb03bfbc1f8823923f286ea7d63d793"
    ),
    "schemas/customvoice-spanish-screen-result-v2.schema.json": (
        "16091eea8f7d27a5e9f6211494e426e2a81dcc84e736a73f57acb11e3436bfe9"
    ),
    "incremental-cancellation-prototype-v1.json": (
        "09f3ca90ad6f1a4e8f9cbdce8fb66127694ddee7ad69536d4d694b56801179be"
    ),
    "schemas/incremental-cancellation-prototype-result-v1.schema.json": (
        "8b99efcaa1f817ad29693c254b506b248879794ed2990faa5d57fb93b4cb7058"
    ),
    "schemas/summary-v1.schema.json": (
        "4cedf13c66aa22618dc6a6b636d8975dc32b2fa49e20df2bd90c413fd8f98676"
    ),
    "schemas/summary-v2.schema.json": (
        "6ee37de09cf3ed2395fc8cdbd3b5b473222133dfbf23f15c78063aa35101b2c7"
    ),
}

# Each digest covers the entire original result, including any commit pair.
RESULTS = {
    "customvoice-spanish-screen-result-v2": (
        "customvoice-spanish-screen-result-v2",
        "d55764525a0152e130205b8bb37bc7f7371a5514057928689501897d6e3ac56d",
    ),
    "incremental-cancellation-prototype-result-v1": (
        "incremental-cancellation-prototype-result-v1",
        "32d72315cb6a3a64a2d68b770c3bf8ef6ec4d244def8a04b8db4bb7aef3dfea5",
    ),
    "short-segment-batch-result-v4": (
        "short-segment-batch-summary-v4",
        "9ce8141fa5987878ab29bf472f6f16dc3a6370dd4ffcc1141b30964914c62e32",
    ),
    "short-segment-batch-result-v4-cpu": (
        "short-segment-batch-summary-v4",
        "d3766ae87bdebc806210d04d974081b6f79f976bf9793a184c4d021273f85234",
    ),
    "dual-worker-result-v5-cpu-solo": (
        "dual-worker-summary-v5",
        "43ed927e2a765cf39214bc8937398c1c454993cc23bd6485596aa591fe5224a2",
    ),
    "dual-worker-result-v5-gpu-solo": (
        "dual-worker-summary-v5",
        "2f12e3542038ff9d7b566dc662495a08187163ecf4ccb71ad6d9601b43d64fdb",
    ),
    "cpu-fallback-result-v6": (
        "cpu-fallback-summary-v6",
        "8d8005f3909517276faecacda859db48714a497ccd3a2a92797a7cedb3eb38f8",
    ),
    "chatterbox-bilingual-screen-result-v8": (
        "bilingual-summary-v8",
        "e2b6b301ba8d8b80fb3a1f979c7f207ddcebf3a78d0007b40480577f3608ad09",
    ),
    "moss-bilingual-screen-result-v8": (
        "bilingual-summary-v8",
        "4b4caace4e75429832e75ca7b03ac03e1a70476e71dd48210766591f03a19b6e",
    ),
    "piper-english-result-v8": (
        "bilingual-summary-v8",
        "b0144e3cacc0916c02dcb6b56c6bb6af4cfafe19b9c203da1a95ea8ba208b7aa",
    ),
    "qwen-aiden-english-control-result-v8": (
        "bilingual-summary-v8",
        "ac0321bbbc0626ee0026254ff05a5a58c9629088736f7f8509b88e3a08e62f73",
    ),
    "qwen-serena-spanish-control-result-v8": (
        "bilingual-summary-v8",
        "fef771409d1edb24bd6f02302f5b11317044903ea9e103e3a679511ac1d9b8f4",
    ),
    "moss-bilingual-screen-result-v9": (
        "bilingual-summary-v9",
        "be8aaddf5bd18da93638b7203e924ce65800dcb32cbb865ef13802cd4a7d9063",
    ),
    "chatterbox-bilingual-screen-result-v11": (
        "bilingual-summary-v11",
        "74db9d10e23a7dbb6343935ea9b71c7efa51f176fe335b9deaffda471ffcd17a",
    ),
    "chatterbox-bilingual-full-result-v12": (
        "bilingual-full-summary-v12",
        "96301fa9bdd8267e6316e261a2e07756717f2b11eaf7a4771870d0b3be8c7d9e",
    ),
    "qwen-aiden-english-quality-result-v12": (
        "quality-control-summary-v12",
        "9ad66e1d3bc73678b58fde7984c49b485cd31dacc5c3d0ed5df7e54fa70b2215",
    ),
    "qwen-serena-spanish-quality-result-v12": (
        "quality-control-summary-v12",
        "d24b3d7c8f734077abbe3a5f17ea4d9d709b4b23e712bcbd341fe1ec00a6e7bb",
    ),
}


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verified_json(path: Path, expected: str) -> dict[str, Any]:
    payload = path.read_bytes()
    # Check the same bytes we decode before pytest or a schema error can display them.
    if hashlib.sha256(payload).hexdigest() != expected:
        raise AssertionError(f"archive-drift: {path.name}")
    try:
        value = json.loads(payload)
    except (ValueError, RecursionError):
        raise AssertionError(f"invalid-json: {path.name}") from None
    if not isinstance(value, dict):
        raise AssertionError(f"invalid-record: {path.name}")
    return value


def frozen_inputs() -> dict[Path, str]:
    inputs = {ARCHIVE / name: expected for name, expected in OTHER_INPUTS.items()}
    for version, expected in PROFILES.items():
        profile = verified_json(ARCHIVE / f"profile-v{version}.json", expected)
        for key, source in profile["authorities"].items():
            # The two path-only v7 documents are hash-bound by v8.
            if "sha256" in source:
                path = NORMALIZER if key == "normalizerImplementation" else ROOT / source["path"]
                inputs[path] = source["sha256"]
    return inputs


def record(stem: str, inputs: dict[Path, str] | None = None) -> dict[str, Any]:
    path = ARCHIVE / f"{stem}.json"
    return verified_json(path, RESULTS[stem][1] if inputs is None else inputs[path])


def test_frozen_inputs_and_candidate_locks() -> None:
    inputs = frozen_inputs()
    for path, expected in inputs.items():
        assert digest(path) == expected, path.name

    # The batch corpus also pins a normalization fixture outside the v6 profile.
    fixture = record("corpus-v4", inputs)["normalizationAuthority"]["testCorpus"]
    assert digest(ROOT / fixture["path"]) == fixture["sha256"]

    for candidate in (
        *record("candidates-v7", inputs)["candidates"],
        *record("candidates-v8", inputs)["addedCandidates"],
        *record("candidates-v9", inputs)["profiles"],
        record("candidates-v10", inputs)["profile"],
        record("candidates-v11", inputs)["profile"],
        *record("candidates-v12", inputs)["profiles"],
    ):
        lock = candidate["dependencyLock"]
        if lock is None:
            assert candidate["intakeDecision"] == "rejected-before-environment-lock"
        else:
            assert digest(ROOT / lock["path"]) == lock["sha256"], candidate["candidateId"]


def test_published_results_match_the_closed_archive_and_offline_schemas() -> None:
    published = {
        path.stem
        for path in ARCHIVE.glob("*result*.json")
        if not path.name.startswith("service-handoff-result-")
    }
    if published != RESULTS.keys():
        raise AssertionError("unexpected archive inventory")

    # Only batch v4 and Piper v6 need cross-schema references.
    inputs = frozen_inputs()
    registry: Registry[Any] = Registry()
    for name in ("short-segment-batch-raw-v4", "summary-v1", "summary-v2"):
        schema = record(f"schemas/{name}.schema", inputs)
        registry = registry.with_resource(schema["$id"], Resource.from_contents(schema))
    for name, (schema_name, _) in RESULTS.items():
        schema = record(f"schemas/{schema_name}.schema", inputs)
        if not Draft202012Validator(schema, registry=registry).is_valid(record(name)):
            raise AssertionError(f"invalid archived summary: {name}")


def test_speaker_selection_and_cancellation_preceded_the_failed_batch_trials() -> None:
    screen = record("customvoice-spanish-screen-result-v2")
    assert screen["selectedSpeaker"] == "Serena"
    assert any(s["speakerId"] == "Serena" and s["eligible"] for s in screen["speakers"])
    prototype = record("incremental-cancellation-prototype-result-v1")
    protocol_name = "incremental-cancellation-prototype-v1.json"
    protocol = verified_json(ARCHIVE / protocol_name, OTHER_INPUTS[protocol_name])
    assert prototype["profileSha256"] == PROFILES[3]
    assert prototype["configurationIdentitySha256"] == protocol["configurationIdentitySha256"]
    assert [trial["trialId"] for trial in prototype["trials"]] == protocol["trialOrder"]
    assert all(t["passed"] and t["stalePublishedUnits"] == 0 for t in prototype["trials"])
    assert prototype["passed"] and not prototype["failureCodes"]

    for name in ("short-segment-batch-result-v4", "short-segment-batch-result-v4-cpu"):
        result = record(name)
        assert "shared-gpu-memory" in result["failureCodes"]
        assert result["aggregates"]["orderedUnitCount"] == 0
        assert result["conclusions"]["standardViability"]["outcome"] == "fail"
        assert result["conclusions"]["schedulingSustainability"]["outcome"] == "fail"
    cpu = record("short-segment-batch-result-v4-cpu")
    assert cpu["cpuAdmission"]["fullGpuResultSha256"] == RESULTS["short-segment-batch-result-v4"][1]
    for arm in ("cpu-solo", "gpu-solo"):
        result = record(f"dual-worker-result-v5-{arm}")
        assert result["arm"] == arm
        assert result["audits"]["cpuZeroGpu"] and result["audits"]["boundedRetention"]
        assert result["conclusions"]["unchangedStandardProductionViability"]["outcome"] == "fail"
        assert (
            result["conclusions"]["concurrentSchedulingSustainability"]["outcome"]
            == "not-applicable"
        )


def test_piper_gates_and_bilingual_machine_and_listening_evidence() -> None:
    spanish = record("cpu-fallback-result-v6")
    assert spanish["profileSha256"] == PROFILES[6]
    assert spanish["gateEvaluation"] == {"failedGates": [], "outcome": "pass"}
    assert spanish["quality"]["meaningChangingDefects"] == 0
    assert spanish["audits"]["privacy"] == {"status": "pass", "violations": 0}
    for name in RESULTS:
        result = record(name)
        if "audits" in result and name != "cpu-fallback-result-v6":
            assert result["audits"]["privacy"] is True
        if name.endswith("-v8"):
            assert result["profileSha256"] == PROFILES[8]
            assert result["gates"]["overall"] == ("pass" if name.startswith("piper-") else "fail")
        if "decision" in result:
            assert result["decision"] == {
                "rejectionRecorded": False,
                "state": "pending-maintainer-decision",
            }

    for voice, language in (("serena-spanish", "es"), ("aiden-english", "en")):
        control = f"qwen-{voice}-control-result-v8"
        machine = record(control)
        quality = record(f"qwen-{voice}-quality-result-v12")
        assert machine["languagesEvaluated"] == [language]
        assert quality["language"] == language
        assert quality["candidateId"] == machine["candidateId"]
        assert quality["evaluationStage"] == "independent-quality-only"
        assert quality["machineEvidenceSha256"] == RESULTS[control][1]
    full = record("chatterbox-bilingual-full-result-v12")
    assert full["profileSha256"] == PROFILES[12]
    assert full["languagesEvaluated"] == ["es", "en"]
    assert all(row["meaningChangingDefects"] == 0 for row in full["qualityByLanguage"])
