# Recover the multi-engine narration source

Use this guide to inspect or reproduce a historical Windows configuration.
[ADR-0087](../architecture/decisions/ADR-0087-prioritize-piper-for-the-first-stable-release.md)
records the transition to Piper. Check the [support matrix](../architecture/tts-support-matrix-v2.md)
for the active product.

## Choose a snapshot

| Reference | Commit | What it preserves |
| --- | --- | --- |
| `archive/chatterbox-v9-verified` | [`f11e200`][verified] | The EXP-0014 client with the installed Windows journey and matching installer record. |
| `archive/multi-engine-final` | [`aa2e33d`][final] | The source after PR #47, including later refactoring and dependency upgrades. Use this to study the last integration. |
| [`chatterbox-runtime-v9`][runtime] | [`0193d32`][delivery] | The delivery reference for the three original runtime parts. Keep this tag and its assets unchanged. |

The first two are annotated source tags. Neither includes a Windows
installer, private Python environment, local voice installation or model
weights. The v9 download also needs six separate model files from the
revision in the [acquisition manifest][manifest]. The [original runtime
build and its later delivery][provenance] have distinct source identities.

## Requirements for archived clients

Use the [multi-engine support matrix][matrix] for Qwen3 development
profiles and the [Chatterbox v9 requirements][admission] for GPU memory,
system RAM and storage. Those checks belonged to the archived client.
The [current Piper voices](../architecture/tts-support-matrix-v2.md#piper-on-cpu)
run on the CPU.

The earlier multi-engine installer and the [Piper-only installer](../development/release-security-and-distribution.md#current-assessment)
both report `0.1.0`. Identify a build by the SHA-256 in its Windows
package record. The source tags and the Chatterbox runtime have separate
identities.

## Recover a source tree

Run PowerShell in a short, writable parent folder outside your working
checkout. Set `$tag` to either source tag above. The folder name includes
the expected commit prefix.

```powershell
$tag = 'archive/chatterbox-v9-verified'
$commits = @{
  'archive/chatterbox-v9-verified' = 'f11e200de5793d8a0e1984913ec656714051a27f'
  'archive/multi-engine-final' = 'aa2e33da278b129ac767cd02af357b455016a743'
}
$folder = 'vl-' + $commits[$tag].Substring(0, 7)
if (Test-Path -LiteralPath $folder) { throw 'Choose an unused destination' }
git clone --branch $tag --single-branch --depth 1 https://github.com/mmjosedaniel/voxleaf.git $folder
if ($LASTEXITCODE -ne 0) { throw 'Clone failed' }
$actual = git -C $folder rev-parse HEAD
if ($LASTEXITCODE -ne 0 -or $actual -ne $commits[$tag]) { throw 'Unexpected commit' }
git -C $folder status --short --branch
```

A detached HEAD is expected. The shallow copy is sufficient for source
inspection. History-dependent work may require a full clone and the
[frozen source records][sources]. An earlier build may use the same
application identifier and local data as the current app. Use an isolated
Windows account or VM before launching it. Avoid downgrading an existing
installation or removing data to reproduce a test.

## Run the archived app

1. Open the recovered folder. Follow its own `docs/development/setup.md`
   for the pinned tools, workspace, voice files and local environment.
   The [verified guide][oldguide] and [final guide][newguide] differ.
2. Configure a local profile in that PowerShell session. For development
   use `pnpm.cmd --filter @voxleaf/desktop tauri dev` at `f11e200` or
   `pnpm.cmd dev:desktop` at `aa2e33d`. The browser preview has no speech.
   Use a synthetic EPUB. Keep books, model files, audio and logs private.
3. To reproduce the installed path, follow the archived Windows build and
   user guides with a compatible host. Check paths before building, verify
   the Piper payload and installer, then use the installed app's consent
   and integrity checks for optional downloads. A new build needs its own
   verification. External files and compatible hardware may be unavailable.

## Inspect the integration

| Owner at `aa2e33d` | Files to trace in the recovered tree |
| --- | --- |
| Language, voices and playback | `apps/desktop/src/tts/` contains the profile registry, compatibility check and narration coordinator. Start with `hardware-profile-registry.ts`. |
| Native commands and process ownership | `apps/desktop/src-tauri/src/main.rs`, `tts_optional_chatterbox.rs` and `tts_service_supervisor.rs` in the same directory. |
| Local speech | `services/tts/src/voxleaf_tts/` contains the engine services, adapters and protocol. Piper uses `services/tts/release/core/`. |
| Development environments | Under `services/tts/benchmarks/candidates/`, see the project and lock in `chatterbox_multilingual_v3_v4/` and `qwen3_1_7b_customvoice_cuda/`. |
| Windows delivery | `scripts/build-windows-release.ps1`, `apps/desktop/scripts/windows-release.mjs` and `services/tts/release/optional/chatterbox/`. The v9 production lock is `services/tts/release/profiles/chatterbox-v9/requirements.lock`. |

## Evidence and limits

The [Windows record][package] and [17-step journey][journey] identify
the same unsigned VoxLeaf 0.1.0 installer by SHA-256
`ca73fc349ee7836592cee104e30328907dac268c8dcd3dd8d6fa95e4b159e797`.
On one compatible Windows x64 host, the app cancelled and retried the
download, activated v9, played both languages, found the voice after a
restart, removed it, played both Piper voices and reinstalled v9. Inference
ran locally while Windows remained connected. [PR #33][pr] records the
scope. The later source tree retains these historical receipts.

[Qwen3-TTS 1.7B][qwen] was restricted to development. Spanish resumption
after a seek failed and the English case was never reached in that run.
Neither tag establishes Qwen3 readiness.

On 2026-12-15 a fresh empty Git repository fetched both annotated tags
from GitHub. Git object checks passed. Both tag objects, commit and tree
IDs and the archived installer receipt matched the source checkout.
This verified recovery of source and records only.

## Reintroducing an engine

Start from the current application contracts. Review the archived adapter,
profile checks, protocol, model terms, dependency advisories and resource
limits before porting the minimum needed pieces. Recheck cancellation,
offline speech, recovery and cleanup with fresh artifacts. Preserve the
original tags, published URLs and evidence. Changed runtime bytes need a
new version and independent verification.

[verified]: https://github.com/mmjosedaniel/voxleaf/tree/f11e200de5793d8a0e1984913ec656714051a27f
[final]: https://github.com/mmjosedaniel/voxleaf/tree/aa2e33da278b129ac767cd02af357b455016a743
[matrix]: https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/docs/architecture/tts-support-matrix-v2.md#current-matrix
[admission]: https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/docs/user/windows-release.md#before-downloading
[runtime]: https://github.com/mmjosedaniel/voxleaf/releases/tag/chatterbox-runtime-v9
[delivery]: https://github.com/mmjosedaniel/voxleaf/commit/0193d32fc0643fe3045db4fe9d3ac5fb6f1efd30
[manifest]: https://github.com/mmjosedaniel/voxleaf/blob/f11e200de5793d8a0e1984913ec656714051a27f/services/tts/release/optional/chatterbox/optional-package-manifest-v9.json
[provenance]: https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/docs/architecture/decisions/ADR-0085-chatterbox-v9-delivery-provenance.md
[sources]: https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/docs/architecture/decisions/ADR-0080-standalone-source-provenance.md
[oldguide]: https://github.com/mmjosedaniel/voxleaf/blob/f11e200de5793d8a0e1984913ec656714051a27f/docs/development/setup.md
[newguide]: https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/docs/development/setup.md
[package]: https://github.com/mmjosedaniel/voxleaf/blob/f11e200de5793d8a0e1984913ec656714051a27f/apps/desktop/src-tauri/release/windows-package-evidence-v3.json
[journey]: https://github.com/mmjosedaniel/voxleaf/blob/f11e200de5793d8a0e1984913ec656714051a27f/apps/desktop/src-tauri/release/ordinary-chatterbox-journey-evidence-v2.json
[pr]: https://github.com/mmjosedaniel/voxleaf/pull/33
[qwen]: https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/docs/architecture/decisions/ADR-0051-defer-qwen3-and-prioritize-piper-and-chatterbox.md
