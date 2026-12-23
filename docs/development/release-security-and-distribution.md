# Release security and distribution

## Current assessment

The current Alpha packages only Piper. Both languages use local CPU
inference. The [implementation record](../plans/completed/EXP-0024-piper-only-narration.md)
separates local Alpha checks in temporary standard user profiles from
public distribution requirements. The unsigned NSIS installer requires
manual replacement. No public installer is approved.

Windows package records v1–v3 and the [17-step journey](../../apps/desktop/src-tauri/release/ordinary-chatterbox-journey-evidence-v2.json)
belong to earlier builds. Preserve the [published v9 runtime and recovery tags](../archive/multi-engine-narration.md)
for those clients. The [v4 receipt](../../apps/desktop/src-tauri/release/windows-package-evidence-v4.json)
records installation, first start, same-build repair and uninstall.
The [Alpha evidence](../plans/completed/EXP-0024-piper-only-narration.md#evidence-for-offline-use)
combines listening in the installed app with connectivity available,
inspection of the local runtime and synthesis with Python socket access
blocked. First launch and playback with the host disconnected were not tested.
Both v3 and v4 identify version `0.1.0`. The Alpha scope excludes replacing
one with the other. Verify an upgrade at the next version increase.

The [EXP-0032 package check](../plans/completed/EXP-0032-offline-reader-fonts.md#packaged-fonts)
verified all four bundled families and their licenses in an extracted
Windows package. The app loaded all eight font files locally. This check
did not run setup, repair or uninstall. See [the Windows guide](../user/windows-release.md#choose-a-book-font)
for the license locations.

## Minimum distributable MVP

Before distribution, require successful [full Foundation and Release audit
runs](testing.md#request-a-full-run) on the exact candidate commit. Match
both run SHAs to the source used for the package.

1. [Build the Windows package](setup.md#build-the-windows-package). Include
   the [third-party notices](../../services/tts/release/core/THIRD-PARTY-NOTICES.md)
   and [Piper source fulfilment](../../services/tts/release/core/PIPER-SOURCE-FULFILLMENT.md)
   with the corresponding releases. Check the four [book font families](../architecture/decisions/ADR-0091-offline-reader-fonts.md)
   against the [pinned manifest](../../apps/desktop/public/fonts/provenance.json).
   Verify the eight original TTFs and four OFL notices in the built frontend.
   Keep `provenance.json` and each family's unmodified `OFL.txt` readable
   under `resources/notices/fonts/` in the Windows distribution. The font
   inventory belongs to the reader and stays separate from the Piper core.
2. Verify the [Piper core](setup.md#build-the-piper-core-payload) and run
   `pnpm.cmd inventory:release:check`. Review inventory changes, direct URL
   pins, audit scope and advisory exceptions. Run [the production audit](testing.md#focused-test-commands)
   with `pnpm.cmd audit:release` on the exact dependency graphs.
3. [Check browser and Windows behavior](testing.md#browser-and-windows-desktop).
   On the intended host, verify bounded playback, cancellation, privacy,
   offline use and user-data retention. Check the standalone installer's
   custom repair and cleanup paths when distributing NSIS.
4. Match the installer, hashes, lifecycle results and offline playback
   evidence to the actual artifacts. Preserve recovery journals and backups
   on containment failures. Keep credentials, books, paths, generated audio
   and model weights out of Git.

## Planned Microsoft Store distribution

The [local x64 MSIX](setup.md#build-the-local-msix) uses a test identity,
an isolated Tauri identifier and a separate output tree. The
[packaging record](../plans/completed/EXP-0036-windows-versioning-and-msix.md#scope-decision-and-closure)
covers versioning, compression and verified unsigned builds. Keep unsigned
and signed artifact hashes separate.

[EXP-0037](../plans/EXP-0037-store-privacy-and-listing.md) has prepared
[local Store materials](../store/README.md) for a free private beta.
Confirm the production identity, public policy and reporting route,
[redistribution rights and source access](../store/redistribution.md)
and approved metadata before submission. The
[private beta](../plans/EXP-0038-private-store-beta-and-updates.md) must
demonstrate Store certification, installation, offline narration and an
automatic update that preserves library access and progress. These results
remain pending. The current Alpha has no Store release or automatic updater.

## Public Windows installer

Before public distribution, verify the installer on a clean Windows
system. Public distribution requires explicit approval,
trusted signing with timestamp, signature verification, checksums, malware
and SmartScreen observations and the appropriate installer checks.
Keep keys out of the repository. Repeat applicable checks on the exact
signed artifact. See the [Windows guide](../user/windows-release.md).
