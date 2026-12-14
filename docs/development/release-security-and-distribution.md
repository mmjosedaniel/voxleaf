# Release security and distribution

## Current assessment

VoxLeaf is in **Alpha** for Windows x64. For local use, follow the
[installer guide](../user/windows-release.md). For release review, check
each artifact separately.

| Artifact | Current status | What still needs verification |
| --- | --- | --- |
| Windows installer | The [unsigned local build](../../apps/desktop/src-tauri/release/windows-package-evidence-v3.json) passed install, first start, repair, uninstall and data restoration. | Repeat the [lifecycle checks](setup.md#check-the-installer-lifecycle) for a different build. Public release requires [signing and approval](#public-windows-installer). |
| [Chatterbox v9 runtime](../architecture/decisions/ADR-0079-chatterbox-v9-distribution.md) | The [installed client](../../apps/desktop/src-tauri/release/ordinary-chatterbox-journey-evidence-v2.json) downloaded and verified the public files and played both languages offline on a compatible host. | Each download requires consent, a new host check and local verification. Recheck delivery after any distribution change. |

On 2026-12-14 the installed app cancelled a download, cleaned staging,
then fetched all three runtime parts and six model files anonymously.
The test covered activation, local Spanish and English narration, restart,
removal, both bundled Piper voices and a fresh download after removal.
A separate check started with an existing verified v9 installation and
confirmed offline playback and retention after silent uninstall. Offline
checks used the application's local inference settings and monitored
WebView requests. Windows remained connected. These results cover the
recorded installer on one compatible host.

The [Chatterbox notice](../../services/tts/release/optional/chatterbox/THIRD-PARTY-NOTICES.md)
bundled with the installer and copied into the runtime describes v2 download
conditions. Use the [v9 manifest](../../services/tts/release/optional/chatterbox/optional-package-manifest-v9.json)
and [host requirements](../architecture/tts-support-matrix-v2.md#chatterbox-admission)
for availability. For the next versioned package, keep attribution and
licences in the notice and leave download status in the release guide.
Preserve the published v9 parts and the inputs used to reproduce them.

## Optional Chatterbox acquisition boundary

Use the three authorized runtime parts and six separately acquired voice
files only after consent and a fresh compatible-host check. Verify exact
HTTPS locations, size, SHA-256, extraction paths and installed-tree identity
before activation. Preserve staging, cancellation, rollback, free-space and
recovery checks. Record only content-safe diagnostics. Do not include EPUB
data, generated narration or provider secrets.

The [v9 manifest](../../services/tts/release/optional/chatterbox/optional-package-manifest-v9.json)
pins three GitHub assets under `mmjosedaniel/voxleaf` and the tag
`chatterbox-runtime-v9`. On 2026-12-14 all three URLs initially returned
HTTP 404 without authentication. The [public prerelease](https://github.com/mmjosedaniel/voxleaf/releases/tag/chatterbox-runtime-v9)
now serves the three original parts at those same URLs. Anonymous readback
confirmed the [release and asset identities](../../services/tts/release/optional/chatterbox/publication-v9.json).
The tag resolves to [`0193d32`](https://github.com/mmjosedaniel/voxleaf/commit/0193d32fc0643fe3045db4fe9d3ac5fb6f1efd30).
The [build evidence](../../services/tts/release/optional/chatterbox/runtime-package-evidence-v9.json)
retains the original build commit, archive and manifest digests. The six
model files come from Hugging Face separately. Piper ships with the installer.

For identical v9 bytes, keep the existing client URLs and native restrictions.
Verify the build against [ADR-0079](../architecture/decisions/ADR-0079-chatterbox-v9-distribution.md)
and the tag and release independently under [ADR-0085](../architecture/decisions/ADR-0085-chatterbox-v9-delivery-provenance.md).
Require the distribution checks below on the preparation commit. Compare
the frozen sources, lock and original archive with the build evidence.
Resolve any gaps before exposure. Stop on an unknown draft, conflicting
tag, partial upload or mismatch. Never replace a part or move the tag.

After publication, [refresh the records](dependencies.md#authorized-publication-refresh)
and verify the final installer and audits. Before announcing availability,
use an installed client on an isolated compatible host to cancel and retry,
download all parts and models anonymously, activate v9 and play both
languages offline. Verify that an existing v9 installation still works.

## Minimum distributable MVP

Before distribution, require successful [full Foundation and Release audit
runs](testing.md#request-a-full-run) on the exact candidate commit. Match
both run SHAs to the source used for the package.

1. [Build the Windows package](setup.md#build-the-windows-package). Include
   the [third-party notices](../../services/tts/release/core/THIRD-PARTY-NOTICES.md)
   and [Piper source fulfilment](../../services/tts/release/core/PIPER-SOURCE-FULFILLMENT.md)
   with the corresponding releases. Respect the optional component licences.
2. Verify the [Piper core](setup.md#build-the-piper-core-payload) and run
   `pnpm.cmd inventory:release:check`. Review inventory changes, direct URL
   pins, audit scope and advisory exceptions. Run [the production audit](testing.md#focused-test-commands)
   with `pnpm.cmd audit:release` on the exact dependency graphs.
3. [Check browser and Windows behavior](testing.md#browser-and-windows-desktop).
   On the intended host, verify bounded playback, cancellation, privacy and
   offline use. Verify repair, cleanup and user-data retention separately.
4. Match the installer, hashes, lifecycle results and ordinary download
   evidence to the actual artifacts. Preserve recovery journals and backups
   on containment failures. Keep credentials, books, paths, generated audio
   and model weights out of Git.

## Public Windows installer

Public distribution requires explicit approval, trusted signing with timestamp,
signature verification, checksums, malware and SmartScreen observations and
the appropriate installer checks. Keep keys out of the repository. Repeat
applicable checks on the exact signed artifact. See the [Windows guide](../user/windows-release.md).
