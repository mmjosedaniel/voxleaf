# EXP-0026 — Stabilize reader navigation, narration and position saving

**Planned.** Based on [main at f3c7e41](https://github.com/mmjosedaniel/voxleaf/commit/f3c7e41887d1fdd443d1e54753e0fb4779726e1f).
Implementation branch `codex/exp-0026-reader-narration-stability`.

Readers must be able to cancel a pending restart, play from an available
passage and know when their position could not be saved. The review found
possible failure paths through static inspection. Reproduce each before
changing behavior. Leave the performance work in [EXP-0027](EXP-0027-piper-and-reader-efficiency.md).

## Working agreements

Read [AGENTS.md](../../AGENTS.md), the [plan rules](../../.agents/PLANS.md),
[review workflow](../development/agentic-change-review.md) and
[reading terminology](../product/glossary.md#reading-and-position).
The coordinator owns integration. Use one writer at a time and keep
[Git operations](../development/git-workflow.md) separately authorized.
Preserve local processing, current data formats, audio limits and Piper
admission rules. Use synthetic EPUBs and disposable storage. Keep book
content, private paths, audio and raw storage errors out of evidence.

## 1. Establish the baseline and reproduce the risks

- [ ] Confirm the branch, HEAD, working tree, index and affected callers.
  Get independent plan review for the persistence and cancellation risks.
  Use the same `regression_controller` before edits and on the stable patch
  to compare ownership, stale results and the next user action.
- [ ] Trace three journeys through [App](../../apps/desktop/src/App.tsx).
  Delay an active passage change, hold or fail automatic text direction,
  and fail a position write after an earlier save. Record the expected and
  observed outcomes separately. Use controlled events instead of sleeps.
  If a hypothesis is disproved, record the evidence and skip that change.
  Leave an unresolved risk open if the required evidence is unavailable.

## 2. Keep Stop available during a pending restart

- [ ] Follow [playback controls](../../apps/desktop/src/tts/controls/ProductNarrationControls.tsx)
  through the [narration coordinator](../../apps/desktop/src/tts/product-narration-coordinator.ts).
  Derive cancellation from the current restart intent even when the
  previous player has retired. Keep idle placement, paused navigation,
  Cancel start and recovery distinct. Preserve the [reentrant Stop fix](completed/EXP-0021-narration-coordinator.md#follow-up-on-reentrant-stop).
- [ ] Extend the stopped case in [PN-02](../../apps/desktop/src/tts/product-narration-coordinator.test.ts)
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

- [ ] Connect the existing [direction resolver](../../apps/desktop/src/reader/semantic-auto-direction.ts)
  and [document renderer](../../apps/desktop/src/reader/SemanticDocument.tsx)
  to [reader placement](../../apps/desktop/src/reader/ReaderPublication.tsx).
  Distinguish pending, ready and failed work for the current document.
  A mounted article or a successful capacity check alone cannot prove
  that the requested block is present.
- [ ] Apply the [placement rules](../architecture/decisions/ADR-0070-explicit-placement-and-recovery-boundaries.md#placement-and-playback)
  to initial opening, late narrator attachment and navigation. Gate fresh
  starts and automatic restarts until the target is usable. Preserve
  progressive rendering as soon as that target is available. Use a delayed
  `dir="auto"` fixture to show that Play waits and then starts at the
  correct locator while later blocks may still be rendering.

## 4. Settle failed and superseded placements

- [ ] Propagate failure to [initial restoration](../../apps/desktop/src/app-reader-restoration.ts)
  and explicit navigation. Finish the matching request once, clear busy
  state, release suspended tracking and explain the unavailable section.
  Preserve [request ownership and fallback rules](../architecture/decisions/ADR-0073-passage-continuity-and-placement-outcomes.md).
  Keep older results from releasing a newer request or restarting speech.
- [ ] With the same fixture, fail the direction probe while restoring a
  saved target and check recovery by navigating to a readable chapter.
  Cover a late result after replacement or cancellation at the affected
  boundary. Unavailable placement must never overwrite valid progress.
  Preserve passive scrolling, explicit Resume and the existing distinction
  between a measured fallback and an exact narration passage.

## 5. Report position write failures without blocking reading

- [ ] Inspect [write outcomes](../../apps/desktop/src/persistence/reader-position-repository.ts),
  the [save coordinator](../../apps/desktop/src/persistence/reader-position-save-coordinator.ts)
  and [status presentation](../../apps/desktop/src/AppPresentation.tsx).
  Surface a concise, accessible notice for unsuccessful writes and thrown
  errors. Scope it to the current opening of the book. Clear it after a
  successful position write for that opening. Keep appearance and initial
  restore notices independent.
- [ ] Preserve [bounded saves](../architecture/decisions/ADR-0011-bounded-web-storage-reader-state.md#make-save-scheduling-bounded-and-coordinator-owned)
  and [heard checkpoints](../../apps/desktop/src/persistence/narration-position-save-bridge.ts).
  Keep the last valid save, version protection, coalescing and final flush.
  Reading, narration and close must remain usable. Exercise a failed write,
  a successful successor and a stale completion after reopening. Avoid
  polling, automatic retry loops and repeated announcements.

## 6. Verify the combined result and close

- [ ] Use only [essential checks](../development/testing.md). Extend existing
  coverage in PN-02, [reader placement](../../apps/desktop/src/reader/ReaderPublication.test.tsx),
  [Auto rendering](../../apps/desktop/src/reader/SemanticDocument.test.tsx)
  and [save handling](../../apps/desktop/src/persistence/reader-position-save-coordinator.test.ts)
  where needed. Filter Vitest by file and case as in stage 2.
  Check changed types with `pnpm.cmd --filter @voxleaf/desktop typecheck`.
  Reuse matching results and exercise the affected rendered journey in
  the browser and relevant WebView2 integration. Distinguish simulated
  timing from host evidence. Skip unrelated suites and installer builds.
- [ ] Reconcile the [controls guide](../product/reader-settings-and-playback-controls.md)
  and [Windows guide](../user/windows-release.md) with verified behavior.
  Check links and the final diff. Obtain independent patch and integrated
  reviews. Resolve findings and repeat only affected checks and reviews.
- [ ] Record the baseline, reproductions, changes, checks, review verdicts
  and remaining limitations here. After acceptance move this plan to
  `completed/`, fix links in both plans and record the PR and commit once
  merged. Leave EXP-0027 pending.

## Execution record

Pending. No implementation or validation results have been recorded.
