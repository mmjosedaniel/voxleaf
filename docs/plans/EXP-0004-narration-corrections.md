# ExecPlan EXP-0004 — Resolve narration and Settings findings

**Proposed on 2026-12-13. All stages pending.** The planning branch
`codex/exp-0004-narration-corrections` starts at `ff98085` on `main`,
after [EXP-0003](completed/EXP-0003-desktop-src.md).
Establish the actual baseline when execution starts.

## Outcome and scope

Protect the next book, playback attempt and saved choices when a previous
operation finishes late. Resolve the three functional questions from
EXP-0003 and assess its [landmark finding](completed/EXP-0003-desktop-src.md#residual-findings)
as F04. Use N01 and N02 for the two native audit findings to keep their
evidence separate from F01 and F02. Neither native impact has been reproduced.

Start with F03 and N01. Keep each correction independently reviewable.
Allow a native fix here only if the existing operation owner, locking
model and typed contracts suffice. If a fix requires a new cross-process
cancellation identity, admission policy, lock order or IPC result, record
the reproduction, proposed contract, callers and acceptance cases for a
dedicated repair plan before changing that boundary. Hold overlapping
work in [EXP-0006](EXP-0006-native-runtime-simplification.md) until the
affected behavior has a verified baseline. Unrelated work may proceed.

Leave component decomposition to [EXP-0005](EXP-0005-desktop-src-architecture.md)
and Rust simplification to EXP-0006. Keep the current folder layout.
Preserve the [reader contract](../product/reader-settings-and-playback-controls.md),
[glossary](../product/glossary.md), [startup rules](../architecture/decisions/ADR-0004-start-after-audio-lead.md#decision),
storage formats and [frozen inputs](../architecture/decisions/ADR-0080-standalone-source-provenance.md).

## Execution and review

Follow [AGENTS.md](../../AGENTS.md), the [plan guide](../../.agents/PLANS.md)
and [change review](../development/agentic-change-review.md). The coordinator
reads the plan, checks revision, local changes and callers, keeps a recoverable
baseline and obtains a fresh `change_reviewer` readiness review. Recheck
inputs on resumption. Use `code_worker` for state, storage, IPC and Rust,
and `presentation_worker` for controls, messages, focus and accessibility.
Hand off stable changes with one writer per worktree.

For each finding, reproduce the trigger on the original and compare a
working adjacent case. Use controlled promises, barriers and synthetic
fixtures. Record the actual owner, ordering, result and next action.
Correct confirmed defects only. Distinguish a demonstrated safe path from
an inconclusive attempt. Keep blocked cases open with the missing evidence.
Use the same `regression_controller` before edits and on each stable patch,
including corrections. Obtain independent patch review from a fresh
`change_reviewer` and integrated review from a fresh `final_reviewer`.
The coordinator verifies the evidence and decides acceptance.
[Git operations](../development/git-workflow.md) require separate authorization.

## Stage 1 — F03, language changes across book replacement

Trace `handleNarrationLanguageSelection` in [App](../../apps/desktop/src/App.tsx),
[Settings actions](../../apps/desktop/src/settings/narration-settings-actions.ts)
and [preference updates](../../apps/desktop/src/tts/hardware-profile-compatibility.ts).
Compare the protection already used for profile selection. Delay Stop and
persistence separately. Request a language change in book A, close Settings,
replace A with B, then release A's operation. Include a narrator attaching
during the request and a newer choice in B. Check which interleavings the
actual UI permits.

**Accept when** stale work cannot initiate a write, overwrite a newer choice,
stop or refresh B's narrator, or enable playback prematurely. Check both
storage and UI after reopening, including a write already in flight.
Language is a global preference. Preserve a valid change on the same book
when only the dialog closes. A failed stop leaves the selection intact.
The next explicit Play uses the current eligible voice.

## Stage 2 — N01, cancellation during Chatterbox verification

Trace two entry points independently. The [coordinator](../../apps/desktop/src/tts/product-narration-coordinator.ts)
checks configuration before there is a service start ID. Later the
[supervisor](../../apps/desktop/src-tauri/src/tts_service_supervisor.rs)
calls `ExactRuntime::for_profile_cancellable`. The existing pre-spawn check
protects launch. Trace work remaining inside [installed discovery](../../apps/desktop/src-tauri/src/tts_optional_chatterbox.rs)
and shutdown through the [process client](../../apps/desktop/src/tts/process-client.ts).
Check whether invalidating the preflight in the renderer leaves native
work occupying the installation lock after Stop.

Use the [held Piper read](../../apps/desktop/src-tauri/src/tts_service_supervisor/tests.rs)
as a pattern. With a synthetic installed tree, cancel preflight, a cold full
hash and a start waiting for the installation lock separately. Compare a
valid cached receipt and an invalidated receipt. Observe when Stop returns,
when work actually ends and when admission is free. Measure cleanup against
the [five-second limit](../../apps/desktop/src/tts/hardware-profile-authority.ts).
Measure the next start separately. Distinguish time blocked in synchronous
I/O from work between reads.

**Accept when** a cancelled attempt cannot spawn a child, trigger a fallback,
cache incomplete verification, claim cleanup early or cancel the next start.
Verify integrity on retry and preserve Piper and independent download
cancellation. Where an owned signal exists, propagate it through cooperative
checks if needed. Keep cancellation distinct from failed discovery in both
development and release builds. Record any remaining preflight work and
its observed effect. A safe spawn check alone cannot establish prompt cancellation.

## Stage 3 — N02, overlapping hardware checks

In [host detection](../../apps/desktop/src-tauri/src/host_profile_detection.rs),
compare the UI command's `ActiveProbeGuard` with the direct detection call
in `optional_cuda_bf16_profile_admitted`. Hold a synthetic probe open.
Overlap the UI compatibility command with optional selection and download
admission in both orders. Count actual detections across entry points,
including failure and retry. Trace [host errors](../../apps/desktop/src/tts/host-profile-client.ts)
and [download confirmation](../../apps/desktop/src/tts/optional-chatterbox-client.ts)
through the rendered state. Exercise contention during healthy playback.
If overlap is confirmed, assess moving the existing guard to the shared
detection boundary. A boolean admission result cannot distinguish a busy
probe from an incompatible device. Apply the scope decision above before
changing any cross-process result.

**Accept when** at most one probe runs, each path acquires admission once
and failure releases it. Contention cannot report incompatibility, stop
healthy playback or authorize staging or transfer. A retry checks the host
again. Preserve valid consent where applicable and reject a cancelled,
expired or replaced attempt even if an earlier probe succeeds. Verify a
genuinely incompatible host still fails before acquisition. Use a local
transfer double and keep device facts private.

## Stage 4 — F01 and F02, protected preferences and truthful recovery

- **F01.** Compare [hydration](../../apps/desktop/src/settings/app-preference-effects.ts),
  the coordinator and visible startup and speed controls against the
  [preference contract](../product/reader-settings-and-playback-controls.md#preferences-and-reset).
  Exercise each store independently at the 256-byte UTF-8 limit and above
  it, including multibyte input, newer versions and partial reset. Preserve
  protected bytes and disable only the affected choice with and without a
  narrator. A blocked edit must not change speed in memory. Keep recovery
  from transient storage failures and the separate appearance policy.
- **F02.** Force profile write and restoration failure. Compare saved state,
  `canPersistSelection` and `preferenceStatus` with the message in
  [hardware controls](../../apps/desktop/src/tts/HardwareCompatibilityControls.tsx).
  Distinguish unavailable storage, oversized data and a newer version.
  Verify recovery on a successful reread and independent language selection.

**Accept when** the rendered choices, persisted bytes and feedback agree
after each failure, retry, reset and reopen. Verify no implicit restart.

## Stage 5 — F04 and integration

Inspect [the narration bar](../../apps/desktop/src/tts/ProductNarrationControls.tsx)
and [expanded details](../../apps/desktop/src/tts/AdaptivePreparationControls.tsx).
EXP-0003 observed two regions named “Local narration”. Inspect the browser
accessibility tree with details closed and open. Assess landmark navigation
with assistive technology where available. An ambiguous test selector alone
does not demonstrate user harm. Change semantics or labeling only for a
confirmed issue. Preserve keyboard toggling, focus and live feedback.

Recheck the affected Settings → Play → Stop → replace book → retry journey
with the combined changes. Verify that closing Settings leaves an in-flight
reset protected and that passive scroll cannot seek or restart narration.

## Checks and execution record

Use the [smallest applicable checks](../development/testing.md) on matching
inputs before and after each correction. Build packages on a fresh checkout.
Use `pnpm.cmd --filter @voxleaf/desktop exec vitest run` with the affected
App, Settings, compatibility, optional client or control suites. Extend an
existing case where possible. Run the relevant Playwright journeys in
[reader narration](../../apps/desktop/tests/browser/reader-narration-bugfixes.smoke.spec.ts)
and desktop type checking for affected frontend contracts. For native
paths use focused Cargo filters in both configurations as described in
[EXP-0006](EXP-0006-native-runtime-simplification.md#verification).
Check affected Windows integration on WebView2. A synthetic smoke run
cannot establish real voice, GPU or screen reader behavior.

Update this [record](../development/evidence-retention.md) with the base,
trigger, original and final results, checks, review verdicts and gaps.
Keep private evidence local. Identify the exact paths cleared for later
refactoring. A deferred repair remains open until verified separately.

| Finding | Status | Evidence or next decision |
| --- | --- | --- |
| F03 | Pending | Reproduce replacement during Stop and save |
| N01 | Pending | Separate preflight, verification and lock contention |
| N02 | Pending | Measure cross-command overlap and recovery |
| F01 | Pending | Compare protected bytes and edit permissions |
| F02 | Pending | Compare restoration failure with visible feedback |
| F04 | Pending | Assess landmark navigation |
| Integration | Pending | Check combined journeys and independent verdicts |
