# ExecPlan EXP-0021 — Review and simplify ProductNarrationCoordinator

**Planned.** Begin with an independent assessment of the current code.
The `ffd7504` audit identified candidates for review. It did not establish
that splitting the coordinator would improve playback or maintainability.

## Outcome and scope

Make ownership of cleanup and passage navigation easier to verify.
Keep [ProductNarrationCoordinator](../../apps/desktop/src/tts/product-narration-coordinator.ts)
responsible for run identity, playback intent, cancellation, ordering and
publication of observable state. Preserve the public interface and the
behavior of the next action. Exclude feature changes, new dependencies,
native process changes, timing adjustments and broad file moves.

Read [AGENTS.md](../../AGENTS.md), the [glossary](../product/glossary.md),
[playback contract](../product/reader-settings-and-playback-controls.md#navigation-and-recovery)
and [safe refactoring guide](../development/agentic-refactoring.md).
Recheck the actual base after earlier plans, including any
[test support changes](completed/EXP-0020-essential-test-support.md). Reuse the
[preflight contract](completed/EXP-0008-cancellable-profile-preflight.md#reviewed-contract)
and check current callers. Preserve unrelated changes.

## 1. Decide what justifies an edit

Trace a Play through profile admission, preparation, scheduling, audio,
audible progress and Stop. Map the owners of pending promises, service
and player resources, generation identity, recovery and navigation.
Identify the action that invalidates each owner and the point where new
work is safe. Inspect [the scheduler](../../apps/desktop/src/tts/adaptive-buffer-scheduler.ts),
[recovery](../../apps/desktop/src/tts/operational-recovery.ts) and
[reader navigation](../../apps/desktop/src/reader/reader-navigation.ts)
before introducing another abstraction.

For each candidate record the duplicated decision, proposed owner, callers
and risk. Prefer a smaller local change. Skip extraction that adds state
copies, callbacks, new asynchronous boundaries or a second decision maker.
If no change is justified, record a reviewed assessment with its limits
and do not manufacture a patch. Report pre-existing defects separately.

Use the [review workflow](../development/agentic-change-review.md).
Get independent review of the selected scope. Before behavioral edits
capture the baseline with the `regression_controller` who will compare
the stable patch. Keep one writer at a time.

## 2. Verify stopped ownership consistently

Compare `#verifiedStoppedOwnership`, `stopForConfigurationChange`,
start-preference reset, recovery and shutdown. Reuse the exact common
predicate only where equivalent. Preserve reset-specific guards for
pending stop or recovery operations, explicit intent and failed cleanup.
Check the player, scheduler, service state, service instance, active
generation and retained audio. Keep deadlines, token checks and pending
profile retirement with the operations that own them.

**Accept when** an unverified stop still blocks unsafe replacement,
a successful cleanup permits the next valid action and a stale callback
cannot reset or restart another run.

## 3. Clarify bounded passage history

Trace `#selectSegmentationContext`, `#rememberBoundary`,
`#rememberPredecessor` and `#knownNeighbor` from preparation and audible
updates through control availability and actual movement. Apply
[ADR-0073](../architecture/decisions/ADR-0073-passage-continuity-and-placement-outcomes.md).
Keep at most 64 ranges, exact audible-range priority, fallback locator
containment, eviction and context invalidation. Only proven consecutive
ranges are neighbors. A gap in prepared content must stay a gap.

**Accept when** Previous and Next agree with the target actually reached.
A paused move waits for Resume. Passive scrolling cannot seek. A context
change or replacement leaves no stale navigation target. Preserve audible
checkpoints and the [complete-tail rule](../architecture/decisions/ADR-0004-start-after-audio-lead.md#decision).

## Essential checks and completion

Select cases from the [coordinator tests](../../apps/desktop/src/tts/product-narration-coordinator.test.ts)
that exercise the chosen edit and its next action. For cleanup compare
failed and contained stop or reset. For history compare a proven neighbor,
a gap and the affected eviction or context boundary. Reuse existing
synthetic cases. Add an assertion only for missing protection. If a change
crosses the reader or service boundary, choose the smallest relevant
[integration check](../development/testing.md#integration-checks).
A local predicate change alone does not justify running every playback
journey. Never infer real speech quality from a synthetic case.

Compare the stable diff with the same `regression_controller`. Require
independent patch and integrated reviews for implementation. Record
actual simplifications and any retained complexity. Keep missing required
proof open. [Archive](../../.agents/PLANS.md) only after acceptance.

## Execution record

- [ ] Record base, ownership map, review and decision for each candidate.
- [ ] Record cleanup results or evidence for retaining the current logic.
- [ ] Record navigation results or evidence for retaining the current logic.
- [ ] Record focused checks, limitations, review verdicts and acceptance.
