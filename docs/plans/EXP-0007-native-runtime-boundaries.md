# ExecPlan EXP-0007 — Decouple native runtime responsibilities

**Conditional proposal on 2026-12-13. No stages started.** Reassess against
the accepted [EXP-0006](completed/EXP-0006-native-runtime-simplification.md)
and [EXP-0008](completed/EXP-0008-cancellable-profile-preflight.md) changes.

## Decision and scope

At `ff98085` two pairs of native responsibilities depended on one another.
The supervisor discovers Chatterbox and the manager calls the supervisor
for removal. Chatterbox checks hardware and the Windows probe asks the
manager where packages live. Rebuild this map on the actual starting
revision. Count dependencies between production responsibilities, including
fully qualified calls and feature-gated paths. Separate test-only edges.

Proceed only where a remaining dependency can be removed or a coherent
responsibility isolated with fewer reasons to change its callers. Record
a no-change decision for any stage that no longer pays off. Check the
[EXP-0004 baseline](completed/EXP-0004-narration-corrections.md#refactoring-baseline)
and [profile check ownership](../architecture/decisions/ADR-0083-cancellable-profile-checks.md).
Preserve independent cancellation, the installation lock lifetime and
retirement after verification releases its resources.
Keep IPC, feature flags, installation layout, lock order, Stop semantics,
[host admission](../architecture/decisions/ADR-0065-validated-runtime-and-narration-boundaries.md#host-report-and-device-admission)
and [frozen inputs](../architecture/decisions/ADR-0080-standalone-source-provenance.md)
stable. Keep this review separate from the simplification PR.

## Stage 1 — Give the Windows probe its destination

Trace native startup configuration and both compatibility entry points
through [host detection](../../apps/desktop/src-tauri/src/host_profile_detection.rs)
to [application_volume](../../apps/desktop/src-tauri/src/host_profile_detection/windows_probe.rs).
Supply the existing application data destination from native configuration
or a caller at the boundary. Remove the probe's direct lookup through
`OptionalChatterboxManager`. Keep renderer input out of path selection.

**Accept when** the probe measures the installation volume even when it
differs from the executable volume. Preserve nearest-existing-parent lookup,
unknown and permission-denied outcomes, bounded reports and probe admission.
Use [host cases](../../apps/desktop/src-tauri/src/host_profile_detection/tests.rs)
on Windows. Check absent and invalid destinations, retry and the allowed
metadata reads. No path or raw device details may reach the renderer.

## Stage 2 — Coordinate removal outside the package manager

Trace [remove_optional_chatterbox](../../apps/desktop/src-tauri/src/tts_optional_chatterbox.rs)
and [stop_for_optional_removal](../../apps/desktop/src-tauri/src/tts_service_supervisor.rs).
Move orchestration to the native command boundary that already receives
both instances. Check the module graph as well as the function signature.
Leaving the command in the same module with a direct supervisor import
would retain the module cycle. Prefer an existing composition point that
keeps command registration and generated Tauri bindings intact.
Keep the blocking work off the UI thread. Give the manager
ownership of the reservation, restoration and verified filesystem changes.
Keep child termination, configuration invalidation and start exclusion with
the supervisor. Avoid a new coordinator object or general-purpose trait.

1. Preserve renderer cleanup, profile validation and build restrictions.
   Reserve removal before requesting Stop. Reject a busy manager without
   disturbing the active operation.
2. If Stop cannot be verified, restore the prior operation and delete
   nothing. After verified Stop, hold the admission guard through removal
   so no start can reuse an old configuration or race deletion.
3. Keep the installation lock, receipt invalidation and validation of all
   managed paths and backups before any deletion. Preserve failure state
   and retry after partial cleanup. Release ownership on every exit.

**Accept when** the [removal cases](../../apps/desktop/src-tauri/src/tts_optional_chatterbox/tests.rs)
still cover a held start, rejected concurrent launch, unverified termination,
unsafe ancestry, Windows sharing failure and retry. Verify a previously
validated configuration cannot launch after removal. Check the resulting
snapshot, the next eligible installation or start and unrelated playback.
Use synthetic directories and supervised fake children only.

## Stage 3 — Reassess file boundaries individually

For each candidate identify the callers, private state, visibility changes,
test impact and dependency edges before moving code. Prefer private sibling
modules within the existing owner. Keep operation state and transitions
together. Skip a move that only shortens a file or adds forwarding layers.

| Candidate | Decision after simplification |
| --- | --- |
| `tts_optional_chatterbox/manifest.rs` | First candidate if immutable parsing and validation can stand alone without installation state. |
| `tts_service_supervisor/runtime.rs` | Evaluate runtime resolution separately from active sessions, process control and diagnostics. |
| `tts_optional_chatterbox/installed_runtime.rs` | Reassess with the N01 controls. Keep lock, receipt and cancellation ownership together. |
| `tts_service_supervisor/process.rs` | Defer by default. Revisit separately if process isolation has a measured benefit and termination, Windows Job Objects and recovery can be verified. |

Keep relevant fixtures close to the behavior they exercise. Preserve CLI
dispatch, script-selected test names and independent protocol checks. Avoid
generic helper folders, a global TTS directory move and dependency additions.

## Execution and acceptance

Follow [AGENTS.md](../../AGENTS.md), [planning](../../.agents/PLANS.md),
[safe refactoring](../development/agentic-refactoring.md) and
[change review](../development/agentic-change-review.md). The coordinator
checks the completed inputs and recoverable baseline on entry and resumption.
Obtain fresh `change_reviewer` readiness and patch reviews. Assign native
changes to `code_worker` with one writer per worktree. Use the same
`regression_controller` before edits and on each stable stage and correction.
A fresh `final_reviewer` checks the integrated journeys before coordinator
acceptance. [Git operations](../development/git-workflow.md) remain separate.

Apply the [native verification matrix](completed/EXP-0006-native-runtime-simplification.md#verification)
to the actual baseline and stable changes. Use focused module filters,
both Rust configurations, affected local v8 paths and relevant Windows
integration. Confirm the intended checks ran after any moves. Reuse only
matching results. Block the affected comparison on missing evidence.

| Stage | Status | Evidence to record |
| --- | --- | --- |
| 1. Destination | Conditional | Probe callers, volume, privacy and retry |
| 2. Removal | Conditional | Guard lifetime, rollback, exclusion and retry |
| 3. Extractions | Conditional | Decision and cost per candidate |
| Integration | Pending | Final dependency map and verified journeys |

Update this [record](../development/evidence-retention.md) with the exact
base, decisions, before and after dependency map, visible APIs, file and
line changes, essential checks, verdicts and gaps. Identify eliminated
cycles and any moved complexity. Retain only changes whose maintenance
benefit is clear.
