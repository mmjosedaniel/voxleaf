# Local TTS support and integration matrix v2

For offline narration on Windows, start with the included [Piper voices](#piper-on-cpu).
The same two Piper voices are available in [development](../development/setup.md#piper-on-cpu)
and the [Windows package](../user/windows-release.md#listen-with-piper).
Language selection determines the voice. Browser preview supports reading only.

## Status

VoxLeaf is in Alpha. See the [release assessment](../development/release-security-and-distribution.md#current-assessment)
for validation limits and the [archive](../archive/multi-engine-narration.md)
for previous integrations.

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

| Profile | Language | Current state | Scope |
| --- | --- | --- | --- |
| Piper 1.8.0 / davefx | Spanish | Supported | Windows x64 CPU, ONNX Runtime 1.31.0 |
| Piper 1.8.0 / joe | English | Supported | Windows x64 CPU, ONNX Runtime 1.31.0 |

### Piper on CPU

Both voices work on Windows x64 without a dedicated GPU. Check the row for
the language you want. A computer can qualify for one voice but not the other.

| Voice | Logical processors | Total RAM | Available RAM | Free space on the app data drive |
| --- | ---: | ---: | ---: | ---: |
| English (joe) | 4 | 8,192 MiB | 2,460 MiB | 2,215 MiB |
| Spanish (davefx) | 1 | 6,537 MiB | 2,441 MiB | 2,214 MiB |

These are the minimums for a new narration session. The [Windows host](../../apps/desktop/src-tauri/src/main.rs)
supplies VoxLeaf's local application data folder to the [storage check](../../apps/desktop/src-tauri/src/host_profile_detection/windows_probe.rs).
Keep the listed space free on that drive (`%LOCALAPPDATA%`) even when
the book or development voice files are on another drive.

The [profile registry](../../apps/desktop/src/tts/hardware-profile-registry.ts)
and [memory and storage margins](../../apps/desktop/src/tts/hardware-profile-authority.ts)
supply the values used by the [compatibility check](../../apps/desktop/src/tts/hardware-profile-matcher.ts).
Expand **Settings → Narration → Narration diagnostics** and select
**Check compatibility again** after freeing resources. The device results
describe resource eligibility. Check the selected voice's status for
runtime availability.

A healthy loaded session can continue during an inconclusive recheck.
A fresh start requires successful admission. The release host verifies
only the bundled interpreter and models. The development host also
accepts the configured core environment. Neither loads a retired ID.
