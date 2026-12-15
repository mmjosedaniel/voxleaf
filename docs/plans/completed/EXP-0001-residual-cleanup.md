# ExecPlan EXP-0001 — Remove unused code and simplify reader playback

**Completed.** [PR #20](https://github.com/mmjosedaniel/voxleaf/pull/20)
merged both accepted stages into `main` as `d60496e` on 2026-12-13.

The planning branch was `codex/exp-0001-residual-cleanup`, based on
`34e0be194428a9652f1321f9df3ab887536233c5` on `main`. The findings below
come from static inspection of that revision and an existing local build.

## Outcome and delivery

Retire unused code and obsolete evidence exceptions. Keep historical
evaluation data out of the shipped JavaScript and make automatic following
use the same geometry during placement and correction. Readers should keep
their playback speed, audible position, manual navigation and focus.

Both stages touched the v3 playback module. The accepted Stage 1 snapshot
served as the baseline for Stage 2. The stages were reviewed separately
and merged together in one pull request.

Follow [AGENTS.md](../../../AGENTS.md) and the [review workflow](../../development/agentic-change-review.md).
The coordinator verifies the base, preserves unrelated work and owns
acceptance. Have a fresh `change_reviewer` examine the plan before changes
to privacy checks or coverage. Use `code_worker` for logic and tooling and
`presentation_worker` for visible changes as needed, with one writer per
checkout. For each affected behavior, use the same `regression_controller`
before edits and on the stable patch. Give independent reviewers the exact
diff, original inputs, results and gaps.

## Stage 1 — Retire confirmed leftovers

1. **Evidence policy.** In [the guard](../../../scripts/check-evidence.mjs)
   remove the four obsolete path exemptions and the special case for the
   historical synthetic sentence. Align [the ignore rules](../../../.gitignore)
   and [existing tests](../../../scripts/check-evidence.test.mjs). Under
   `docs/plans/evidence/` retain Markdown reports only. In a disposable test
   repository, verify that forcing a former exception into the index fails,
   that the old sentence is detected and that cleaning the working copy
   cannot conceal a staged violation. Preserve redacted diagnostics and
   unrelated fixtures. Reuse existing cases where they cover the same risk.
2. **Retired TTS evaluators.** In [the adapter manifest](https://github.com/mmjosedaniel/voxleaf/blob/f5a5d63a08a15d62c205eb81f131c5a5a73c29e7/services/tts/benchmarks/adapters/manifest.py)
   remove only the unused `PROFILE_V3_` constants ending in `LOCK_SHA256`,
   `SCREEN_RESULT_SHA256`, `INSTRUCTION_SHA256` and `GENERATION_SHA256`.
   Keep the profile and configuration identities. Remove `validate_v8_raw_result`
   and `validate_v12_raw_result` from the [v8](https://github.com/mmjosedaniel/voxleaf/blob/f5a5d63a08a15d62c205eb81f131c5a5a73c29e7/services/tts/benchmarks/v8_authority.py)
   and [v12](https://github.com/mmjosedaniel/voxleaf/blob/f5a5d63a08a15d62c205eb81f131c5a5a73c29e7/services/tts/benchmarks/v12_authority.py) modules and
   simplify branches reachable only from those entry points. Preserve frozen
   schema loading, summary validation, privacy checks, exact archived bytes,
   Git ancestry checks for new evidence and v12 Qwen quality validation.
3. **Packaging and preflight.** Remove the unused `write_package_evidence`
   from [release_core.py](../../../services/tts/src/voxleaf_tts/release_core.py).
   Keep `build_package`, `package_evidence`, atomic promotion and recovery.
   Remove the unused `WindowsFirewallNetworkProbe.rule_name` declaration in
   [preflight.py](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/benchmarks/preflight.py). Preserve the
   effective probe and its behavior on errors. Leave host settings untouched.
4. **Disabled wait.** Retire `AdaptiveBoundaryWaitCoordinator`, its exclusive
   types and error code in [adaptive-preparation.ts](../../../apps/desktop/src/tts/adaptive-preparation.ts)
   and just the two tests dedicated to that coordinator. Preserve the zero
   default, estimator and [actual transition pauses](../../architecture/decisions/ADR-0021-boundary-aware-audio-transitions.md).
   The player still drives `intentionalBoundaryWait`, the `intentional-wait`
   UI state and elapsed time metrics. Preserve Pause, Resume, Stop and
   cancellation during a transition. Remove the unused type
   `NarrationPlaybackBoundaryV3` without weakening runtime boundary checks.
5. **Metadata.** Set the [HTML title](../../../apps/desktop/index.html) to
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
[reader synchronization](../../../apps/desktop/src/reader/synchronization-authority.ts).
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
The earlier sample attributed 23,191 bytes to these structures in a
1,137,967-byte entry chunk. See the measured change in the execution record.

### Reader geometry

The original [controller](../../../apps/desktop/src/reader/segment-highlight-controller.ts)
used a fixed 24 px inset in both `refresh` and `#scheduleFollowSettlement`.
Only the isolated decision helper capped that inset on short viewports.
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

Follow the [focused checks](../../development/testing.md) and
[baseline guidance](../../development/agentic-refactoring.md#preserve-behavior).
Run commands from the repository root. Build workspace packages when
needed. Use `pnpm.cmd --filter @voxleaf/desktop exec vitest run` with the
relevant file paths relative to `apps/desktop`, and
`pnpm.cmd --filter @voxleaf/desktop typecheck`. Reuse matching results.
If a comparison fails, isolate the cause and revert only the affected
task-owned change if necessary. Keep unrelated checks and findings separate.

Preserve [frozen identities](../../architecture/decisions/ADR-0080-standalone-source-provenance.md),
including the packaged `adapters/fake.py` and `set_next_outcome`, all
historical inputs, manifests, locks, generated contracts and evidence.
Leave both normalization profiles, the reader frame schedulers, CI routing,
dependencies and ignored Python caches alone. Do not run model evaluations,
acquire voice packages or change release artifacts for this cleanup.

Have a fresh `change_reviewer` review each stable patch and a
`final_reviewer` check the affected journeys together. Accept a stage only
when the relevant checks and reviews support it. Report missing evidence
as a gap. Record the exact inputs, checks, verdicts, retained
candidates, test removals and remaining limits [once](../../development/evidence-retention.md).

| Stage | Status | Evidence and gaps |
| --- | --- | --- |
| 1. Residual code | Accepted | Focused checks passed and patch approved |
| 2. Playback and reader | Accepted | Corrected patch and integrated review approved |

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

### Stage 2

The regression controller traced rate selection, playback, manual
inspection and follow settlement on the accepted Stage 1 baseline
(`stage1.patch`, SHA-256
`b4d050fbda5c1bf89e8bcd253536110f45cd1c313867812f52c3be82fc8f46a8`).
Moved the six supported rates, validation, arithmetic and activation into
[narration-playback-rate.ts](../../../apps/desktop/src/tts/narration-playback-rate.ts).
V1 shares the duration formulas. Removed two V2 forwarding functions with
no remaining callers. Kept all three historical comparisons at their
original paths. The V3 comparison still copies the frozen V2 rates so
later runtime edits cannot alter its history. Isolated the
[transition table](https://github.com/mmjosedaniel/voxleaf/blob/f5a5d63a08a15d62c205eb81f131c5a5a73c29e7/apps/desktop/src/reader/synchronization-transitions.ts)
for the authority tests.

Compared the four frozen objects with the baseline by deep equality and
SHA-256 of their JSON values. All matched. Tracing runtime imports and
re-exports from `main.tsx`, including the worklet, found none of the four
in the candidate. The three freeze labels, comparison identifiers and
transition row markers disappeared from the emitted JavaScript.

| Vite 8.3.4 production build | Stage 1 bytes | Stage 2 bytes |
| --- | ---: | ---: |
| Entry | 1,137,967 | 1,112,315 |
| Audio worklet | 4,082 | 4,082 |
| All JavaScript | 1,142,049 | 1,116,397 |

The corrected build saved **25,652 bytes (2.25%)** after minification,
before compression. No other JS chunks were emitted. Package manifests,
lockfile, Vite configuration, HTML and shared and EPUB package entry points
matched. The worklet was byte-identical. The native rebuild reproduced
both candidate chunks. The existing Vite size warning remains.

Both follow paths now measure the [same comfort region](../../architecture/synchronization-authority-v1.md#highlighting-and-following).
Five new controller cases failed before the fix. The 15–23 px range
scrolled by −9 px in a 40 px viewport. Both exact edges moved too.
An outside range scrolled by 6 instead of 10.5 px. At 49 px, the first
placement was correct but reflow to 30 px moved by −22 instead of −12.5 px.
The identical cases now pass through settlement and segment completion.
The controller covers the keep-visible cases. The isolated geometry test
became two focused checks for offsets, visibility and malformed input.
All event and rate assertions remain.

The first Stage 2 patch (`review2.patch`, SHA-256
`c25da7afccc869a5cf8decef07510b76eeefdc1eb714ed0ceeadcedc6fe9a930`)
passed 74 cases across seven files and produced 1,116,399 JS bytes.
Regression and independent review found a pending correction could survive
a refresh of the same segment (REQUEST_CHANGES). A new test reproduced
one pending callback and two start settlements when 30–38 px moved to
15–23 px before the scheduled frame. Settlement now cancels the previous
callback before notifying the reader. The same test passed through a
single start, a single sampling resume and the correct segment end.
Kept the frame schedulers unchanged. Reran the controller and V3 tests
(33 passed), reusing the 42 unaffected cases in the other five files.

| Focused check | Stage 1 | Stage 2 |
| --- | --- | --- |
| Vitest on playback authorities V1–V3, V3 results, preference, synchronization and highlight controller | 68 passed | 75 passed including reuse |
| Deferred rate in PCM plus three applicable Stage 1 transition cases | 1 passed and 3 reused | 4 passed |
| RCF-17 in Playwright Chromium | Passed | Passed |
| RCF-17 on Windows WebView2 158.0.4370.61 | Passed | Passed |

Repeated typecheck, focused ESLint and Prettier, both host checks,
the build comparison, the import trace and the historical value comparison
after correction. All passed. The Windows check used
`pnpm.cmd --filter @voxleaf/desktop tauri build --no-bundle`
and a local Playwright probe (`native-rcf.cjs`) with isolated WebView2
profiles, the RCF-17 fixture, synthetic IPC and controlled playback.
Two setup attempts located the profile's nested port file and exposed a
pause before the first highlight. The matched runs waited for that
highlight before pausing. They kept the inspected paragraph across a
typography change, resumed at the audible passage with one start and no
cancellation, and returned to Play after Stop. Test profiles were removed.

The reading area measured 64 CSS pixels at 700 × 500 and at 320 × 480
after Stop. The 40 px case remains synthetic. These checks establish
reader behavior with simulated narration. They do not assess physical
listening, model inference, installers or the immediate pause race.
No model, voice package, host firewall rule, frozen artifact, dependency
or CI configuration changed.

### Acceptance and handoff

The same regression controller confirmed the correction. A fresh patch
reviewer returned APPROVE for the corrected Stage 2 diff (`review2b.patch`,
SHA-256 `630c95d1a50ce3efd73b4e686631ddd3615ac4cb32221172aab8ba329cc5dc4c`).
The independent integrated reviewer returned APPROVE for both stages.
The coordinator verified all 36 paths, including both new files and the
deletion, before and after review. Only this acceptance record and status
changed afterward.

Local handoff files are in ignored `tmp/evidence/exp-0001/`. Use
`stage1.patch` on the execution base and `stage2.patch` on Stage 1.
Both passed `git apply --check` on copies of their respective inputs.
The patches overlap only in this plan and the V3 authority module.
The local `check-inputs.json` identifies the focused commands and logs.
