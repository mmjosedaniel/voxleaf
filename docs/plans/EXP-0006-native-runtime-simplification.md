# ExecPlan EXP-0006 — Simplify the native desktop runtime

**Proposed on 2026-12-13. All four stages pending.** The static audit
examined `main` at `ff98085`. Plan one eventual PR for these four stages.

## Outcome and sequencing

Make Chatterbox acquisition, verification, process supervision and protocol
validation easier to change by removing duplicate decisions. Preserve
behavior across the [native shell](../../apps/desktop/src-tauri/src/main.rs),
renderer, scripts and child processes. Prefer deletion and reuse within
existing modules. Retain a separation when merging it would obscure an
owner, policy or error boundary.

Start with [EXP-0004](completed/EXP-0004-narration-corrections.md), especially F03 and
N01. Review the N01 and N02 dispositions before touching the respective
verification, cancellation and admission paths. Use the accepted corrections
as the new baseline. Leave preflight ownership and the installation lock
lifetime to [EXP-0008](EXP-0008-cancellable-profile-preflight.md).
Isolate any overlapping change until that repair is verified.
Investigate new behavioral discrepancies separately. Never preserve a
known defect by making it the expected result.

[EXP-0005](completed/EXP-0005-desktop-src-architecture.md) covers frontend structure
and is independent of this plan.
[EXP-0007](EXP-0007-native-runtime-boundaries.md) will reassess native
dependencies and file extractions against the result here. Keep package
removal coordination, lock ownership and new module extractions out of this
plan. Retain all 18 registered Tauri commands and their typed results,
the diagnostic child, build variants, release evidence, CI selection and
[frozen identities](../architecture/decisions/ADR-0080-standalone-source-provenance.md).
Preserve [narration behavior](../product/reader-settings-and-playback-controls.md)
and [runtime boundaries](../architecture/decisions/ADR-0065-validated-runtime-and-narration-boundaries.md).
No model acquisition, live inference or installer work is needed for this plan.

## Execution and review

Follow [AGENTS.md](../../AGENTS.md), [planning](../../.agents/PLANS.md),
[safe refactoring](../development/agentic-refactoring.md) and
[independent review](../development/agentic-change-review.md). The coordinator
reads the plan, verifies revision, local changes and consumers, then obtains
a fresh `change_reviewer` readiness review. Keep a recoverable original and
an identifiable diff per stage, including added and removed paths. Confirm
the inputs and remaining work on resumption.

Use `code_worker` for native logic and its tests, with one writer per
worktree. Use the same `regression_controller` before edits and on each
stable stage, including corrections. Compare the trigger, observable result,
failure and next action. Obtain a fresh `change_reviewer` verdict on each
stage and a fresh `final_reviewer` verdict on the combined candidate. The
coordinator verifies results and owns acceptance. Keep [Git operations](../development/git-workflow.md)
separately authorized.

## Stage 1 — Remove redundant representations and operations

- **R01.** In [optional Chatterbox](../../apps/desktop/src-tauri/src/tts_optional_chatterbox.rs)
  replace `ModelArtifact` and `RuntimePart` with one private artifact type.
  Remove `DownloadIdentity`, both implementations and redundant accessors.
  Preserve camelCase deserialization, unknown-field rejection, required
  fields and the distinct collections, validation rules and download sources.
- **R05.** Call [the transfer owner](../../apps/desktop/src-tauri/src/tts_optional_chatterbox/download_transfer.rs)
  directly where `send_download_request` only reorders arguments. Inline
  `sufficient_space` when the inclusive threshold remains clear. Simplify
  `InjectedProbe` in [host tests](../../apps/desktop/src-tauri/src/host_profile_detection/tests.rs)
  if the same snapshot classifications are still exercised.
- In [the supervisor](../../apps/desktop/src-tauri/src/tts_service_supervisor.rs)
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

Work inside the existing manager and its [acquisition tests](../../apps/desktop/src-tauri/src/tts_optional_chatterbox/tests.rs).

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

- **R06.** In [contract checks](../../apps/desktop/src-tauri/src/tts_protocol_contract.rs)
  confirm every expected key list is unique before replacing cloned sets
  in `exact_keys` with cardinality and membership checks. In the
  [service reader](../../apps/desktop/src-tauri/src/tts_service_protocol.rs),
  build one JSON map in `StrictJsonVisitor` while rejecting duplicate keys
  at every depth before they can overwrite a value.
