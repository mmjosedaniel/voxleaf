# ExecPlan EXP-0008 — Cancel native profile checks before narration starts

**Completed.** [PR #26](https://github.com/mmjosedaniel/voxleaf/pull/26)
merged into `main` as `46ce26f` on 2026-12-13.

The proposal used `2884f9c`. Execution started
at `d2f3bf206944dc2666c3bb7aeecb278c027a5361` on
`codex/exp-0008-cancellable-profile-preflight`. The only change from
`main` at `bab859e` to that base was the closure record for EXP-0005 and EXP-0006.

## Outcome and scope

Resolve the [preflight portion of N01](EXP-0004-narration-corrections.md#stage-2--n01).
When a reader stops narration or replaces a book during a configuration
check, retire that check and release its native resources. The next Play
must be independent of the old result and any delayed cancellation.

EXP-0004 fixed cancellation once the supervisor owns a start. Before that
handoff, `tts_profile_configuration_available` could verify Chatterbox under the
installation lock without receiving a cancellation signal. In a controlled
experiment a hash held for 5.010 seconds delayed the next check by
5.013–5.015 seconds while the service reported stopped. Normal disk latency
was not measured. No child had started.

Limit this repair to configuration checks, their owners and the typed
TypeScript–Rust interface. Preserve [session ownership](../../architecture/decisions/ADR-0065-validated-runtime-and-narration-boundaries.md#session-and-playback-ownership),
[reader behavior](../../product/reader-settings-and-playback-controls.md),
hardware admission, download consent, package integrity, storage formats,
child protocol and [frozen inputs](../../architecture/decisions/ADR-0080-standalone-source-provenance.md).
Keep the refactors in [EXP-0006](EXP-0006-native-runtime-simplification.md)
and [EXP-0007](EXP-0007-native-runtime-boundaries.md) separate. Only work
that changes this ownership or lock boundary depends on the repair.

## Execution and review

Follow [AGENTS.md](../../../AGENTS.md), [planning](../../../.agents/PLANS.md) and
[change review](../../development/agentic-change-review.md). The coordinator
reads the plan, checks the revision, local changes and callers, preserves
a recoverable baseline and obtains an independent `change_reviewer` plan
review. Recheck inputs after interruptions. Use `code_worker` for the
typed client, coordinator, Rust and tests. Keep one writer per worktree.

Use the same `regression_controller` before edits and on each stable patch,
including corrections. Give a fresh `change_reviewer` each stable change
and its results. A fresh `final_reviewer` checks the combined journeys.
The coordinator verifies evidence and decides acceptance. [Git operations](../../development/git-workflow.md)
require separate authorization.

## Stage 1 — Reproduce the gap and agree on the contract

Trace both `checkAvailability` and the `start-service` action in the
[coordinator](../../../apps/desktop/src/tts/product-narration-coordinator.ts).
Follow [TtsProcessClient](../../../apps/desktop/src/tts/transport/process-client.ts)
through the [native command](../../../apps/desktop/src-tauri/src/tts_service_supervisor.rs)
to [installed verification](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/apps/desktop/src-tauri/src/tts_optional_chatterbox.rs).
A service start ID is created only after the check. Include
[command registration and exit](../../../apps/desktop/src-tauri/src/main.rs),
the [release host](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/apps/desktop/scripts/ordinary-chatterbox-release-host.mjs)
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
| An OS read remains blocked | Respect the [five-second cleanup budget](../../../apps/desktop/src/tts/hardware-profile-authority.ts). Report incomplete cleanup truthfully and allow recovery after release. |

**Accept when** the renderer can retire obsolete work without waiting
indefinitely for its original response. Confirm native cleanup independently
of player state. After B succeeds, releasing A or repeating Stop for A
cannot terminate B or change its selected voice.

## Stage 3 — Verify the next action and close N01

Use the [smallest relevant checks](../../development/testing.md) on the original
and final inputs. Reuse valid results. Extend existing cases where possible.
Keep temporary timing probes outside the permanent suite.

- Exercise [CCF-C07](../../../apps/desktop/src/tts/product-narration-coordinator.test.ts)
  and the [process client](../../../apps/desktop/src/tts/transport/process-client.test.ts).
  Preserve immediate invalidation and distinguish a late reply from ongoing
  native work. Check both callers, replacement, repeat cancellation and retry.
- Reuse the [native N01 fixtures](../../../apps/desktop/src-tauri/src/tts_service_supervisor/tests.rs).
  Run focused Cargo filters in default and `release-locked-runtime` builds.
  Check local v8 only if affected. Use barriers to show a cancelled waiter
  exits while the other owner still holds the lock. After a held read returns,
  verify no further hashing, partial receipt, fallback or stale launch.
- Verify affected types, lint, formatting and [release-host compatibility](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/apps/desktop/scripts/ordinary-chatterbox-release-host.node-test.mjs).
  Exercise Play → Stop → replace book → Play with the real Tauri boundary
  on Windows using synthetic inputs. Follow [WebView2 prerequisites](../../development/setup.md#native-smoke-prerequisites).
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
| 1. Baseline and contract | Accepted | Both callers and the two native barriers below |
| 2. Implementation | Accepted | Independent retirement, release and next-action checks |
| 3. Integration | Accepted | Windows held-read journeys and integrated review |

### 1. Baseline and proposed ownership contract

The worktree and index were clean. The commit above is the recovery point.
The ignored `tmp/evidence/exp0008` directory retains the pre-edit probe,
logs and per-stage file snapshots, including additions. Independent plan
review approved execution. The regression controller traced both paths
before edits. EXP-0004's supervised cancellation, EXP-0005's book handoff,
and EXP-0006's shared hash loop are preservation cases.

At the base revision the initial or refreshed availability check uses an observation revision
and a run token. Idle Stop returns early. A late hardware answer can still
dispatch, and a stale check can renew itself. During Play, the scheduler
also checks configuration, then publishes the start transition before
calling the client. Stop skips waiting for that preflight. Both calls use
only `profileId` and flatten rejected IPC into unavailability. The Tauri
handler schedules blocking discovery without a signal. Neither supervisor
shutdown nor Exit owns that work. The release host uses the same boolean
call without a start ID. The narration and reflow browser fixtures emulate it.

On Windows with Cargo 1.97.1, the isolated baseline copy ran
`cargo test --offline --locked … n01_ -- --test-threads=1 --nocapture`
(3 passed). Test-only observers marked lock entry, checked lock ownership
and held the first cold hash. This exercised the actual native function
directly, separately from the renderer. Shutdown returned InvalidState
with stopped lifecycle, free admission and no child. After an imposed
5.010 s, both A and B were pending in both trials. Cold A continued to
another hash and succeeded. B first succeeded in 5.014 s. With a foreign
lock owner, A also completed successfully after release, B in 5.016 s.
The lock was free after both joins. Warm checks reused the receipt without
hashing and a corrupted synthetic installation returned false. These are
barrier timings only. The supervised controls stopped before another file,
rehashed on retry and retired a waiter while the foreign lock was held.

Node 24.18.0 and pnpm 11.15.1 built the shared and EPUB packages.
Focused desktop Vitest on the coordinator, process client and App passed
25 cases (CCF-C07, NLC-03, VF-0106, VCA-05, VF-0093, configuration and
start/shutdown controls). CCF-C07 shows immediate renderer invalidation
and separation from a dispatched start. The ordinary release host's
simulated VF-0081 delayed-success journey passed once. No installed
runtime or real download was used.

#### Reviewed contract

1. The coordinator owns separate availability and start checks. Invalidate
   the revision or run first, including idle Stop, supersession, voice or
   book change and close. Fence delayed admission before dispatch, success
   and failure after it, and synchronous Stop at start publication. Renew
   only a surviving readiness request under fresh ownership. Never restart
   playback as a side effect. Preserve the supervised start ID from dispatch.
2. Reserve a native one-use ticket before sending a cancellable check.
   `reserve_tts_profile_check` returns a validated opaque, fixed-width
   process-local identifier. Keep at most 16 reserved or running checks
   together. Unclaimed reservations expire after 30 seconds. Reject
   saturation as Busy. Never evict live work or reuse an ID. Invalidating
   during reservation forbids dispatch and releases a late ticket.
3. Extend `tts_profile_configuration_available` with optional
   `checkRequestId`. Only a live reservation can become running, once.
   Cancellation before registration removes the reservation. Unknown or
   retired tickets cannot start work, so delayed repeats need no history.
   Keep the omitted-ID boolean call for the release host, including false
   for locked Qwen. Track that work for exit too. Register before blocking
   discovery. Pass the per-operation flag through existing Piper and
   Chatterbox verification. No child, fallback on cancellation, partial
   receipt, installation mutation by cancellation, or shared download flag.
4. `cancel_tts_profile_check` targets one ticket under separate short-lived
   synchronization. Signal before waiting, without taking the installation
   lock. Acknowledge retirement only after the verification guard drops or
   dispatch has become impossible. Repeating cancellation is safe. Exit
   closes admission, drops reservations and signals every worker before
   existing child shutdown, independently of renderer availability.
5. Preserve typed cancellation, Busy, invalid input, internal failure and
   timeout. A valid negative configuration result remains false. Share the
   five-second cleanup deadline with outstanding teardown. Surface incomplete
   cleanup when a read stays blocked. A preflight cannot launch a child on its
   own. Distinguish that pending cleanup from an uncontained service in the
   replacement barrier, so a later check can succeed after release. Preserve
   terminal refusal for an uncontained child. No book, device or path data
   enters the tickets, errors or logs.

Independent plan and contract reviewers both returned APPROVE. The same
regression controller compared the stage with the clean base. The contract
uses `check:` followed by 16 lowercase hexadecimal digits for a nonzero
serial, distinct from start IDs. A ticketed negative configuration result
means missing or inadmissible runtime data. Preserve operational errors as
typed failures where discovery distinguishes them. Repeated cancellation
while a worker is active observes the same work. Success is a unit response
after retirement. A five-second timeout cannot certify release. An explicit
retry uses a new ticket and may have to wait for the original read to return.
Only a verified service and player teardown can allow book handoff with a
preflight still pending.

### 2. Connecting the owners

Rust registers the ticket before scheduling blocking discovery. The worker
owns retirement even if IPC disconnects. A separate mutex protects tickets
and their cancellation flags. A condition variable observes guard release.
Exit also targets privately identified release-host calls. The renderer
installs the check handle before invoking IPC and separates the fenced
result from confirmation of retirement.

The first Rust snapshot passed 18 focused Cargo cases per ordinary mode
and nine in isolated local v8 (five shared fixture cases and four candidate
controls), formatting and Clippy. The independent Rust review requested a
correction because the default environment may legally supply a development
voice after a corrupt installation. The negative assertion now runs only in
locked builds. The regression controller also identified ambiguous read
errors. An isolated locked Windows probe held synthetic payload files with
sharing denied. Chatterbox returned false and Piper returned Invalid, the
same results as corrupt bytes. Both succeeded on release. The correction
separates I/O failure from invalid data for owned checks, retains the package
manager's public codes and emits a fixed code if exit cleanup fails.

The initial integrated source snapshot (`s2a`, digest `92bcf8874e5a`)
passed 64 of 65 renderer cases, Prettier and scoped ESLint. Two test
declarations still assumed the old close type. R7-01 failed on the second
explicit recovery reset and passed when Vitest loaded the original files
at `d2f3bf2`. The stop promise published a terminal state before it could
accept another reset. Independent review also found that a successful
check of a different profile cannot prove prior retirement. The corrections
track the exact acknowledgement through timeout and book replacement and
treat native Busy as contention while preserving paused intent and a
healthy loaded voice.

The first renderer correction fixed R7-01 and the close types. It passed
93 of 94 selected tests. In the extended RAF-04 case the first Resume
after a native Busy response was ignored. Temporary state tracing confirmed
that a refresh started during Stop could publish readiness while the old
player still owned teardown. The second correction joins that Stop before
readiness. It also keeps the focused paragraph action mounted and disabled
during an inconclusive recheck and gives passage controls the right hint.
The original paused target and the subsequent visible-passage target
were checked at preparation. No test timeout was increased.

The reviewed desktop inputs (`s2c`, 22 files, path and SHA-256 manifest
digest `127af46dc633`) passed the following checks on Windows.

- `cargo test --locked --offline --manifest-path apps/desktop/src-tauri/Cargo.toml`
  with focused N01, supervised start/exit, N02, Piper, configuration,
  receipt, cleanup, integrity and removal controls passed 29 default and
  30 with `--features release-locked-runtime`. The isolated debug build
  with `tauri.local-chatterbox-v8.conf.json` and
  `--features local-chatterbox-v8-candidate` passed seven shared N01
  fixtures and four v8-specific cases. The shared fixtures substitute
  discovery inputs. The separate controls exercise v8 admission and
  receipt handling. Windows tests deny access to synthetic manifests
  and payloads, distinguish operational failure and retry on release.
  Cargo formatting and `pnpm.cmd lint:rust` passed in their required modes.
- `pnpm.cmd --filter @voxleaf/desktop exec vitest run` with targeted
  filters across seven files passed 97 cases. They include CCF-C07,
  pre-registration cancellation, active and idle checks, Settings,
  stale responses, readiness refresh, NLC-03, VCA-05, R7-01, RAF-04,
  failed and delayed cleanup, paragraph and passage controls. Desktop
  typecheck, Prettier and ESLint passed on the affected scope.
- Four focused Playwright cases passed in Chromium. The combined
  CCF-C07/C09/C20 and RIA-03 journey covered rendering at 100% and 75%.
  Only the 75% branch cancelled a held preflight. EFC-07 covered a
  Settings recheck and R7-04 covered reflow. Vite reported the existing
  bundle size warning. These checks use browser doubles.

The same regression controller checked the original inputs, both Rust
snapshots and each renderer correction. The first Rust and renderer
reviews and the intermediate renderer review requested the corrections
above. Fresh reviews approved the corrected Rust and combined stage 2
inputs. [ADR-0083](../../architecture/decisions/ADR-0083-cancellable-profile-checks.md)
records the ownership decision. No dependency or child wire format changed.

### 3. Windows integration and the next Play

The stage 2 desktop inputs were unchanged. An ignored copy of the native
crate built with `cargo build --locked --offline --release --features
tauri/custom-protocol,release-locked-runtime` ran under tauri-driver 2.0.6
and matching WebView2 and EdgeDriver 158.0.4370.61. The temporary generator
and runner in `tmp/evidence/exp0008/windows` used separate data directories,
a synthetic host report and package, disabled downloads and substituted
the diagnostic child. Probes observed dispatch, cancellation, retirement,
lock ownership, cache state and child launch. A barrier after the first
bounded read simulated a read that could not return to the caller. The
actual Tauri handlers, verifier, supervision and built renderer ran together.
The first harness attempt set preferences after the reader had loaded
them. Reloading the synthetic preferences before opening the first book
corrected that setup without changing the application.

Both `node run.mjs m-aEOa7Y normal` and `node run.mjs m-aEOa7Y blocked`
passed. Each exercised the ordinary host's release boundary, the existing
boolean configuration command and cancellation before a late ticket claim.
Play in A then stopped during the cold hash. Times below are observations
from the WebDriver Stop action, including transport and polling. The imposed
holds do not measure storage performance.

| Observation | Early release | Blocked beyond the cleanup deadline |
| --- | --- | --- |
| Native signal observed | 69 ms | 61 ms |
| Cleanup while held | No early release | Visible warning at 5,117 ms, native timeout confirmed, idle with zero units and no acknowledgement |
| Book B | Opened after A retired | Replacement requested while A held the lock, B queued for it |
| Barrier opened / lock release observed | 89 / 109 ms | 5,184 / 5,208 ms |
| First Play in B | Ready, 92 synthetic units | Ready, 81 synthetic units |

In each run A stopped after one read, left no receipt and dispatched no
service or fallback. B performed three fresh reads. Only B started a child.
Repeating cancellation of A preserved B's service instance and selected
voice. The final Stop retired B. The native waiter case separately proved
that a cancelled waiter finished before the unrelated lock owner released
its guard. The renderer tests independently covered delayed replies.

`pnpm.cmd test:native-startup` then rebuilt and passed on the uninstrumented
checkout. The four frontend files matched the instrumented run byte for
byte (manifest digest `806c29997da8`). No new driver, app process or smoke
profile remained. This smoke covers general startup, fake-service recovery,
reader interaction, replacement and restart. The two instrumented runs
provide the held-read evidence. No actual model, GPU inference, download,
installer or audible output was tested. An OS call can still hold the
lock until it returns. Cleanup timeout reports that uncertainty and a
later check may wait for release.

### Acceptance and follow-up

The coordinator accepted the local implementation of N01 on 2026-12-13.
The original plan, stage 1 contract, corrected native patch, corrected
stage 2 integration and stage 3 reviews returned APPROVE. The same
regression controller compared each stable change and correction with
the base, through the next Play, and found no remaining material regression.
A fresh final reviewer returned APPROVE on the combined candidate
(`s3`, 27 paths including the new ADR, manifest digest `0b0cc636223a`).
The desktop files matched `s2c` throughout. `pnpm.cmd check:evidence`
and `git diff --check` passed. Archiving this record and updating links
do not change those desktop inputs.

The repair adds two local commands and a bounded registry. It leaves
the supervised start contract and the release host's boolean call intact.
The application and test changes span 22 files with no new module or
dependency. The extra state distinguishes a stopped player, a retired
check and a contained service. A successful check of a different profile
cannot establish retirement. The renderer tests cover notice removal
after late acknowledgement independently of the Windows timing probes.
An exit cleanup error has a fixed diagnostic code. A windowed process
may have no visible console.

The existing Settings flow can validate a repeated selection of the same
unloaded Chatterbox profile before requesting Stop. That selection may
itself wait for the installation lock. It is separate from changing the
voice or cancelling a profile check. No change to selection or download
ownership was made here.

[EXP-0007](EXP-0007-native-runtime-boundaries.md) reassessed the Windows
destination dependency, removal coordination and immutable manifest
parsing against the accepted changes. Keep admission through deletion.
Reconsider runtime resolution and installed verification only if the
cancellation signal, lock and receipt remain under coherent ownership.
Keep process extraction conditional on its own benefit and evidence.
These later changes were separate from EXP-0008.
