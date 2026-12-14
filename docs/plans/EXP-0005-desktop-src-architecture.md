# ExecPlan EXP-0005 — Simplify reader and narration responsibilities

**Proposed on 2026-12-13. All four stages pending.** The planning branch
`codex/exp-0005-desktop-src-architecture` starts at `2884f9c` on `main`
after [EXP-0004](completed/EXP-0004-narration-corrections.md).
Confirm the actual execution baseline before editing.

## Outcome and prerequisites

Make ownership of Settings changes, book replacement, reader placement and
narration easier to follow. Keep one decision maker for each operation and
remove the navigation module's type dependency on the narration coordinator.
Preserve observable behavior from opening a book through playback,
navigation, recovery and reopening at the saved position.

Preserve the [EXP-0004 baseline](completed/EXP-0004-narration-corrections.md#refactoring-baseline)
for language changes, protected preferences, recovery, device checks and
landmarks. Use the merged `App.test.tsx` case for pagehide position repair.
This frontend work can proceed independently of [EXP-0006](EXP-0006-native-runtime-simplification.md).

[EXP-0008](EXP-0008-cancellable-profile-preflight.md) owns the remaining
N01 repair. Preserve the configuration checks in `checkAvailability` and
the `start-service` action, the `startPreflight` handling in Stop and the
handoff to the typed client. Keep their timing and ownership unchanged.
If a proposed extraction crosses this boundary, defer that extraction,
document why and continue with the independent work in the same stage.

Keep the existing feature folders, storage formats, worklet URL, public
commands, dependencies, CI routes and historical verification modules.
Leave Rust changes and functional fixes out of this refactor. Preserve the
[reader and playback contract](../product/reader-settings-and-playback-controls.md),
[glossary](../product/glossary.md), [complete-tail rule](../architecture/decisions/ADR-0004-start-after-audio-lead.md#decision)
and [frozen inputs](../architecture/decisions/ADR-0080-standalone-source-provenance.md).
Prefer deleting duplicate decisions and reusing existing owners. Skip a
move if it only relocates code or introduces a layer of forwarding.

## Execution and review

Follow [AGENTS.md](../../AGENTS.md), [planning](../../.agents/PLANS.md),
[safe refactoring](../development/agentic-refactoring.md) and
[change review](../development/agentic-change-review.md). The coordinator
reads the plan, checks revision, local changes and consumers, preserves a
recoverable baseline and obtains a fresh `change_reviewer` readiness review.
Recheck inputs on resumption. Track each stage's diff including new paths
and deletions. Keep one writer per worktree. Use `code_worker` for state,
types and persistence and `presentation_worker` for React presentation,
focus and interactions. Hand off stable changes between writers.

Use the same `regression_controller` before edits and on each stable stage,
including corrections. Compare each trigger, owner, failure and next action.
Get a fresh `change_reviewer` verdict on each patch and a fresh
`final_reviewer` verdict on the combined journeys. The coordinator checks
the evidence and decides acceptance. [Git operations](../development/git-workflow.md)
require separate authorization.

## Stage 1 — Clarify App lifetime and Settings ownership

Map [App](../../apps/desktop/src/App.tsx) effects to application, book and
narrator lifetimes. Keep composition, book replacement and the close barrier
in App. Move cohesive preference synchronization and pending Settings decisions
to [preference effects](../../apps/desktop/src/settings/app-preference-effects.ts)
and [Settings actions](../../apps/desktop/src/settings/narration-settings-actions.ts)
where the owner and invalidation checks stay clear. Preserve EXP-0003's
stable preference references and the protection established in EXP-0004.

Compare the position-save and application cleanup tokens with the
[StrictMode cleanup hook](../../apps/desktop/src/strict-mode-resource-cleanup.ts).
Reuse only equivalent behavior. Preserve immediate invalidation, closing
the previous saver, starting its replacement, flushing audible progress and
deferring a final close across a development effect replay.

**Accept when** simulated remount, real unmount, delayed hydration, pending
reset, failed close and replacement leave the correct owner active. No
stale completion updates the next book. A valid Settings change takes effect
once, keyboard focus returns, and reopening restores the correct position.
Equivalent startup preference notifications cause no extra App renders
through the preference binding.

## Stage 2 — Give placement contracts a single owner

Trace `ReaderPlacementRequest` and `ReaderNavigationSettlement` in
[reader navigation](../../apps/desktop/src/reader/reader-navigation.ts)
and `ProductNarrationNavigationRequest` in the
[narration coordinator](../../apps/desktop/src/tts/product-narration-coordinator.ts).
Define the minimal placement request and result types alongside navigation.
Have narration consume those types. Check type-only imports, inline imports,
injected readers, tests and fallback callbacks. Keep narration-specific
policy and playback intent with the coordinator.

**Accept when** the reader-navigation and narration-coordinator type cycle
is gone without a new runtime cycle. Preserve request object identity,
publication identity and distinct placement and narration revisions. Check
exact, approximate, rejected, superseded and unavailable outcomes, including
a chapter too large to render. A request settles at most once. A late result
after Stop or replacement cannot resume the earlier narration or save a
stale location. Verify the next valid navigation still works.

## Stage 3 — Separate reader placement from passive observation

Trace [ReaderPublication](../../apps/desktop/src/reader/ReaderPublication.tsx)
through [initial restoration](../../apps/desktop/src/app-reader-restoration.ts),
[visual tracking](../../apps/desktop/src/reader/active-visual-locator.ts),
[reflow](../../apps/desktop/src/reader/reader-reflow-restoration.ts) and
[position saving](../../apps/desktop/src/persistence/reader-position-save-coordinator.ts).
Keep rendering and DOM attachment together. Give placement completion,
supersession and restoration one clear path through the existing owners.

Compare the direct `updateVisibleLocator(locator, true)` call with App's
`onActiveLocatorChange` handler before consolidating them. A measured manual
observation can matter even when the locator is unchanged. Retain passive
saving, narrator recovery, the settlement callback fallback and suppression
of saves after rejected placement. Preserve full locator equality in
persistence and the narrator's distinct semantic comparison.

**Accept when** opening, delayed chapter placement, keyboard scrolling,
resizing, changing typography and following speech preserve the intended
viewport and audible checkpoint. Passive movement never seeks, restarts or
cancels speech. A pending jump takes precedence over reflow. Check paused
inspection followed by Resume, Stop followed by PageDown and Play, and
reopening after completion. Keep the two-frame highlight timing in WebView2.

## Stage 4 — Narrow ProductNarrationCoordinator

Trace remaining calculations in `#createSnapshot`, `#captureFinalMetrics`,
`#fail` and preparation. Reuse the existing owners for
[episode metrics](../../apps/desktop/src/tts/playback-episode-metrics.ts),
[recovery](../../apps/desktop/src/tts/operational-recovery.ts),
[preparation estimates](../../apps/desktop/src/tts/adaptive-preparation.ts),
[playback rate](../../apps/desktop/src/tts/narration-playback-rate.ts) and
[compatibility](../../apps/desktop/src/tts/hardware-profile-compatibility.ts)
only where a decision is still duplicated. Keep session identity, run tokens,
work invalidation, navigation intent, cancellation, shutdown and retry
ordering together. Preserve bounded queues and keep book text out of logs.

**Accept when** Quick start, Prepared targets and short final passages
retain their thresholds. Compare buffering, underruns, audible progress
and metrics across speed changes, pause and completion. Check Stop during
startup, navigation during synthesis, stale audio, voice changes, failure
before first audio and recovery after playback. Verify the next explicit
Play succeeds after cleanup and never reuses another session's audio.

## Checks and execution record

Use [focused checks](../development/testing.md) on original and final inputs.
Build packages on a fresh checkout. Select only affected cases with
`pnpm.cmd --filter @voxleaf/desktop exec vitest run`. Start with App,
Settings and position persistence for stage 1, reader and coordinator
placement for stages 2–3, and the coordinator and affected owner suites
for stage 4. Check desktop types, changed-file lint and formatting.
Verify that filters select live cases. Reuse matching results. Extend an
existing case only when essential behavior lacks coverage.

For integrated behavior select the affected [Chromium journeys](../../apps/desktop/tests/browser/reader-narration-bugfixes.smoke.spec.ts).
Useful cases include SAF-09 for stale selection, CCF-C12 for reset,
VF-0136 for keyboard movement, RCF-17 for paused reflow and RCF-16 for
completion. Group related corrections before repeating expensive checks.
Verify the stable integrated candidate and repeat earlier host checks
only when the affected behavior requires them.
Follow the [Windows prerequisites](../development/setup.md#native-smoke-prerequisites)
and run `pnpm.cmd build:packages` and `pnpm.cmd test:native-startup` for
the affected WebView2 paths. Record any gaps in real voice, assistive
technology or host coverage. A missing or failing baseline blocks the
affected comparison.

| Stage | Status | Evidence to record |
| --- | --- | --- |
| 1. App and Settings | Pending | Lifecycle, save ordering and replacement |
| 2. Placement contracts | Pending | Dependency map and stale results |
| 3. Reader | Pending | Passive movement, explicit jumps and reopen |
| 4. Narration | Pending | Playback, cancellation, metrics and recovery |
| Integrated acceptance | Pending | Matched journeys and reviewer verdicts |

Update this [record](../development/evidence-retention.md) with inputs,
decisions, checks, outcomes, limitations and verdicts. Repeat the
[EXP-0003 comparison](completed/EXP-0003-desktop-src.md#combined-change)
on the actual base and final candidate. Report production and test lines
added and removed, abstractions introduced or retired, cases consolidated
or added and dependency cycles by kind. Explain which decisions became
easier to change and what remains coupled. Keep performance claims tied
to matched measurements.
