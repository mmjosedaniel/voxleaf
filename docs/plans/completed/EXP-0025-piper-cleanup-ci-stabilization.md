# ExecPlan EXP-0025 — Clean up Piper integration and stabilize Windows CI

**Completed locally on 2026-12-15.** Started on `codex/exp-0025-piper-cleanup-ci-stabilization` from
[`fcabd8f`](https://github.com/mmjosedaniel/voxleaf/commit/fcabd8fb0397863afd6cefdf3d91bd3fd3258b16),
the merge of [PR #48](https://github.com/mmjosedaniel/voxleaf/pull/48).
[EXP-0024](EXP-0024-piper-only-narration.md) remains complete.

## Outcome and working agreements

Make the Windows release test report its original failure and clean up its
own resources reliably. Remove verified leftovers of the multi-engine
implementation while preserving Piper behavior in development and installed
builds. Keep a CI fix separate from cleanup for review and eventual commits
in one PR. Follow the [Git workflow](../../development/git-workflow.md).

Read [AGENTS.md](../../../AGENTS.md), the [review workflow](../../development/agentic-change-review.md)
and [refactoring guidance](../../development/agentic-refactoring.md). Confirm
the base, branch, index and local changes. The coordinator reads the plan,
obtains independent plan review and uses the same `regression_controller`
before edits and on the stable patch. Keep one writer at a time.

Check consumers and ownership before each removal. Record a reason for
retaining any uncertain candidate. Preserve stored identifiers, shared
contracts, [frozen inputs](../../architecture/decisions/ADR-0080-standalone-source-provenance.md),
archive tags, the v9 distribution and user data. Use only essential checks
for changed behavior. Reuse matching evidence and compare affected cases
before and after changes. Keep unrelated work and historical results intact.

## 1. Diagnose and stabilize Windows frontend CI

- [x] Recheck the [failed job on main](https://github.com/mmjosedaniel/voxleaf/actions/runs/49643449869/job/152896308469)
  against the [passing PR job](https://github.com/mmjosedaniel/voxleaf/actions/runs/49636740230/job/152872360621).
  The same tree took 15.7 s for the canonical rebuild on the PR and 30.3 s
  on main. The observed error was `EBUSY` removing `cargo-home/.global-cache`.
  Investigate the 30 s process timeout as a hypothesis.
- [x] Trace [the Windows test](../../../apps/desktop/scripts/windows-release.node-test.mjs)
  through the [PowerShell builder](../../../scripts/build-windows-release.ps1).
  Check the subprocess error, status, owned Cargo descendants and final
  cleanup. Preserve the primary failure if cleanup also fails. If a lock
  persists briefly after owned work ends, bound any cleanup retry to this
  fixture and surface exhaustion. Keep the artifact and checksum assertions.
  Avoid blanket time increases, skipped cases and process-wide termination.
- [x] Run the focused case on Windows from the repository root. If changing
  failure handling, exercise the affected failure path and confirm a
  subsequent run can succeed. Keep local and hosted results distinct.
  Reuse an existing rerun or retry only the failed job once when authorized.
  A passing retry alone does not establish the cause. Record any remaining
  uncertainty and avoid speculative production changes.

```powershell
node --test --test-name-pattern="CCF-C16 release layout handles canonical identical-byte rebuild" apps/desktop/scripts/windows-release.node-test.mjs
```

## 2. Simplify hardware requirements

- [x] Check the [two profiles](../../../apps/desktop/src/tts/hardware-profile-registry.ts)
  and callers of the [matcher](../../../apps/desktop/src/tts/hardware-profile-matcher.ts).
  Remove unused `minimumAvailableRamMiB` and `minimumAvailableStorageMiB`
  from the [requirements](../../../apps/desktop/src/tts/hardware-profile-authority.ts),
  validation and calculations if neither has a current producer. Preserve
  calculated reserves, English `minimumTotalRamMiB` (8,192 MiB), detection
  of unknown values and the distinction between startup and continuation.
- [x] Verify the [published thresholds](../../architecture/tts-support-matrix-v2.md#piper-on-cpu)
  for both voices at the limit and one MiB below. Reuse the matcher and
  compatibility tests for resource rechecks and continuing a loaded voice.
  Cover any missing boundary with the smallest focused case.

## 3. Align voice names and the packaged speech check

- [x] Rename `PIPER_CPU_FALLBACK_PROFILE_ID` to `PIPER_SPANISH_CPU_PROFILE_ID`
  in the desktop registry and its consumers. Keep the underlying string and
  [language bindings](../../../apps/desktop/src/tts/narration-profile-language-registry.ts).
  Fix the obsolete selection comment in [recovery](../../../apps/desktop/src/tts/operational-recovery.ts).
  Preserve the compatibility action and retry limits.
- [x] Share one focused Vitest selection with stage 2. Verify English on
  first use, Spanish and English selection, preference restoration, inert
  retired IDs and rejection of a wrong-language start. Check renamed imports
  with `pnpm.cmd --filter @voxleaf/desktop typecheck`.
- [x] Inspect `TRANSFORMERS_OFFLINE` and `HF_HUB_DISABLE_TELEMETRY` in
  [`_offline_smoke`](../../../services/tts/src/voxleaf_tts/release_core.py).
  Remove only unused settings. Keep `HF_HUB_OFFLINE=1` required by
  [Piper](../../../services/tts/src/voxleaf_tts/adapters/piper.py) and the
  socket guard. If the environment changes, use the verified local core
  to exercise the real smoke for `es` and `en` with synthetic input.
  Require nonempty audio from both. The manifest check alone cannot
  demonstrate synthesis. Retain the settings if verification is unavailable.

## 4. Clean up tests, ignore rules and local caches

- [x] Simplify the unused v2 lookup in the [source identity test](../../../services/tts/tests/test_chatterbox_sources.py).
  Keep the shared entries and all ten v3 and c05 path, size and digest
  checks. Run only `test_frozen_source_identities` for this edit.
- [x] Remove the redundant Chatterbox `dist/` entry from
  [`.gitignore`](../../../.gitignore) after confirming the general rule covers
  the same output. Verify a representative path with `git check-ignore -v`.
- [x] Recount local Chatterbox and Qwen bytecode under `services/tts`.
  The audit found 47 files for 34 missing modules. Treat this as an
  observation. Remove only confirmed ignored, untracked, ordinary `.pyc`
  files inside project `__pycache__` directories whose source is absent.
  Check resolved paths and exclude links, environments, distributions,
  frozen sources and evidence. Skip ambiguous files. Report local cleanup
  separately from the Git diff. No cache files belong in the commit.

## 5. Reconcile records and close

- [x] Record PR #48 and its merge commit in the completed EXP-0024 header.
  Leave its acceptance scope unchanged. The next Windows build should
  include the current [bundled guide](../../user/windows-release.md). Preserve
  [v4 evidence](../../../apps/desktop/src-tauri/release/windows-package-evidence-v4.json).
  Installer rebuilds, clean-host validation, disconnected listening and
  cross-version upgrades remain separate release work.
- [x] Check changed links, `git diff --check` and `pnpm.cmd check:evidence`.
  Review the exact candidate, obtain independent patch and final reviews,
  and record results, limitations and any pending CI checks. Avoid full
  suites, benchmarks and installer lifecycle runs for this scope.
- [x] On acceptance, follow [plan closure](../../../.agents/PLANS.md), move
  this plan to `completed/` and update relative links. Leave blocked work
  open. Record the PR and merge commit when available.

## Execution record

### Baseline and diagnosis

- Started from the clean plan-only commit `b3d36d4` over `fcabd8f`. The
  initial change reviewer approved the plan. The regression controller
  identified the failure and cleanup paths, both admission thresholds,
  loaded-session continuation, language state and offline checks before edits.
- The linked jobs checked out `33d7461` (PR merge of `af9095b`) and
  `fcabd8f` (main). The PR head and main have the same Git tree.
  The case passed in 15,669 ms on the PR and failed in 30,293 ms on main.
  Only the latter reported a busy Cargo cache. The fixture ignored
  `spawnSync.error` and an exception in `finally` could mask an earlier
  failure. Neither a timeout nor the identity of the lock holder is proven.
  The builder runs real Cargo metadata and, absent explicit flags, also
  compiles a temporary probe outside the layout fixture.
- Before refactoring, 14 focused Vitest cases passed on Node 24.18.0 and
  pnpm 11.15.1. The original frozen-source identity test passed on Python
  3.12.10. Both free-capacity overrides have no producers in the desktop
  registry. Archived measurements and manifests have separate owners.

### 1. Windows frontend

- The standalone CI change is confined to the CCF-C16 layout fixture.
  It supplies explicit encoded Rust flags for the simulated Tauri build.
  Real Cargo metadata, compiler and configuration checks still run.
  The separate real compile case exercised flag discovery successfully in
  both linked jobs. Production scripts, the 30 s timeout, trace, receipt,
  checksum and byte assertions are unchanged.
- The fixture throws the spawn error before inspecting status. A cleanup
  failure preserves both errors in order. A first experiment using recursive
  retries took 66 s to report a persistent lock because each directory
  retried. The final code retries only `EBUSY` at the fixture root, with
  five delays totaling 1.5 s.
- On Windows, the original canonical case passed in 2.38 s from a
  byte-identical temporary copy of the baseline test. The corrected case
  passed in 0.73 s. Configured-target rejection and checksum-write failure
  passed too. A temporary harness injected a spawn timeout and held the
  synthetic Cargo cache open with a real file handle. The final test
  reported both errors after 1.53 s. Releasing a transient lock let the
  next real case pass. The harness verified holder exit and fixture removal
  and removed its own files. This reproduces masking conditions locally.
  The original hosted cause remains unknown. No hosted rerun or new CI run
  was requested for this local patch.

### 2–3. Hardware, language and packaged Piper

- The matcher now uses the computed free RAM and storage limits directly.
  The optional total RAM minimum remains validated. Replaced the synthetic
  capacity oracle with both real profiles and independent published limits.
  Before and after the refactor, total RAM, free RAM and storage passed at
  6,537 / 2,441 / 2,214 MiB for Spanish and 8,192 / 2,460 / 2,215 MiB for
  English. Each check rejected one MiB less for the expected reason.
- Renamed the Spanish constant and corrected the recovery comment. Both
  profile strings and recovery actions are unchanged. The two new capacity
  rows and the existing F03 Spanish selection case (`attach`) passed against
  the original matcher.
  The combined final selection passed 16 cases across the matcher,
  compatibility, registry and presentation tests. It covered unknown
  capacity, rechecks, continuation, first use, saved settings, retired IDs
  and language mismatch. Desktop type checking passed.
- The core lock has neither Transformers nor Hugging Face Hub. Removed
  their unused smoke settings and kept `HF_HUB_OFFLINE=1`. Before and
  after, `check_tracked_manifest()` verified the local payload and archive.
  Both guarded socket entry points raised `network-disabled` when invoked.
  The real `_offline_smoke` produced 24 kHz audio for both synthetic inputs.
  Spanish and English payload sizes were 245,204 and 224,028 bytes before,
  then 239,628 and 215,108 bytes after. This verifies nonempty synthesis
  under the Python guard. No OS-level network isolation or listening test ran.

### 4–5. Cleanup and records

- The v3 source map now directly names its nine files. The c05 schema
  remains separate. The same focused pytest passed all ten containment,
  size and SHA-256 checks. `git check-ignore -v` confirmed that the general
  `dist/` rule covers the old output after removing its redundant entry.
- Of 49 matching local bytecode files, 47 were ignored, untracked orphans
  for 34 missing modules (1,594,967 bytes). Removed only regular single-link
  files in the six reviewed source, test and benchmark cache directories.
  Rechecked resolved paths, ancestors, Git status and missing sources.
  No eligible orphans remain. The two files with an existing source were
  unchanged. No caches, frozen inputs or user data are part of the patch.
- Recorded the EXP-0024 merge without changing acceptance or v4 evidence.
  The current user guide belongs in the next Windows build. No installer
  build, installation, benchmark or full suite ran. Prettier and ESLint
  passed on the changed desktop files after formatting one test and
  preserving the cleanup cause. Ruff formatting and lint passed on both
  Python files.
- The same regression controller found no code regressions and clarified
  which language case was reused. Independent patch review approved the
  changes. The 19 layout assertions remain intact. Check both the layout
  and the separate real Cargo compile on the next authorized Windows CI
  run, where the latter may now be the first cold compile.
- The independent final reviewer approved the integrated local scope.
  Checked both plans’ links, the diff and evidence hygiene. No hosted CI
  result exists for these local edits. Implementation commits, push, PR
  and merge are outside this authorization.

## Follow-up completed locally on 2026-12-16

The original five stages were published in [draft PR #49](https://github.com/mmjosedaniel/voxleaf/pull/49).
The four [foundation jobs](https://github.com/mmjosedaniel/voxleaf/actions/runs/49836162027)
and the [dependency audit](https://github.com/mmjosedaniel/voxleaf/actions/runs/49836161925)
passed on [`7c285ab`](https://github.com/mmjosedaniel/voxleaf/commit/7c285ab8b2fc99d845ac0960276f8f625bce7f42).
That revision is the clean baseline for this local follow-up.

- [x] Reuse the registry IDs for both labels and narrow desktop profile
  requirements to the values already enforced by the matcher. Preserve
  runtime validation and the shared host report.
- [x] Update the bug report environment prompt and keep both privacy warnings.
- [x] Remove only verified local orphan bytecode and pytest entries for
  missing test files. Preserve valid entries, ambiguous paths and all
  distribution inputs.
- [x] Compare focused checks and obtain independent review before closure.

### Follow-up evidence

- The [settings control](../../../apps/desktop/src/tts/controls/HardwareCompatibilityControls.tsx)
  uses the two registry constants. The stored values, both voice labels
  and the generic label are unchanged. The desktop registry now requires
  `cpu`, `float32` and a single CPU device class. The matcher still checks
  all three at runtime before comparing the reported class. Regression
  review identified that checking length and index alone would also admit
  array-like objects. The matcher now requires an array first. The host
  contract, admission thresholds and continuation rules are unchanged.
- On Windows with Node 24.18.0 and pnpm 11.15.1, six existing Vitest cases
  passed before the edit. The expanded selection passed 13 cases across
  hardware controls, registry, matcher and compatibility. It covered both
  voices, invalid inputs, exact capacity boundaries, continuation, retired
  preferences and a wrong-language start. Desktop type checking passed.
  Parsing the [bug form](../../../.github/ISSUE_TEMPLATE/bug_report.yml)
  confirmed only the environment description changed.
- Local cache cleanup verified Git history, absent sources, ignore and
  index status, resolved paths, regular single-link files and stable
  identities. Removed 139 bytecode files for 121 absent modules from the
  benchmark, adapter and test caches. Preserved all 28 source-backed files.
  Of 744 pytest IDs, 593 referenced 45 absent test files, including 137
  IDs from EXP-0024. The remaining 151 IDs kept their original order and
  the failure cache was unchanged. These ignored files are outside the diff.
- After the array guard changed, desktop type checking and four affected
  matcher cases passed again. The same regression reviewer confirmed the
  malformed object rejection by inspection. Independent plan, patch and
  final reviews approved the local scope. The diff and 23 internal links
  passed inspection. The hosted results above cover only `7c285ab`.
  This follow-up remains unstaged and unpublished.
