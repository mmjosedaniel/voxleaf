# ExecPlan EXP-0001 — Remove unused code and simplify reader playback

**2026-12-13. Stage 1 accepted locally. Stage 2 pending.**

The planning branch is `codex/exp-0001-residual-cleanup`, based on
`34e0be194428a9652f1321f9df3ab887536233c5` on `main`. The findings below
come from static inspection of that revision and an existing local build.
Recheck callers and inputs on the actual execution base.

## Outcome and delivery

Retire unused code and obsolete evidence exceptions. Keep historical
evaluation data out of the shipped JavaScript and make automatic following
use the same geometry during placement and correction. Readers should keep
their playback speed, audible position, manual navigation and focus.

Prepare one PR per stage when authorized. During local execution, keep a
recoverable copy of the accepted Stage 1 diff and any new files before
Stage 2. Use that snapshot as the second baseline. Both stages touch the
v3 playback module. Recheck changed inputs if the PR base moves. Follow the
[Git workflow](../development/git-workflow.md) for each authorized operation.

Follow [AGENTS.md](../../AGENTS.md) and the [review workflow](../development/agentic-change-review.md).
The coordinator verifies the base, preserves unrelated work and owns
acceptance. Have a fresh `change_reviewer` examine the plan before changes
to privacy checks or coverage. Use `code_worker` for logic and tooling and
`presentation_worker` for visible changes as needed, with one writer per
checkout. For each affected behavior, use the same `regression_controller`
before edits and on the stable patch. Give independent reviewers the exact
diff, original inputs, results and gaps.

## Stage 1 — Retire confirmed leftovers

1. **Evidence policy.** In [the guard](../../scripts/check-evidence.mjs)
   remove the four obsolete path exemptions and the special case for the
   historical synthetic sentence. Align [the ignore rules](../../.gitignore)
   and [existing tests](../../scripts/check-evidence.test.mjs). Under
   `docs/plans/evidence/` retain Markdown reports only. In a disposable test
   repository, verify that forcing a former exception into the index fails,
   that the old sentence is detected and that cleaning the working copy
   cannot conceal a staged violation. Preserve redacted diagnostics and
   unrelated fixtures. Reuse existing cases where they cover the same risk.
2. **Retired TTS evaluators.** In [the adapter manifest](../../services/tts/benchmarks/adapters/manifest.py)
   remove only the unused `PROFILE_V3_` constants ending in `LOCK_SHA256`,
   `SCREEN_RESULT_SHA256`, `INSTRUCTION_SHA256` and `GENERATION_SHA256`.
   Keep the profile and configuration identities. Remove `validate_v8_raw_result`
   and `validate_v12_raw_result` from the [v8](../../services/tts/benchmarks/v8_authority.py)
   and [v12](../../services/tts/benchmarks/v12_authority.py) modules and
   simplify branches reachable only from those entry points. Preserve frozen
   schema loading, summary validation, privacy checks, exact archived bytes,
   Git ancestry checks for new evidence and v12 Qwen quality validation.
3. **Packaging and preflight.** Remove the unused `write_package_evidence`
   from [release_core.py](../../services/tts/src/voxleaf_tts/release_core.py).
   Keep `build_package`, `package_evidence`, atomic promotion and recovery.
   Remove the unused `WindowsFirewallNetworkProbe.rule_name` declaration in
   [preflight.py](../../services/tts/benchmarks/preflight.py). Preserve the
   effective probe and its behavior on errors. Leave host settings untouched.
4. **Disabled wait.** Retire `AdaptiveBoundaryWaitCoordinator`, its exclusive
   types and error code in [adaptive-preparation.ts](../../apps/desktop/src/tts/adaptive-preparation.ts)
   and just the two tests dedicated to that coordinator. Preserve the zero
   default, estimator and [actual transition pauses](../architecture/decisions/ADR-0021-boundary-aware-audio-transitions.md).
   The player still drives `intentionalBoundaryWait`, the `intentional-wait`
   UI state and elapsed time metrics. Preserve Pause, Resume, Stop and
   cancellation during a transition. Remove the unused type
   `NarrationPlaybackBoundaryV3` without weakening runtime boundary checks.
