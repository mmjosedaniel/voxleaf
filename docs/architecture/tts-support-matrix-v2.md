# Local TTS support and integration matrix v2

For offline narration on Windows, start with the included [Piper voices](#piper-on-cpu).
[Chatterbox v9](#chatterbox-admission) requires a verified local installation.
**New downloads are blocked** at the three public runtime URLs.
The [Windows guide](../user/windows-release.md#optional-chatterbox-download)
explains how to keep an installed voice.

## Status

Use this matrix for current engine, voice and host eligibility. Historical
assessments explain the selections. See [release status](../development/release-security-and-distribution.md#current-assessment)
for the separate evidence about download, installer and publication.

`supported` means currently implemented and validated in the application on
representative hardware, with compatibility determined by the profile's
published host and runtime requirements rather than by an exhaustive test of
every computer.
`development-only` requires explicit developer configuration and excludes
automatic recommendation. Historical Qwen validation applies to those runs.
[ADR-0051](decisions/ADR-0051-defer-qwen3-and-prioritize-piper-and-chatterbox.md)
records the later Spanish failure and untested English arm in that run.
`deferred` and `unsupported` remain non-selectable.

## Current matrix

### Profile identity and executable versions

Profile IDs identify stable engine/voice selections, not installed dependency
versions. Under [ADR-0053](decisions/ADR-0053-refresh-piper-onnxruntime.md) and
[ADR-0054](decisions/ADR-0054-refresh-piper-engine-and-phonemizer.md), Piper keeps
`piper-1-4-2-onnx-cpu-es-es-davefx-medium-v1` and
`piper-1-4-2-onnx-cpu-en-us-joe-medium-v1`. Current packaged and native
development execution uses Piper **1.8.0** and ONNX Runtime **1.31.0**, bound by
the [core source manifest](../../services/tts/release/core/source-manifest-v1.json),
current core lock and [ADR-0055](decisions/ADR-0055-onnx-131-offline-runtime.md).
Frozen v6/v8 measurements still describe Piper 1.4.2/ONNX Runtime 1.27.0;
their scores and performance do not validate the refreshed executable bytes.

Likewise, `chatterbox-multilingual-v3-cuda-bf16-default-v4` remains the stable
Chatterbox profile ID. Its `v3` model and `v4` profile labels do not select a
runtime package. The accepted integration admits **voxleaf-chatterbox-v9** under
[ADR-0079](decisions/ADR-0079-chatterbox-v9-distribution.md), using the
[v9 acquisition manifest](../../services/tts/release/optional/chatterbox/optional-package-manifest-v9.json).
V9 is the only ordinary distribution target. [Delivery provenance](decisions/ADR-0085-chatterbox-v9-delivery-provenance.md)
can change while protocol v1, the `cb/9` installation and the six separate
model downloads stay fixed.

| Earlier runtime | Status |
| --- | --- |
| v1 | Withheld |
| v2, v3, v5, v6, v7 | Obsolete for installation. Recognize owned roots for explicit cleanup only. |
| v4 | Unpublished local candidate |
| v8 | [Opt-in local protocol v2 candidate](decisions/ADR-0078-version-chatterbox-provider-loss.md) |

| Profile | Language | Current state | Scope |
| --- | --- | --- | --- |
| Piper 1.8.0 / davefx | Spanish | Supported | Windows x64 CPU, ONNX Runtime 1.31.0 |
| Piper 1.8.0 / joe | English | Supported | Windows x64 CPU, ONNX Runtime 1.31.0 |
| Chatterbox Multilingual V3 / default conditioning | Spanish and English | Supported on compatible hosts | Verified v9 installations only. Public downloads are unavailable. |
| Qwen3-TTS 1.7B CustomVoice / Serena / CUDA bfloat16 v8 | Spanish | Development-only | Explicit native gate, measured CUDA host and constrained buffering |
| Qwen3-TTS 1.7B CustomVoice / Aiden / CUDA bfloat16 v8 | English | Development-only | Explicit native gate, measured CUDA host and constrained buffering |
| MOSS-TTS-Nano 100M ONNX / Ava | Spanish and English | Deferred | [Bilingual screen](decisions/ADR-0029-advance-chatterbox-retain-qwen-defer-moss.md) retained the candidate for possible dialogue, punctuation and voice evaluation |
| Qwen3-TTS 0.6B CustomVoice / Aiden | Historical | Unsupported | A separate profile from 1.7B Aiden |
| Supertonic 3 / F1 | Spanish | Unsupported | Historical evaluation |

### Piper on CPU

Both voices work on Windows x64 without a dedicated GPU. Check the row for
the language you want. A computer can qualify for one voice but not the other.

| Voice | Logical processors | Total RAM | Available RAM | Free space on the voice data drive |
| --- | ---: | ---: | ---: | ---: |
| English (joe) | 4 | 8,192 MiB | 2,460 MiB | 2,215 MiB |
| Spanish (davefx) | 1 | 6,537 MiB | 2,441 MiB | 2,214 MiB |

These are the minimums for a new narration session. Keep the listed space
free even after installation. The [profile registry](../../apps/desktop/src/tts/hardware-profile-registry.ts)
and [memory and storage margins](../../apps/desktop/src/tts/hardware-profile-authority.ts)
supply the values used by the [compatibility check](../../apps/desktop/src/tts/hardware-profile-matcher.ts).
In **Settings → Device compatibility**, select **Check compatibility again**
after freeing resources.

### Chatterbox admission

For a new start or optional acquisition, check the current host against
the requirements below. Storage, configuration, verification and explicit
consent still apply. Piper needs no discrete GPU.

The [profile](../../apps/desktop/src/tts/hardware-profile-registry.ts)
requires Windows x64 and at least eight logical processors. The
[default CUDA device](decisions/ADR-0063-default-cuda-and-celsius-boundaries.md#default-cuda-device)
must support compute capability 12.0 and BF16. The evaluated 8 GB GPU class
is recommended.

The [bilingual benchmark](../../benchmarks/tts/chatterbox-bilingual-full-result-v12.json)
recorded separate peaks for dedicated GPU memory and process-tree RAM.
VoxLeaf rounds each peak up to whole MiB and adds a reserve for a fresh start.

| Memory | Observed peak (MiB) | Reserve (MiB) | Minimum available (MiB) | Minimum total (MiB) |
| --- | ---: | ---: | ---: | ---: |
| [Dedicated VRAM](decisions/ADR-0044-use-measured-capacity-for-chatterbox-vram-admission.md) | 3,644 | 1,024 | 4,668 | 5,632 |
| [System RAM](decisions/ADR-0068-align-chatterbox-effective-ram-admission.md) | 4,994 | 2,048 | 7,042 | 24,576 |

The [v9 package manifest](../../services/tts/release/optional/chatterbox/optional-package-manifest-v9.json)
declares a 4,096 MiB floor for available system RAM. The application applies
the higher requirement above. The [v12 evaluation](tts-feasibility-profile-v12.md)
measured the profile independently of the v9 package delivery and installation.

[Continuation](decisions/ADR-0065-validated-runtime-and-narration-boundaries.md#host-report-and-device-admission)
allows different headroom only for a healthy, already loaded owner with the
same profile and language. CUDA 12.8 identifies the Torch runtime. BF16
hardware support does not establish inference precision. The measured v7
Spanish and English runs observed FP32 T3, S3Gen and voice-encoder parameters
and FP32 T3 forward inputs with autocast disabled. Those observations apply
only to that build.

## Invariants

- Run local inference only and retain generated audio only in bounded memory.
- Load at most one model process at a time.
- Replace work identity before language/profile changes and verify cleanup
  before starting the replacement.
- Never silently fail over between engines.
- Keep Qwen's slower-than-real-time profiles behind constrained buffering.
- Do not add voice cloning.
- Do not infer redistribution permission from successful local evaluation.

## Verification and distribution

The original Piper assessment included local installer checks and
representative use on an independent older 16 GB computer.
The [first matrix](tts-support-matrix-v1.md) records the earlier selection.
[Representative host evidence](decisions/ADR-0049-use-representative-compatible-host-evidence.md)
applies to the tested artifacts. Two earlier v6 downloads timed out.
Those results do not describe v9 availability.

The [ordinary download channel](decisions/ADR-0050-promote-ordinary-chatterbox-acquisition-and-retire-validation-overlay.md)
requires a compatible host in Settings and a native recheck before network
access. A release build accepts only bundled Piper or a verified installed
Chatterbox profile. It cannot use repository or environment fallbacks.

Each application process verifies the complete installed tree before first
use. It may reuse a receipt in memory for the rest of that run. This avoids
repeated hashing and offers no protection against same-user tampering.
Trusted public signing requires separate authorization.
