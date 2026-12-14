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
| Check the native service boundary | Review the [Windows host requirements](#benchmark-tooling) before running the handoff check. |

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
   [Piper](../../services/tts/src/voxleaf_tts/adapters/piper.py),
   [Chatterbox](../../services/tts/src/voxleaf_tts/adapters/chatterbox.py) and
   [Qwen](../../services/tts/src/voxleaf_tts/adapters/qwen.py) share this
   representation. Each adapter owns its model, cancellation and cleanup.

Use the [fake engine](../../services/tts/src/voxleaf_tts/adapters/fake.py)
for [focused checks](testing.md#speech-and-package-checks). Keep provider
imports isolated. The separate [protocol v2 entry point](../../services/tts/src/voxleaf_tts/chatterbox_service_v2.py)
belongs to the [local v8 candidate](../architecture/decisions/ADR-0078-version-chatterbox-provider-loss.md).

The maintainer wheel includes the release tools. The packaged Piper and
Chatterbox services include only the runtime files specified by their
respective builders. Neither installed service needs Git or a checkout.

| Maintainer task | Where to look |
| --- | --- |
| Build, stage and verify Piper | [Core builder](../../services/tts/src/voxleaf_tts/release_core.py) and [manifest and tree verification](../../services/tts/src/voxleaf_tts/packaging/core_integrity.py) |
| Assemble, measure and split Chatterbox | [Optional builder](../../services/tts/src/voxleaf_tts/release_chatterbox.py) and [layout and integrity checks](../../services/tts/src/voxleaf_tts/packaging/chatterbox_integrity.py) |
| Validate the v9 publication, acquisition manifest and runtime evidence | [v9 record builder](../../services/tts/src/voxleaf_tts/packaging/chatterbox_v9_authority.py) and [staging and rollback](../../services/tts/src/voxleaf_tts/packaging/chatterbox_publication.py) |
| Check inherited inputs | [Source and acquisition checks](../../services/tts/src/voxleaf_tts/packaging/chatterbox_authority.py) and [original records](../../services/tts/release/optional/chatterbox/) |

### Chatterbox package commands

For the Windows app, start with the [two local v9 checks](setup.md#check-the-optional-chatterbox-package).
The [package scripts](../../package.json) pass the version to the Python
builder. When calling `voxleaf_tts.release_chatterbox` directly, include
the number, for example `--package-version 9`.

| Version | Use | Check the build recipe |
| --- | --- | --- |
| v9 | [Windows distribution](dependencies.md#local-chatterbox-v9-preparation) | `pnpm.cmd package:chatterbox-optional:v9:check-source` |
| v4 | Local adapter layout checks | `pnpm.cmd package:chatterbox-optional:v4:check-source` |
| v8 | Local [provider-loss experiment](../architecture/decisions/ADR-0078-version-chatterbox-provider-loss.md) | `pnpm.cmd package:chatterbox-optional:v8:check-source` |

Only v9 supports acquisition records and the [runtime smoke check](dependencies.md#runtime-probes).
The old unversioned commands selected v2. If a script uses a
[retired command](../architecture/decisions/ADR-0086-retire-chatterbox-maintenance-interfaces.md)
for v2, v3, v5, v6 or v7, check its purpose before choosing a version above.

## Benchmark tooling

The [archive checks](../../benchmarks/tts/README.md#verify-the-archive)
read recorded results without loading a voice. For an interrupted historical
experiment, use the [recovery guide](benchmark-safety-v1.md).

The native handoff check runs a real voice. It requires a clean Windows
checkout, the [Qwen development environment](setup.md#qwen-for-development-only)
and an effective outbound firewall block for that interpreter. On an
authorized host, `pnpm.cmd test:tts:handoff-host` builds the desktop app
and runs the [handoff observer](../../services/tts/benchmarks/service_handoff_cli.py).
It checks the [committed profiles and schemas](../../services/tts/benchmarks/service_handoff_v2_authority.py),
observes process memory and network activity, and verifies cleanup.
See the [development and package locks](dependencies.md#where-to-check-versions)
when identifying the interpreter.

## Distribution inclusion policies

Keep the Piper inclusion and exclusion rules explicit. The core ships the
bounded production service, the two voices, relevant notices and exact source
fulfilment. Development tools, arbitrary models and maintainer credentials
do not belong in the runtime.

When changing a shared module, check the [Piper runtime manifest](../../services/tts/release/core/runtime-manifest-v1.json)
and [rebuild the affected payload](setup.md#build-the-piper-core-payload).
The [EXP-0012 build record](../plans/completed/EXP-0012-tts-service-contracts.md#piper-and-windows)
shows how the updated service was verified in the Piper package.

The [Chatterbox source resolver](../../services/tts/src/voxleaf_tts/packaging/chatterbox_sources.py)
selects exact package inputs by version. The frozen files
are readable source payloads, outside the Python import tree. V2 and v3 shared
seven modules. V3 added the generated initializer and schema. The v9 recipe
inherits the v7, v6, v5, v3 and v2 inputs and replaces only the generated
schema in the v3 payload with the C05 correction. V4 and the v8 provider-loss variant
are separate local builds that use listed development files. Editing the
current service code leaves the distributed v9 runtime unchanged.

Preserve file sizes, SHA-256 digests and LF bytes. Do not regenerate these
payloads from today's development tree. Check the source lock, release
parts and observed runtime against their own identities. Versions v2, v3,
v5, v6 and v7 are cleanup-only in the ordinary desktop.

For a change to the public asset host, follow the
[release guide](release-security-and-distribution.md#optional-chatterbox-acquisition-boundary)
and [source provenance policy](../architecture/decisions/ADR-0080-standalone-source-provenance.md).
