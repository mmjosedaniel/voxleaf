# ExecPlan EXP-0021 — Review and simplify ProductNarrationCoordinator

**Completed on 2026-12-14 against `31e8fa47`.** [PR #41](https://github.com/mmjosedaniel/voxleaf/pull/41)
merged into `main` as [`02b72e7`](https://github.com/mmjosedaniel/voxleaf/commit/02b72e73c835b383eca3feba7eb53a1a632f29ee).
It includes the [coordinator refactor](#focused-comparison) in
[`c5c1682`](https://github.com/mmjosedaniel/voxleaf/commit/c5c168257a1d792147a05f750fbbccc147d140c8)
and the [fix for Stop during navigation](#follow-up-on-reentrant-stop) in
[`fe4e6d1`](https://github.com/mmjosedaniel/voxleaf/commit/fe4e6d15c56a944ea57569bd8b219ac25822ef66).
The original audit at `ffd7504` identified candidates for review. The
coordinator retained ownership of both cleanup and passage navigation.

## Outcome and scope

Make ownership of cleanup and passage navigation easier to verify.
Keep [ProductNarrationCoordinator](../../../apps/desktop/src/tts/product-narration-coordinator.ts)
responsible for run identity, playback intent, cancellation, ordering and
publication of observable state. Preserve the public interface and the
behavior of the next action. Exclude feature changes, new dependencies,
native process changes, timing adjustments and broad file moves.

Read [AGENTS.md](../../../AGENTS.md), the [glossary](../../product/glossary.md),
[playback contract](../../product/reader-settings-and-playback-controls.md#navigation-and-recovery)
and [safe refactoring guide](../../development/agentic-refactoring.md).
Recheck the actual base after earlier plans, including any
[test support changes](EXP-0020-essential-test-support.md). Reuse the
[preflight contract](EXP-0008-cancellable-profile-preflight.md#reviewed-contract)
and check current callers. Preserve unrelated changes.

## 1. Decide what justifies an edit

Trace a Play through profile admission, preparation, scheduling, audio,
audible progress and Stop. Map the owners of pending promises, service
and player resources, generation identity, recovery and navigation.
Identify the action that invalidates each owner and the point where new
work is safe. Inspect [the scheduler](../../../apps/desktop/src/tts/adaptive-buffer-scheduler.ts),
[recovery](../../../apps/desktop/src/tts/operational-recovery.ts) and
[reader navigation](../../../apps/desktop/src/reader/reader-navigation.ts)
before introducing another abstraction.

For each candidate record the duplicated decision, proposed owner, callers
and risk. Prefer a smaller local change. Skip extraction that adds state
copies, callbacks, new asynchronous boundaries or a second decision maker.
If no change is justified, record a reviewed assessment with its limits
and do not manufacture a patch. Report pre-existing defects separately.

Use the [review workflow](../../development/agentic-change-review.md).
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
[ADR-0073](../../architecture/decisions/ADR-0073-passage-continuity-and-placement-outcomes.md).
Keep at most 64 ranges, exact audible-range priority, fallback locator
containment, eviction and context invalidation. Only proven consecutive
ranges are neighbors. A gap in prepared content must stay a gap.

**Accept when** Previous and Next agree with the target actually reached.
A paused move waits for Resume. Passive scrolling cannot seek. A context
change or replacement leaves no stale navigation target. Preserve audible
checkpoints and the [complete-tail rule](../../architecture/decisions/ADR-0004-start-after-audio-lead.md#decision).

## Essential checks and completion

Select cases from the [coordinator tests](../../../apps/desktop/src/tts/product-narration-coordinator.test.ts)
that exercise the chosen edit and its next action. For cleanup compare
failed and contained stop or reset. For history compare a proven neighbor,
a gap and the affected eviction or context boundary. Reuse existing
synthetic cases. Add an assertion only for missing protection. If a change
crosses the reader or service boundary, choose the smallest relevant
[integration check](../../development/testing.md#integration-checks).
A local predicate change alone does not justify running every playback
journey. Never infer real speech quality from a synthetic case.

Compare the stable diff with the same `regression_controller`. Require
independent patch and integrated reviews for implementation. Record
actual simplifications and any retained complexity. Keep missing required
proof open. [Archive](../../../.agents/PLANS.md) only after acceptance.

## Execution record

- [x] Confirm base, trace owners and review both candidates.
- [x] Compare stopped ownership and the next action.
- [x] Compare passage availability and movement.
- [x] Review the stable patch, record limitations and decide acceptance.

### Baseline and decisions

The worktree and index were clean on `codex/exp-0021-narration-coordinator`.
HEAD, main and origin/main matched `31e8fa47c543dab63ead784c5c1715a93803cf64`,
including EXP-0020's per-request test controls. The scope reviewer approved
two local changes. The regression controller traced these paths before edits.

- App creates a coordinator per publication. Settings waits for containment
  before writing and App checks closure before replacement. Play checks
  placement, preferences and availability. The coordinator assigns a run
  token, session and generation, installs the scheduler and player, and
  claims the pump before dispatch. Profile checks have individual retirement
  tickets. Admission and identity are rechecked after waits and publication.
- The coordinator owns the EPUB abort controller, continuation and prepared
  segments. The scheduler orders work, owns queued audio after transfer from
  the client and applies the lead and complete-tail rules. The client owns
  service, generation and pending audio. The player owns rendering and backend
  cleanup. Matching playback events set the audible range and heard position
  used by the reader and save bridge. Passive inspection changes no checkpoint.
- Stop clears intent, invalidates the run before cancellation, aborts preparation
  and joins outstanding cleanup. Failed containment retains owners for retry.
  Share only the four service facts across Stop, recovery, stopped ownership
  and preference reset. Reset still needs explicit intent, no local owners
  and no pending stop or recovery. Recovery verifies scheduler and player
  resources before release. Keep configuration deadlines, token checks,
  profile retirement, closure results and state publication at their callers.
- Preparation and FIFO playback witness directed pairs. Share their exact
  comparison between registration and lookup. Remove the redundant current
  range lookup from control availability. Keep one coordinator in charge of
  the 64 ranges, eviction, audible priority, locator fallback, profile/language
  invalidation, placement revisions and paused intent. Sorted adjacency alone
  cannot prove continuity. A separate history owner would split these decisions.
- Two missing checks belong in existing scenarios. Verify direct reset refusal
  after Settings rejects failed cleanup and positive Previous availability
  before requesting the preceding range under history pressure.

### Focused comparison

For the refactor in `c5c1682`, the same 13 cases passed before and after
the production change on Windows with Node 24.18.0, pnpm 11.15.1 and
Vitest 5.0.5. Both runs included two extra assertions in existing cases.
The filter left 235 other cases unrun. The later Stop fix added a separate
regression case.

```powershell
pnpm.cmd --filter @voxleaf/desktop exec vitest run src/tts/product-narration-coordinator.test.ts -t 'SPM-01 keeps saved and visible start choices coherent after (contained|cleanup-failed)|SAC-06 retries retained Stop owners before same-profile Recheck|CAF-R2\.1 coordinator timeout|DCR-20 explicit close joins verified backend outcome|keeps the audible successor navigable with 112 segments in quick mode|PN-01 rejects an unwitnessed successor after revisiting separated windows \(paused: true\)|RCF-06 disables Previous across disjoint prepared windows|B03 discards incompatible overlapping boundaries after profile replacement|PN-02 real App/reader preserves requested segment and checkpoint \(clamped, paused: true\)|RAF-04 settled paused navigation keeps Resume target across passive inspection and reflow' --reporter=verbose --hideSkippedTests
pnpm.cmd --filter @voxleaf/desktop typecheck
pnpm.cmd exec eslint apps/desktop/src/tts/product-narration-coordinator.ts apps/desktop/src/tts/product-narration-coordinator.test.ts
pnpm.cmd exec prettier --check apps/desktop/src/tts/product-narration-coordinator.ts apps/desktop/src/tts/product-narration-coordinator.test.ts
git diff --check
```

- **Cleanup, 7 cases.** `isServiceStopped` checks stopped state, absent
  instance, no active generation and zero retained audio on the existing
  observation. Preference reset now reuses `#verifiedStoppedOwnership`.
  SPM-01 verified a reset to Quick after containment. Failed cleanup
  prevented the repository reset and kept Prepared selected. Both SAC-06
  outcomes checked the next Play after recheck. DCR-20 joined repeated
  close calls on success and failure.
  CAF-R2.1 exercised the real process client with simulated IPC and time.
  A late cancellation rejection left the replacement service playing.
- **Navigation, 6 cases.** `#hasPredecessor` compares both full ranges in
  order. Control availability relies on the same missing-index check as
  movement. Quick mode with 112 segments advanced 70 times, then verified
  both directions in pause. PN-01 and RCF-06 rejected gaps in opposite
  directions. B03 used different profile boundaries after replacement.
  PN-02 used App and reader in jsdom with simulated clamped placement. Preparation
  waited for Resume and began at the requested locator. RAF-04 kept the
  paused target through passive inspection and reflow.
- Desktop types, ESLint and Prettier on both TypeScript files and the diff
  whitespace check passed. Scheduler readiness, audible checkpoint handling,
  eviction, context keys and exact audible matching remain unchanged by
  inspection. There is no separate assertion distinguishing overlapping
  ranges in the same context. Synthetic evidence does not cover hardware,
  real speech, native processes or WebView2. No full suite or installer ran.

### Separate observations

- **Stop during navigation.** The [follow-up](#follow-up-on-reentrant-stop)
  reproduced and fixed the coordinator defect.
- **Late synthesis reply.** This remains unconfirmed. If a test reuses
  segment IDs and an injected client returns a late success, the coordinator
  could delete a newer prepared entry before checking the run token.
  The [production client](../../../apps/desktop/src/tts/transport/process-client.ts)
  rejects invalidated replies and the coordinator assigns a fresh UUID to
  each segment.

### Review and acceptance

The independent scope and patch reviewers approved the refactor in
`c5c1682`. The same regression controller compared the original and
revised code and found no regression. An independent reviewer traced
the next actions in Settings, App and the reader and approved the
integrated change. The reviewers used static inspection and the
coordinator's execution results. The coordinator verified the diff
remained unchanged through review and accepted both simplifications.
The SHA-256 of the code and test diff was
`925d9ec7bbe574b9c45427d3c6b6e4b68b49d8e787032a2de83d34be19d913a8`
over `git diff --binary --no-ext-diff HEAD -- packages apps` before staging.
This hash covers the original refactor before the Stop fix.

### Follow-up on reentrant Stop

The [regression test](https://github.com/mmjosedaniel/voxleaf/blob/fe4e6d15c56a944ea57569bd8b219ac25822ef66/apps/desktop/src/tts/product-narration-coordinator.test.ts#L6149-L6196)
called Stop from a subscriber during the first cleanup notification for
Next. On `c5c1682`, the coordinator reinstated the cancelled move and sent
a placement request. When the simulated reader accepted it, narration restarted at
offset 12 without another Play. This reproduced the defect through the
coordinator's public API. The [UI](../../../apps/desktop/src/tts/controls/ProductNarrationControls.tsx)
calls Stop from a click handler. The production subscribers reviewed here
did not trigger this sequence.

In `fe4e6d1`, the coordinator registers the move only if it remains open
and both the Stop index and navigation revision still match. Callers wait
for the same cleanup operation. The test observed one shutdown, no placement
request, no automatic restart and no pending move. The next explicit Play
started at offset 0.

Only the new case ran on `c5c1682` for this follow-up. On `fe4e6d1` all
four selected cases passed on Windows. The other three covered normal
movement, Resume during paused navigation cleanup and a chapter change
that superseded a paragraph request before closure.

```powershell
pnpm.cmd --filter @voxleaf/desktop exec vitest run src/tts/product-narration-coordinator.test.ts -t 'honors synchronous Stop during Next before reader placement or restart|moves by bounded stable prepared-segment boundaries after containment|PSC-01 ignores Resume while paused navigation releases its retired player|five-pass 1\.1 lets a newer chapter supersede a delayed paragraph request \(paused: false, replaced: true\)' --reporter=verbose --hideSkippedTests
```