- Share only identical binary framing mechanics with the
  [transport probe](../../apps/desktop/src-tauri/src/tts_protocol_probe.rs).
  Preserve probe V1 and service V1/V2, sizes checked before allocation,
  exact identities and finite audio. A short header yields `ProtocolRejected`
  in the probe and `ChildUnavailable` in the service. Keep independent known
  byte sequences and malformed inputs so a shared encoder cannot mask an
  incorrect decoder.
- Move the remaining engine host diagnostics into the existing
  [host diagnostics module](../../apps/desktop/src-tauri/src/tts_service_supervisor/host_diagnostics.rs).
  Check CLI callers and tests before changing visibility. Consolidate only
  equivalent development path checks. Keep Qwen, Piper and Chatterbox
  eligibility, capability validation and release restrictions separate.

**Accept when** valid frames still round-trip across the boundary. Missing,
extra and repeated keys, invalid lengths, truncation, unknown versions and
invalid audio retain their rejections. Check host dispatch, child exit,
cleanup and a subsequent successful request with synthetic inputs.

## Stage 4 — Verify consumers, dependency scope and essential coverage

**R07.** Search Rust, TypeScript, Python, CLI dispatch, automation, guides
and release tooling. Keep [the host switch](../../apps/desktop/src-tauri/src/diagnostics/cli.rs)
`--voxleaf-tts-protocol-probe-host` unless external retirement is confirmed
and authorized. Preserve `run_tts_protocol_probe` and its child in all cases.

Trace `reqwest::blocking` from the timeout test through [Cargo features](../../apps/desktop/src-tauri/Cargo.toml).
Compare the normal and test feature graphs and actual non-test builds in
both configurations. Move `blocking` to development dependencies only
if this removes it from production and preserves native TLS, async transfer,
timeouts, lockfile consistency and release checks. Keep the existing setup
if the benefit cannot be established. Add no production dependency.

Review [historical probe assertions](../../apps/desktop/src-tauri/src/tts_protocol_probe/tests.rs)
against effective limits. Reduce text-sensitive host checks only with
equivalent evidence for probe privacy and allowed capabilities. Consolidate
duplicates in touched suites only when the same failure remains detectable.
Keep test names selected by [root scripts](../../package.json), process
ownership, bounds, integrity, concurrency, recovery and cleanup coverage.

**Accept when** each removal has evidence of equivalent coverage or a retired
consumer. Verify the final feature graph, selected test names and Windows
integration. Record retained candidates and unresolved external usage.

## Verification

Use [focused checks](../development/testing.md) from the repository root on
original and final inputs. For example, select the relevant case or module
in place of the sample filter and confirm the intended tests actually ran.

```powershell
cargo test --locked --manifest-path apps/desktop/src-tauri/Cargo.toml tts_optional_chatterbox
cargo test --locked --manifest-path apps/desktop/src-tauri/Cargo.toml --features release-locked-runtime tts_optional_chatterbox
```

Use `tts_service_supervisor`, `host_profile_detection` and the affected
protocol suites for their respective stages. Use `pnpm.cmd test:rust` for
combined coverage when warranted. Check `local-chatterbox-v8-candidate` on
Windows where its code changes, respecting the [candidate build](../../scripts/build-windows-release.ps1)
and its [separate application ID](../../apps/desktop/src-tauri/tauri.local-chatterbox-v8.conf.json).
Use the debug, unbundled configuration. Keep its results separate from v9.
Verify affected formatting and lint. Reuse matching evidence across stages.
A pre-existing failure blocks the affected comparison until diagnosed.

For Windows integration follow [native prerequisites](../development/setup.md#native-smoke-prerequisites),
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
| 1. Representations and operations | Pending | R01, R05 |
| 2. Acquisition and verification | Pending | R02, R03, R04 |
| 3. Protocol and diagnostics | Pending | R06 and host callers |
| 4. Dependencies and coverage | Pending | R07 and Windows integration |
| Combined acceptance | Pending | Independent review and comparison |

Update this [record](../development/evidence-retention.md) with exact inputs,
checks, results, verdicts and gaps. Report lines added, removed and net by
source group, abstractions and methods added or retired, test cases removed,
consolidated or added, build dependencies and directed module relationships
before and after. Include new and deleted paths, separate moves from
simplification and exclude plan text. Explain preserved behaviors, remaining
cycles, maintenance benefit and tradeoffs. Use measured evidence for any
performance claim. Identify which EXP-0007 changes still have a clear payoff.
