# ExecPlan EXP-0006 — Simplify the native desktop runtime

**Completed.** [PR #25](https://github.com/mmjosedaniel/voxleaf/pull/25)
merged all four stages into `main` as `bab859e` on 2026-12-13.

The static audit examined `ff98085`. Execution started at
`617dd579a442c9ef098893bcbee642ed262ac43d` after EXP-0005.

## Outcome and sequencing

Make Chatterbox acquisition, verification, process supervision and protocol
validation easier to change by removing duplicate decisions. Preserve
behavior across the [native shell](../../../apps/desktop/src-tauri/src/main.rs),
renderer, scripts and child processes. Prefer deletion and reuse within
existing modules. Retain a separation when merging it would obscure an
owner, policy or error boundary.

Start with [EXP-0004](EXP-0004-narration-corrections.md), especially F03 and
N01. Review the N01 and N02 dispositions before touching the respective
verification, cancellation and admission paths. Use the accepted corrections
as the new baseline. This plan left preflight ownership and the installation
lock lifetime unchanged. [EXP-0008](EXP-0008-cancellable-profile-preflight.md)
subsequently connected cancellation to the shared verifier.
Investigate new behavioral discrepancies separately. Never preserve a
known defect by making it the expected result.

[EXP-0005](EXP-0005-desktop-src-architecture.md) covers frontend structure
and is independent of this plan.
[EXP-0007](EXP-0007-native-runtime-boundaries.md) reassessed native
dependencies and file extractions against the result here. Keep package
removal coordination, lock ownership and new module extractions out of this
plan. Retain all 18 registered Tauri commands and their typed results,
the diagnostic child, build variants, release evidence, CI selection and
[frozen identities](../../architecture/decisions/ADR-0080-standalone-source-provenance.md).
Preserve [narration behavior](../../product/reader-settings-and-playback-controls.md)
and [runtime boundaries](../../architecture/decisions/ADR-0065-validated-runtime-and-narration-boundaries.md).
No model acquisition, live inference or installer work is needed for this plan.

## Execution and review

Follow [AGENTS.md](../../../AGENTS.md), [planning](../../../.agents/PLANS.md),
[safe refactoring](../../development/agentic-refactoring.md) and
[independent review](../../development/agentic-change-review.md). The coordinator
reads the plan, verifies revision, local changes and consumers, then obtains
a fresh `change_reviewer` readiness review. Keep a recoverable original and
an identifiable diff per stage, including added and removed paths. Confirm
the inputs and remaining work on resumption.

Use `code_worker` for native logic and its tests, with one writer per
worktree. Use the same `regression_controller` before edits and on each
stable stage, including corrections. Compare the trigger, observable result,
failure and next action. Obtain a fresh `change_reviewer` verdict on each
stage and a fresh `final_reviewer` verdict on the combined candidate. The
coordinator verifies results and owns acceptance. Keep [Git operations](../../development/git-workflow.md)
separately authorized.

## Stage 1 — Remove redundant representations and operations

- **R01.** In [optional Chatterbox](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/apps/desktop/src-tauri/src/tts_optional_chatterbox.rs)
  replace `ModelArtifact` and `RuntimePart` with one private artifact type.
  Remove `DownloadIdentity`, both implementations and redundant accessors.
  Preserve camelCase deserialization, unknown-field rejection, required
  fields and the distinct collections, validation rules and download sources.
- **R05.** Call [the transfer owner](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/apps/desktop/src-tauri/src/tts_optional_chatterbox/download_transfer.rs)
  directly where `send_download_request` only reorders arguments. Inline
  `sufficient_space` when the inclusive threshold remains clear. Simplify
  `InjectedProbe` in [host tests](../../../apps/desktop/src-tauri/src/host_profile_detection/tests.rs)
  if the same snapshot classifications are still exercised.
- In [the supervisor](../../../apps/desktop/src-tauri/src/tts_service_supervisor.rs)
  trace each `record_termination` path before dropping repeated `stopped`
  writes. Reuse `start_retirement_controls` for identical ordered messages.
  Share only the identical `try_lock` error mapping where clearer. Preserve
  separate admission and operation locks, acquisition order and guard
  lifetimes. Keep contention as `Busy` and poisoning as `InternalFailure`.

**Accept when** valid and malformed manifests retain their results, exact
space and one byte short differ correctly, and a busy, failed or cancelled
start leaves the same ownership, termination evidence and retry behavior.
Record any candidate retained for a concrete reason.

## Stage 2 — Consolidate hashing, downloads and manifest validation

Work inside the existing manager and its [acquisition tests](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/apps/desktop/src-tauri/src/tts_optional_chatterbox/tests.rs).

1. **R02.** Consolidate `sha256_file`, `sha256_file_cancelled` and
   `verification_hash` into one bounded read loop with optional cancellation.
   Preserve check timing, error identity, the existing hash hook and the
   accepted N01 behavior. Keep the caller's signal scoped to its operation.
2. **R03.** Share transfer iteration. Visit GitHub runtime parts first,
   then Hugging Face models. Preserve source-specific URLs, redirects,
   destination roots, one-based indices per source, byte totals across
   sources, cancellation, active transfer abort and content-free diagnostics.
   Keep size and hash checks, assembly, staging cleanup, promotion and rollback.
3. **R04.** Trace `manifest_for_discovery` through selection and snapshots.
   Pass the validated embedded manifest through one operation, reusing
   `snapshot_with_manifest` when equivalent. Check ordinary v9, withheld
   packages and the isolated local v8 candidate. Recheck mutable installation
   state, receipt validity, hardware and attempt identity at their existing
   boundaries. Never cache consent or mutable facts across operations.

**Accept when** synthetic success and failure on either source retain
ordering, progress and failure codes. Compare a rejected redirect, incorrect
size or digest, cancellation during transfer and final hashing, and the
cancel-versus-promotion race. Check retry after failure, invalidated installed
files and stale confirmation. A cancelled attempt cannot publish an install.
Trace the ordinary selection path to confirm duplicate validation was removed.

## Stage 3 — Simplify protocol handling and reuse host diagnostics

- **R06.** In [contract checks](../../../apps/desktop/src-tauri/src/tts_protocol_contract.rs)
  confirm every expected key list is unique before replacing cloned sets
  in `exact_keys` with cardinality and membership checks. In the
  [service reader](../../../apps/desktop/src-tauri/src/tts_service_protocol.rs),
  build one JSON map in `StrictJsonVisitor` while rejecting duplicate keys
  at every depth before they can overwrite a value.
- Share only identical binary framing mechanics with the
  [transport probe](../../../apps/desktop/src-tauri/src/tts_protocol_probe.rs).
  Preserve probe V1 and service V1/V2, sizes checked before allocation,
  exact identities and finite audio. A short header yields `ProtocolRejected`
  in the probe and `ChildUnavailable` in the service. Keep independent known
  byte sequences and malformed inputs so a shared encoder cannot mask an
  incorrect decoder.
- Move the remaining engine host diagnostics into the existing
  [host diagnostics module](../../../apps/desktop/src-tauri/src/tts_service_supervisor/host_diagnostics.rs).
  Check CLI callers and tests before changing visibility. Consolidate only
  equivalent development path checks. Keep Qwen, Piper and Chatterbox
  eligibility, capability validation and release restrictions separate.

**Accept when** valid frames still round-trip across the boundary. Missing,
extra and repeated keys, invalid lengths, truncation, unknown versions and
invalid audio retain their rejections. Check host dispatch, child exit,
cleanup and a subsequent successful request with synthetic inputs.

## Stage 4 — Verify consumers, dependency scope and essential coverage

**R07.** Search Rust, TypeScript, Python, CLI dispatch, automation, guides
and release tooling. Keep [the host switch](../../../apps/desktop/src-tauri/src/diagnostics/cli.rs)
`--voxleaf-tts-protocol-probe-host` unless external retirement is confirmed
and authorized. Preserve `run_tts_protocol_probe` and its child in all cases.

Trace `reqwest::blocking` from the timeout test through [Cargo features](../../../apps/desktop/src-tauri/Cargo.toml).
Compare the normal and test feature graphs and actual non-test builds in
both configurations. Move `blocking` to development dependencies only
if this removes it from production and preserves native TLS, async transfer,
timeouts, lockfile consistency and release checks. Keep the existing setup
if the benefit cannot be established. Add no production dependency.

Review [historical probe assertions](../../../apps/desktop/src-tauri/src/tts_protocol_probe/tests.rs)
against effective limits. Reduce text-sensitive host checks only with
equivalent evidence for probe privacy and allowed capabilities. Consolidate
duplicates in touched suites only when the same failure remains detectable.
Keep test names selected by [root scripts](../../../package.json), process
ownership, bounds, integrity, concurrency, recovery and cleanup coverage.

**Accept when** each removal has evidence of equivalent coverage or a retired
consumer. Verify the final feature graph, selected test names and Windows
integration. Record retained candidates and unresolved external usage.

## Verification

Use [focused checks](../../development/testing.md) from the repository root on
original and final inputs. For example, select the relevant case or module
in place of the sample filter and confirm the intended tests actually ran.

```powershell
cargo test --locked --manifest-path apps/desktop/src-tauri/Cargo.toml tts_optional_chatterbox
cargo test --locked --manifest-path apps/desktop/src-tauri/Cargo.toml --features release-locked-runtime tts_optional_chatterbox
```

Use `tts_service_supervisor`, `host_profile_detection` and the affected
protocol suites for their respective stages. Use `pnpm.cmd test:rust` for
combined coverage when warranted. Check `local-chatterbox-v8-candidate` on
Windows where its code changes, respecting the [candidate build](../../../scripts/build-windows-release.ps1)
and its [separate application ID](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/apps/desktop/src-tauri/tauri.local-chatterbox-v8.conf.json).
Use the debug, unbundled configuration. Keep its results separate from v9.
Verify affected formatting and lint. Reuse matching evidence across stages.
A pre-existing failure blocks the affected comparison until diagnosed.

For Windows integration follow [native prerequisites](../../development/setup.md#native-smoke-prerequisites),
run `pnpm.cmd build:packages` and `pnpm.cmd test:native-startup`. Check
startup, cancellation, crash recovery and the next request. Keep focused
evidence for installed-package and protocol paths outside smoke coverage.
Use local fixtures and owned temporary directories. Report hardware,
speech, installation and release checks separately if unverified.

## Execution record

At `ff98085` the audit counted 31 Rust files under `src-tauri/src` and
19,920 lines. Dedicated test files accounted for 9,451. The other 10,469
include inline tests. Recount on the actual starting revision and final
candidate using the same rule for `tests.rs`, `tests/`, the test-only
`hardware_profile_authority.rs` and any new dedicated test files.

| Stage | Status | Decision and evidence |
| --- | --- | --- |
| 1. Representations and operations | Approved | R01, R05 at `55b5cb4e9fa2` |
| 2. Acquisition and verification | Approved | R02, R03, R04 at `bced7fbac873` |
| 3. Protocol and diagnostics | Approved | R06 at `8775d89540a7` |
| 4. Dependencies and coverage | Approved | R07 at `84cb103d6781` and generated inventory `8416e2a8c1bd` |
| Combined acceptance | Accepted | Independent final review APPROVE for `f3a2bf87b9e4` |

### Starting evidence

The branch `codex/exp-0006-native-runtime-simplification` started with
an empty index diff and clean worktree. The plan reviewer approved the
scope and the regression controller traced the original paths before
edits. All 18 Tauri commands have renderer or automation callers.
F03, supervised N01 and shared N02 admission are part of the baseline.
Only the hash loop was shared across the N01 boundary. At this stage
preflight still received no signal and kept its existing installation
lock lifetime.

Windows x86-64 MSVC used Rust 1.97.1, Node 24.18.0 and pnpm 11.15.1.
The original 31 Rust files have 20,283 lines, including 9,732 in 13
dedicated test files. Stage snapshots cover the source tree, Cargo
manifest and lock, build script and Tauri configurations. IDs are the
first 12 hex digits of SHA-256 over Windows Path order, each relative
path in slash notation followed by a space,
each file's SHA-256 and LF. Original ID `8ee25a83c8ac`.

Focused Cargo tests on the original passed 177 default and 176
release-locked cases, with four ignored in each. The debug unbundled
local v8 configuration passed all four `vf0114_local_candidate` cases.

### Stage 1

One private `DownloadArtifact` replaces both structures and their
`DownloadIdentity` implementations. Each list retains its authority
and checks. The transfer receives the URL already validated. The disk
probe case now exercises the exact threshold through cancellation and
cleanup and checks the one-byte deficit before transfer. It subsumes
the isolated comparison test. Normalization uses the same synthetic
snapshots directly. The two supervisor locks share only error mapping.
Termination still records state and ownership under the session guard.
Only identical synthetic stopping and stopped pairs share construction.
The graceful path still checks child output and exit.

Both ordinary builds passed 83 focused cases each, including N01, N02,
lost replies, Busy shutdown, interrupted reads and retry. Local v8 passed
four. The regression controller found no change to the observed ownership
or ordering in static comparison.

### Stage 2

One SHA-256 loop runs the hook, opens the file, allocates the bounded
heap buffer and checks the caller's optional signal before each read.
Supervised starts retain their own signal. The preflight still passes
`None`. No guard, IPC request, fallback or lock lifetime changed.
Reusing the immutable manifest reduces ordinary successful selection
from three parses and validations to one. Download and idle cancellation
each go from two to one. Installation, hardware and receipt checks remain
live. The attempt is bound before probing the host and checked again
under admission. The withheld path still cleans staging and v8 still
requires a verified candidate.

The two transfer loops became one grouped iteration. The new synthetic
case passed on an isolated copy of stage 1 with only its test and test
hook added and again on stage 2. It checks GitHub item 1 and Hugging Face
item 2 failures, destination order, progress across both groups, cleanup
and renewed confirmation. When all transfers simulate success, missing
parts still stop assembly. Separate tests exercise actual loopback I/O,
stalled headers and bodies, redirect rejection, size and digest errors,
final hash cancellation, promotion, backup preservation and cleanup
retry. The unchanged branch that restores a backup after a failed
second rename was inspected statically only. Both configurations
passed 89 cases each with three ignored. Isolated v8 passed four.
The regression comparison found no change to ownership or error paths.

Before the framing changes, both non-test binaries passed the protocol
and synthetic supervisor host switches and rejected the unsupported
bilingual profile (`unsupported-synthetic xx`). Both normal builds
enabled `reqwest/blocking`.
The release inventory check and its two selected Python cases passed.

### Stage 3

All 20 expected key lists are unique, including the optional-field
variants. Cardinality and membership replace two cloned sets. One JSON
map rejects occupied entries recursively before insertion. The probe
uses the service V1 codec. Probe read errors still classify short headers
as rejected, while the service reports the child unavailable. Both
reject truncated bodies and check sizes before allocation. The service
retains V2. Eight selected cases with the updated tests passed against
the isolated stage 2 implementation. Independent V1 and V2 bytes,
unknown versions, write failure and a repeated nested request ID now
exercise existing cases.

Seven functions moved from the supervisor to its existing host diagnostics
module. Both diagnostics reuse the same synthetic segment and bounded
wait for the active identity. Development interpreter and lock checks
share a helper. Engine selection, capabilities and release restrictions
remain separate. The CLI and handoff keep their existing entry points.
Focused results were 47 default and 46 release-locked with one ignored
per build, plus six isolated v8 and V2 cases. Both non-test builds
repeated the three CLI outcomes above without leaving a debug process.
Static regression review found no change in the compared cases. The
exact diagnostic already had early error returns before an explicit
worker join. This review establishes neither a leak nor cleanup on
those real-engine failures.

### Stage 4

Before changing the active Cargo manifest, an isolated variant of stage 3
enabled `blocking` for development only. The Windows normal/build graph
went from 289 to 287 package identities including the root. The graph with
dev edges stayed at 289 with the same features. Both real non-test builds
in that copy kept native TLS, dropped `blocking` and no longer compiled
`futures-io` or `futures-sink`. The six exact ignored test names selected by
package scripts were checked against compiled test lists without running
them.

The same feature split is now in the active manifest. The only consumer
of `reqwest::blocking` is the loopback response timeout test. Native TLS,
async requests and the lockfile are unchanged. The inventory builder
reclassified only `futures-io` and `futures-sink` 0.3.33. All 421 inventory
identities, licences and checksums remain. Inventory SHA-256 changed
from `b179b995a744` to `8416e2a8c1bd` (prefixes). All nine Windows
reachability entries in the audit policy still match the graph.

Removed two test-only dimension validators and five duplicate constants.
Existing contract fixtures now exercise 640 code points, 2,048 UTF-8
bytes, 480,000 samples, 1,920,000 bytes and the over-limit cases, including
a consistent oversized sample and byte count. Shared identifier vectors
cover 128 and 129 astral characters. The probe checks its emitted metadata.
Retained historical queue, retention and timeout assertions without a
direct equivalent, plus the host source guard for forbidden capabilities.
A bounded output snapshot alone cannot establish absence of those accesses.

The renderer clients and desktop automation account for all 18 commands.
The smoke runner dispatches the supervisor. Desktop diagnostics invoke
engine hosts and the Python benchmark invokes the handoff. The protocol
probe launches its own child. No tracked external caller established
whether `--voxleaf-tts-protocol-probe-host` is still used outside the
repository, so the switch stays available.

### Comparison against the execution base

The source group includes inline tests and test-only code in other
files. Counts are additions / deletions / net, excluding plan text.
Each stage compares consecutive snapshots. The total compares endpoints,
so intermediate edits need not add up to the same churn.

| Change | Other Rust | Dedicated Rust tests | Cargo and generated inventory |
| --- | ---: | ---: | ---: |
| 1 | +30 / −98 / −68 | +33 / −49 / −16 | 0 |
| 2 | +82 / −126 / −44 | +117 / −22 / +95 | 0 |
| 3 | +238 / −382 / −144 | +60 / −8 / +52 | 0 |
| 4 | +0 / −5 / −5 | +39 / −112 / −73 | +8 / −5 / +3 |
| Base to candidate | +347 / −608 / −261 | +248 / −190 / +58 | +8 / −5 / +3 |

No native paths or modules were added or deleted. The same 31 Rust
files went from 20,283 lines to 20,080. The 18 other files went from
10,551 to 10,290 and the 13 test files from 9,732 to 9,790. There are
still 226 Rust test declarations counted in source. One disk case
was consolidated and one cross-source transfer case added. The Cargo
manifest changed by +4 / −1 and the generated inventory by +4 / −4.

| File relative to `src-tauri/src` | Base | Final |
| --- | ---: | ---: |
| `tts_optional_chatterbox.rs` | 2,992 | 2,892 |
| `tts_optional_chatterbox/tests.rs` | 3,943 | 4,042 |
| `tts_service_supervisor.rs` | 2,672 | 2,464 |
| `tts_service_supervisor/host_diagnostics.rs` | 231 | 380 |
| `tts_service_supervisor/tests.rs` | 2,767 | 2,767 |
| `tts_protocol_probe.rs` | 353 | 259 |
| `tts_protocol_probe/tests.rs` | 316 | 242 |
| `tts_protocol_contract.rs` | 499 | 493 |
| `tts_service_protocol.rs` | 387 | 385 |
| `host_profile_detection/tests.rs` | 1,034 | 1,022 |

The diagnostics move accounts for 174 original lines. The supervisor
and its diagnostics together shrink by 59 lines. The mapping of lock
failures, manifest-aware selection, development Python check, diagnostic
fixture and active-generation wait each have one owner. Removed the
six artifact accessor implementations, transfer reorder and disk helpers,
injected probe clone, two hash helpers, extra admission wrapper, cloned
key sets and duplicate frame types, header encoder and bounds. The
shared reader and writer keep small error adapters in the probe.

Counting directed references between top-level production modules,
including main, CLI, qualified calls and Windows or feature-gated paths,
gives 24 before and 25 after. Nested modules belong to their parent.
The only new edge is `tts_protocol_probe` → `tts_service_protocol`.
Test-only supervisor references to host detection and hex encoding
are outside these counts. Both cycles remained after EXP-0006.

- Chatterbox asked for host admission and the Windows probe asked
  Chatterbox for the destination. EXP-0007 supplied the configured
  destination at the boundary.
- The supervisor discovered Chatterbox and the manager called back for
  removal. EXP-0007 moved orchestration to the command while preserving
  admission through verified removal and rollback.

Maintainability improved because each transfer, hash and frame boundary
has one implementation. The added protocol dependency and larger acquisition
test file are the cost. Reconsider immutable manifest parsing before
runtime extraction. Leave process and installed-runtime moves until
their benefit and cancellation ownership are clear. Preserve the
cancellable profile checks verified in EXP-0008.

### Reproducible verification

Run `cargo test --locked --manifest-path apps/desktop/src-tauri/Cargo.toml`
with the configuration flag before `--` and one space-separated filter
set after it. The default has no extra flag. The second uses
`--features release-locked-runtime`. The original and integrated runs use
the same set. Four ignored cases per run require explicit local inputs
or serve as process fixtures.

```text
Original and integrated
tts_optional_chatterbox:: host_profile_detection:: tts_protocol_contract:: tts_protocol_probe:: tts_service_protocol:: tts_service_fake_child:: tts_service_handoff:: n01_ nov23_ nov17_ caf_r5_ r7_07_ raf_15_ raf_r1_ f4_ shutdown_interrupts late_old_control clb03_ exact_runtime_ development_paths_ exact_chatterbox_ release_locked_runtime_ profile_configuration_ vf0114_prepare_ sac12_cancel_interrupts

Stage 1
host_profile_detection:: n01_ n02_ nov23_ nov17_ caf_r5_ r7_07_ raf_15_ raf_r1_ f4_ shutdown_interrupts late_old_control clb03_ sac12_cancel_interrupts caf_r8_2 r7_02_ saf16_ vaf_cancelled sac02_ manifest_ checked_in_authority successor_authority downloaded_file_validation runtime_reassembly verified_runtime_receipt redirect_policy

Stage 2
tts_optional_chatterbox:: n01_

Stage 3
tts_protocol_contract:: tts_protocol_probe:: tts_service_protocol:: tts_service_fake_child:: tts_service_handoff:: clb03_ exact_runtime_ development_paths_ exact_chatterbox_ release_locked_runtime_ profile_configuration_ vf0114_prepare_ nov17_graceful nov17_shutdown raf_15_ n01_
```

The v8 debug runs used `--features local-chatterbox-v8-candidate`
with `TAURI_CONFIG` set to the compact JSON of the separate v8 config
and bundling disabled. Stages 3 and 4 also selected
`vf0114_negotiated_version` and `vf0114_prepare_binds`.
The isolated comparisons used the same default test command on a copy
of the previous snapshot with only the test inputs described above.

For the dependency comparison use `cargo tree --offline --locked` on
the same manifest with `--target x86_64-pc-windows-msvc --prefix none`,
`--format '{p}|{f}'` and each of `--edges normal,build` and
`--edges normal,build,dev`. Compare the compiler artifacts from
`cargo build --offline --locked --message-format=json` in both configurations.
Each non-test binary ran `--voxleaf-tts-protocol-probe-host` and
`--voxleaf-tts-service-supervisor-host` (exit 0) and
`--voxleaf-tts-bilingual-profile-service-host unsupported-synthetic xx`
(exit 1). Neither a GPU nor an installed engine is needed for these calls.

The same regression controller compared each stage to its predecessor
and the original. Its static comparisons found no actionable regressions.
The initial plan reviewer and four independent stage reviewers returned
APPROVE. The combined diff ID is the SHA-256 prefix of the unstaged
native and generated inventory patch against the execution base.

### Integrated checks

The final filters passed 177 default and 176 release-locked cases,
with the same four ignored in each. Comparing successful names to the
base shows only the disk case replaced by the cross-source case. The
debug, unbundled v8 build and six selected cases passed under its
separate identifier. Both active non-test builds matched the isolated
feature result and all three CLI statuses. A separate optimized build
using `--release --features release-locked-runtime,tauri/custom-protocol`
also omitted blocking and retained native TLS.

- `pnpm.cmd format:check:rust`, Prettier on the inventory and
  `pnpm.cmd lint:rust` passed. Clippy covered both configurations with
  warnings denied.
- `pnpm.cmd inventory:release` regenerated the inventory.
  `pnpm.cmd inventory:release:check` and two cases in
  `services/tts/tests/test_release_dependency_graphs.py` passed before
  and after (`-k "nov23_windows_rust_inventory or release_component_inventory_is_complete"`).
- `pnpm.cmd build:packages` and `pnpm.cmd test:native-startup` passed.
  Windows used tauri-driver 2.0.6 and signed EdgeDriver 158.0.4370.61
  matching WebView2. The optimized app mounted, exchanged bounded
  binary audio with the synthetic child and cancelled. The supervisor
  diagnostic verified restart after a crash and successful synthesis
  after simulated engine errors. Reselection, replacement, keyboard
  navigation, images and restart also passed. No external requests, new
  app or driver processes or smoke directories remained. Vite warned
  about a JavaScript chunk above 500 kB. Frontend sources did not change.

Following the [evidence guidance](../../development/evidence-retention.md),
these checks cover the local Windows candidate. They excluded the installer,
model downloads, real synthesis, installed model replay, hardware eligibility
and remote advisory scans. No speed or binary-size improvement was measured.

The independent integrated reviewer returned APPROVE and the coordinator
accepted the reviewed native and inventory changes. All five GitHub Actions
jobs passed on `c15f0b3` across [Foundation checks](https://github.com/mmjosedaniel/voxleaf/actions/runs/49191658196)
and [Release dependency audit](https://github.com/mmjosedaniel/voxleaf/actions/runs/49191658213).
The merged tree matches the tested PR commit. Preflight cancellation was
still open at merge and was addressed separately in EXP-0008.
