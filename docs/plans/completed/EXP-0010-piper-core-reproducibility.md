# ExecPlan EXP-0010 — Reproduce the Piper core from the checked-in inputs

**Completed.** [PR #29](https://github.com/mmjosedaniel/voxleaf/pull/29)
merged the Piper and Windows build changes into `main` as `c7f5e54` on 2026-12-14.

Proposed on 2026-12-13 against `037dee6`. Execution started on clean
`6db995ca90872148a5f167a938b5afe5640f3673` after
[EXP-0009](EXP-0009-tts-package-recovery.md). Its recovery changes
affected the builders and their tests. The ten Piper source files were unchanged.

## Original scope and evidence

Resolve F4 so the [documented Windows build](../../development/setup.md#build-the-windows-package)
can produce a Piper package accepted by the desktop. At the audit revision,
four of the ten Python files under `voxleaf_tts/` differed in size and
SHA-256 from the [tracked runtime manifest](../../../services/tts/release/core/runtime-manifest-v1.json).
The table records the original manifest and source bytes from Git.

| Module | Manifest bytes | Source bytes |
| --- | ---: | ---: |
| `engine.py` | 2,100 | 2,154 |
| `generated/protocol_schemas.py` | 38,079 | 46,811 |
| `protocol.py` | 13,959 | 14,913 |
| `service.py` | 15,081 | 16,325 |

The [core project](../../../services/tts/release/core/pyproject.toml) installs
the local Python package. The [builder](../../../services/tts/src/voxleaf_tts/release_core.py)
reinstalls it, copies the selected files and compares a newly generated
manifest byte for byte. The tracked evidence agrees with the tracked
manifest. That agreement alone cannot establish reproducibility.

## Stage 1 — Locate the first divergence

1. Verify the pinned Windows tools, lock, source manifest, notices, inventory
   and [voice prerequisites](../../development/setup.md#download-the-piper-voices).
   Preserve prior outputs. Use an isolated build location and identify the
   exact files at checkout, installation, staging and manifest generation.
2. Compare the actual installed wheel contents selected by `_copy_site_packages`
   with [the allowed module set](../../../services/tts/tests/test_adapter_layout.py)
   and the manifest. Check both names and bytes, including generated schemas.
   Distinguish line endings, packaging transformations and protocol changes.
3. Exercise the ordinary `pnpm.cmd package:piper-core` path with its existing
   manifest check. Record the first real error. An unavailable voice, cache
   or tool cannot prove `piper-core-runtime-manifest-stale`. If the clean
   build already agrees, explain the discrepancy and skip regeneration.

## Stage 2 — Reconcile source selection and release identity

Establish which service the ordinary Piper profile is intended to ship.
Trace [protocol versioning](../../architecture/tts-service-protocol-v1.md#versioning),
[the separate Chatterbox variant](../../architecture/decisions/ADR-0078-version-chatterbox-provider-loss.md)
and [distribution policy](../../development/tts-service-organization.md#distribution-inclusion-policies).

- If the approved payload is reproducible, fix the input selection or
  packaging step responsible for drift. Require exact verified sources for
  the complete set. Never assemble an approximate mix of historical files.
- If current service bytes are required, review the intended payload delta,
  compatibility, provenance and affected evidence before changing identity.
  Use the owning schema generator for generated code and the documented
  `pnpm.cmd package:piper-core:write-manifest` only for an intentional
  identity update. Review the generated manifest and package evidence
  together. Preserve [frozen inputs](../../architecture/decisions/ADR-0080-standalone-source-provenance.md)
  and keep a new distribution decision in an ADR if needed.
- Keep strict verification in Python, the [native reader](../../../apps/desktop/src-tauri/src/tts_release_core.rs)
  and the [Windows build](../../../scripts/build-windows-release.ps1). Do not
  hand-edit hashes or silently accept unverified changes. Report an unresolved
  choice of payload explicitly if the evidence cannot establish the target.

## Stage 3 — Prove the next ordinary build

Use the [maintainer checks](../../development/setup.md#build-the-piper-core-payload).
Run the normal builder with manifest writing disabled on clean inputs after
any correction. Verify the resulting package with `pnpm.cmd package:piper-core:check`,
including the builder's Spanish and English offline smoke results. If the
stage 1 build already supplies this evidence, reuse it.

Verify the Windows packaging path once. The verified-core route
`pnpm.cmd package:windows:verified-core` can reuse the identical core just
built. Check it with `pnpm.cmd package:windows:check`. Record the route
actually used and the identity embedded by Rust. Keep build evidence
separate from installation, signing or publication. Those actions are
outside this plan. Update the setup or troubleshooting guide if needed.

## Execution and acceptance

Apply [AGENTS.md](../../../AGENTS.md) and the [review workflow](../../development/agentic-change-review.md).
Get an independent `change_reviewer` plan review. Establish a recoverable
baseline with one `regression_controller` and reuse it after each stable
change or correction. Assign implementation to `code_worker` with one writer.
Require fresh patch and integrated `final_reviewer` reviews. The coordinator
checks results and decides acceptance. Keep [Git operations](../../development/git-workflow.md)
separate.

Select only [essential checks](../../development/testing.md). Prefer extending
the existing module-copy check or a focused [core builder case](../../../services/tts/tests/test_release_core.py)
if it can detect the actual drift cheaply. Avoid repeated builds on identical
inputs. Never include model files, archives, personal paths or audio in Git.

| Decision | State | Evidence |
| --- | --- | --- |
| Reproduction | Confirmed | Ordinary build rejected the old manifest after a separate Windows path failure |
| Source and release identity | Verified | Current local package with four path-dependent installation records excluded |
| Acceptance | Accepted | Matching ZIP in two roots and one unsigned Windows build with separate finalization |

Keep missing prerequisites and unverified steps open. Follow
[plan closure](../../../.agents/PLANS.md) and [evidence retention](../../development/evidence-retention.md)
when the combined candidate is accepted.

### Reproduction on Windows x64

The initial reviewer approved the plan. The regression controller recorded
the clean base before edits. Isolated copies matched all 960 tracked files.
The checkout and its prior outputs stayed separate. The build used Node
24.18.0, pnpm 11.15.1, Python 3.12.10, uv 0.11.29 and Rust 1.97.1 MSVC,
Visual Studio 2022 C++ tools, the Windows SDK and WebView2. Frozen pnpm
installation, shared package builds and locked uv sync succeeded. All six
voice inputs matched the declared sizes and SHA-256 values. The builder
verified the core lock and the four downloaded source and runtime inputs.

The first `pnpm.cmd package:piper-core` failed with `piper-core-staging-failed`.
The ONNX Runtime copy reached a 260-character path. Only the download cache
remained. With the same inputs under a shorter root the ordinary command
reached `piper-core-runtime-manifest-stale` before promotion. Neither run
enabled manifest writing.

All ten selected modules matched byte for byte in Git, the installed wheel
and the staging copy. Their sizes and SHA-256 values matched both the
wheel's installed RECORD and the generated manifest entries.
All ten files used LF or were empty. Of 2,023 tracked entries, only the
four modules above and four dependency RECORD hashes differed. The inventory,
licences, notices, models, native files and all other dependencies matched.
Two independent locked environments showed that the four installed RECORDs
differed only in five launcher rows for jsonschema, NumPy, ONNX Runtime
and Piper. The hashes matched the launchers under `Scripts/`, each of which
contained its absolute environment path. The launchers are outside the payload.

### Source and packaging decision

The locked core project builds the current non-editable local wheel. The
Piper entry point calls `run_service` with its v1 default and the native
supervisor selects v1. The shared schema and service also support the
explicit Chatterbox v2 dialect. The [versioning decision](../../architecture/decisions/ADR-0078-version-chatterbox-provider-loss.md)
keeps that selection separate. The shared generator's `generate:check`
verified all 18 generated files. The [frozen Chatterbox sources](../../architecture/decisions/ADR-0080-standalone-source-provenance.md)
do not define a complete earlier Piper service. Retain the ten current
modules and the existing [core distribution policy](../../architecture/decisions/ADR-0042-freeze-mvp-release-authority.md).

The plan reviewer and regression controller checked the extra finding
before implementation. The builder omits only the four additional,
version-specific RECORD paths. The adapter still resolves its location and
version from the distribution directory and METADATA. Keep licences, wheel
metadata, the other nine RECORDs and the exact shipped-file checks. No
changes to protocol selection, recovery, locks, frozen sources or verifier
rules are needed.

Two extended copy tests failed on the original builder and release records.
`test_actual_piper_module_copy_has_closed_engine_dependencies` detected the
four module differences. `test_core_copy_excludes_the_whole_maintainer_tree_and_keeps_runtime_siblings`
found all four unwanted installation records alongside the expected files.

### Rebuild and next use

After reviewing that delta, `pnpm.cmd package:piper-core:write-manifest`
generated the [manifest](../../../services/tts/release/core/runtime-manifest-v1.json)
and [evidence](../../../services/tts/release/core/core-package-evidence-v1.json)
together. The manifest changed four modules and removed four RECORD files.
The remaining 2,015 entries matched, with no additions. Both extended tests
passed using `uv run --project services/tts --locked pytest` with the two
node IDs above in [test_adapter_layout.py](../../../services/tts/tests/test_adapter_layout.py)
and [test_release_core.py](../../../services/tts/tests/test_release_core.py).
Ruff format and lint passed for the three modified Python files.

In another short root with no existing core environment, tree or archive,
`pnpm.cmd package:piper-core` reproduced the same ZIP, leaving both tracked
records unchanged. All five launcher hashes differed between the two
installations. The new runtime manifest SHA-256 is
`093a0503b6ba6c2af14a2e94a651bdada74b0076bdf0d281da72abbaaf887754`.
The ZIP SHA-256 is
`297941a0f04bf183576a16533f7acb09a50e5eaef9cdb28549e477ae3b5c43e7`.
Both packages measured 213,846,688 compressed bytes and 306,588,619
installed bytes across 2,020 files including the manifest.

| Adapter smoke at 24 kHz | Spanish bytes | English bytes |
| --- | ---: | ---: |
| Intentional manifest generation | 239,628 | 225,140 |
| Ordinary clean build | 240,744 | 222,912 |

The embedded interpreter loaded, warmed and synthesized with both voices
while Python socket creation was blocked. Audio stayed in memory. These
counts are per-run observations. Reproducibility covers the package bytes.
The smoke does not exercise the desktop session or prove OS-wide isolation.

### Windows package and evidence

The single `pnpm.cmd package:windows:verified-core` run reused the ordinary
build. Its `pnpm.cmd package:piper-core:check` printed
`piper-core-release:current`. Tauri built the release-locked binary and
NSIS produced one installer. The command then **exited 1** before writing
the Windows record or checksum. Windows PowerShell 5.1 could not load
`Microsoft.PowerShell.Security` for `Get-AuthenticodeSignature`. A pnpm
child reproduced the conflicting type definitions from inherited PowerShell
7 module paths. Selecting the native Windows modules for that process
resolved the import. Separately, `pnpm.cmd package:windows:check` printed
`windows-release:current` for the configuration and staged manifest.

The original read locks ended at failure. After independent review, a
temporary script reused the [owner's](../../../scripts/build-windows-release.ps1)
layout, configuration, locking, signature and evidence steps on the existing
outputs. It skipped compilation and packaging. Under fresh locks it required
both post-build artifact hashes, the pre-build configuration and optional
v9 inputs, and the Piper manifest from the first short root. The Tauri
resource tree matched all 2,019 payload hashes and sizes, the manifest and
seven other resources. The Rust executable contained exactly one copy of
the trusted manifest bytes. Both Authenticode results were `NotSigned`.

The unchanged [evidence writer](../../../apps/desktop/scripts/windows-release.mjs)
validated the artifact and authority hashes. The generated
[Windows record](../../../apps/desktop/src-tauri/release/windows-package-evidence-v3.json),
checksum and build authority matched the installer and binary independently.
The current release configuration and optional v9 sizes and digests also
replace earlier values in that record. Their source inputs stayed at the
base revision. The optional runtime was neither built nor acquired.

| Local artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| NSIS installer | 203,956,367 | `a21b72d43c5b96597445b804ac96014480ee97efeecd293ecf339f861a960712` |
| Desktop binary | 12,172,288 | `4e4f516eb5ecc9a4555895e7e36ec11e829e33aa00e0521cbc64f5a60bfa07c0` |

The local artifacts, sidecars, generated records and separate finalization
steps were retained in ignored `tmp/evidence/exp-0010-297941a0/`. Evidence
covers a local unsigned build with an interruption between build and
finalization. It does not establish uninterrupted locking, a successful
single Windows command, a second reproducible installer, installation,
desktop operation, lifecycle, antivirus results, signing or publication.

### Review and acceptance

The independent plan reviewer approved the original plan and the bounded
RECORD correction. A separate review approved the Windows recovery approach.
Fresh core and Windows patch reviewers each returned APPROVE. The same
regression controller compared the pre-edit base, the stable core and the
combined changes. The integrated reviewer returned APPROVE. The reviewers
checked sources and retained artifacts against the recorded runs. The
coordinator verified the eight candidate file hashes before and after review.
Prettier passed for the three generated JSON files.

The coordinator accepted F4 and the local Windows verification within the
limits above. No installer was released. For the subsequent build with
updated service code, see [EXP-0012](EXP-0012-tts-service-contracts.md#piper-and-windows).

## Follow-up in [PR #29](https://github.com/mmjosedaniel/voxleaf/pull/29) — Standard Windows build

The follow-up started from clean `0412b561bd56ac9027e8a57b5b43ab8ae2932de2`.
The plan was to reproduce the module and path failures, preserve the
existing release checks and package identity, and exercise the documented
Windows command in one uninterrupted run. The original installer and
its separate finalization records stayed intact.

### Failure and correction

From PowerShell 7.6.9, `pnpm.cmd exec powershell.exe` started Windows
PowerShell 5.1 with inherited module paths. Querying the build script's
signature failed with `CouldNotAutoloadMatchingModule`. Importing the
Security manifest from that host's `$PSHOME` yielded `NotSigned` for
the same file. The build now imports that module in local scope and
invokes its cmdlet before Tauri or evidence attachment. The local
Chatterbox candidate returns earlier. The two artifact signature checks,
status policy and release locks remain in place.

An isolated copy matched all 960 tracked base files before applying the
reviewed changes. Its root length matched the checkout at 49 characters.
The original ONNX Runtime copy failed at 266 characters. With a five-digit
PID, the same file was present at 246 characters under the shorter `p`
child. Piper still creates the exclusive parent and uses the same final
directory, archive names and recovery operations.

### Focused checks

- Six cases passed with `uv run --project services/tts --locked pytest`
  in [test_release_core.py](../../../services/tts/tests/test_release_core.py).
  They covered both staging collisions, nested creation failure and retry,
  rollback at `promote-3`, failed restoration and post-commit cleanup.
- In [windows-release.node-test.mjs](../../../apps/desktop/scripts/windows-release.node-test.mjs)
  the canonical CCF-C16 check failed against the original script because the
  cmdlet had not been loaded before Tauri. The first fixture compared
  `ModuleBase`, which resolves to the host directory on 5.1. Comparing
  `Module.Path` checks the exact manifest. The canonical case and VF-0072
  then passed with the real cmdlet at the build boundary. Their artifact
  observer still checks ordering and locking. CAF-R1.5 passed the signature
  status matrix.

### Installer path limit

With the 49-character root, `pnpm.cmd package:windows` built the accepted
core and passed the signature preflight. The desktop compiled. NSIS then
failed on the `File` instruction for `RuntimeOptimizationRecordContainerEntry.py`
and the command exited 1. No installer or new Windows evidence resulted.
The source existed at 229 characters after normalization and the Tauri
resource path measured 250. The actual NSIS input preserved
`apps/desktop/src-tauri/../../../`, reaching 261 characters. Of the 2,027
resource paths in the generated installer script, only this one exceeded 259.

The [closed resource map](../../../apps/desktop/scripts/windows-release.mjs)
and release configuration already agreed. We preserved both and documented
the 212-character overhead of the current NSIS layout in the
[setup guide](../../development/setup.md#prepare-the-workspace). A second
isolated root of 47 characters reduced the longest NSIS input to 259.
The original staging path would have measured 264. The shorter candidate
measured 244.

### Completed build

In the 47-character root, `pnpm.cmd package:windows` ran from PowerShell 7
through pnpm 11.15.1 and Windows PowerShell 5.1 with the inherited module
paths. It produced one installer, printed `windows-release:built` and
exited 0. The official command performed the signature checks and wrote
the evidence in the same invocation. No temporary finalization script or
module path override was used. `pnpm.cmd package:windows:check` exited 0
with `windows-release:current`.

Both roots reproduced the accepted ZIP SHA-256 `297941a0…3b5c43e7` above.
`pnpm.cmd package:piper-core:check` passed in the first root. In the
successful build all 2,020 ZIP entries were checked against the accepted
manifest and its digest. The embedded adapter smoke produced 249,660
Spanish bytes and 216,224 English bytes. The runtime manifest and core
evidence remained byte-identical to the base.

| New local artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| NSIS installer | 203,962,070 | `c81a54233612efdfc90e4c15b1ccca29b9b770727283748760c9f06e04c64a18` |
| Desktop binary | 12,172,288 | `9e19f4d14bae4f2400e80c7d5be1a1f59ffd598a761a2a14ab3aa8742b680608` |

The executable embedded the exact trusted manifest. The Tauri resource
tree matched the 2,020 Piper files and seven additional resources. The
installer checksum, binary and installer hashes, four authority hashes
and [generated Windows record](../../../apps/desktop/src-tauri/release/windows-package-evidence-v3.json)
agreed. Logs and artifacts for this follow-up are separate in ignored
`tmp/evidence/exp-0010-pr29-0412b56/`.

This was a local unsigned build. Installation, lifecycle, signing,
antivirus scanning and publication were outside scope. The two installer
identities belong to distinct builds. Reproducibility applies to Piper.

### Follow-up acceptance

The plan, code patch, combined evidence and integrated reviews each
returned APPROVE. The same regression controller checked the original
base, fixture correction and final candidate. The coordinator confirmed
the seven reviewed files stayed unchanged during review and accepted
the documented Windows build within the limits above. Ruff, ESLint and
Prettier passed on the applicable changed files.

## Follow-up in PR #29 — Check NSIS paths before packaging

The plan review approved a build-only check against clean `6c6db36`.
At that revision the 49-character checkout reached NSIS after compilation.
Reconstructing all 2,027 source paths from the closed resource map and
tracked Piper manifest reproduced the failing path exactly. Its 212-character
suffix includes the relative segments Tauri passes to `makensis`.

The ordinary, verified-core and signed installer commands now run
`windows-release.mjs check --for-installer` before the Piper step.
The PowerShell build also requests this check before Tauri. The check counts
UTF-16 code units in each source path, including the bundled manifest itself.
It reports the longest length and the available checkout length without
printing the checkout path. The current 47-character allowance follows
from the inputs. Validation of an existing package, evidence attachment
and the local unbundled candidate keep their previous behavior.

### Targeted verification

- On Windows with Node 24.18.0, the two `NSIS source paths` cases and
  `CCF-C16 release layout handles canonical identical-byte rebuild` passed
  in [windows-release.node-test.mjs](../../../apps/desktop/scripts/windows-release.node-test.mjs).
  They cover the boundary, a longer manifest entry, command ordering
  and the PowerShell handoff to the build.
- In two isolated fixtures, `pnpm.cmd package:windows` ran the real preflight
  with a marker in place of Piper. A 47-character root (259 total) reached
  the marker, which deliberately exited 23. A 48-character root (260 total)
  exited 1 before the marker. In the latter fixture,
  `pnpm.cmd package:windows:check` exited 0 with a matching manifest.
  This exercised the configuration check only.
- Direct Windows PowerShell 5.1 invocation in the 49-character checkout
  rejected 261 characters before Tauri, even without a built core.
  The Windows evidence file stayed unchanged. Prettier, ESLint and
  PowerShell parsing passed for the applicable files.

The [completed build](#completed-build) above remains the end-to-end
installer evidence for `6c6db36`. This follow-up changed the preflight
only. It did not rebuild, install, sign or publish the product.
