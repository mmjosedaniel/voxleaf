# ExecPlan EXP-0036 — Version and package VoxLeaf for Windows

**Completed on 2026-12-21 for versioning and packaging.**
[PR #67](https://github.com/mmjosedaniel/voxleaf/pull/67) implements this
scope in [`c2d54ec`](https://github.com/mmjosedaniel/voxleaf/commit/c2d54ec899d027c102e96d7b731747b4bf1540ed).

The accepted outputs are two unsigned x64 MSIX packages and the corresponding
NSIS builds. The [revised scope](#scope-decision-and-closure) assigns installed
behavior and real updates to the [private Store beta](../EXP-0038-private-store-beta-and-updates.md).
Product version `0.1.0` remains the Alpha. Version `0.1.1` was a temporary build.

## 1. Define version and identity ownership

- [x] Record the base, review the plan and trace the [build](../../development/setup.md#build-the-windows-package),
  resource layout and user state in source. Keep historical `0.1.0` receipts intact.
- [x] Choose one product version source. Derive or check the root and desktop
  manifests, Cargo package and lock, Tauri config, About, artifact names,
  checksums, guide examples and [release validator](../../../apps/desktop/scripts/windows-release.mjs).
  Remove duplicated live version literals in the [builder](../../../scripts/build-windows-release.ps1)
  and [lifecycle checks](../../../scripts/test-windows-package-lifecycle.ps1).
- [x] Define a monotonic mapping from product versions to
  [Store versions](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/package-version-numbering)
  with a positive first field and zero fourth field on submission. Check
  ranges, ordering, collisions and prereleases. Keep Alpha status independent
  of the numeric mapping. Keep Name, Publisher and application ID stable
  in both manifests.
  Use an isolated test identity if approved Partner Center values are unavailable.

## 2. Compare size and compression

- [x] Compare compression with fixed inputs. Record artifact bytes, payload
  bytes and build duration. Report time to first PCM separately from audible
  playback. The [v4 receipt](../../../apps/desktop/src-tauri/release/windows-package-evidence-v4.json)
  is historical. Inspect generated NSIS settings first. Tauri already defaults
  to [LZMA](https://v2.tauri.app/reference/config/#nsiscompression).
- [x] Rank the largest files in the [Piper manifest](../../../services/tts/release/core/runtime-manifest-v1.json).
  Check runtime use of each proposed exclusion, including `ru_dict` and
  `tashkeel/model.onnx`. Retain uncertain dependencies, voice quality,
  source materials, notices, fonts and offline operation. Reject optimizations
  without measurable benefit or with a playback or install regression.
- [x] If inputs change, regenerate via the [core builder](../../../services/tts/src/voxleaf_tts/release_core.py)
  and reconcile the [native verifier](../../../apps/desktop/src-tauri/src/tts_release_core.rs),
  inventory and hashes. Preserve frozen identities. Keep stable file paths
  for [differential MSIX updates](https://learn.microsoft.com/en-us/windows/msix/app-package-updates).
  Avoid nesting the installer or compressing the whole runtime into one blob.

## 3. Produce an independently verifiable MSIX

- [x] Add a repeatable Windows SDK packaging path from the release-locked
  binary and validated resources. Keep the existing NSIS target and its
  [release configuration](../../../apps/desktop/src-tauri/tauri.release.conf.json)
  checks intact, with updater artifacts disabled. Keep a single copy of
  `resources/tts/voxleaf-piper-core-v1/` with both voices.
- [x] Inspect the manifest, architecture, OS floor, assets, entry point and
  `runFullTrust` requirement. Check WebView2 detection and document the
  prerequisite for offline use.
- [x] Validate unsigned package contents, block hashes, checksums and build
  records. Keep signing credentials, certificates and packages out of Git.

## 4. Verify both versions before installation

- [x] Compare the two package manifests and verify the same test identity
  with increasing versions. Check the inputs against both SDK extractions.
  Repeat packaging with the same executable, resources and SDK.
- [x] Match both NSIS executables and installers to their checksums and
  records. Preserve the original v4 receipt. Identify the limits of simulated
  lifecycle checks and speech generated with the extracted core.

## 5. Record the packaging decision

- [x] Document the version mapping, compression comparison, package identity,
  reproducibility limits and independent reviews. Verify the PR checks on
  the implementation commit.
- [x] Hand off identity, disclosures and listing assets to
  [EXP-0037](../EXP-0037-store-privacy-and-listing.md). Assign the installed
  journey to [EXP-0038](../EXP-0038-private-store-beta-and-updates.md).

## Execution record

### Scope and baseline

Started on `codex/exp-0036-windows-versioning-and-msix` at
`f5e5c0522898bda846f352825f8f38978d5b11dd` with empty worktree and index
diffs. Plan review **APPROVE**. Before edits the regression controller
traced About, both installer scripts, Piper verification and shutdown,
NSIS retention, library access and the next action after replacement.
The [v4 receipt](../../../apps/desktop/src-tauri/release/windows-package-evidence-v4.json)
is historical. New evidence stays beside each installer. The test package
uses [ADR-0094](../../architecture/decisions/ADR-0094-windows-version-and-test-package.md).

Windows x64 build 26300, SDK 10.0.26100.0, Node 24.18.0, pnpm 11.15.1,
Python 3.12.10 and the repository Rust toolchain. The NSIS checkout path
exceeded the existing limit by two characters. Used a short disposable
source copy with locked offline dependencies and the verified core. The
baseline copy omitted the historical receipt that the old builder rewrites.
No changes to machine trust, certificates, connectivity, installed apps or
personal profiles. No private books.

### Build measurements

Bytes are for unsigned artifacts. Payload is the sum of input file lengths,
including the executable and resources, plus the manifest and tiles for
MSIX. It excludes installer overhead and filesystem allocation. These
figures do not measure a deployed installation or a Store delta.

| Candidate | File bytes | Payload bytes | Build seconds |
| --- | ---: | ---: | ---: |
| Baseline NSIS at the base, 0.1.0 | 205,519,337 | 319,259,227 | 221.53 |
| Revised NSIS 0.1.0 | 205,501,008 | 319,260,380 | 145.10 |
| Scratch NSIS 0.1.1 | 205,504,598 | 319,260,380 | 144.34 |
| MSIX N 1.1.0.0 | 221,426,443 | 319,271,819 | 25.12 |
| MSIX N+1 1.1.1.0 | 221,426,432 | 319,271,819 | 23.82 |

NSIS times cover the release script with a prepared core. MSIX times cover
packaging and content checks from locked binaries. The preceding
`pnpm.cmd package:msix` builds including compilation took 63.60 and 60.83 s
before selecting sequential SDK output. Caches and concurrent load differ.
One intermediate NSIS build was 23,994 bytes larger than the baseline.
Another was 17,284 bytes smaller despite 1,207 additional payload bytes.
The final 0.1.0 build was 18,329 bytes smaller with 1,153 additional payload
bytes. Treat these differences as build variation. No size optimization was
adopted. The 0.1.1 NSIS run checked naming, checksum and version propagation.

| Compression comparison with fixed inputs | File bytes | Packaging seconds |
| --- | ---: | ---: |
| NSIS 3.13 solid zlib | 219,973,222 | 19.38 |
| NSIS 3.13 solid LZMA | 205,513,969 | 135.27 |
| MakeAppx N with `/nc` | 320,196,547 | 4.80 |
| MakeAppx N default compression | 221,426,481 | 24.35 |

Both compression comparisons precede the final guide correction. Recompiled
the generated baseline `installer.nsi` twice with the same
binary and resources, changing only the compressor and output name.
The generated directive and compiler confirmed solid LZMA. Kept it and
the default SDK compression. The NSIS comparison also exposed outdated
language keys for the replacement prompt and missing permission error.
Updated both languages. Repacked N with the same mapping, binary and SDK.
Raw SDK timestamps differed. An alternate scratch mapping also changed
the icon order and block map. Used `/np`, a fixed input mapping and
normalized unsigned ZIP header dates. Two more runs of the packager on
the same release executable reproduced N byte for byte. This applies to
one build tree and SDK. Other input paths and fresh Rust builds can
change the artifact.

### Speech and packaging checks

- The 2,019 manifest entries include two 63,201,294-byte voices. Next by
  size are Piper sources (24,738,952), OpenBLAS (20,405,760), the ONNX
  extension (19,998,048), ONNX DLL (19,288,928) and eSpeak sources
  (18,647,838). Keep the model pair, runtime, sources, licenses and notices.
- Ran the core builder's socket-blocked smoke script on scratch copies in
  English and Spanish with the full tree, without `ru_dict` alone (9,053,144
  bytes, 5,218,445 compressed in N) and without `tashkeel/model.onnx` alone
  (4,788,213 bytes, 4,323,765 compressed). All six returned nonempty PCM.
  eSpeak can switch dictionaries. Piper imports the diacritizer and loads
  that model on its Arabic branch. Neither short probe establishes general
  multilingual quality or installed behavior. Both files remain. No change
  to the pinned core or to the native tree verifier.
- With the matching SDK-extracted core, one synthetic request per language
  from process launch through load, warm-up and first completed PCM took
  5.012 s English and 4.654 s Spanish. Both children exited successfully.
  Python socket calls were blocked. These measurements exclude the player,
  device and audible startup. No audio persisted.
- `pnpm.cmd version:sync` on the isolated 0.1.1 copy repaired the intentionally
  reproduced version mismatch using Cargo and the inventory builder. The
  working tree stays at 0.1.0. Built NSIS with
  `powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/build-windows-release.ps1`
  after core verification. Both installer checksums and versions matched.
- Ran `pnpm.cmd package:msix` and `pnpm.cmd package:msix:check` at both
  versions. The first verifier incorrectly treated the SDK's whole-file
  hash as another block. Fixed and checked both kinds of hash. MakeAppx
  unpacked both final packages and every extracted file matched. Same 2,033
  payload paths, including a single complete core. Only the executable,
  manifest, inventory and generated block map differed. All eight frontend
  TTFs and four licenses matched their pinned hashes. No public identity.
- Focused `windows-release.node-test.mjs` checks covered versions, layout,
  checksum failure, locked files, simulated lifecycle success and drift,
  path limits, release authority and evidence. Three focused
  `ReaderSettingsDialog.test.tsx` cases covered the browser, About and
  removal guidance. On the scratch version, version binding and simulated
  lifecycle also passed. The WebView2 registry check saw a runtime on the
  build host. A mocked probe covered missing, invalid and per-user values.
  `python -B scripts/test_windows_msix.py` rejected extra files, modified
  content, invalid block hashes and normalization of a signed fixture.

### Review follow-up

The initial patch review requested changes. The regression controller and
reviewer identified a new mismatch between the NSIS evidence location and
the desktop layout check. Both new executable identities differ from v4.
Resolve current evidence by the product version, check the executable,
installer, build record, configuration and core together and reserve v4
for its original binary. The controller also flagged interrupted sidecar
writes. Each MSIX set now moves into its own input-specific directory
after verification. Earlier builds remain intact.

Removing the runtime feature from just one build initially escaped the
old validator. The release helper now passes it once for both channels.
Verified the actual Tauri arguments, the isolated executable's embedded
profile and core manifest, and rejection of a missing channel invocation.
Rechecked About with the scratch version. The identity check accepted the
two actual NSIS release binaries and their corresponding build records.
Fixtures rejected a different installer and mismatched binary and accepted
the historical identity. No desktop process was launched.

The independent patch reviewer then approved the corrected patch. The
same regression controller found no remaining static preservation issue.
Integrated review requested a correction to a repository link missing
from installed resources. Made the bundled Windows guide self-contained
and described profile isolation as unverified. The previous guide version
produced 221,426,481 bytes for N and 221,426,460 for N+1.

Rebuilt both NSIS installers and repackaged both existing MSIX release
binaries. The only changed MSIX input was the guide. Rechecked all 18
internal links in the source and both SDK extractions. Repeated N packaging
from the same binary in 25.16 s with identical output. Verified every
extracted file, both NSIS binary and installer identities, all four
checksums and their matching records. The 2,029 NSIS inputs per version
include the executable and the same resource files verified for MSIX.
Kept the final artifacts, receipts and scratch version inputs outside Git.

Rechecked six focused Node cases for version propagation and ordering,
desktop receipts, shared Tauri arguments, runtime enforcement and WebView2
discovery. The Python archive test also passed. ESLint, Prettier, Ruff,
release configuration, evidence retention and local link checks passed.

### Review outcome

After the guide correction, the same regression controller found no new
static regressions. Independent patch and integrated reviews each returned
**APPROVE** for the verified scope and **BLOCKED** for closure. Confirmed
the same 29 changed files before and after both reviews. Only this record
changed afterward. Retained the reference builds and receipts separately
from the final pair. Removed the short build copy and redundant extractions.

### Scope decision and closure

The first review kept the plan open because no authorized disposable
Windows guest was available for the proposed local upgrade. The owner
subsequently narrowed acceptance to versioning, compression, package
creation and verification. The original review result above still describes
the original scope.

All five checks passed on `c2d54ec`. [Foundation checks](https://github.com/mmjosedaniel/voxleaf/actions/runs/50900303531)
covered Windows native, Windows frontend, Ubuntu portable and Ubuntu Rust.
The [release dependency audit](https://github.com/mmjosedaniel/voxleaf/actions/runs/50900303669)
passed for the production graphs. This completes the revised packaging
scope and the local build decision in [ADR-0094](../../architecture/decisions/ADR-0094-windows-version-and-test-package.md).

**Still unverified.** No MSIX was signed, installed or updated here. There
are no measurements of installed size, installation time or audible startup.
[EXP-0038](../EXP-0038-private-store-beta-and-updates.md) owns Store signing
and delivery checks, first offline launch, both voices, Stop and shutdown,
and preservation of library access, settings and separate reading and
listening positions through an automatic update.

The revised scope drops deliberate package damage, simulated update
failures, Windows repair and reset exercises and a repeat of the full NSIS
lifecycle. The NSIS upgrade remains unverified. Standalone distribution
retains its own [release checks](../../development/release-security-and-distribution.md#public-windows-installer).
