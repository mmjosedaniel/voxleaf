# ExecPlan EXP-0036 — Version and package VoxLeaf for Windows

**Open.** Follow EXP-0035 in the [release sequence](../README.md#execution-plans).
Use the accepted reader revision. Keep NSIS available for local evaluation.

Build an x64 MSIX that opens a book and speaks both languages offline.
Prove a local update between two versions. Leave Store submission and
delivery to EXP-0038. Use an authorized disposable Windows environment
for installation, certificate trust and user-data checks.

## 1. Define version and identity ownership

- [ ] Record the base, review the plan and capture regression baselines for
  the [current build](../development/setup.md#build-the-windows-package),
  installed resources and user state. Keep historical `0.1.0` receipts intact.
- [ ] Choose one product version source. Derive or check the root and desktop
  manifests, Cargo package and lock, Tauri config, About, artifact names,
  checksums, guide examples and [release validator](../../apps/desktop/scripts/windows-release.mjs).
  Remove duplicated live version literals in the [builder](../../scripts/build-windows-release.ps1)
  and [lifecycle checks](../../scripts/test-windows-package-lifecycle.ps1).
- [ ] Define a monotonic mapping from product versions to
  [Store versions](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/package-version-numbering)
  with a positive first field and zero fourth field on submission. Check
  ranges, ordering, collisions and prereleases. Keep Alpha status independent
  of the numeric mapping. Pin Name, Publisher and application ID across upgrades.
  Use an isolated test identity if approved Partner Center values are unavailable.

## 2. Measure size and optimize the payload

- [ ] Measure the same build inputs before and after each candidate change.
  Report compressed bytes, installed bytes, build and install duration and
  first playback separately. The [v4 receipt](../../apps/desktop/src-tauri/release/windows-package-evidence-v4.json)
  is historical. Inspect generated NSIS settings first. Tauri already defaults
  to [LZMA](https://v2.tauri.app/reference/config/#nsiscompression).
- [ ] Rank the largest files in the [Piper manifest](../../services/tts/release/core/runtime-manifest-v1.json).
  Check runtime use of each proposed exclusion, including `ru_dict` and
  `tashkeel/model.onnx`. Retain uncertain dependencies, voice quality,
  source materials, notices, fonts and offline operation. Reject optimizations
  without measurable benefit or with a playback or install regression.
- [ ] If inputs change, regenerate via the [core builder](../../services/tts/src/voxleaf_tts/release_core.py)
  and reconcile the [native verifier](../../apps/desktop/src-tauri/src/tts_release_core.rs),
  inventory and hashes. Preserve frozen identities. Keep stable file paths
  for [differential MSIX updates](https://learn.microsoft.com/en-us/windows/msix/app-package-updates).
  Avoid nesting the installer or compressing the whole runtime into one blob.

## 3. Produce an independently verifiable MSIX

- [ ] Add a repeatable Windows SDK packaging path from the release-locked
  binary and validated resources. Keep the existing NSIS target and its
  [release configuration](../../apps/desktop/src-tauri/tauri.release.conf.json)
  checks intact, with updater artifacts disabled. Keep a single copy of
  `resources/tts/voxleaf-piper-core-v1/` with both voices.
- [ ] Validate [manifest requirements](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/app-package-requirements),
  x64, OS floor, visual assets, entry point and minimal capabilities.
  Document the need for `runFullTrust`. Check WebView2 availability and a
  missing-runtime recovery path. Keep writes outside the installed package.
- [ ] Verify package contents, signature and build provenance. Separate local
  test signing from Store signing. Keep certificates, private keys and large
  artifacts out of Git. Leave host trust unchanged outside the test environment.

## 4. Exercise installation and replacement

- [ ] On a clean standard-user profile, install test version N. With WebView2
  present, disconnect before first launch. Open a synthetic EPUB, navigate,
  listen in English and Spanish, stop and close. Confirm the bundled Python
  child starts from the read-only installation and exits cleanly.
- [ ] Install N+1 with the same identity. Verify Settings, [reading and listening
  positions](../architecture/decisions/ADR-0011-bounded-web-storage-reader-state.md),
  library entries and [protected reopening](../architecture/decisions/ADR-0093-windows-library-file-access.md).
  Inspect the actual WebView2 origin and profile, local storage and IndexedDB.
  Reopen the book and resume playback. Verify failed replacement preserves
  a usable install and data. Avoid forced closure during narration.
- [ ] Distinguish MSIX repair, reset and uninstall from the NSIS retention
  controls. Check isolation from any NSIS profile, document migration limits
  and preserve original EPUBs. Verify the affected NSIS build and lifecycle
  paths, including a real version increase when supported.

## 5. Record the packaging decision

- [ ] Document commands, the version mapping, size results and tradeoffs,
  recovery, data locations and the identity used for local validation.
  Update the setup and user guides by channel. Verify the same regression
  baseline, independent patch and integrated reviews against the final build.
- [ ] [Close](../../.agents/PLANS.md) only with reproducible artifacts and
  local upgrade evidence. Hand production identity and asset checks to
  EXP-0037. Leave actual Store certification and updates unclaimed.

## Execution record

Pending. No MSIX, size saving or version upgrade has been verified by this plan.
