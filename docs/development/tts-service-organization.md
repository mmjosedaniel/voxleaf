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
| Check historical results | [Verify the TTS archive](../../benchmarks/tts/README.md#verify-the-archive) with the service test environment. |
| Check the native service boundary | Review the [Windows host requirements](#benchmark-tooling). |

## Runtime and maintainer tooling

Follow a request through the current source in this order.

1. The [native supervisor](../../apps/desktop/src-tauri/src/tts_service_supervisor.rs)
   assigns a [fresh request ID](../architecture/tts-service-protocol-v1.md#identity-and-ordering)
   and checks the response against the active work before returning audio.
2. [protocol.py](../../services/tts/src/voxleaf_tts/protocol.py) validates
   framing, schemas and [error classification](../architecture/tts-service-protocol-v1.md#failure-mapping).
   [service.py](../../services/tts/src/voxleaf_tts/service.py) owns the state
   machine, accepts one active request and rejects an immediate duplicate.
3. The [engine contract](../../services/tts/src/voxleaf_tts/engine.py) defines
   `ActiveOperation`, which holds the work identity and transient text.
   [Piper](../../services/tts/src/voxleaf_tts/adapters/piper.py) owns model loading,
   synthesis and cleanup. The [fake adapter](../../services/tts/src/voxleaf_tts/adapters/fake.py)
   supports protocol tests without voice files.

## Benchmark tooling

Use the [configured Windows interpreter](setup.md#piper-on-cpu) and the
[bilingual host](../../apps/desktop/scripts/bilingual-tts-profiles-host.mjs)
to check the supervisor. The historical handoff profiles identify Qwen.
Their validators and published records remain available for inspection.
Recover the original runner from the [archive](../archive/multi-engine-narration.md).

## Distribution inclusion policies

The [core builder](../../services/tts/src/voxleaf_tts/release_core.py)
copies an explicit runtime module set and records each digest.
The installed app accepts only that packaged interpreter. Verify changes
with the [core build procedure](setup.md#build-the-piper-core-payload).
Earlier package locks, source bytes and receipts are historical inputs.
