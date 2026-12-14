# ExecPlan EXP-0008 — Cancel native profile checks before narration starts

**Proposed on 2026-12-13. All three stages pending.** The reference is
`main` at `2884f9c`, including [EXP-0004](completed/EXP-0004-narration-corrections.md).
Recheck the actual baseline and callers before execution, including any
changes from [EXP-0005](completed/EXP-0005-desktop-src-architecture.md).

## Outcome and scope

Resolve the [remaining part of N01](completed/EXP-0004-narration-corrections.md#stage-2--n01).
When a reader stops narration or replaces a book during a configuration
check, retire that check and release its native resources. The next Play
must be independent of the old result and any delayed cancellation.

EXP-0004 fixed cancellation once the supervisor owns a start. Before that
handoff, `tts_profile_configuration_available` can verify Chatterbox under the
installation lock without receiving a cancellation signal. In a controlled
experiment a hash held for 5.010 seconds delayed the next check by
5.013–5.015 seconds while the service reported stopped. Normal disk latency
was not measured. No child had started.

Limit this repair to configuration checks, their owners and the typed
TypeScript–Rust interface. Preserve [session ownership](../architecture/decisions/ADR-0065-validated-runtime-and-narration-boundaries.md#session-and-playback-ownership),
[reader behavior](../product/reader-settings-and-playback-controls.md),
hardware admission, download consent, package integrity, storage formats,
child protocol and [frozen inputs](../architecture/decisions/ADR-0080-standalone-source-provenance.md).
Keep the refactors in [EXP-0006](completed/EXP-0006-native-runtime-simplification.md)
and [EXP-0007](EXP-0007-native-runtime-boundaries.md) separate. Only work
that changes this ownership or lock boundary depends on the repair.

## Execution and review

Follow [AGENTS.md](../../AGENTS.md), [planning](../../.agents/PLANS.md) and
[change review](../development/agentic-change-review.md). The coordinator
reads the plan, checks the revision, local changes and callers, preserves
a recoverable baseline and obtains an independent `change_reviewer` plan
review. Recheck inputs after interruptions. Use `code_worker` for the
typed client, coordinator, Rust and tests. Keep one writer per worktree.

Use the same `regression_controller` before edits and on each stable patch,
including corrections. Give a fresh `change_reviewer` each stable change
and its results. A fresh `final_reviewer` checks the combined journeys.
The coordinator verifies evidence and decides acceptance. [Git operations](../development/git-workflow.md)
require separate authorization.

## Stage 1 — Reproduce the gap and agree on the contract

Trace both `checkAvailability` and the `start-service` action in the
[coordinator](../../apps/desktop/src/tts/product-narration-coordinator.ts).
Follow [TtsProcessClient](../../apps/desktop/src/tts/process-client.ts)
through the [native command](../../apps/desktop/src-tauri/src/tts_service_supervisor.rs)
to [installed verification](../../apps/desktop/src-tauri/src/tts_optional_chatterbox.rs).
A service start ID is currently created only after the check. Include
[command registration and exit](../../apps/desktop/src-tauri/src/main.rs),
the [release host](../../apps/desktop/scripts/ordinary-chatterbox-release-host.mjs)
and browser doubles in the caller inventory.

Use a synthetic installed tree and controlled barriers. Hold a cold hash
during check A, issue Stop, then request B. Repeat with A waiting for the
installation lock. Distinguish UI invalidation, native cancellation,
actual lock release and the first successful retry. Compare a warm receipt,
a genuinely unavailable profile and an already dispatched start.

**Accept when** the reproduction identifies which operation retains work.
Record the smallest compatible request and cancellation contract before
editing production code. Define who creates and retires the operation,
how cancellation before registration is remembered and bounded, how a
caller knows work has ended and how timeout differs from unavailability.
Keep the release host's existing boolean check working.

## Stage 2 — Connect cancellation across the native boundary

Assign each cancellable check a validated, bounded, opaque identity before
dispatch. Invalidate stale renderer work before signalling Rust. On Stop,
book closure, replacement or a voice change, cancel only obsolete checks.
Leave independent checks and downloads alone. On application exit, reject
new work and retire all remaining checks, even if the renderer is gone.
Bound retained identities and handle capacity explicitly. Deliver cancellation
without acquiring the installation lock.

Reuse the cooperative discovery and verification path from EXP-0004.
Preserve Piper, Chatterbox v9 and the isolated local v8 configuration.
Keep partial results out of the verification cache. Keep cancellation,
contention, invalid configuration and genuine failures distinguishable.
Do not expose paths, device details or book text through IPC or logs.

| Race | Required result |
| --- | --- |
| Cancel arrives before registration | A late dispatch cannot acquire the installation lock or start a child. |
| Cancel while waiting or verifying | Stop further work at the next cooperative boundary and release owned resources. |
| Completion races Stop or a new check | An old result cannot enable Play, trigger fallback or affect B. Repeated cancellation is safe. |
| Check hands off to a supervised start | Preserve the existing start identity and shutdown guarantees across dispatch. |
| An OS read remains blocked | Respect the [five-second cleanup budget](../../apps/desktop/src/tts/hardware-profile-authority.ts). Report incomplete cleanup truthfully and allow recovery after release. |

**Accept when** the renderer can retire obsolete work without waiting
indefinitely for its original response. Confirm native cleanup independently
of player state. After B succeeds, releasing A or repeating Stop for A
cannot terminate B or change its selected voice.

## Stage 3 — Verify the next action and close N01

Use the [smallest relevant checks](../development/testing.md) on the original
and final inputs. Reuse valid results. Extend existing cases where possible.
Keep temporary timing probes outside the permanent suite.

- Exercise [CCF-C07](../../apps/desktop/src/tts/product-narration-coordinator.test.ts)
  and the [process client](../../apps/desktop/src/tts/process-client.test.ts).
  Preserve immediate invalidation and distinguish a late reply from ongoing
  native work. Check both callers, replacement, repeat cancellation and retry.
- Reuse the [native N01 fixtures](../../apps/desktop/src-tauri/src/tts_service_supervisor/tests.rs).
  Run focused Cargo filters in default and `release-locked-runtime` builds.
  Check local v8 only if affected. Use barriers to show a cancelled waiter
  exits while the other owner still holds the lock. After a held read returns,
  verify no further hashing, partial receipt, fallback or stale launch.
- Verify affected types, lint, formatting and [release-host compatibility](../../apps/desktop/scripts/ordinary-chatterbox-release-host.node-test.mjs).
  Exercise Play → Stop → replace book → Play with the real Tauri boundary
  on Windows using synthetic inputs. Follow [WebView2 prerequisites](../development/setup.md#native-smoke-prerequisites).
  The general startup smoke alone cannot prove cancellation of a held hash.
  Keep real downloads, GPU inference and installer runs outside this repair.

**Accept when** original and final evidence shows the gap closed, synthetic
retry succeeds and genuine failure remains recoverable. Record blocking
I/O limits and unavailable checks. Update affected guidance and document
the durable ownership decision. Identify which overlapping refactors can
resume. Keep unresolved cases open.

## Execution record

| Stage | Status | Evidence to record |
| --- | --- | --- |
| 1. Baseline and contract | Pending | Both callers, held work, control cases and contract review |
| 2. Implementation | Pending | Cancellation ordering, ownership, lock release and retry |
| 3. Integration | Pending | Matched checks, next Play, limitations and review verdicts |

Keep one [record](../development/evidence-retention.md) of inputs, decisions,
results and gaps. Archive this plan only after integrated acceptance.
