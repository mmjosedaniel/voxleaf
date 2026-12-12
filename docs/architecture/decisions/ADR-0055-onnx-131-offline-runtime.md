# ADR-0055: ONNX Runtime 1.31 with pre-import telemetry suppression

## Status

Accepted for the locally validated runtime on 2026-10-18. This replaces
the ONNX pin in [ADR-0054](ADR-0054-refresh-piper-engine-and-phonemizer.md) and retains its Piper engine and phonemizer.

## Context

The [Piper 1.8 CPU package](../../../services/tts/release/core/pyproject.toml)
uses ONNX Runtime for inference. The historical v6/v8 evaluation identities remain immutable. ONNX Runtime 1.31
also changes supported native builds to default to 1DS telemetry. Its Python
extension initializes the native environment during import, before callers can
invoke `disable_telemetry_events()`.

## Decision

The [adapter](../../../services/tts/src/voxleaf_tts/adapters/piper.py) and core
package use ONNX Runtime 1.31.0. The 2026-10-10 resolution cutoff applies
only to ONNX Runtime. Other pins, voice hashes, the CPU provider and
generation settings were unchanged by this update.

Set `ORT_DISABLE_TELEMETRY=1` in the service process immediately before the
adapter imports ONNX. This overrides an inherited opt-in value. Upstream's
1.31 initialization latches this suppression before creating its uploader,
persistent device identity or telemetry cache. Do not rely on CI detection or
on a post-import event-disable call to protect ordinary desktop execution.

The published Windows x64 wheel retains Windows TraceLogging, which ignores
that environment flag. Call the public `disable_telemetry_events()` API
immediately after import and before importing Piper or creating a model session.
The regression covers both ordering boundaries and an inherited opt-in value.
This does not claim suppression of Windows ETW process metadata during import;
its OS-controlled trace mechanism predates this update. No book text or model
is supplied before the disable call. The pre-import flag covers 1DS builds.

## Consequences and acceptance

The public protocol, audio persistence and process topology do not change.
Current lock identities, package manifests and inventory must be regenerated.
Acceptance requires focused version/privacy regression checks plus fresh
Spanish/English synthesis and packaged playback/cancellation/resource/privacy
evidence. The original local checks and independent review passed for
this runtime.
This decision neither admits optional Chatterbox v4 nor publishes an installer.

## Sources

- [ONNX Runtime 1.31 release](https://github.com/microsoft/onnxruntime/releases/tag/v1.31.0).
- [Initialization suppression](https://github.com/microsoft/onnxruntime/blob/v1.31.0/onnxruntime/core/platform/telemetry_1ds.cc).
- [Environment switch](https://github.com/microsoft/onnxruntime/blob/v1.31.0/onnxruntime/core/platform/telemetry_environment.h).
- [Python module initialization](https://github.com/microsoft/onnxruntime/blob/v1.31.0/onnxruntime/python/onnxruntime_pybind_module.cc).
