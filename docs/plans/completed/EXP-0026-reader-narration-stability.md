# EXP-0026 — Stabilize reader navigation, narration and position saving

**Completed locally on 2026-12-16.** Based on [main at f3c7e41](https://github.com/mmjosedaniel/voxleaf/commit/f3c7e41887d1fdd443d1e54753e0fb4779726e1f).
Implementation branch `codex/exp-0026-reader-narration-stability`.

Readers must be able to cancel a pending restart, play from an available
passage and know when their position could not be saved. The review found
possible failure paths through static inspection. Reproduce each before
changing behavior. Leave the performance work in [EXP-0027](EXP-0027-piper-and-reader-efficiency.md).

## Working agreements

Read [AGENTS.md](../../../AGENTS.md), the [plan rules](../../../.agents/PLANS.md),
[review workflow](../../development/agentic-change-review.md) and
[reading terminology](../../product/glossary.md#reading-and-position).
The coordinator owns integration. Use one writer at a time and keep
[Git operations](../../development/git-workflow.md) separately authorized.
Preserve local processing, current data formats, audio limits and Piper
admission rules. Use synthetic EPUBs and disposable storage. Keep book
content, private paths, audio and raw storage errors out of evidence.

## 1. Establish the baseline and reproduce the risks

- [x] Confirm the branch, HEAD, working tree, index and affected callers.
  Get independent plan review for the persistence and cancellation risks.
  Use the same `regression_controller` before edits and on the stable patch
  to compare ownership, stale results and the next user action.
- [x] Trace three journeys through [App](../../../apps/desktop/src/App.tsx).
  Delay an active passage change, hold or fail automatic text direction,
  and fail a position write after an earlier save. Record the expected and
  observed outcomes separately. Use controlled events instead of sleeps.
  If a hypothesis is disproved, record the evidence and skip that change.
  Leave an unresolved risk open if the required evidence is unavailable.

## 2. Keep Stop available during a pending restart

- [x] Follow [playback controls](../../../apps/desktop/src/tts/controls/ProductNarrationControls.tsx)
  through the [narration coordinator](../../../apps/desktop/src/tts/product-narration-coordinator.ts).
  Derive cancellation from the current restart intent even when the
  previous player has retired. Keep idle placement, paused navigation,
  Cancel start and recovery distinct. Preserve the [reentrant Stop fix](EXP-0021-narration-coordinator.md#follow-up-on-reentrant-stop).
- [x] Extend the stopped case in [PN-02](../../../apps/desktop/src/tts/product-narration-coordinator.test.ts)
  to use the rendered Next and Stop buttons. Hold placement until Stop is
  clicked, then deliver the late result. Verify no automatic preparation,
  audio restart or change to the heard checkpoint. The next explicit Play
  must use the valid visible passage. Check shared handling for Previous
  and chapter changes without duplicating the whole case.

Run this selection from the repository root. Confirm it selects the intended
case. The original case calls the coordinator directly, so use the button
interaction to establish the defect on the original product code.

```powershell
pnpm.cmd --filter @voxleaf/desktop exec vitest run src/tts/product-narration-coordinator.test.ts -t 'PN-02 .*\(stopped, paused: false\)'
```

## 3. Wait for the requested reading passage

- [x] Connect the existing [direction resolver](../../../apps/desktop/src/reader/semantic-auto-direction.ts)
  and [document renderer](../../../apps/desktop/src/reader/SemanticDocument.tsx)
  to [reader placement](../../../apps/desktop/src/reader/ReaderPublication.tsx).
  Distinguish pending, ready and failed work for the current document.
  A mounted article or a successful capacity check alone cannot prove
  that the requested block is present.
- [x] Apply the [placement rules](../../architecture/decisions/ADR-0070-explicit-placement-and-recovery-boundaries.md#placement-and-playback)
  to initial opening, late narrator attachment and navigation. Gate fresh
  starts and automatic restarts until the target is usable. Preserve
  progressive rendering as soon as that target is available. Use a delayed
  `dir="auto"` fixture to show that Play waits and then starts at the
  correct locator while later blocks may still be rendering.

## 4. Settle failed and superseded placements

- [x] Propagate failure to [initial restoration](../../../apps/desktop/src/app-reader-restoration.ts)
  and explicit navigation. Finish the matching request once, clear busy
  state, release suspended tracking and explain the unavailable section.
  Preserve [request ownership and fallback rules](../../architecture/decisions/ADR-0073-passage-continuity-and-placement-outcomes.md).
  Keep older results from releasing a newer request or restarting speech.
- [x] With the same fixture, fail the direction probe while restoring a
  saved target and check recovery by navigating to a readable chapter.
  Cover a late result after replacement or cancellation at the affected
  boundary. Unavailable placement must never overwrite valid progress.
  Preserve passive scrolling, explicit Resume and the existing distinction
  between a measured fallback and an exact narration passage.

## 5. Report position write failures without blocking reading

- [x] Inspect [write outcomes](../../../apps/desktop/src/persistence/reader-position-repository.ts),
  the [save coordinator](../../../apps/desktop/src/persistence/reader-position-save-coordinator.ts)
  and [status presentation](../../../apps/desktop/src/AppPresentation.tsx).
  Surface a concise, accessible notice for unsuccessful writes and thrown
  errors. Scope it to the current opening of the book. Clear it after a
  successful position write for that opening. Keep appearance and initial
  restore notices independent.
- [x] Preserve [bounded saves](../../architecture/decisions/ADR-0011-bounded-web-storage-reader-state.md#make-save-scheduling-bounded-and-coordinator-owned)
  and [heard checkpoints](../../../apps/desktop/src/persistence/narration-position-save-bridge.ts).
  Keep the last valid save, version protection, coalescing and final flush.
  Reading, narration and close must remain usable. Exercise a failed write,
  a successful successor and a stale completion after reopening. Avoid
  polling, automatic retry loops and repeated announcements.

## 6. Verify the combined result and close

- [x] Use only [essential checks](../../development/testing.md). Extend existing
  coverage in PN-02, [reader placement](../../../apps/desktop/src/reader/ReaderPublication.test.tsx),
  [Auto rendering](../../../apps/desktop/src/reader/SemanticDocument.test.tsx)
  and [save handling](../../../apps/desktop/src/persistence/reader-position-save-coordinator.test.ts)
  where needed. Filter Vitest by file and case as in stage 2.
  Check changed types with `pnpm.cmd --filter @voxleaf/desktop typecheck`.
  Reuse matching results and exercise the affected rendered journey in
  the browser and relevant WebView2 integration. Distinguish simulated
  timing from host evidence. Skip unrelated suites and installer builds.
- [x] Reconcile the [controls guide](../../product/reader-settings-and-playback-controls.md)
  and [Windows guide](../../user/windows-release.md) with verified behavior.
  Check links and the final diff. Obtain independent patch and integrated
  reviews. Resolve findings and repeat only affected checks and reviews.
- [x] Record the baseline, reproductions, changes, checks, review verdicts
  and remaining limitations here. After acceptance move this plan to
  `completed/`, fix links in both plans and record the PR and commit once
  merged. Leave EXP-0027 for separate execution.

## Execution record

### Base and reproduction

The clean checkout on `codex/exp-0026-reader-narration-stability` at
`09cb5599534149ecc936679714b7e2d65e077c24` added only the two plans to
`f3c7e41`. Independent plan review approved the scope. The regression
controller traced the original state owners and their next actions before
the first edit. Test-only changes reproduced all three risks on the
original product in four controlled cases.

| Expected behavior | Original observation | Change |
| --- | --- | --- |
| Stop can cancel Next until the destination is placed. | The real Next button retired the player and removed Stop while restart was still pending. | The coordinator exposes the pending restart. Stop remains available. A late placement can supply the next explicit Play without restarting or replacing heard progress. |
| A newly attached narrator waits for an available target. | With Auto frames held, the reader skipped the placement barrier. | The requested block releases the wait even while later blocks are loading. |
| Failed Auto restoration finishes and preserves valid progress. | The failure message appeared but the restoration callback never ran. | Report unavailable placement once for the current request. A replacement owns its own suspension and result. |
| A failed write after a successful save is visible. | The previous value survived but the reader gave no warning. | Report failed results and exceptions for the current opening only. A successful write clears the notice. The existing queue and final flush still own saving. |

### Focused verification

On Windows with Node 24.18.0 and Corepack pnpm 11.15.1, the following
Vitest selections passed on the implementation above. Run from the root
with `pnpm.cmd --filter @voxleaf/desktop exec vitest run`, the listed
files and `-t` with the filter. The first two cases and the two Auto cases
also supplied the original failures. The tests use synthetic content,
controlled callbacks and disposable storage.

| Files relative to `apps/desktop/` | Filter | Passed |
| --- | --- | ---: |
| `src/tts/product-narration-coordinator.test.ts` | `PN-02 .*\(stopped, paused: false\)` | 1 |
| `src/App.test.tsx` | `reports position write failures only` | 1 |
| `src/reader/ReaderPublication.test.tsx` | `Auto placement\|RCF-09\|VF-0142\|PN-03\|B04 never reports` | 7 |
| `src/tts/product-narration-coordinator.test.ts`, `src/tts/controls/ProductNarrationControls.test.tsx`, `src/reader/SemanticDocument.test.tsx`, `src/persistence/reader-position-save-coordinator.test.ts` | `honors synchronous Stop during Next\|a newer chapter supersede a delayed boundary\|PN-02 .*\((stopped-fallback, paused: true\|unavailable, paused: false)\)\|RAF-04 settled paused navigation\|CCF-C09 uses confirmed rendering\|FSF-CR1 resolves Auto\|R7-06 close includes\|serializes writes and retains\|flushes on close and rejects\|protects the latest heard checkpoint` | 12 |

- The first independent patch review requested a correction. The new
  assertion exposed a stale restart flag when a chapter replaced a delayed
  paragraph selected during Pause. The paused case failed before the fix.
  The coordinator now publishes a changed restart flag on replacement.
  The filter `a newer chapter supersede a delayed paragraph|honors synchronous Stop during Next`
  in `src/tts/product-narration-coordinator.test.ts` passed all four cases
  through Resume, continued playback, close or cancellation. One repeated
  the Stop case above, for 24 distinct Vitest cases overall.
- The chapter case checks restart eligibility both playing and paused.
  Previous and Next share `#requestBoundaryNavigation` and the same
  pending restart owner. Only Next was exercised with a held restart.
- `pnpm.cmd --filter @voxleaf/desktop typecheck` passed. The first run
  caught a browser helper parameter that was too narrow for Playwright.
  The App test also needed its existing deferred helper in shared scope.
  Both corrections were confined to tests.
- `pnpm.cmd --filter @voxleaf/desktop exec playwright test reader-narration-bugfixes.smoke.spec.ts --grep 'PN-02 .*\((stopped-playing|stopped-exact)\)'`
  passed both Chromium journeys with simulated speech. Play waited through
  held Auto frames with a ready voice. The next Play after Stop used the
  placed target in the playing and paused cases.
- `pnpm.cmd --filter @voxleaf/desktop exec tauri build --no-bundle` and
  `node apps/desktop/scripts/native-startup-smoke.mjs --exercise-nov23-reader`
  passed on the Windows host with tauri-driver 2.0.6, WebView2 and signed
  EdgeDriver 159.0.4402.55. This verified focus during delayed Auto rendering,
  trusted PageDown, forced-colors navigation and exact restoration after a
  boundary wheel gesture. Failure injection and narration timing were
  controlled checks. No native synthesis, installer, performance measurements
  or full suites were run.
- The browser and Windows runs preceded the replacement flag correction.
  Those journeys do not replace a pending paragraph restart with a paused
  chapter change. The focused coordinator tests exercise that branch.

### Review and disposition

Accepted locally on 2026-12-16. Independent plan review approved the
approach. The same regression controller compared the original and
corrected behavior and approved the result. The independent patch
reviewer approved the correction. The final reviewer approved the
integrated journeys and evidence. No findings remain open.

The reviewed source, tests and two guides retained the same identity
through final review. Targeted ESLint, Prettier, local links and
`git diff --check` passed. [PR #50](https://github.com/mmjosedaniel/voxleaf/pull/50) merged into
`main` as [a2991d8](https://github.com/mmjosedaniel/voxleaf/commit/a2991d8052323e5d35a29a3479f3dbe5b98a1d1c).
The performance follow-up is [EXP-0027](EXP-0027-piper-and-reader-efficiency.md).
