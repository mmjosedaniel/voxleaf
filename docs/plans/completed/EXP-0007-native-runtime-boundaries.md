# ExecPlan EXP-0007 — Decouple native runtime responsibilities

**Completed.** [PR #27](https://github.com/mmjosedaniel/voxleaf/pull/27)
merged into `main` as `037dee6` on 2026-12-13.

The review accounted for the accepted changes in
[EXP-0006](EXP-0006-native-runtime-simplification.md) and
[EXP-0008](EXP-0008-cancellable-profile-preflight.md).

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
[EXP-0004 baseline](EXP-0004-narration-corrections.md#refactoring-baseline)
and [profile check ownership](../../architecture/decisions/ADR-0083-cancellable-profile-checks.md).
Preserve independent cancellation, the installation lock lifetime and
retirement after verification releases its resources.
Keep IPC, feature flags, installation layout, lock order, Stop semantics,
[host admission](../../architecture/decisions/ADR-0065-validated-runtime-and-narration-boundaries.md#host-report-and-device-admission)
and [frozen inputs](../../architecture/decisions/ADR-0080-standalone-source-provenance.md)
stable. Keep this review separate from the simplification PR.

## Stage 1 — Give the Windows probe its destination

Trace native startup configuration and both compatibility entry points
through [host detection](../../../apps/desktop/src-tauri/src/host_profile_detection.rs)
to [application_volume](../../../apps/desktop/src-tauri/src/host_profile_detection/windows_probe.rs).
Supply the existing application data destination from native configuration
or a caller at the boundary. Remove the probe's direct lookup through
`OptionalChatterboxManager`. Keep renderer input out of path selection.

**Accept when** the probe measures the installation volume even when it
differs from the executable volume. Preserve nearest-existing-parent lookup,
unknown and permission-denied outcomes, bounded reports and probe admission.
Use [host cases](../../../apps/desktop/src-tauri/src/host_profile_detection/tests.rs)
on Windows. Check absent and invalid destinations, retry and the allowed
metadata reads. No path or raw device details may reach the renderer.

## Stage 2 — Coordinate removal outside the package manager

Trace [remove_optional_chatterbox](../../../apps/desktop/src-tauri/src/main.rs)
and [stop_for_optional_removal](../../../apps/desktop/src-tauri/src/tts_service_supervisor.rs).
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

**Accept when** the [removal cases](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/apps/desktop/src-tauri/src/tts_optional_chatterbox/tests.rs)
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

Follow [AGENTS.md](../../../AGENTS.md), [planning](../../../.agents/PLANS.md),
[safe refactoring](../../development/agentic-refactoring.md) and
[change review](../../development/agentic-change-review.md). The coordinator
checks the completed inputs and recoverable baseline on entry and resumption.
Obtain fresh `change_reviewer` readiness and patch reviews. Assign native
changes to `code_worker` with one writer per worktree. Use the same
`regression_controller` before edits and on each stable stage and correction.
A fresh `final_reviewer` checks the integrated journeys before coordinator
acceptance. [Git operations](../../development/git-workflow.md) remain separate.

Apply the [native verification matrix](EXP-0006-native-runtime-simplification.md#verification)
to the actual baseline and stable changes. Use focused module filters,
both Rust configurations, affected local v8 paths and relevant Windows
integration. Confirm the intended checks ran after any moves. Reuse only
matching results. Block the affected comparison on missing evidence.

| Stage | Status | Evidence to record |
| --- | --- | --- |
| 1. Destination | Accepted | One native root, explicit Windows destination and N02 retry |
| 2. Removal | Accepted | Guard lifetime, rollback, exclusion and retry |
| 3. Extractions | Accepted | Isolate immutable policy and keep live ownership together |
| Integration | Accepted | Real Windows IPC, next Play, removal and recovery |

Update this [record](../../development/evidence-retention.md) with the exact
base, decisions, before and after dependency map, visible APIs, file and
line changes, essential checks, verdicts and gaps. Identify eliminated
cycles and any moved complexity. Retain only changes whose maintenance
benefit is clear.

## Execution record

### Baseline

The clean branch `codex/exp-0007-native-runtime-boundaries` started at
`b71ae9f677cdf715ab6a74ff7789e529be959dca`. This recovery point adds ten
documentation changes to `main` at `46ce26f`, which integrated EXP-0008.
The index was empty. Ignored snapshots under `tmp/evidence/exp0007` include
untracked additions and per-file hashes. The original 31 Rust files under
`src-tauri/src` have manifest digest `c838af9cff9a`. The independent plan
review returned APPROVE. The regression controller traced the original
owners, failure paths and next actions before edits.

Both reported cycles survive EXP-0006 and EXP-0008. On Windows the probe
reads the manager's application root. The manager calls host detection for
fresh admission. The supervisor discovers Chatterbox for configuration and
start. The manager invokes the supervisor to stop before removal. Its v8
command refuses removal before checking the identifier. Both ordinary
builds use the same removal transaction. Test fixtures and the Windows
locked-build v8 admission replay have additional references to these
owners. They are excluded from production edges.

Baseline Windows MSVC checks used Cargo and Rust 1.97.1 with
`cargo test --locked --offline --manifest-path apps/desktop/src-tauri/Cargo.toml`,
the respective feature flag and focused filters after `-- --test-threads=1`.
The two ordinary runs passed 46 cases each. The separate unbundled debug
candidate used `local-chatterbox-v8-candidate` with the isolated v8
`TAURI_CONFIG` and passed nine. All selected cases ran. The storage tests
use real directory metadata and a synthetic free-space reader. No model or
installer is needed.

### 1. Installation volume

Native setup now publishes the one `OnceLock<PathBuf>` after preparing
`app_local_data_dir()/tts`. It still rejects a mismatched v8 identifier
before resolving the path and reconciles ordinary staging before publishing
it. The package lookup became private. The UI command and fresh selection
and download gates all use `detect_host_profile` under the existing guard.
It supplies a borrowed destination to the Windows probe. No caller can
supply a path through IPC. The privacy check permits the exact one-time
root lookup and the existing metadata operation. The unsupported-platform
branch is unchanged.

The first cycle is gone. There are 24 cross-module references, down from
25. Five Rust files changed (+68/-64), including the adapted storage and
privacy cases. The probe uses real Windows directory metadata, with a
synthetic reader distinguishing the destination from the executable. The
host has one fixed volume. No physical two-drive measurement is claimed.
The destination, nearest ancestor, missing and invalid paths, denied and
unknown observations, bounded report, startup reconciliation, shared Busy
and retry cases passed (10 default, 10 locked, four applicable v8 cases).
The regression comparison found no material change and the fresh patch
review returned APPROVE on Rust digest `fca72e9e620c`.

Node 24.18.0 and pnpm 11.15.1 ran `pnpm.cmd build:packages` and focused
desktop Vitest. The 42 cases covered refusal before Stop, Settings refresh,
the optional client, EFC-06 policy parity, CCF-C07, N01 and BNC-01. Keep
this result for unchanged renderer inputs and recheck any native source
read by the tests.

### 2. Removal

The private Tauri command now lives in `main.rs`. Both it and the removal
fixtures use `remove_optional_chatterbox_at` to supply the supervisor's
Stop operation to the manager. The closure runs once after reservation.
It returns the real admission guard. The manager restores the full previous
operation on failure or holds admission through filesystem work and state
publication. Validation of every managed path and backup still precedes
deletion under the installation lock. The supervisor retains interruption,
child ownership and configuration revocation.

The binding still accepts `profileId` and returns the same snapshot or
bounded error. The isolated build rejects removal before validating the ID.
The ordinary command validates it before dispatching blocking work. Settings
still rejects unsupported, unknown or busy requests before renderer Stop.
Admitted removal retains the existing global Stop. The release host can
invoke the same command directly. No client changed.

This removed the second production cycle (24 to 23 edges). Three Rust
files changed (+50/-43 outside dedicated tests, +29/-14 in tests). The
manager's root lookup is again visible to its parent. The error code and
removal entry point now have parent visibility. Operation state, rollback
and deletion stay private. No coordinator object or new trait was added.

One existing revocation test now attempts a stale start, checks
`ChildUnavailable`, restores the synthetic installation and verifies
successful configuration. It passed on stage 1 before changing production
and again through the new composition point in both builds. The stage 2
filters passed 25 default and 25 locked cases, including held starts,
real child interruption, busy reservation, unverified termination, unsafe
ancestry, backup and sharing failures, partial cleanup, retry and N01.
The v8 snapshot case passed separately. It proves the advertised capability.
The controller found no regression and independent review returned APPROVE
on Rust digest `5622dec38ca2`. Check the actual binding at integration.

### 3. File boundaries

The checked-in manifest, its deserialization types, fixed identities and
validation rules can be isolated from network, disk, process and operation
state. The ordinary package uses v9. The local candidate derives its own
authority from v7 and the historical v2 correction remains testable. Keep
caller-visible fields scoped to the existing owner, preserve fixture names
and leave the installed tree format and hardware admission with their users.

Do not move the following responsibilities in this change.

- `runtime.rs` would split conditional runtime selection and command
  construction across the supervisor's start and profile check paths.
  Both use the same private configuration, cancellation and child setup.
  Moving them would remove no remaining dependency.
- `installed_runtime.rs` would cut across discovery, promotion, cleanup
  and the v8 verifier. Keep installation locking, receipt invalidation,
  cooperative verification and cancellation together. A move would require
  exposing shared mutable state or forwarding the same operations.
- `process.rs` has no demonstrated isolation benefit here. Keep child
  publication, Windows Job ownership, writer shutdown and recovery together.
  No process or lifecycle change is needed for either cycle.

The private [manifest module](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/apps/desktop/src-tauri/src/tts_optional_chatterbox/manifest.rs)
now owns 14 schema types, seven functions and the immutable release inputs.
It imports only Serde deserialization, two shared identity constants and
the existing error type. Its 60 `pub(super)` items keep 43 fields, 12
types, four functions and one constant visible within the original owner.
The other 32 fields are now private to validation. Keeping just the
functions in a separate file would leave the schema and its invariants
in different places. No extra accessors or public API were needed.

The moved types, rules and literals matched stage 2 after accounting
for visibility, formatting and the relative include path. The v9 input
still hashes to `57852d7877f8…`. The v8 reader imports the same v7
validator directly. Tests keep their original names. The controller found
no regression and the independent reviewer returned APPROVE on Rust
digest `b048c46182a6` including the new file.

### Dependencies and cost

Using the EXP-0006 counting rule, each row lists the final direct
production targets of a top-level module. Nested files belong to their
parent. The map includes grouped imports, fully qualified calls, Tauri
registration, diagnostic dispatch and the union of Windows and build
variants. Names omit the `tts_` prefix where present.

| Owner | Final production targets | Removed since baseline |
| --- | --- | --- |
| main | diagnostics, host_profile_detection, optional_chatterbox, protocol_probe, service_supervisor | |
| diagnostics | protocol_probe, service_fake_child, service_handoff, service_supervisor | |
| host_profile_detection | None | optional_chatterbox |
| optional_chatterbox | host_profile_detection, sha256_hex, service_protocol | service_supervisor |
| service_supervisor | optional_chatterbox, protocol_contract, release_core, service_fake_child, service_protocol | |
| protocol_probe | service_protocol | |
| release_core | sha256_hex | |
| service_fake_child | service_protocol | |
| service_handoff | service_protocol, service_supervisor | |
| service_protocol | protocol_contract | |
| sha256_hex, protocol_contract | None | |

The 25 edges and two cycles became 23 edges and zero cycles. The root
cell is a shared data dependency. Setup writes it once and the manager
and Windows detection read it. Neither reader invokes startup. Removal
still needs both participants. Their interaction is explicit in the
command and the manager accepts a single-use Stop callback. It already
depended on the protocol for its child type and now also names the
failure type. Inside the owner the manager and v8 authority consume the
manifest module. No Cargo dependency, feature or IPC name changed.
All 20 commands retain their order.

Only tests call the removal composition helper from the package module
and refer directly to the supervisor there. Supervisor tests also use
host detection and hex encoding, including the Windows locked build's
candidate replay. The test-only hardware authority and the privacy
fixture reading `main.rs` are excluded from production.

| Rust diff | Outside dedicated tests | Dedicated test files | Net lines |
| --- | ---: | ---: | ---: |
| Destination | +47/-45 | +21/-19 | +4 |
| Removal | +50/-43 | +29/-14 | +22 |
| Manifest | +436/-423 | +3/-0 | +16 |
| Combined against `b71ae9f` | +531/-509 | +53/-33 | +42 |

The combined diff counts each file once, including the new module.
Stage diffs overlap. The 31 Rust files became 32 (20,598 to 20,640
lines). The first column includes inline tests as in EXP-0006. The
manager fell from 2,898 to 2,453 lines and the manifest has 430.
`main.rs` grew from 69 to 107. The host entry grew from 774 to 777
and the Windows probe fell from 570 to 565. The v8 reader gained one
import. The host tests grew from 1,022 to 1,024 lines and the manager
tests from 4,061 to 4,079. No test was added or removed.

### Integrated checks

Stage 3 passed 38 default, 38 `release-locked-runtime` and six isolated
v8 cases. The privacy case reads `main.rs`, so it ran again on the final
source in both ordinary builds. Reusing only the remaining unchanged
host cases (7/7/3) covers exactly the original 46/46/9 names. Each Cargo
filter selected at least one passing case and none were ignored. The
filters include `ncc_storage_`, `n02_ui_and_optional_host_checks_share_admission_and_retry`,
`maf_04_`, `dcr_19_`, the backup and partial removal cases,
`r7_07_command_selection`, `n01_`, exit, authority, malformed manifest,
receipt, archive and `vf0114_local_candidate_` checks. The ignored
per-stage receipts retain the full invocation and selected names.

`cargo fmt --manifest-path apps/desktop/src-tauri/Cargo.toml --check`
and `pnpm.cmd lint:rust` passed, including both Clippy configurations
with warnings denied. The three EFC-06 cases passed again on the final
source because the policy parity assertion reads the manager file.
They overlap the earlier 42 renderer cases.

`pnpm.cmd test:native-startup` rebuilt the uninstrumented desktop and
passed on Windows with tauri-driver 2.0.6 and signed EdgeDriver matching
WebView2 158.0.4370.61. It exercised startup, bounded binary delivery,
cancellation, diagnostic crash recovery, local book replacement,
keyboard navigation, image decoding and restoration across restart.
There were no external requests. Vite repeated the existing chunk size
warning above 500 kB. No renderer source changed.

For the paths outside that smoke test, an isolated copy used the same
`main.rs`, Cargo files, build script and built renderer. The temporary
generator under `tmp/evidence/exp0007/windows` redirected the native root
to an owned directory, disabled downloads, provided synthetic package and
admission data, substituted the supervised diagnostic child and added
observation points. The probe used `cargo build --locked --offline --release
--features tauri/custom-protocol,release-locked-runtime` with its own
manifest and target directory. The copy emitted dead-code warnings from
the disabled paths. `node run.mjs m-du9vO7 normal` passed in WebView2.

- The release host's original boolean check and cancellation before the
  ticket claim passed. Play A stopped while a barrier held the first
  cold read. The signal was visible while the lock remained held. After
  release, A retired with one read, no receipt and no child. The first
  Play after opening B reached Ready with 35 accepted units, three fresh
  reads and one child. Repeating A's cancellation left B's service intact.
  This run covered ordinary retirement. The extended five-second timeout
  exercise belongs to EXP-0008.
- After Stop B the Tauri probe exercised actual Windows detection.
  The destination and successful `GetDiskFreeSpaceExW` call both matched
  the synthetic installation root. The renderer continued receiving a
  synthetic report. The real report was checked by the native host tests.
- After Stop B, the removal binding rejected an invalid ID without disturbing the
  installed fixture. The correct ID returned Absent, removed the synthetic
  `cb/9` tree, and left the snapshot Absent and availability false.
  Restoring the saved fixture made the first configuration check succeed.
  No extra child was launched. The native removal tests separately cover
  a live child and competing starts. Cleanup left no new application or
  driver process and no new smoke or probe run directory.

The Windows IPC journey used the ordinary locked build. The isolated v8
command's early return was checked in source and compiled with the v8
feature. Its capability and admission were exercised by Rust tests.
No physical second volume, live download, model, inference, installer
or non-Windows runtime was exercised. The tests used local fixtures.
No settings behavior, contract, release inputs or build options changed.

### Acceptance

The coordinator accepted the integrated candidate after the three
independent stage approvals, the same controller's baseline and
follow-up comparisons, and a fresh integrated APPROVE. The reviewed Rust
digest stayed at `b048c46182a6`. The architecture overview records the
installation and removal owners.

After archiving, 187 local links in the changed Markdown files resolved,
including 30 anchors. The diff and new files passed whitespace checks.
The sandbox could not access the cached package manager. On Windows,
`pnpm.cmd check:evidence` passed with Corepack networking disabled.

Maintainability improved. The Windows probe only needs a destination,
the command is the single place that binds removal to child termination,
and manifest validation can change without editing live installation
logic. The cost is a shared read-only root, a callback returning the
admission guard and explicit visibility within the package owner.
The manager still owns substantial mutable state. Further moves need
their own reason and evidence for the affected behavior.
