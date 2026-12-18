# ExecPlan EXP-0030 — Start Piper automatically and keep a rolling audio reserve

**Planned.** Branch `codex/exp-0030-automatic-piper-buffering` starts at
[`6c7e31d`](https://github.com/mmjosedaniel/voxleaf/commit/6c7e31dc792dbf24bd251a8c52e2c9c1441a3e67)
after [EXP-0029](completed/EXP-0029-simplify-reader-settings.md).

## Outcome and scope

Readers press Play without choosing how much audio to prepare. Start sooner,
limit work discarded on navigation and keep continuous speech on both local
Piper voices. Reuse the bounded FIFO, segmenter, player and scheduler. Keep
voice eligibility, the service protocol, packaging and dependencies unchanged.
Historical synthesis speeds motivate the change. Verify the result on desktop.

Follow the [project workflow](../../AGENTS.md) and [review guide](../development/agentic-change-review.md).
Before edits, confirm the checkout, trace Play through output and reset through
the next Play, and obtain a fresh plan review. Use the same `regression_controller`
before edits and on the stable patch. Agree on the scheduler snapshot and
settings interfaces. Hand off between `code_worker` for logic and
`presentation_worker` for UI with one writer at a time. The coordinator owns
integration, documentation, evidence and acceptance.

## Seven stages

### 1. Record the product decision

- [ ] Add ADR-0089 to the [decision index](../architecture/decisions/README.md).
  Identify the startup and refill rules it supersedes in
  [ADR-0004](../architecture/decisions/ADR-0004-start-after-audio-lead.md)
  and [ADR-0015](../architecture/decisions/ADR-0015-bounded-adaptive-qwen-demo-buffering.md).
  Retain the [complete-tail rule](../architecture/decisions/ADR-0004-start-after-audio-lead.md#decision)
  and [capacity escape](../architecture/decisions/ADR-0057-reader-acquisition-correctness.md#capacity-escape).
  Distinguish the new Piper policy from the [frozen demo](../architecture/adaptive-buffer-authority-v1.md).
  Align the startup invariant in `AGENTS.md` without changing workflow rules.

### 2. Separate startup, background generation and recovery

- [ ] In `apps/desktop/src/tts/`, update `adaptive-buffer-authority.ts`,
  `adaptive-buffer-scheduler.ts` and `adaptive-preparation.ts` together.
  The current `refillResumeMs` serves both production and recovery. Give
  each decision an explicit target and keep estimates consistent with it.
  Measure contiguous, unplayed audio for the active generation in
  [effective listening time](../product/glossary.md#speech-and-audio).

| Event | Automatic policy |
| --- | --- |
| Play or a fresh start | Start as soon as at least 3 s are playable. Add no timer. Continue filling while playing. |
| Remaining lead below 15 s | Request the next whole unit when eligible. Reassess after each result and as audio plays. Stop requesting at or above 15 s or when text is exhausted. |
| Lead crosses down to 2 s or less | Warn only if more audio is needed. Keep playing without adding a delay. |
| Actual underrun | Resume automatically at 3 s. Keep voluntary Pause and Resume independent of this gate. |
| Complete shorter remainder | Satisfy the startup or recovery gate even below 3 s. Finish after the last unit. An empty pending queue alone cannot establish completion. |

- [ ] At 1×, a 20 s unit needs another request just after 5 s of playback
  if more text exists. Allow the next complete unit to exceed the soft
  target. Never split or pad speech to hit it. Keep at most one synthesis in flight,
  existing frame, byte and count limits, bounded work during Pause and
  exactly-once release on consumption or invalidation. Preserve speed
  changes, semantic pauses, highlighting and heard-position persistence.
  Invalidate stale work before cancellation on Stop, Cancel start, seek,
  chapter, voice, book or session change.

### 3. Retire the startup preference end to end

- [ ] Trace `AdaptiveBufferStartMode` through the coordinator, `App.tsx`,
  settings effects, fallback paths and `narration-settings-actions.ts`.
  Remove mode branches, targets by minute, selection state and the dedicated
  preference repository. Ignore the legacy `voxleaf.narration.start-preference`
  key without reading, overwriting or deleting it. Preserve shared storage.
- [ ] Remove the obsolete reset step and its success and recovery conditions.
  Keep confirmation, safe stop, pending protection, partial failure handling
  and voice recheck. Reset restores English narration and 1× speed. Preserve
  unrelated preferences, protected values, positions and recovery limits.

### 4. Simplify Settings and the player

- [ ] Remove `NarrationStartPreferenceControls`, its duration selector,
  startup labels in the player and obsolete reset copy in English and Spanish.
  Keep voice, speed, diagnostics, meaningful preparation and buffering feedback,
  Cancel start until confirmed output, Stop and actionable errors. Check
  keyboard focus, compact layouts and the reading-only browser preview.

### 5. Remove obsolete code and checks

- [ ] Check consumers before removing unused styles, translations, fixtures,
  helpers and mode-only tests. Adapt shared assertions, browser journeys and
  `apps/desktop/scripts/native-smoke/tts-scenarios.mjs` where they rely on
  retired selectors or timing. Preserve independent coverage of cancellation,
  cleanup, reset and the next Play. Keep frozen benchmarks and provenance intact.

### 6. Align current guidance and diagrams

- [ ] Reconcile the [MVP](../product/mvp.md), glossary, [performance budget](../architecture/performance-budget.md),
  [reader controls](../product/reader-settings-and-playback-controls.md),
  Windows guide, walkthroughs, troubleshooting and affected diagrams or images.
  Explain ready audio separately from elapsed startup time. Check active
  references and links. Preserve completed plans and historical measurements.

### 7. Verify the change and show the result

- [ ] Use only [essential checks](../development/testing.md). Reuse existing
  cases and matching evidence. Select affected tests by file and case.
  Avoid full suites, installer builds and benchmark campaigns.

| Evidence | Outcomes to verify |
| --- | --- |
| Focused scheduler and coordinator cases | Verify the boundaries above, a whole-unit overshoot, a short ending, recovery after a forced empty queue, release and rejection of stale results followed by successful Play. |
| Focused settings or browser cases | A saved Prepared choice cannot delay Play. Startup choices and mode labels are gone. Cancelling reset preserves playback. Confirmed reset and partial failure keep the remaining preferences accurate. |
| One isolated [Windows walkthrough](../development/setup.md#daily-launch) | Use a [synthetic EPUB](../portfolio/try-voxleaf.md#generate-only-the-sample-epub) with Joe and Davefx at 1×. Capture cold and warm starts, several refills over at least one continuous minute, Pause and Resume, a navigation or Stop and the next Play. Record command-to-output time, initial lead, underruns and involuntary buffering against the 5 s per minute allowance. Separate measured output from listening or simulation. |

- [ ] End the execution reply with embedded screenshots of Windows Settings
  without the selector, reset confirmation and the player during narration.
  Include a narrow view and cover both interface languages across the set.
  Label host, state and size. Keep evidence local under `tmp/evidence/EXP-0030/`.
  Exclude personal paths, private books, audio and unrelated windows.
- [ ] Obtain independent patch and integrated reviews. Record results,
  limitations and verdicts below. Fix findings and recheck only affected
  paths. Keep blocked work open. After acceptance, follow the
  [plan lifecycle](../../.agents/PLANS.md) and repair links after moving.
  [Git operations](../development/git-workflow.md) require separate authorization.

## Execution record

Pending implementation, verification and acceptance.