5. **Metadata.** Set the [HTML title](../../apps/desktop/index.html) to
   `VoxLeaf` and describe the local EPUB reader and optional narration.
   Remove only `apps/desktop/src-tauri/release/.gitkeep` from the release
   directory. Verify that all five tracked evidence files remain unchanged.

### Stage 1 acceptance

Check imports, scripts, packaging and tests before each removal. Retain
anything still needed by a supported workflow and record why. Verify the
title and description in the built page. Reuse that build as the Stage 2
baseline if the inputs match. Use the smallest applicable checks below.

- Run `pnpm.cmd check:evidence` and `pnpm.cmd test:evidence`.
- Use `uv run --project services/tts --locked pytest` with focused cases
  under `services/tts/tests/` in `test_benchmark_v3_authority.py`,
  `test_benchmark_v8_authority.py`, `test_benchmark_v12_authority.py`,
  `test_benchmark_preflight.py` and `test_release_core.py`.
  Check accepted and rejected summaries, the
  Windows probe with simulated policy and the existing synthetic package
  evidence and replacement cases. Record platform skips.
- Focus desktop checks on `adaptive-preparation.test.ts` and the
  `product-narration-coordinator.test.ts` case that separates buffered units
  and reports intentional time. Verify type checking after removing exports.

## Stage 2 — Separate historical definitions and unify reader following

### Playback and bundle

Trace imports from the production entry point through the three
`apps/desktop/src/tts/reader-settings-playback-authority*.ts` versions and
[reader synchronization](../../apps/desktop/src/reader/synchronization-authority.ts).
Separate runtime exports from the three experimental comparison objects
and `SYNCHRONIZATION_TRANSITION_TABLE_V1`. Keep their original values
available to the authority tests and historical references. Keep the
runtime import graph free of those objects, including re-exports. Preserve
the supported rates, preference validation, source-frame rounding, effective
listening duration and deferred activation at complete unit boundaries.

Build before and after with the same toolchain and inputs using
`pnpm.cmd --filter @voxleaf/desktop build`. Inspect the emitted JavaScript
across all production chunks, including lazy chunks. Confirm the four
structures are absent by tracing imports and inspecting their distinctive
contents. Report the total JS bytes and delta on like-for-like builds.
The earlier sample contained 23,191 bytes of these structures in a
1,137,967-byte entry chunk. Actual savings remain unmeasured.

### Reader geometry

The [controller](../../apps/desktop/src/reader/segment-highlight-controller.ts)
uses a fixed 24 px inset in both `refresh` and `#scheduleFollowSettlement`.
Only the isolated decision helper caps that inset on short viewports.
Use one geometry calculation for the decision and the scroll offset in
both paths. For positive height `h`, cap the configured inset at
`max(0, (h - 1) / 2)`. Keep intersecting ranges in place, including exact
edge contact. Retain highlight-only behavior for unavailable geometry.

Use the existing controller harness to demonstrate the discrepancy on
the original code and verify the fix with the same input. In a
synthetic viewport spanning 0–40 px, a range spanning 15–23 px already
intersects the adjusted region and should stay still. For an outside range,
verify placement against the same inset and remeasurement after layout
changes. Preserve the ordinary 24 px margin at 49 px and above, correction
limits, focus, selection, stale callback cancellation and audible progress.
Passive scrolling must never seek, restart or cancel narration.
The short case is a synthetic boundary condition.
Record separately whether it occurs in a supported window.

### Stage 2 acceptance

Use the existing playback authority and preference cases for invalid rates,
rounding and pending changes. Exercise the controller through the next action
in `segment-highlight-controller.test.tsx`. Keep transition coverage in
`synchronization-authority.test.ts` and consolidate isolated geometry
assertions only when the controller covers them. Check the actual reader with
`pnpm.cmd --filter @voxleaf/desktop exec playwright test reader-narration-bugfixes.smoke.spec.ts --grep RCF-17`
and the relevant Windows WebView2 path. Verify that manual inspection while
paused survives reflow and Resume follows the audible passage. Distinguish
browser, native and listening evidence.
Update current guidance for changed module paths and the short-viewport rule.

## Verification and limits

