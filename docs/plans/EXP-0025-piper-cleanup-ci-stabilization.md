# ExecPlan EXP-0025 — Clean up Piper integration and stabilize Windows CI

**Planned.** Start on `codex/exp-0025-piper-cleanup-ci-stabilization` from
[`fcabd8f`](https://github.com/mmjosedaniel/voxleaf/commit/fcabd8fb0397863afd6cefdf3d91bd3fd3258b16),
the merge of [PR #48](https://github.com/mmjosedaniel/voxleaf/pull/48).
[EXP-0024](completed/EXP-0024-piper-only-narration.md) remains complete.

## Outcome and working agreements

Make the Windows release test report its original failure and clean up its
own resources reliably. Remove verified leftovers of the multi-engine
implementation while preserving Piper behavior in development and installed
builds. Keep a CI fix separate from cleanup for review and eventual commits
in one PR. Follow the [Git workflow](../development/git-workflow.md).

Read [AGENTS.md](../../AGENTS.md), the [review workflow](../development/agentic-change-review.md)
and [refactoring guidance](../development/agentic-refactoring.md). Confirm
the base, branch, index and local changes. The coordinator reads the plan,
obtains independent plan review and uses the same `regression_controller`
before edits and on the stable patch. Keep one writer at a time.

Check consumers and ownership before each removal. Record a reason for
retaining any uncertain candidate. Preserve stored identifiers, shared
contracts, [frozen inputs](../architecture/decisions/ADR-0080-standalone-source-provenance.md),
archive tags, the v9 distribution and user data. Use only essential checks
for changed behavior. Reuse matching evidence and compare affected cases
before and after changes. Keep unrelated work and historical results intact.

## 1. Diagnose and stabilize Windows frontend CI

- [ ] Recheck the [failed job on main](https://github.com/mmjosedaniel/voxleaf/actions/runs/49643449869/job/152896308469)
  against the [passing PR job](https://github.com/mmjosedaniel/voxleaf/actions/runs/49636740230/job/152872360621).
  The same tree took 15.7 s for the canonical rebuild on the PR and 30.3 s
  on main. The observed error was `EBUSY` removing `cargo-home/.global-cache`.
  Investigate the 30 s process timeout as a hypothesis.
- [ ] Trace [the Windows test](../../apps/desktop/scripts/windows-release.node-test.mjs)
  through the [PowerShell builder](../../scripts/build-windows-release.ps1).
  Check the subprocess error, status, owned Cargo descendants and final
  cleanup. Preserve the primary failure if cleanup also fails. If a lock
  persists briefly after owned work ends, bound any cleanup retry to this
  fixture and surface exhaustion. Keep the artifact and checksum assertions.
  Avoid blanket time increases, skipped cases and process-wide termination.
- [ ] Run the focused case on Windows from the repository root. If changing
  failure handling, exercise the affected failure path and confirm a
  subsequent run can succeed. Keep local and hosted results distinct.
  Reuse an existing rerun or retry only the failed job once when authorized.
  A passing retry alone does not establish the cause. Record any remaining
  uncertainty and avoid speculative production changes.

```powershell
node --test --test-name-pattern="CCF-C16 release layout handles canonical identical-byte rebuild" apps/desktop/scripts/windows-release.node-test.mjs
```

## 2. Simplify hardware requirements

- [ ] Check the [two profiles](../../apps/desktop/src/tts/hardware-profile-registry.ts)
  and callers of the [matcher](../../apps/desktop/src/tts/hardware-profile-matcher.ts).
  Remove unused `minimumAvailableRamMiB` and `minimumAvailableStorageMiB`
  from the [requirements](../../apps/desktop/src/tts/hardware-profile-authority.ts),
  validation and calculations if neither has a current producer. Preserve
  calculated reserves, English `minimumTotalRamMiB` (8,192 MiB), detection
  of unknown values and the distinction between startup and continuation.
- [ ] Verify the [published thresholds](../architecture/tts-support-matrix-v2.md#piper-on-cpu)
  for both voices at the limit and one MiB below. Reuse the matcher and
  compatibility tests for resource rechecks and continuing a loaded voice.
  Cover any missing boundary with the smallest focused case.

## 3. Align voice names and the packaged speech check

- [ ] Rename `PIPER_CPU_FALLBACK_PROFILE_ID` to `PIPER_SPANISH_CPU_PROFILE_ID`
  in the desktop registry and its consumers. Keep the underlying string and
  [language bindings](../../apps/desktop/src/tts/narration-profile-language-registry.ts).
  Fix the obsolete selection comment in [recovery](../../apps/desktop/src/tts/operational-recovery.ts).
  Preserve the compatibility action and retry limits.
- [ ] Share one focused Vitest selection with stage 2. Verify English on
  first use, Spanish and English selection, preference restoration, inert
  retired IDs and rejection of a wrong-language start. Check renamed imports
  with `pnpm.cmd --filter @voxleaf/desktop typecheck`.
- [ ] Inspect `TRANSFORMERS_OFFLINE` and `HF_HUB_DISABLE_TELEMETRY` in
  [`_offline_smoke`](../../services/tts/src/voxleaf_tts/release_core.py).
  Remove only unused settings. Keep `HF_HUB_OFFLINE=1` required by
  [Piper](../../services/tts/src/voxleaf_tts/adapters/piper.py) and the
  socket guard. If the environment changes, use the verified local core
  to exercise the real smoke for `es` and `en` with synthetic input.
  Require nonempty audio from both. The manifest check alone cannot
  demonstrate synthesis. Retain the settings if verification is unavailable.

## 4. Clean up tests, ignore rules and local caches

- [ ] Simplify the unused v2 lookup in the [source identity test](../../services/tts/tests/test_chatterbox_sources.py).
  Keep the shared entries and all ten v3 and c05 path, size and digest
  checks. Run only `test_frozen_source_identities` for this edit.
- [ ] Remove the redundant Chatterbox `dist/` entry from
  [`.gitignore`](../../.gitignore) after confirming the general rule covers
  the same output. Verify a representative path with `git check-ignore -v`.
- [ ] Recount local Chatterbox and Qwen bytecode under `services/tts`.
  The audit found 47 files for 34 missing modules. Treat this as an
  observation. Remove only confirmed ignored, untracked, ordinary `.pyc`
  files inside project `__pycache__` directories whose source is absent.
  Check resolved paths and exclude links, environments, distributions,
  frozen sources and evidence. Skip ambiguous files. Report local cleanup
  separately from the Git diff. No cache files belong in the commit.

## 5. Reconcile records and close

- [ ] Record PR #48 and its merge commit in the completed EXP-0024 header.
  Leave its acceptance scope unchanged. The next Windows build should
  include the current [bundled guide](../user/windows-release.md). Preserve
  [v4 evidence](../../apps/desktop/src-tauri/release/windows-package-evidence-v4.json).
  Installer rebuilds, clean-host validation, disconnected listening and
  cross-version upgrades remain separate release work.
- [ ] Check changed links, `git diff --check` and `pnpm.cmd check:evidence`.
  Review the exact candidate, obtain independent patch and final reviews,
  and record results, limitations and any pending CI checks. Avoid full
  suites, benchmarks and installer lifecycle runs for this scope.
- [ ] On acceptance, follow [plan closure](../../.agents/PLANS.md), move
  this plan to `completed/` and update relative links. Leave blocked work
  open. Record the PR and merge commit when available.

## Execution record

Pending. During execution record each stage's decision, changed inputs,
essential check and result, or concrete blocker.
