# TTS service organization

The [desktop supervisor](../../apps/desktop/src-tauri/src/tts_service_supervisor.rs)
starts and stops the local text-to-speech (TTS) service. It exchanges
requests and audio with the [Python service](../../services/tts/src/voxleaf_tts/)
through the [wire protocol](../architecture/tts-service-protocol-v1.md).

| Task | Start here |
| --- | --- |
| Run a voice in development | [Select the profile](../architecture/tts-support-matrix-v2.md) and [configure its interpreter](setup.md#optional-local-speech-profiles). |
| Diagnose a failed start | [Check the launch mode and device](troubleshooting.md#narration-controls-are-unavailable) before changing an adapter. |
| Change a speech adapter | [Locate the runtime code](#runtime-and-maintainer-tooling) and check [which files ship](#distribution-inclusion-policies). |
| Reproduce an experiment | Use the [benchmark tooling](#benchmark-tooling) and the interpreter for that experiment. |

## Runtime and maintainer tooling

The [service package](../../services/tts/src/voxleaf_tts/) contains the engine
interface, protocol and request loop. The Piper, Chatterbox and Qwen service
entry points load their respective [adapters](../../services/tts/src/voxleaf_tts/adapters/).
Keep provider imports isolated. The fake engine is for testing. The separate
`chatterbox_service_v2.py` entry point belongs to the
[local v8 candidate](../architecture/decisions/ADR-0078-version-chatterbox-provider-loss.md).

The maintainer wheel includes the release tools. The packaged Piper and
Chatterbox services include only the runtime files specified by their
respective builders. Neither installed service needs Git or a checkout.

| Maintainer task | Where to look |
| --- | --- |
| Build, stage and verify Piper | [Core builder](../../services/tts/src/voxleaf_tts/release_core.py) and [manifest and tree verification](../../services/tts/src/voxleaf_tts/packaging/core_integrity.py) |
| Assemble, measure and split Chatterbox | [Optional builder](../../services/tts/src/voxleaf_tts/release_chatterbox.py) and [layout and integrity checks](../../services/tts/src/voxleaf_tts/packaging/chatterbox_integrity.py) |
| Validate the v9 publication, acquisition manifest and runtime evidence | [v9 record builder](../../services/tts/src/voxleaf_tts/packaging/chatterbox_v9_authority.py) and [staging and rollback for v7 and v9](../../services/tts/src/voxleaf_tts/packaging/chatterbox_publication.py) |
| Inspect earlier releases | The [packaging modules](../../services/tts/src/voxleaf_tts/packaging/) retain `chatterbox_authority.py` for v2/v3, `chatterbox_security_authority.py` for v5 and separate v6 and v7 validators. |

## Benchmark tooling

[Benchmark commands and fixtures](../../benchmarks/tts/README.md) are
separate from the runtime. Under [benchmarks](../../services/tts/benchmarks/),
`harness.py` coordinates adapters, requests and observations.
`harness_corpus.py` loads and validates corpora and `harness_errors.py`
defines shared failures.

- `quality.py` manages disposable listening sessions. `quality_presentation.py`
  and `quality_scoring.py` produce the evaluator view and aggregate scores.
  `quality_operation.py` controls [exclusive session access](../architecture/decisions/ADR-0077-exclusive-ready-quality-operations.md).
- `benchmark_safety_cli.py`, `benchmark_safety.py` and `power_observation.py`
  implement the [official measurement procedure](benchmark-safety-v1.md).
- `dual_worker_trials.py` records cancellation observations.
  `dual_worker_controller.py` owns scheduling and execution state.

## Distribution inclusion policies

Keep the Piper inclusion and exclusion rules explicit. The core ships the
bounded production service, the two voices, relevant notices and exact source
fulfilment. Development tools, arbitrary models and maintainer credentials
do not belong in the runtime.

The [Chatterbox source resolver](../../services/tts/src/voxleaf_tts/packaging/chatterbox_sources.py)
selects exact package inputs by version. The frozen files
are readable source payloads, outside the Python import tree. V2 uses the seven
original modules shared with v3. V3 adds the generated initializer and schema.
V5, v6 and v7 reuse this set with separate dependency locks. V9 replaces the
generated schema with the C05 correction. V4 and the v8 provider-loss variant
are separate local builds that use listed development files.

Preserve file sizes, SHA-256 digests and LF bytes. Do not regenerate these
payloads from today's development tree. Check the source lock, release
parts and observed runtime against their own identities. Versions v2, v3,
v5, v6 and v7 are cleanup-only in the ordinary desktop.

For a change to the public asset host, follow the
[release guide](release-security-and-distribution.md#optional-chatterbox-acquisition-boundary)
and [source provenance policy](../architecture/decisions/ADR-0080-standalone-source-provenance.md).