Follow the [focused checks](../development/testing.md) and
[baseline guidance](../development/agentic-refactoring.md#preserve-behavior).
Run commands from the repository root. Build workspace packages when
needed. Use `pnpm.cmd --filter @voxleaf/desktop exec vitest run` with the
relevant file paths relative to `apps/desktop`, and
`pnpm.cmd --filter @voxleaf/desktop typecheck`. Reuse matching results.
If a comparison fails, isolate the cause and revert only the affected
task-owned change if necessary. Keep unrelated checks and findings separate.

Preserve [frozen identities](../architecture/decisions/ADR-0080-standalone-source-provenance.md),
including the packaged `adapters/fake.py` and `set_next_outcome`, all
historical inputs, manifests, locks, generated contracts and evidence.
Leave both normalization profiles, the reader frame schedulers, CI routing,
dependencies and ignored Python caches alone. Do not run model evaluations,
acquire voice packages or change release artifacts for this cleanup.

Have a fresh `change_reviewer` review each stable patch and a
`final_reviewer` check the affected journeys together. Accept a stage only
when the relevant checks and reviews support it. Report missing evidence
as a gap. Record the exact inputs, checks, verdicts, retained
candidates, test removals and remaining limits [once](../development/evidence-retention.md).
On resumption verify the last accepted snapshot and update the status below.

| Stage | Status | Evidence and gaps |
| --- | --- | --- |
| 1. Residual code | Accepted locally | Focused checks passed and patch approved |
| 2. Playback and reader | Pending | Awaiting comparable builds and reader checks |

## Execution record

Started from clean `75aab3857595c3f52a290066777c62dc2388aeff` on the
planning branch. Only the plan changed since `34e0be1`. The independent
plan review returned APPROVE. The regression controller traced the staged
and local privacy checks, archived summaries, package promotion and player
transitions before edits. Checks use Windows, Node 24.18.0, pnpm 11.15.1,
Python 3.12.10 and uv 0.11.29. Local logs and separate stage patches belong
in ignored `tmp/evidence/exp-0001/`.

### Stage 1

Removed the four file exemptions and the sentence exemption. Reused the
forced-add and Markdown checks with the real ignore rules. The sentence
case now checks redaction before and after cleaning the working copy.
Retired the exact-path allowance test and both tests of the disconnected
low-buffer wait coordinator (eligibility and interruption). Kept the
zero default, player timers, wait presentation and elapsed time metrics.

Removed the four unused v3 digests, the private raw-result entry points
for v8 and v12 and their raw-only branches. The archive still checks the
frozen schemas, summary identities, privacy, Git lineage and Qwen quality.
Removed the separate Piper evidence writer, duplicate firewall rule name,
unused boundary type and release placeholder. Kept the four-output Piper
promotion path, the actual probe, the packaged fake adapter and all
historical inputs. Updated the browser metadata.

| Check on original and changed inputs | Before | Stage 1 |
| --- | --- | --- |
| `pnpm.cmd check:evidence` and `pnpm.cmd test:evidence` | Passed, 34 tests | Passed, 33 tests |
| Locked pytest on the four benchmark and preflight files above, plus Piper content-free evidence, first build and replacement, rollback at `promote-3` and recovery at both commit boundaries | 34 passed | 34 passed, no platform skips |
| Desktop Vitest on adaptive preparation, the buffered-unit coordinator case, remaining transition pause on Resume and stale callback cancellation in PCM playback | 11 passed | 9 passed |

Python used synthetic package inputs and simulated Windows policy. The
desktop selection filtered out 301 unrelated cases in each run. The
post-change desktop typecheck, focused Prettier and Ruff checks, and
`git diff --check` passed. The five release JSON files match the base
byte for byte. The desktop build emitted the requested metadata and
1,142,049 JavaScript bytes (1,137,967 entry and 4,082 worklet). Vite
reported the existing large-chunk warning. These are the comparison
inputs for Stage 2.

The same regression controller found no regression on the stable diff.
The independent patch reviewer returned APPROVE for SHA-256
`cdb06788f58f6344de1fe1cd66476b173c2e6a6bac2e45fcf0f5f9d7a4be00b7`.
The coordinator rechecked that diff, then added this acceptance record.
The recoverable Stage 1 baseline is `stage1.patch` in the local evidence
folder, with the exact changed files and a deletion record.
