# ExecPlan EXP-0004 — Resolve narration and Settings findings

**Completed.** [PR #23](https://github.com/mmjosedaniel/voxleaf/pull/23)
merged all five accepted stages into `main` as `2884f9c` on 2026-12-13.
The [preflight portion of N01](#stage-2--n01) remains open in
[EXP-0008](../EXP-0008-cancellable-profile-preflight.md).

Execution started on 2026-12-13 at `8d71e14`. The planning branch
`codex/exp-0004-narration-corrections` started at `ff98085` on `main`,
after [EXP-0003](EXP-0003-desktop-src.md).
The checkout and index were clean. The independent plan review returned
APPROVE. Source snapshots cover desktop TS, styles, native source and
browser journeys. The initial SHA-256 prefix was `1537c638a661`.

## Outcome and scope

Protect the next book, playback attempt and saved choices when a previous
operation finishes late. Resolve the three functional questions from
EXP-0003 and assess its [landmark finding](EXP-0003-desktop-src.md#residual-findings)
as F04. Use N01 and N02 for the two native audit findings to keep their
evidence separate from F01 and F02.

Start with F03 and N01. Keep each correction independently reviewable.
Allow a native fix here only if the existing operation owner, locking
model and typed contracts suffice. If a fix requires a new cross-process
cancellation identity, admission policy, lock order or IPC result, record
the reproduction, proposed contract, callers and acceptance cases for a
dedicated repair plan before changing that boundary. Hold overlapping
work in [EXP-0006](../EXP-0006-native-runtime-simplification.md) until the
affected behavior has a verified baseline. Unrelated work may proceed.

Leave component decomposition to [EXP-0005](../EXP-0005-desktop-src-architecture.md)
and Rust simplification to EXP-0006. Keep the current folder layout.
Preserve the [reader contract](../../product/reader-settings-and-playback-controls.md),
[glossary](../../product/glossary.md), [startup rules](../../architecture/decisions/ADR-0004-start-after-audio-lead.md#decision),
storage formats and [frozen inputs](../../architecture/decisions/ADR-0080-standalone-source-provenance.md).

## Execution and review

Follow [AGENTS.md](../../../AGENTS.md), the [plan guide](../../../.agents/PLANS.md)
and [change review](../../development/agentic-change-review.md). The coordinator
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
[Git operations](../../development/git-workflow.md) require separate authorization.

## Stage 1 — F03, language changes across book replacement

Trace `handleNarrationLanguageSelection` in [App](../../../apps/desktop/src/App.tsx),
[Settings actions](../../../apps/desktop/src/settings/narration-settings-actions.ts)
and [preference updates](../../../apps/desktop/src/tts/hardware-profile-compatibility.ts).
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

Trace two entry points independently. The [coordinator](../../../apps/desktop/src/tts/product-narration-coordinator.ts)
checks configuration before there is a service start ID. Later the
[supervisor](../../../apps/desktop/src-tauri/src/tts_service_supervisor.rs)
calls `ExactRuntime::for_profile_cancellable`. The existing pre-spawn check
protects launch. Trace work remaining inside [installed discovery](../../../apps/desktop/src-tauri/src/tts_optional_chatterbox.rs)
and shutdown through the [process client](../../../apps/desktop/src/tts/process-client.ts).
Check whether invalidating the preflight in the renderer leaves native
work occupying the installation lock after Stop.

Use the [held Piper read](../../../apps/desktop/src-tauri/src/tts_service_supervisor/tests.rs)
as a pattern. With a synthetic installed tree, cancel preflight, a cold full
hash and a start waiting for the installation lock separately. Compare a
valid cached receipt and an invalidated receipt. Observe when Stop returns,
when work actually ends and when admission is free. Measure cleanup against
the [five-second limit](../../../apps/desktop/src/tts/hardware-profile-authority.ts).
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

In [host detection](../../../apps/desktop/src-tauri/src/host_profile_detection.rs),
compare the UI command's `ActiveProbeGuard` with the direct detection call
in `optional_cuda_bf16_profile_admitted`. Hold a synthetic probe open.
Overlap the UI compatibility command with optional selection and download
admission in both orders. Count actual detections across entry points,
including failure and retry. Trace [host errors](../../../apps/desktop/src/tts/host-profile-client.ts)
and [download confirmation](../../../apps/desktop/src/tts/optional-chatterbox-client.ts)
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

- **F01.** Compare [hydration](../../../apps/desktop/src/settings/app-preference-effects.ts),
  the coordinator and visible startup and speed controls against the
  [preference contract](../../product/reader-settings-and-playback-controls.md#preferences-and-reset).
  Exercise each store independently at the 256-byte UTF-8 limit and above
  it, including multibyte input, newer versions and partial reset. Preserve
  protected bytes and disable only the affected choice with and without a
  narrator. A blocked edit must not change speed in memory. Keep recovery
  from transient storage failures and the separate appearance policy.
- **F02.** Force profile write and restoration failure. Compare saved state,
  `canPersistSelection` and `preferenceStatus` with the message in
  [hardware controls](../../../apps/desktop/src/tts/HardwareCompatibilityControls.tsx).
  Distinguish unavailable storage, oversized data and a newer version.
  Verify recovery on a successful reread and independent language selection.

**Accept when** the rendered choices, persisted bytes and feedback agree
after each failure, retry, reset and reopen. Verify no implicit restart.

## Stage 5 — F04 and integration

Inspect [the narration bar](../../../apps/desktop/src/tts/ProductNarrationControls.tsx)
and [expanded details](../../../apps/desktop/src/tts/AdaptivePreparationControls.tsx).
EXP-0003 observed two regions named “Local narration”. Inspect the browser
accessibility tree with details closed and open. Assess landmark navigation
with assistive technology where available. An ambiguous test selector alone
does not demonstrate user harm. Change semantics or labeling only for a
confirmed issue. Preserve keyboard toggling, focus and live feedback.

Recheck the affected Settings → Play → Stop → replace book → retry journey
with the combined changes. Verify that closing Settings leaves an in-flight
reset protected and that passive scroll cannot seek or restart narration.

## Checks and execution record

Use the [smallest applicable checks](../../development/testing.md) on matching
inputs before and after each correction. Build packages on a fresh checkout.
Use `pnpm.cmd --filter @voxleaf/desktop exec vitest run` with the affected
App, Settings, compatibility, optional client or control suites. Extend an
existing case where possible. Run the relevant Playwright journeys in
[reader narration](../../../apps/desktop/tests/browser/reader-narration-bugfixes.smoke.spec.ts)
and desktop type checking for affected frontend contracts. For native
paths use focused Cargo filters in both configurations as described in
[EXP-0006](../EXP-0006-native-runtime-simplification.md#verification).
Check affected Windows integration on WebView2. A synthetic smoke run
cannot establish real voice, GPU or screen reader behavior.

Update this [record](../../development/evidence-retention.md) with the base,
trigger, original and final results, checks, review verdicts and gaps.
Keep private evidence local. Identify the exact paths cleared for later
refactoring. A deferred repair remains open until verified separately.

| Finding | Status | Evidence or next decision |
| --- | --- | --- |
| F03 | Confirmed and corrected | Delayed work fenced, replacement and explicit Play verified |
| N01 | Partially corrected | Owned starts corrected. EXP-0008 covers preflight cancellation |
| N02 | Confirmed and corrected | Shared detection, continuation and consent verified |
| F01 | Confirmed and corrected | Independent protection at hydration, on write and on reset |
| F02 | Confirmed and corrected | Accurate feedback and recovery after a valid reread |
| F04 | Confirmed and corrected | Chromium and Windows expose distinct landmarks |
| Integration | Accepted | Corrected candidate approved and verified through retry |

### Baseline and review

The coordinator checked the current branch and revision after resumption.
Only plan documents and planning guidance differed from the approved
EXP-0003 source at `aca4c59`. The matching 12 Chromium journeys and
Windows WebView2 startup receipt from that change provide the original
integration baseline. New triggers use focused checks on the original
implementation. No model downloads or real voice inference are needed.
The Windows host uses Node 24.18.0, pnpm 11.15.1 and Rust 1.97.1.
The same regression controller traces each scope before changes and
compares the stable patches. Independent reviewers check each stage.
Local inputs and receipts stay under `tmp/evidence/exp0004/`.

### Stage 1 — F03

The original App allowed A's delayed Stop to write Spanish after the
reader opened B. English was lost in Web Storage and the reopened dialog.
The dialog retains its pending selection across close, so a second UI edit
waits. A separate direct compatibility test showed an older acknowledgement
could replace a newer English voice or reset while storage still held
English. A narrator attaching before that receipt could observe the old
selection. Dialog-only close and failed Stop retained their expected behavior.

App now invalidates profile and language work together. Settings checks
ownership before writing and before recheck or refresh. An attached
narrator waits for the current language receipt and only the latest write
or reset publishes. Production Web Storage commits synchronously. A valid
global choice already written survives replacement. The delayed tests hold
the acknowledgement. A future provider capable of out-of-order physical
writes would need a guarded commit or serialization at that boundary.

Original focused Vitest had 49 passes and two failures. Expanding the
receipt case to attach, select and reset reproduced all three failures
before production edits. All 53 final cases passed across App, Settings
actions, language storage and both coordinators, including SAF-09, NSL-02,
CCF-C12 and explicit playback after a language change. Desktop typecheck
passed. The App fixture verifies Play dispatch. The compatibility fixture
checks eligible Piper admission. Regression comparison and independent
review approved source `1cc1e4e797ab` within the current storage contract.

### Stage 2 — N01

Both default and `release-locked-runtime` Cargo runs reproduced two
failures. With Stop requested during the first cold hash, the supervisor
reported Busy and fenced launch, but verification hashed another file and
published a full receipt. The next synthetic start reused it. When another
operation held the installation mutex, a cancelled start still held
admission after 5.005 s and 5.001 s respectively. A warm receipt avoided
rehashing and mutation was rejected.

**Deferred preflight repair.** The renderer invalidates a pending
configuration check and can finish Stop before that check resolves
(CCF-C07). In a separate temporary native experiment, a held preflight
kept the installation mutex while the supervisor showed stopped and
admission was free. The second configuration check took 5.013–5.015 s
when we deliberately held the first hash for 5.010 s. These figures measure forced
contention. Normal disk latency remains unmeasured. No child was involved.

A dedicated plan must give `TtsProcessClient` and
`tts_profile_configuration_available` a bounded operation identity before
dispatch, distinguish cancellation from unavailability, and define
retirement before registration, acknowledgement and cleanup on Stop,
replacement and exit. Cover the coordinator's availability and start
callers, late and duplicate cancellation, simultaneous checks, cache
integrity, honest timeouts during blocking I/O and the next Play in both
runtime configurations. Hold overlapping EXP-0006 work on preflight and
its ownership boundary. Keep unrelated checks and downloads independent.

**Owned start.** The supervisor passes the pending start signal through
v9 and candidate v8 discovery. A cancellable wait checks the existing
mutex every 10 ms. Cleanup, tree stamps, verification and receipt use
observe cancellation. Cancellation bypasses development fallback. Stop
still reports Busy until the verifier relinquishes ownership. A single
synchronous OS call can still exceed the deadline.

With `cargo test --locked --manifest-path apps/desktop/src-tauri/Cargo.toml`
and focused filters, seven original controls passed per configuration.
The final 12 per configuration passed on `6d9cd19241ac`, including both
`n01_` cases, Piper, removal, concurrent discovery, integrity, cleanup and
independent download cancellation. Admission was free after 10.46 and
10.42 ms with the mutex still held. Releasing the first hash barrier gave
a stopped receipt within 0.24 ms, with no further file hashed. Retry
verified afresh and launched a synthetic session in 3.83 and 5.41 ms.
Late Stop for A left B active. Four separate `vf0114_local_candidate`
cases passed with the debug unbundled v8 configuration. Ten unchanged
Vitest coordinator and process-client checks passed. No measurements
include real inference or a model download. Regression comparison and
independent patch review approved the scoped correction and deferral.

### Stage 3 — N02

On `6d9cd19241ac` eight adjacent native tests passed in each
configuration and 21 focused renderer controls passed. A held synthetic
host probe then reproduced four overlaps in both builds. The Tauri UI
command and optional selection or download each reached detection when
the other was held, in both orders. With the UI first, the download
reached the local transfer double once. An injected blocking-worker
failure released the guard and retry made a new detection.

Two extended Chromium journeys reproduced the user impact. A Busy
recheck shut down healthy Piper once and showed a failed check. A Busy
selection lost Review, and a Busy download hid Download and Cancel even
though the native confirmation was valid.

Host detection now acquires the existing nonblocking guard once.
A private Rust result distinguishes contention from a genuine negative
report. The two commands retain their existing Busy errors. The manager
still binds consent before detection and rechecks it before staging.
A confirmation expires on loss of its operation identity. There is no
time-based expiry in this contract.

Eight native cases passed per configuration. The shared test replaces
a guard-only assertion with actual Tauri detection and optional admission,
worker failure and retry. Each overlap now makes one detection and no
competing transfer. The retry makes one fresh detection. The existing
five-pass, RAF-16 and November consent cases cover retained, cancelled,
obsolete and replacement tokens. An incompatible synthetic host fails
before staging. The separate v8 selection case, Rust formatting and
Clippy with warnings denied in both configurations passed. The native
source is captured in the `5b42af17a22e` snapshot.

The renderer keeps measured facts for continuation on Busy. New starts,
activation and acquisition require a fresh successful check. A failed
probe clears old facts. Resuming and both recheck controls skip recovery
reset on Busy. The optional client rereads the native snapshot and only
retains the matching confirmation. A rejected transfer never retries
automatically.

On `7e32fc4b724f`, 39 focused Vitest cases and both Chromium journeys
passed. Additional Settings checks exposed six failures. The reviewer
requested changes. We removed an extra activation restriction while a
check is pending, read the latest snapshot once after recheck and fixed
the mounted visibility fixture to return its typed value. All 14 affected
App and dialog checks passed on `12e97d01c34d`, as did desktop typecheck
and the CFR-16, VAF and EFC-07 Chromium journeys. The earlier component
and Rust results still apply to their unchanged inputs. Regression
comparison and a fresh independent review approved the correction.

### Stage 4 — F01 and F02

On `12e97d01c34d` 27 adjacent Vitest cases passed. Eight of ten
coordinator and hydration triggers failed on original production inputs.
The repositories preserved protected bytes. For F01, fallback and
attached startup settings and speed accepted edits after an oversized
read. After hydration, denied writes or resets left stale permissions.
A denied 85% speed was published twice and displaced a pending 75%
selection. Both valid 256-byte peer records remained usable. Tests use
257 ASCII bytes, 257 multibyte UTF-8 bytes and a future schema.

For F02 a refused profile write left stale feedback. SAF-09 held the
reversible write acknowledgement, replaced its owner and denied removal
of the written bytes. The previous profile remained active. Rechecking
while the store still rejected reads incorrectly enabled persistence.
Two of four rendered cases failed. A fallback startup control remained
editable during replacement, and a controlled unavailable profile
rendered the newer-version explanation. Oversized and future profile
messages were already distinct.

Both original Chromium journeys showed an enabled control with protected
bytes. On `a3c639d53f83`, 84 focused Vitest cases, the desktop type
check and both browser journeys passed. RAF-03/06/07 verified transient
speed recovery, a multibyte oversized speed, an independent reset to
Quick and no automatic start. SAC-15 verified independent appearance
protection, a locked startup value after reopening and speed reset to
100%. SPM-F1 covers the startup control during handoff without an attached
narrator. Speed exists only in the attached bar. The dialog uses controlled
profile states. SAF-09 supplies actual Web Storage rollback semantics,
an independent language write and an unsuccessful then successful reread.

Both speed and startup permissions now derive from their status. A shared
predicate in the existing preference envelope distinguishes protected
values from transient failures. Speed checks the current write receipt
before changing the player. An unavailable store still permits a session
rate. Profile write or restore denial protects the profile until a
successful reread and gives an explicit recovery step. The profile store
retains its existing UTF-16 limit. Appearance policy is unchanged.
Regression comparison and independent patch review approved this stage.

### Stage 5 — F04 and integration

On `a3c639d53f83` six adjacent control checks passed. A local keyboard
journey inspected Chromium's accessibility tree and the Windows UI
Automation provider on an isolated Chromium window. The collapsed bar
exposed one region. With details expanded, walking the parent and child
regions gave identical names and identical level-three heading entries.
Only the first destination contained Playback speed. A user navigating
the landmark list could not distinguish the two by name.

On `f4c6d7759aea` the inner heading supplies “Narration details” while
the outer region retains “Local narration”. Both trees showed the unique
destinations in order. Enter and Space toggled the details with focus
retained. Escape returned focus from Settings. Polite status nodes and
busy transitions remain covered. UI Automation verified the exposed
semantics. Screen reader speech and human navigation were not measured.

Twenty-four targeted Vitest cases passed on the integrated source.
Fourteen Playwright journeys passed, including pending reset across
Settings close, passive scroll, Stop and next Play, real browser audio
worklet speed changes with synthetic data, language and optional status.
Two additional local checks passed before and after F04. The combined
journey selected Spanish in Settings, started Piper, paused and scrolled,
stopped, replaced the book and verified the saved selection. Only the
next explicit Play started B. Two starts and two shutdowns were observed.
Desktop typecheck and Prettier and ESLint on the 24 affected TS/TSX
files passed. Vite retained its existing large-chunk warning.

`pnpm.cmd test:native-startup` built the Tauri release executable and
passed on Windows WebView2 with a matching EdgeDriver. The fake service
exercised binary delivery, cancellation and crash recovery. The smoke
also covered keyboard and narrow reader layouts, local file replacement,
position and preferences after restart, and cleanup. It reported no
external requests or errors. It did not exercise an installer, a physical
GPU or a real voice. The N01 and N02 timings and overlap results come
from the controlled Rust cases above. The stage 5 independent reviewer
returned APPROVE for `f4c6d7759aea` and the product guidance. The live
195-file source digest matched the captured candidate before and after
review. The same regression controller found no new regressions.

### Reproduction and coverage

Use the desktop Vitest command above with the affected files and
`-t` filters for F03, N02, F01, NSL-01 and the adjacent cases named in
each stage. For the integrated browser sample use
`pnpm.cmd --filter @voxleaf/desktop exec playwright test tests/browser/reader-narration-bugfixes.smoke.spec.ts`
with `--grep` for MPA-01/03, NSL-03, MAF-11, RCF-17, CAF-3, VF-0044
DCR-03, CCF-C12 / NSL-04, RAF-04 VCA-06, VAF optional recheck, CFR-16,
RAF-02 RCF-05, PSC-03 primary, EFC-07 successful Settings and CHAT-AUDIT
shared fallback. Use `pnpm.cmd --filter @voxleaf/desktop typecheck`,
`pnpm.cmd exec prettier --check` and `pnpm.cmd exec eslint` for the
affected sources. Cargo used `-- --nocapture --test-threads=1` with
`n01_`, `n02_` and the corresponding adjacent filters. Repeat with
`--features release-locked-runtime` before the separator.

Compared with `8d71e14`, the 18 production TS/TSX files changed by
+572/−257 lines, four production Rust files by +143/−61 and one CSS
file by +1/−1. The total of +716/−319 includes test-only hooks in
production files. The 16 test files changed by +1473/−125.
Nine new Vitest declarations cover eight delayed selection cases, six
contention cases and eight preference cases, including two timings for
player failure. The existing profile feedback test gained two cases.
Two new Rust tests cover cancellation during verification and lock
contention. A single Rust matrix replaces the guard-only test to cover
actual entry points. Six browser journeys and two landmark assertions
extend existing coverage. A new browser case follows a denied Play into
a second book, a sequence that previously lacked rendered coverage.
The permanent suite gained 24 Vitest cases, two Rust cases and one
browser journey overall. Earlier coverage did not hold acknowledgement
and cancellation at the affected boundaries, distinguish continuation
from fresh admission under contention, or exercise independent storage
limits and playback failure on either side of a write. We extended
the existing journeys where they already exercised the next action.
The local timing, accessibility and combined journey probes remain
outside the permanent suite. No new dependencies, IPC commands or
storage formats were introduced.

### Integrated review and corrections

The first final reviewer returned REQUEST_CHANGES on `f4c6d7759aea`.
The same regression controller traced all three reports before edits.
The coordinator reproduced each on that candidate. A Busy response on
Play suggested choosing a compatible profile. A replacement book then
reported a missing configuration. No child started. After a fresh check,
the same Piper voice worked. An installed local v8 candidate reported
damaged files on a Busy activation, even though a reread found the
package intact. The genuine invalid-package case behaved as expected.

The speed edit exposed a regression in stage 4. When a backend failure
preceded the next coordinator tick, the player rejected 85% but the
saved value changed. Retry used 100% while reopening restored 85%.
The same case passed on the pre-stage source `12e97d01c34d`. The
first temporary comparison intercepted Vite's worklet URL and ran no
tests. Limiting substitution to source modules restored the normal
worklet handling. We also narrowed a test selector that matched the
unrelated diagnostic export button.

With consolidated tests, four cases failed on the first candidate.
Both speed timings passed on the stage 3 sources. On the corrected
`5470b7968f46`, the coordinator rejects a speed edit before writing
if the current player has failed. When failure follows a committed
write, the next run and reopen both use the saved speed. The playback
failure still enters ordinary recovery.

Busy is now a distinct renderer availability. The coordinator uses Stop
to release the blocked start without claiming a provider failure. A
late Busy response during explicit recovery preserves the spent attempt.
The bar directs the reader back to Settings. The v8 control shows Busy,
keeps removal and acquisition hidden, and requires a fresh check and
explicit activation. Genuine verification failure retains its guidance.

The same regression controller found no additional regressions. The 72
focused Vitest checks included F01, N02, VF-0114, CCF-C07, VCA-01,
R8-08 and speed fallback. Nine Chromium checks passed for the Busy
journey, MPA-02, EFC-07, VAF, CFR-16, RAF-03/06/07, CCF-C12 / NSL-04,
PSC-03 and VF-0044. The two local journeys confirmed zero service starts
or shutdowns during contention, the same English Piper voice on explicit
retry, and the saved Spanish voice across replacement. Desktop typecheck,
ESLint and Prettier passed. The only formatting adjustment after Vitest
was wrapping a mock declaration. Native sources and contracts were
unchanged from stage 3. Counts from overlapping checks are separate.
The rebuilt Tauri executable passed `pnpm.cmd test:native-startup`
on `5470b7968f46` with the same WebView2 coverage and limitations.
An independent change reviewer returned APPROVE on the six-file
correction. All 195 captured inputs matched before and after review.

### Compatibility checks and the recovery attempt

Integrated reassessment requested changes to two additional N02
orderings. On `5470b7968f46`, after an audio failure, Restart remained
enabled during a pending host check and after a Busy result from either
Settings or a visibility change. Clicking it lost the previous recovery
attempt. A later successful automatic check did not bring it back. The
service count stayed at one. The previous visibility binding only
reconciled at settlement. Skipping Busy reconciliation also preserved
stale eligibility. The [recovery rule](../../product/reader-settings-and-playback-controls.md#navigation-and-recovery)
requires an unspent attempt to survive both states.

A separate Chromium probe held Play's configuration read, began a
second hardware check, released the read and then returned Busy. The
pending decision was interpreted as provider failure. The bar advised
selecting another profile, with zero service starts and shutdowns.
The same regression controller traced both sequences before edits.

On `22bdea19e075`, the coordinator observes compatibility changes from
its initial availability check until close. It publishes only changes
in effective availability. The bar and the direct recovery command
consult the same decision. Pending or Busy keeps an existing recovery
episode intact. A second pending check at the end of configuration
releases the current preflight through Stop. It does not queue a start
for later. An already admitted recovery attempt stays spent.

We extended the late Busy and R8-08 tests. All 43 selected Vitest
checks passed, including CCF-C07, N02, VCA-01, R7-01, R8-08 and F01.
All seven Chromium cases passed for R8-08, N02 Busy at Play, MPA-02,
EFC-07, VAF, RAF-04 and CHAT-AUDIT shared fallback. Four local journeys
passed. Restart was disabled during the pending check and both Busy
responses. The original recovery survived a blocked click, the next
automatic check enabled Restart, and only the explicit retry started
the service. The overlapping configuration case showed checking, then
Busy, without profile failure or service activity. Explicit Play after
a valid check succeeded. The combined book replacement journey, type
check, Prettier and ESLint passed.
The release executable passed the WebView2 startup smoke. The regression
controller confirmed both corrections. Independent patch review requested
changes for another ordering involving the same check.

### Overlap during preparation

While the service was still preparing, an automatic recheck began
verifying the current profile. Its configuration result was held until
audio was playing. A second host check was then either pending or Busy.
When the first result arrived, the coordinator discarded the affirmative
configuration and stopped healthy playback. Both controlled browser
cases on `22bdea19e075` saw one premature shutdown. The regression
controller traced the stale continuation decision before changes.

On `255cb665d2b3`, a temporary check explains why a profile cannot
be admitted. Once an admitted configuration read returns, its actual
result is used. The ownership, language and profile checks remain in
place. A new Play still needs fresh admission. Three controlled cases
exercise both orders of contention and a real configuration denial.
All 36 Vitest checks passed, including the new cases, VF-0106, SAF-14,
CCF-C07, NLC-03 and NCC-02. R8-08, N02 Busy at Play, EFC-07, VAF and
CHAT-AUDIT shared fallback passed in Chromium. All six local journeys
passed. The service kept playing with zero shutdowns in both overlap
cases. A later negative host report and an explicit Stop each shut
down the service once in their respective runs. Desktop typecheck,
Prettier and ESLint passed.
The release WebView2 smoke passed on this source. The independent
reviewer approved the correction. Regression comparison confirmed
the active session outcomes and identified an idle presentation gap.

With no active session, an older positive configuration result could
enable Play and show an available profile during a newer pending or
Busy check. Both Chromium probes confirmed this on `255cb665d2b3`.
The fresh gate on Play prevented dispatch in both cases. The remaining
problem concerned the displayed state and the action offered to the user.

On `ba51bcb257ea`, the idle bar, direct Play, visible passage and
paragraph starts consult the same effective availability as Restart.
Pending admission disables these idle actions before they can change
position. The underlying configuration remains valid for a healthy
loaded owner. A successful check alone starts nothing.

The existing overlap cases now check the idle actions after Stop.
All 49 selected Vitest cases passed, including the N02, NLC-03,
NCC-02, VF-0106, RCF-02, B04, PSC, SAF-14 and F03 cases. All nine
Chromium cases passed for R8-08, N02 Busy at Play, EFC-07, VAF, PSC-03,
VF-0044, RAF-04, CCF-C12 and CHAT-AUDIT shared fallback. The eight
local journeys covered the paired idle, playing and recovery orders,
the delayed preflight and the two-book sequence. Both idle probes saw
Play disabled, no service activity and a successful explicit retry.
The same regression controller reported no further regression.
Desktop typecheck, Prettier and ESLint passed.
The WebView2 release smoke passed. Independent review requested a
correction to the idle decision after Stop. SAF-14's double did not
expose the current host status.

Two Chromium probes reduced reported free memory to 1 MiB while Piper
was loaded. Continuation was allowed. After Stop, the new idle guard
interpreted the earlier low startup capacity as a missing configuration.
Play was disabled even when memory was available again. Both cases
stayed at three probes and one service start on `ba51bcb257ea`. The
same regression controller traced the mismatch before correction.

On `8aca284e122f`, an idle Play is blocked during pending and Busy
checks. After Stop it may recheck startup capacity, even if the loaded
model left too little memory for another start. Restart still requires
a currently admitted profile before consuming a recovery attempt.
SAF-14 now exposes the host state for both outcomes. In Chromium the next
explicit Play made exactly one fresh probe in each case. Restored memory
allowed a second service start. Low memory left the service count at one.

All 34 selected Vitest cases passed, including SAF-14, NCC-02, N02 and
the Stop and replacement controls. Five tracked Chromium cases passed
for N02 Busy at Play, VAF, R8-08, PSC-03 and CHAT-AUDIT shared fallback.
Eight temporary probes passed on the first run. Two more timed out when
a diagnostic queried the Play button after the action had removed it.
Removing that diagnostic let both capacity probes verify the service and
probe counts and the resulting state. Desktop typecheck, Prettier, ESLint
and the release Tauri WebView2 smoke passed. The regression controller
confirmed the correction with no additional findings.
Independent patch review returned APPROVE. All 195 captured inputs
matched the working tree before and after review.

### Resume after paused navigation

Integrated review returned REQUEST_CHANGES on `8aca284e122f`. Moving to
another passage while paused releases the player. Resume then requires a
new service start. The earlier check only protected idle Play. The same
regression controller traced the two pause paths before changes.

In Chromium a visibility check left Resume enabled while pending and
after Busy. Clicking at either point, or receiving Busy from the check
started by Resume itself, cleared paused intent and removed Resume.
A successful manual compatibility check without a click kept paused
intent but removed the control. The existing recovery reset discarded
the retained pause. In all cases the service count stayed at one until
the next explicit action. Play still used the same offset in this fixture.
The demonstrated loss was the pause and its action. A pause with a loaded
player resumed through Busy without a second start. Stop during the
pending Resume prevented any restart.

On `27e7cd5c2686`, paused navigation uses the same temporary admission
check as idle Play. The bar keeps Resume visible and disabled while
explaining the wait. A successful compatibility check preserves the
paused state. If a check returns Busy after Resume, only that attempt
can restore the paused state after cleanup. Stop, replacement and
cleanup failure take precedence. A loaded pause can resume locally.

We extended the existing RAF-04 coordinator and browser tests. The 59
Vitest checks passed, including PSC-01/02/03, RAF-04, N02, MPA-03,
NCC-02, SAF-14 and failed cleanup. The eight browser journeys passed
for MPA-01/03, RCF-17, N02 Busy on Play, PSC-03, RAF-04, VAF, R8-08 and
CHAT-AUDIT shared fallback. All ten local checks passed. In the four
cases requiring a new start, Resume prepared the selected offset only
after an explicit retry. The loaded pause kept one service with no
shutdown. Stop during a pending Resume left the session inactive
through the next successful check. The separate playback and capacity
controls passed. Desktop typecheck, ESLint and Prettier passed.

The release WebView2 smoke passed. Regression comparison confirmed
the paused target and identified a related mismatch. A successful
Settings or visibility check could leave a healthy loaded player
waiting for configuration. Both Chromium probes found Resume disabled
until that read completed, even though the player could resume locally.

Independent review returned REQUEST_CHANGES on the restored pause.
Resume clears confirmation of audible playback for the new attempt.
After late Busy the bar still showed Cancel start for a retained
pause, even after a fresh check. That button clears the target.
Chromium confirmed the label with a pending start and after the
rejected attempt had ended. The regression controller assessed both
display cases before the next correction.

The `ace67bccc42f` coordinator reports whether Resume needs a new
start from the current scheduler and playback identity. No additional
state is persisted. A loaded pause uses its local player. A retained
pause waits for profile availability and presents Stop. The existing
guards still block cleanup, placement and configuration changes.

We extended PSC-01 and RAF-04. All 30 focused Vitest cases, six
Chromium journeys (RCF-17, DCR-01/06/10, PSC-03, RAF-04, VAF and R8-08)
and eight temporary checks passed. A held configuration read through
both visibility and Settings allowed the loaded player to resume with
one service and zero shutdowns. The accessible name was Cancel start
during the new attempt and Stop on the restored pause, both before
and after a successful check. The Chatterbox loading message was
absent from the retained pause. The next Resume returned to the selected
passage. The Stop control still superseded an attempted Resume. Desktop
typecheck, ESLint and Prettier passed.
The release Tauri startup smoke passed in WebView2. The same regression
controller found no further regression. A fresh independent reviewer
approved the five-file correction after comparing the evidence for
both paused states. The 195 inputs matched before and after review.

### Starting from a different passage

Integrated review requested changes on `ace67bccc42f`. Local Resume
worked on a loaded pause, but starting from the visible passage or a
paragraph also looked available during a pending or Busy check. The
coordinator checked eligibility once more after releasing the player.
It then rejected the new start, removed Resume and lost paused intent.
Both Chromium paths observed one shutdown without a new probe, even
when the next probe could have succeeded. The pending case behaved
the same way.

While playing, a passage start made another probe after shutdown. It
could succeed if the host was free. A persistent Busy left playback
idle after either a visible start or Next. Next while paused correctly
moved the deferred target without starting a service. The regression
controller identified the need to check fresh admission before teardown
and to preserve independent chapter navigation and local Resume.

On `9968ffe89bae`, fresh admission covers actions that replace a
loaded run. It remains separate from continuation on that run.
The controls and direct calls check eligibility before releasing the
player. A blocked paragraph leaf stays mounted and exposes its disabled
state. Paused Next and Previous can still move the Resume target.
A successful check does not start playback.

The extended N02 coordinator case and RAF-04 browser journey exercise
the guard before teardown. All 52 selected Vitest cases and 11 Chromium
journeys passed. The latter included both delayed chapter orderings,
pointer and focus retention through audible progress, RAF-04, PSC-03,
MAF-11, VAF, R8-08, Busy at Play and the shared fallback case. The
focused paragraph marker survived Busy, ignored activation and recovered
after the check. The 17 temporary probes included seven passage variants.
Blocked replacement attempts kept one service with zero shutdowns.
After a valid check, a deliberate switch produced one shutdown and
one new start. Paused Next released the old owner, kept the new target
and started only on Resume. The earlier loaded, paused and overlapping
check cases still passed. Desktop typecheck, Prettier and ESLint passed.

The release WebView2 smoke passed. The regression comparison found
no further change in the measured paths. Patch review requested the
remaining interval between a successful host response and the native
configuration result. With that result held, Next remained enabled.
Clicking it stopped playback and the later successful result left the
player idle. Chromium confirmed one shutdown and no fourth probe. The
same regression controller traced the different checks before correction.

On `cf7b21b30587` the playing branch of the same boundary predicate
uses the effective availability required by a new start. Paused moves
keep their prior rule. The existing N02 test exercises the configuration
wait before changing the hardware status. All 20 selected Vitest cases
and four browser journeys passed, including RAF-04, VAF and the two
delayed chapter cases. In three local probes the current run survived
a blocked Next through the native configuration wait or Busy. Once the
check succeeded, only an explicit retry caused one shutdown and the
second start. Next while paused still deferred playback until Resume.
Desktop typecheck passed. Prettier and ESLint passed on the two files.
Previous uses the same guard. The held-configuration browser probe
exercised Next only.
The rebuilt release executable passed the WebView2 startup smoke.
The same regression controller found no further regression. Fresh
independent review approved the passage corrections. Source and
product guidance matched their recorded digests before and after review.

A fresh integrated final review returned APPROVE on `cf7b21b30587`.
The coordinator checked the final source digest, working tree, index,
evidence hygiene and plan links. Local logs and their command index
remain in the ignored evidence directory.

After local acceptance, `227c574` updated the pagehide position-repair
case in `App.test.tsx` to wait for reader effects and distinguish the
saved and repaired locators. Use the merged version for later comparisons.

### Refactoring baseline

- For EXP-0005, the accepted baseline covers `App.tsx`, Settings
  actions, preference effects, the persistence envelope, compatibility
  and optional-profile clients, the product coordinator and the
  narration controls, including the paragraph leaf and its reader
  binding. Preserve book and operation ownership, independent
  storage protection, recovery and distinct landmarks.
- For EXP-0006, `host_profile_detection.rs`, optional host admission,
  supervised starts in `tts_service_supervisor.rs` and owned discovery
  in `tts_optional_chatterbox.rs` and `exact_local_successor.rs` have
  verified behavior. Preserve fresh host admission, consent, the
  cancellation signal and release of the installation lock.
- Schedule the dedicated N01 repair before changing the preflight
  callers in `product-narration-coordinator.ts`, `process-client.ts`
  or `tts_profile_configuration_available` and its shared lock lifetime.
  Keep overlapping [EXP-0007](../EXP-0007-native-runtime-boundaries.md)
  boundary changes on hold as well. These later plans have not started.
