# Testing strategy

- Use the [foundation checks](#deterministic-foundation-checks) for ordinary Windows and portable validation and the [focused commands](#focused-test-commands) for a narrower change.
- Use [current Chatterbox v9 validation](#local-chatterbox-v9-validation) for optional-runtime checks and [M011 packaging validation](#m011-packaging-and-release-validation) for release artifact checks and historical evidence.
- Use the [findings workflow](#findings-based-regression-coverage) and [retention guidance](#validation-artifact-retention) when recording evidence.

## Chatterbox protocol-v2 candidate on Windows

The ordinary Windows release uses v9. The separate local candidate validates VF-0114 against a hash-bound v8 worker and the same six official model files. Use normal local PowerShell. `pnpm.cmd package:chatterbox-optional:v8:check-source` checks the source manifest. `pnpm.cmd package:chatterbox-optional:v8 --output-root <private-output-root>` builds the runtime and its three parts. `pnpm.cmd package:chatterbox-optional:v8:check-local --output-root <private-output-root>` verifies the prepared artifact.

Use `pnpm.cmd build:desktop:chatterbox-v8-candidate` for the corresponding no-bundle desktop build. Its separate application identifier is `com.voxleaf.chatterboxcandidate`. Candidate discovery verifies its own `tts/cb/8` runtime tree against the compiled receipt and model authority before enabling Prepare. Record the build receipt, executable identity and actual installed-tree and UI observations separately. The [protocol decision](../architecture/decisions/ADR-0078-version-chatterbox-provider-loss.md) describes which failure and recovery controls distinguish Torch-only loss.

## Portfolio sample

`pnpm.cmd test:portfolio-sample` builds the shared/EPUB packages and checks that
the original sample has deterministic bytes, opens through the public EPUB API,
and resolves both navigation destinations exactly. The same Node test is appended
to `test:typescript`, so existing full and portable CI aggregates include it.
`pnpm.cmd demo:sample` generates the ignored EPUB for local reader evaluation;
it does not synthesize speech, download a model or validate a native runtime.

## Maintainer CLI version selection

`services/tts/tests/test_release_chatterbox_cli.py` exercises the real CLI entry
point with controlled expensive boundaries: default/explicit v2 and explicit v7
dispatch, unchanged success stdout/build JSON, separate selection stderr,
invalid arguments and propagated checker failures. Root aliases are checked
against that same entry point. These tests perform no runtime build or download
and run in the configured `pnpm.cmd test:python` suite outside the sandbox.
Source/acquisition checks establish authority consistency, not installed runtime
health. Use the [local v9 decoder check](#local-chatterbox-v9-validation)
to exercise CCF-C05 on an actual candidate.

## Findings-based regression coverage

Use the [cumulative findings workflow](findings/README.md) to bind a reported
trigger and invariant to the actual owner, discriminating test and review.
Select bounded neighboring controls and check the next relevant action, retry
or reopen. Distinguish direct mocks, controlled faults and real interaction;
preserve a meaningful pre-fix failure where applicable. Historical registry
imports do not renew test results. Existing host-execution, evidence-reuse and
independent-review requirements still govern acceptance.

The [five-search correction execution](../plans/evidence/five-search-findings/case-results.md)
adds public normalization/context and computed-direction/reopen assertions,
busy Remove remount controls, terminal Download acknowledgement, strict absence,
compiled NSIS unsafe-ancestor checks and synthetic benchmark ownership gates.
The Auto regressions also cover flattened unknown inline/block/mixed content,
neutral and late-strong scopes, unchanged narration/anchors, scratch/work bounds,
and replacement/unmount while preserving progressive rendering. The cold-load
CLI distinguishes simultaneous primary/cleanup failures from either alone.
The quality command shares the existing bounded Windows Job/pipe launcher, so
its focused union includes `test_benchmark_cli.py`. No model/acoustic campaign
or live optional download is selected. The final changed Windows package and
its lifecycle still require current artifact validation; synthetic NSIS tests
do not replace that gate. VF-0077/VF-0091 use the authorized
[prospective safety-v1 contract](benchmark-safety-v1.md); final acceptance is
governed by the correction plan's independent review and identity checks.
Their historical positive fields are not renewed evidence.

## Narration settings lifecycle coverage

`NSL-01` through `NSL-04` cover fixed activation rejection/retry feedback,
known persistence/admission restrictions, packaged `DEV=false` selection across
absent-to-created narrator ownership, and startup writes during native cleanup.
The real coordinator/storage regressions separate Prepared-120000 -> Quick's
projection mismatch from Quick -> Prepared-60000's reset overwrite. Mounted
Settings/App cases also protect compact speed and pending ownership on closure.

The [NSL plan](../plans/completed/narration-settings-lifecycle-corrections.md) selects
eight desktop suites, TypeScript static checks, three new Chromium journeys plus
SPM-01/02, MAF-11 Prepared-120000 and SAF-09 controls, and one final build/Piper EN
native arm. Preserve PSC-04 ordinary Stop speed writes, partial reset, reversible
profile persistence and healthy-loaded Chatterbox reselection. Historical PASS
results do not accept modified renderer code; raw receipts preserve each failure.

## Playback state correction coverage

`PSC-01` through `PSC-04` extend the coordinator/control suites with deferred
cleanup and availability promises. They cover early Resume, rejected ownerless
Resume with an explicit later retry, mounted primary Play after Stop at a distinct
visible segment, heard-checkpoint preservation, and speed selection during Stop
with both successful and failed storage. Existing loaded-session Resume, recovery,
navigation, future-storage-version and boundary-deferred rate cases remain controls.

The mounted `PSC-03` Chromium journey scrolls to a distinct synthetic paragraph
while paused, stops and uses primary Play without another viewport action. Run
the focused G0–G8 selection in the
[PSC plan](../plans/completed/minimal-playback-state-corrections.md): one combined
unit group, static checks, four filtered Chromium cases, one current desktop
build and one six-rate Piper EN WebView2 arm. This does not add a listening-quality,
performance-support or broader platform claim. Receipts retain original failures
and independently assessed evidence reuse.

The [PR #291 follow-up](../plans/evidence/minimal-playback-state-corrections/ci-follow-up.md)
adds App-level visible-Play coverage to the directed selection. Native startup
diagnostics distinguish initial process ownership capture and preserve up to
eight nested fixed error codes, including cleanup failures, without exposing
raw driver errors or paths.
The native restart smoke also captures and verifies the application subtree
before deleting its session, then waits within one ten-second budget for those
identities to exit before reopening the same profile. The bridge remains alive;
an uncertain exit fails the smoke and retains the existing final cleanup.

## Historical v6 benchmark authority

Model-free v6 adapter and quality tests use the `benchmark_v6_repository`
fixture to materialize the frozen authorities in a temporary repository. The
normalizer snapshot retains the exact bytes and SHA-256 from authority commit
`9a2f74845853e84635b419a4e65170c9a2c207ee`; all other authorities are copied and
hash-checked from their unchanged repository files. No Git history, model,
network or normalization execution is needed by these tests. The real production
loader still checks the frozen profile and each authority, and negative controls
reject current, tampered and missing normalizer bytes. See the
[CI follow-up](../plans/evidence/seven-finding-minimal-corrections/ci-follow-up.md).

## Eight-finding minimal corrections

The [EFC plan](../plans/completed/eight-finding-minimal-corrections.md) selects
bounded EPUB, mounted-reader/settings, Python, native, browser and package
checks in G0–G10. `EFC-` and `efc_` identify directed regressions. They cover
same-node ref churn with three mounted blocks, preflight-failure reconciliation,
effective 7,042-MiB admission, terminal surrogates, oversized JSON integers,
concrete executor cancellation/startup containment and worker completion times.

Qwen tests model the pinned prefill and final sampled-token seam: 250 steps
without EOS may decode 249 codec frames. Duration alone cannot establish
completion. The development adapter observes the talker's returned sequence
before the SDK discards EOS, restores the original callable even on failure,
and rejects missing completion through the existing service failure boundary.
The tests cover short success, EOS at the cap, exhaustion and absent evidence;
rejection publishes no audio/end-of-segment or successful completion.

Piper regeneration uses `package:piper-core:write-manifest` once, including its
offline ES/EN smokes, then checks its output. The frozen optional Chatterbox
runtime is not repackaged: this batch does not claim to patch its frozen decoder.
Historical worker tests use benign local children, not real model benchmarks.
The ledger distinguishes host execution, verified asset reuse, exclusions and
independent exact-patch review; older PASS summaries are not current acceptance.

## Six-finding correction coverage

`SFA-01` through `SFA-06` cases in the existing EPUB and desktop suites cover
public scene metadata across batches/windows and cold continuation, Unicode
numeric adjacency, inert table/definition boundaries, snapshot disclosure,
whole-second loaded labels and action/poll interleavings. Strict ingestion
budgets use the existing projector test seam; the public opener has no policy
override. The coordinator regression joins real public preparation to the
actual player with controlled timers, preserving ellipsis and terminal behavior.
Optional setup tests use synthetic native promises and fake polling timers.

The `SFA-EPUB` browser scenario checks rendered ordered paragraphs/formatting
and the corresponding synthetic synthesis requests. Pair it with the existing
canonical passage/restoration scenario; exact scene timing belongs to the
deterministic seam. This selected coverage does not establish model quality,
real package acquisition, reader performance or a full browser-matrix result.

## Static audit follow-up regressions

The [SAF execution ledger](../plans/evidence/static-audit-follow-up/execution-ledger.md) maps the directed `SAF`/`saf` cases and existing `safe` controls to their separate results. The batch used one complete `test:typescript` and `test:python` each. Prepare Piper once with `package:piper-core:write-manifest` (both offline voice smokes and the delimiter check), then `package:piper-core:check`. Run `node apps/desktop/scripts/native-startup-smoke.mjs` on the identified build to avoid a second build. Chatterbox v7 was not regenerated.

The native runner's `--operation-timeout-ms=N` accepts positive integers up to `1800000` (default). Require request settlement, IPC cleanup confirmation and terminal exit with separately bounded cleanup, including after failure. Uncertain process ownership fails and retains scratch. The ledger bounds this evidence to cooperative timeout, synthetic children and loopback.

## Revalidated audit regressions

The [RAC execution ledger](../plans/evidence/revalidated-audit-corrections/execution-ledger.md) maps labeled desktop/EPUB cases and Python `-k rac` to their directed failures and final controls. The complete `reader-narration-bugfixes.smoke.spec.ts` precedes the final native build, both Rust variants and direct model-free native smoke. Keep shared `generate:check`, package preparation and the complete Node suite.

Finalization exercises disposable roots and retains recovery material on uncertain cleanup. The Python smoke observes selected audio-write attempts during load, synthesis and cleanup; synthetic subprocess cases also exercise network attempts during cleanup. These checks cover the synthetic journeys and Python event scope.

## Verified chat audit regressions

The [VCA plan](../plans/completed/verified-chat-audit-corrections.md) maps `VCA`/`vca` to desktop, owned-path removal, benchmark and browser controls. Both configured Rust variants, package hooks and desktop Node suites remain in the combined gate. Observe verified Windows process handles through the bounded watchdog cleanup. A zero Job accounting count can precede handle signalling. The synthetic worker test needs no model or GPU.

## Validated chat finding corrections

Use the [execution ledger](../plans/evidence/validated-chat-findings-corrections.md)
for current versus reused results. New opt-in native gates are
`pnpm.cmd test:chatterbox:v9:native-loader` (cold private DLL/Torch import plus
missing/invalid controls) and `pnpm.cmd test:chatterbox:v9:native-startup`
(sequential supervised ES/EN, dtype observation, health, cancellation/restart,
network denial and integrity). Both require the existing verified v9 root via
`VOXLEAF_V9_RUNTIME` and short disposable `VOXLEAF_V9_SCRATCH`. Inference also
requires the six verified models at `VOXLEAF_V9_MODELS`. They never download.
The F08 opt-in Cargo case requires `VOXLEAF_NATIVE_MODEL_FREE_BINARY` for the
ordinary fake-child CLI. Browser label `CHAT-AUDIT` selects the mounted reader,
failure/recovery and real bundled-worklet FIFO cases in one invocation.

## Narration and Chatterbox correctness regressions

Model-free tests for the mutable Chatterbox adapter accept bounded nonempty mono `(N,)` or `(1,N)` and reject other shapes before CPU transfer or flattening. Installed v9 uses frozen blobs.

The [NCC plan](../plans/completed/narration-chatterbox-correctness.md) routes the `NCC`/`ncc_` controls and foundation check. Its browser case delays real completion at `1.00x` and `0.75x` with synthetic IPC/PCM. Native storage uses injected destination-volume probes, and package promotion uses test-owned filesystem moves. Preserve an orphaned `.previous` as recovery input. These tests do not establish live v6 delivery, inference quality or installer acceptance.

## Lifecycle correctness follow-up

The [lifecycle follow-up plan](../plans/completed/lifecycle-correctness-follow-up.md) maps `LCF` to coordinator, mounted browser, native and compiled NSIS checks, with one final `pnpm.cmd check`. The real free-space download fixture and NSIS fixture require Windows. The NSIS case needs the compiler, tests owned roots and a real denied traversal, and restores the fixture ACL in `finally`. Its disposable process controls its own privileges. See the plan for retained roots, retry controls and results.

## Narration logic correction regressions

The [completed correction plan](../plans/completed/narration-logic-corrections.md)
records NLC-01 through NLC-05 and their host evidence. The real registered WSOLA
processor suite covers silence followed by late content at all five slow rates,
periodic pitch, exact frame accounting, bounded work memory and lifecycle controls.
Coordinator tests connect natural completion to the real persistence bridge and
save/restore owners, and hold compatibility containment before policy replacement.
Native ordered-device tests cover default CUDA admission and unchanged DirectML
ranking in both feature configurations. EPUB tests cover current Piper ES/EN and
Chatterbox routing, exact locators and unchanged frozen controls under ADR-0063.

The NLC-labelled case in `reader-narration-bugfixes.smoke.spec.ts` observes actual
production-bundled worklet output and natural completion followed by manual save
and reopen. It uses repository-authored PCM and a synthetic native-service seam;
it is neither model inference nor human listening evidence. The integration batch
also requires `pnpm.cmd check` and the two sequential native arms in the plan.

## Confirmed logic correction regressions

The [completed correction plan](../plans/completed/confirmed-logic-bugfixes.md) records the regression, installed/ordinary-host evidence and independent reviews. The Node release suite executes the actual NSIS functions on Windows with `%LOCALAPPDATA%/tauri/NSIS/makensis.exe` and isolated roots. Foundation CI prepares official NSIS 3.13 and verifies its pinned SHA-256 before extraction. Native startup does not prepare NSIS. Missing NSIS fails the Windows gate; non-Windows skips the executable fixture. Interactive acceptance is recorded separately.

The plan maps Pause/ended tests and the real WebView2 `1.00x`/`0.75x` host checks, synthetic native failures, primary/auxiliary restoration and `.previous` removal. Never remove a pre-existing ordinary installation to satisfy the isolated installer gate.

## Principles

- Test observable behavior.
- Keep tests deterministic.
- Use synthetic or public-domain text.
- Never require proprietary EPUBs or committed model weights.
- Separate correctness tests from hardware-dependent performance benchmarks.
- Run every acceptance command from normal local PowerShell outside the
  managed automation sandbox. Sandbox results are exploratory only and must be
  repeated unchanged outside before reporting pass or failure. This applies to
  unit, integration, format, lint, type, schema, build, Python, Rust, browser,
  WebView2, model, firewall, performance, and exact-host validation.

## Validation artifact retention

Follow the [evidence retention policy](evidence-retention.md): keep concise
summaries and reviewed identities in Git, and raw logs/captures in ignored
`tmp/evidence/<run>/` or CI artifacts with explicit retention. Run
`pnpm check:evidence` and `pnpm test:evidence` from local PowerShell outside the
sandbox. Both commands also start the existing `check` and `check:portable`
CI gates. The tests use isolated temporary Git repositories.

## Test integrity and lifecycle data ownership

The completed [test-integrity plan](../plans/completed/test-integrity-and-harness-safety.md)
records stronger boundary fixtures and acceptance of the Windows lifecycle repair.
The lifecycle harness delegates data backup, ownership, removal, quarantine and
restoration to `scripts/windows-package-lifecycle-data.ps1`. An attempted backup
does not grant deletion authority. The disposable data root becomes owned only
after the original is absent or a verified backup leaves its path absent. An
ambiguous backup preserves both locations; restoration requires an absent target.
Backup, quarantine and restoration use same-parent directory renames without a
recursive copy fallback. Literal extended-path traversal rejects reparse points
at the root or any descendant before following them, including long paths.

`windows-release.node-test.mjs`, included in the configured desktop test command,
exercises that same companion through bounded Windows child PowerShell processes
and synthetic temporary roots. Faults cover backup, verification, reparse points,
cleanup and restoration. Canonicalize the temporary parent before creating these
fixtures: Windows short-name aliases in `TEMP`/`TMP` must not prevent fault-injection
path comparisons from matching the companion's normalized paths. Validate changes
to this setup with both ordinary and short-name temporary parents.
Real rename coverage preserves hidden/read-only entries
and long descendants; a nested-junction case preserves its external target.
These regressions never launch an installer or use the
real application-data root. They are explicitly skipped outside Windows and do
not replace `package:windows:lifecycle` on an appropriate Windows account. A
pre-existing user installation blocks that real gate. Removing it for validation
requires explicit user authorization, verified data recovery and reinstallation
afterward. Temporary Node fixture roots use awaited teardown.

Successor-publication tests always pass an explicit temporary repository root.
Invalid receipts preserve output sentinel bytes; a valid receipt must reach both
canonical authority writes. Never run a rejection counterfactual with the default
repository destination. Model-free adapter tests use independent object sentinels
and coherent PCM at the exact sample ceiling and one sample above it. XML and
resolved-path tests isolate the malformed encoding and total-path conditions.

Historical authority hash and tamper checks remain useful. Probe count/timeout
literal pins describe frozen values, not runtime enforcement. The filtered reader
benchmark retains its literal capacity pins; actual rejection coverage belongs
to `large-chapter-rendering.test.ts`. Narration batch independence is exercised by
the public preparation integration tests, not local slicing of one packed array.
V12 preflight tests invoke the real consumer with isolated host/environment seams;
they do not run a GPU probe, firewall command, model or child interpreter.

## Native Rust unit-test layout

The ten native owners with unit-test suites keep production in `<owner>.rs`
and declare a private `#[cfg(test)] mod tests;` child at `<owner>/tests.rs`.
The child retains private parent access through its existing imports. These
are unit tests in the same crate, not public test hooks or Cargo integration
tests. Keep existing names, assertions, cleanup and platform/feature
conditions when changing physical layout.

`tts_protocol_contract/tests.rs` owns the fifteen valid and three invalid
fixture entries, fixture helper and four tests; only those four tests gained
the `::tests::` namespace in this relocation. Relative include spellings change
with source depth, but resolved fixture paths and bytes must remain identical.

`tts_protocol_probe.rs` deliberately retains its entire test-only
`frozen_authority` block unchanged. Its executable tests and test-only
helpers live in `tts_protocol_probe/tests.rs`. Keep the probe independent from
production protocol framing. `hardware_profile_authority.rs` is already a
separate test-only module and remains unchanged.

The existing Windows probe is at `host_profile_detection/windows_probe.rs`
under the same private `#[cfg(windows)]` module. Its source-privacy test in
`host_profile_detection/tests.rs` unconditionally inspects the parent, Windows
child and test file, including the Windows source on non-Windows hosts. Keep
the same fragmented forbidden strings and assertions across all three files.

Runtime-callable synthetic-child, handoff, probe and supervisor diagnostics
remain outside `cfg(test)`. Preserve `diagnostics/{mod,cli}.rs` and
`tts_service_supervisor/host_diagnostics.rs` as executable owners. Windows
test-layout evidence did not claim execution of the two retained Unix-only
Chatterbox symlink tests. The later Linux Rust comparison below executes both
successfully. The Rust commands cover both default and
`release-locked-runtime`; compare collected identities/results separately.

See [native Rust navigation](agentic-refactoring.md#native-rust-navigation)
for the complete file mapping and the test-layout ExecPlan for exact evidence.

The private `cancel_when_generation_becomes_active` diagnostic helper shares
only the pending/descendant wait-and-cancel sequence. The native startup matrix
retains the pending scenario's required joined `Cancelled` result and the
Windows descendant scenario's ignored join result. Static comparison checks
the lifecycle guard is released before cancellation and active identity is
checked before timeout. The
[completed function-readability plan](../plans/completed/native-rust-function-readability.md)
records independent baseline/post-change and combined installed acceptance for
all four extractions. Process-free channel tests cover exact expected-state return,
lifecycle update before rejection of a valid unexpected state, rejection of a
different service identity before lifecycle mutation, timeout and disconnection.
Non-release directory fixtures characterize canonical source/site-packages tuple
order and missing source, site-packages, jsonschema or referencing paths without
changing global environment variables. The installed-identity regression uses
six fresh fixtures with authorized hashes but invalid schema, package ID/version,
profile, service module or empty file list. It requires full verification and
bytecode cleanup to reject each identity while preserving synthetic bytecode.
The private helper keeps full verification's current-only hash policy separate
from cleanup's current-or-authorized-legacy policy. Both Rust feature suites,
native diagnostics, supported Piper/Chatterbox language journeys and isolated
package/installed validation passed on the exact combined source manifest.

The Windows failed-Job-Object-assignment regression retains an owned handle to
the original child and checks that it is already signaled when the failed spawn
returns. It uses a zero-timeout wait, with no subsequent retry or grace period.
Its Windows-only test command factory starts an exact helper through the Cargo
test harness; a named event confirms readiness before assignment failure. The
helper waits on its parent process handle, so stdin EOF cannot conceal a missing
supervisor kill and parent death cannot leave it orphaned. Only this subprocess
helper is ignored in the ordinary test list; the regression runs normally and
explicitly starts the helper. The factory seam is compiled only for tests.
Do not use failure to reopen a PID as proof of termination: Windows can retain
a terminated process object while handles remain open. The owned handle also
closes on assertion failure. See the separate
[child-reaping test repair](../plans/evidence/native-child-reaping-test-repair/README.md)
for the diagnostic, host checks, and independent review.

## Deterministic foundation checks

Foundation runs supersede older revisions of the same pull request. Push and
manual runs use their full ref in a separate event group. Both native jobs
verify the committed Cargo resolution before compiling. Rust lint and tests
also require the lock in both feature configurations.

Run `pnpm.cmd check` from native Windows after the locked JavaScript and Python environments are installed. It is the authoritative local foundation check and covers formatting, linting, type checking, smoke tests, framework-independent package builds, the React production build, the native Tauri release executable, and the Python source and wheel distributions.

GitHub Actions runs the same authoritative check in the `Windows native foundation` job on the explicit supported `windows-2022` image. That image is pinned as the known-good hosted image/runtime pair: Tauri's supported EdgeDriver launch created its automation marker with WebView2 `131.0.2903.86`, while repeated `windows-2025` runs with WebView2 `150.0.4078.65` kept the host process alive without creating `DevToolsActivePort`. Because the runner image and WebView2 major version changed together, this evidence does not isolate an operating-system defect from a WebView2 150 or image/runtime interaction. The job also explicitly installs the Playwright-managed Chromium revision and runs `pnpm.cmd test:browser` after the aggregate check and before the native smoke. The packaged smoke launches the exact executable from the aggregate build. On Chromium failure the synthetic trace and screenshots expire after three days. The root browser command builds the shared and EPUB workspace packages before Playwright starts Vite, so a clean runner does not depend on ignored package `dist` outputs from an earlier command. The separate `Ubuntu portable foundation` job runs `pnpm check:portable` on `ubuntu-24.04`, covering TypeScript and Python validation plus the browser-only desktop build without installing Rust, Playwright browsers, or Linux desktop dependencies. A portable success does not replace native Windows validation.

The separate `Ubuntu Rust foundation` job is configured on `ubuntu-24.04`
with Bash, a 45-minute timeout, and `CARGO_BUILD_JOBS=2`. It installs the
existing pinned Node and Rust toolchains and official Tauri Linux development
prerequisites plus `pkg-config` and uses Node to run
`format:check:rust`, `lint:rust`, and `test:rust` in distinct steps. Lint and tests cover both default and
`release-locked-runtime`. Unix-only symlink branches require Linux Rust evidence.
Remote execution was pending at the original comparison closeout. The
[Linux Rust repair comparison](../plans/evidence/linux-rust-test-repair/README.md)
retains the exact source snapshots, local WSL and Windows results, original
failure and later hosted pass. Linux desktop, packaged WebView and model support
remain outside that evidence.

Windows and Ubuntu portable check out complete Git history. Ubuntu Rust uses a shallow checkout and launches only Cargo through the existing package scripts. Frozen TTS result validators
use strict Git ancestry to prove that an execution commit follows its authority
checkpoint, so a depth-one checkout cannot supply the required evidence.

All three jobs install from committed lockfiles. They do not use repository secrets, model weights, GPU hardware, books, generated audio, network services, or performance benchmarks. Network access is limited to explicit tool/dependency acquisition and the signed WebView2/EdgeDriver setup; test execution itself uses no external service.

### Historical Chatterbox v7 validation

Use `pnpm.cmd package:chatterbox-optional:v7:check-source` and
`pnpm.cmd package:chatterbox-optional:v7:check-acquisition` to check tracked
authority. Use `pnpm.cmd audit:release` and `pnpm.cmd inventory:release:check`
for active release policy and inventory. Actual runtime execution and complete
HTTP delivery require separate evidence.

The [v7 msgpack preparation](../plans/completed/chatterbox-msgpack-security-refresh.md)
uses `pnpm.cmd test:chatterbox:v7:preparation`, which includes v6 preparation
regressions, and `audit:chatterbox:v7`. For authorized isolated builds and
publication readback, follow the
[v7 maintainer workflow](dependencies.md#m011-release-dependency-boundary).
`test:chatterbox:v7:security:baseline` exercises msgpack 1.2.1. Run
`test:chatterbox:v7:security` with the candidate's embedded Python on PATH;
it checks bounded malformed-map/error handling and four legitimate controls.
This probe does not cover every upstream vulnerability variant or establish
EPUB reachability. The historical v7 probe set also uses the existing
`test:chatterbox:dependency-security`, `test:chatterbox:runtime-security` and
`test:chatterbox:v6:security --temporary-root <existing-isolated-root>`
against the assembled v7 interpreter. For offline ES and EN runtime smoke,
explicitly pass `--package-version 7` to `test:chatterbox:runtime-smoke` because
the CLI defaults to v5. Use the
[runtime probe prerequisites](dependencies.md#shared-chatterbox-runtime-probes),
including hash-verified existing models and an isolated Numba cache. Preserve
baseline failures and candidate evidence separately.

The older replay commands apply to their recorded checkout. Use
[the v9 commands](#local-chatterbox-v9-validation) for current native admission.

The Windows removal tests also exercise actual intermediate junctions. Removal
validates every managed path from its root through its leaf before deleting
any package, including a redirected ancestor whose expected leaf is absent.

The [v7 refresh evidence](../plans/completed/chatterbox-msgpack-security-refresh.md)
records published parts, exact local native admission, bilingual runtime
execution and CI. Earlier v6 full HTTP downloads timed out twice. Complete v7
live delivery remains unverified. Use the
[Windows packaging and lifecycle commands](#m011-packaging-and-release-validation)
when the change calls for artifact validation or a representative installed journey.

### Local Chatterbox v9 validation

For [local v9 preparation](dependencies.md#local-chatterbox-v9-preparation)
run `pnpm.cmd package:chatterbox-optional:v9:lock` and `pnpm.cmd audit:chatterbox:v9`.
Only filelock and its hashes may change from v7. Confirm that the same four
URL requirements remain outside scanner coverage. Run
`pnpm.cmd test:chatterbox:v9:preparation` for the locked source, local
assembly, receipt integrity, historical isolation and invalid command cases.
For distribution, reject the older local-only recipe and a substituted
repository or tag. Match the three upstream resources and their notices
against [ADR-0079](../architecture/decisions/ADR-0079-chatterbox-v9-distribution.md).
Exclude the six separate voice model files, user data and generated narration.

Use `pnpm.cmd package:chatterbox-optional:v9:check-source` and
`pnpm.cmd package:chatterbox-optional:v9:check-acquisition` for tracked
authority. Verify the production graph with `pnpm.cmd inventory:release:check`
and `pnpm.cmd audit:release`. Check v8 independently with
`cargo test --locked --manifest-path apps/desktop/src-tauri/Cargo.toml --features local-chatterbox-v8-candidate vf0114_local_candidate`.

For native Windows replay, set absolute `VOXLEAF_V9_PARTS` and
`VOXLEAF_V9_MODELS` directories containing the three exact parts and
six verified models. Use `pnpm.cmd test:chatterbox:v9:local-admission`
for the admission-only path. Use `pnpm.cmd test:chatterbox:v9:local-acquisition`
for the combined journey with ES/EN synthesis and cancellation. The hook
supplies local copies to the native verifier. Check reassembly, extraction,
promotion, rediscovery and explicit removal with retained v7 and unrelated
data. Both use synthetic roots. Full HTTP delivery, listening quality and
installer acceptance remain separate. See also the
[opt-in native gates](#validated-chat-finding-corrections).

For a separately authorized Windows bounded download probe, pass
`--receipt` with a fresh absolute file path in an existing ignored evidence
directory. Its default currently overlaps the full journey record
([VF-0186](findings/registry.md#vf-0186)). The local replays above do not
invoke this probe.

Use the assembled v9 interpreter and
[isolated offline probe environment](dependencies.md#shared-chatterbox-runtime-probes)
for the commands below. Supply a private scratch directory and separate
copies of the six verified models. The v9 security mode checks real lock
contention, reacquisition, read and write locks and the original wheel controls.
It rejects the historical baseline switch.

```powershell
pnpm.cmd test:chatterbox:v9:identifiers
pnpm.cmd test:chatterbox:v9:security --temporary-root $scratch
pnpm.cmd test:chatterbox:dependency-security
pnpm.cmd test:chatterbox:runtime-security
pnpm.cmd test:chatterbox:v7:security
pnpm.cmd test:chatterbox:runtime-smoke --package-version 9 --models $models --language es
pnpm.cmd test:chatterbox:runtime-smoke --package-version 9 --models $models --language en
pnpm.cmd package:chatterbox-optional:v9:check-local --output-root $root
```

The identifier probe checks the isolated interpreter and the origins and
manifest hashes of the decoder and generated schema. It exercises all 26
shared CCF-C05 vectors independently at `requestId` and `segment.sessionId`,
including a normal ASCII control after rejection. Require exact accepted
values, `invalid-message` on invalid inputs and no disagreements. An earlier
v9 build with the original v3 registry fails these checks even though its
dependencies match. Rebuild and verify the complete package after a source change.

The v7 security probe targets msgpack 1.2.3, which v9 retains. Both language
probes require bounded finite PCM, cancellation and no observed network calls
or audio writes. Keep release audit, actual delivery and installed application
acceptance separate.

### Historical Chatterbox v6 validation

V6 preparation and installed integration were separate acceptance phases.
Use `pnpm.cmd test:chatterbox:v6:preparation` for recipe, two-pin, hash,
historical-source, sync and version-specific authority guards. Generate its lock and
recipe with `package:chatterbox-optional:v6:lock` and
`package:chatterbox-optional:v6:write-source`; verify with
`package:chatterbox-optional:v6:check-source`. Build through
`package:chatterbox-optional:v6 --output-root <absolute-isolated-root>` and
verify with `package:chatterbox-optional:v6:check-local` using the same root.
On a host with long paths disabled, a short alias can make canonical containment
comparisons fail. Use an extended canonical output path instead. If the package
runner escapes its prefix, invoke the exact configured `uv run --directory
services/tts --locked python -m voxleaf_tts.release_chatterbox` command directly
with `build` or `check-local`, `--package-version 6` and that `--output-root`.
Keep all integrity/containment checks enabled.
`audit:chatterbox:v6` audits the candidate with the four explicit URL/CUDA
blind spots; it does not replace `audit:release`.

With the exact assembled interpreter first on process PATH,
`test:chatterbox:v6:security --temporary-root <existing-isolated-root>` tests
real setuptools rejection and legitimate wheel/filelock controls. The
`:baseline` variant uses isolated old versions and intentionally exits 1 after
reproducing the synthetic outside-destination write. No user files are used.
Windows does not exercise filelock's advisory-specific POSIX path.
`test:chatterbox:runtime-smoke --package-version 6 --models <verified-local-models> --language es`
and the `en` arm require offline flags and an isolated NUMBA cache. Existing
runtime-security/dependency-security probes apply to the same exact runtime.
`package:chatterbox-optional:v6:write-acquisition --publication <readback>`
requires exact published metadata before writing any authority;
`package:chatterbox-optional:v6:check-acquisition` validates the generated files.
Neither command substitutes for installed/native acceptance.

The v6 integration checks used
`pnpm.cmd package:chatterbox-optional:v6:check-source` and
`pnpm.cmd package:chatterbox-optional:v6:check-acquisition`.
They validate retained source/acquisition authority. The
[historical v6 maintainer workflow](dependencies.md#historical-chatterbox-package-maintenance)
retains the readback procedure for that release.
Unversioned aliases still select v2; explicit v3 checks remain historical
regression gates. The local v4 builder and v3/v4 adapter-layout harness are
[historical campaign tooling](tts-service-organization.md#historical-v2v3-checks-and-local-v4-campaign-tooling).

The ordinary installed release journey covers two actual acquisitions and
Chatterbox/Piper ES/EN without Qwen inference. The completed
[v5 refresh](../plans/completed/chatterbox-certifi-pillow-security-refresh.md)
records installed B06/B07, bilingual reader/speed, integrity, lifecycle and
independent acceptance at its exact integration commit. The
[v6 refresh](../plans/completed/chatterbox-filelock-setuptools-security-refresh.md)
records its revised exact-local admission and installed-runtime scope.
The earlier [v3 security refresh](../plans/completed/chatterbox-security-dependency-refresh.md)
retains its original audit failure, repair, completion/cancellation regression
and installed evidence at that checkpoint.

### Implemented deterministic tests

The current tests are deterministic and layered by ownership:

- `packages/shared/src/index.test.ts` proves that the shared production and test-support subpaths resolve independently and that fixed test identifiers are not exposed from the production root.
- `packages/shared/src/primitives/*.test.ts` verify opaque identifier separation, numeric-unit separation, JSON-compatible bounds, and supported schema-version handling without private input in errors.
- `packages/shared/src/contracts/book.test.ts` verifies versioned book identity, ordered spine metadata, local resources, navigation relationships, malformed structures, unsupported versions, and content-free errors using only synthetic values.
- `packages/shared/src/contracts/locator.test.ts` verifies content-free locator round trips, optional progression, closed versioned anchors, deterministic range ordering, cross-book rejection, and content-free errors without resolving an EPUB.
- `packages/shared/src/contracts/persisted-reading-state.test.ts` verifies deterministic content-free state round trips, matching book and locator identities, closed minimal preferences, unsupported-version handling, no coercion, private-path rejection, and content-free errors without reading or writing storage.
- `packages/shared/src/contracts/reading-session.test.ts` verifies versioned active-session decoding, distinct session/generation identities, deterministic active versus stale eligibility, separate cancellation intent, malformed-identity rejection, and content-free errors without invoking a queue, process, or model.
- `packages/shared/src/contracts/narration-segment.test.ts` verifies synthetic locator-linked narration segments, stable segment/session/generation identities, ordered source ranges, strict nonempty text and sequence validation, nested-version handling, and errors that do not expose sensitive narration text. It does not select normalization, segmentation, language, or prosody behavior.
- `packages/shared/src/contracts/operational-error.test.ts` verifies the closed operational-error taxonomy, fixed category and recoverable/fatal semantics, version handling, and rejection of free-form messages, content, audio, stacks, and private paths.
- `packages/shared/src/contracts/capability-report.test.ts` verifies explicit supported, unsupported, and unknown states for every model-independent v1 feature, closed-field compatibility, version handling, and rejection of model, device, vendor, path, or content details without probing real hardware.
- `packages/shared/src/contracts/host-profile-compatibility-report.test.ts`,
  `apps/desktop/src/tts/hardware-profile-authority.test.ts`, and the test-only
  Rust `hardware_profile_authority` module freeze M010's separate privacy-safe
  host report, exact MiB/count maxima, provider and precision set, unknown and
  unsupported-version behavior, synthetic fixture conformance,
  result-blind profile margins/matching/preference policy, closed failure and
  recovery tables, zero automatic attempts, bounded diagnostics, selected
  native API families, and the existing zero-plugin/zero-renderer-capability
  boundary. They collect no host facts and make no support or fallback claim.
- `apps/desktop/src-tauri/src/host_profile_detection.rs` and
  `apps/desktop/src/tts/host-profile-client.test.ts` implement and test M010's
  narrow host-report boundary. Injected native snapshots cover complete,
  partial, permission-denied, malformed, multi-adapter, integrated-only,
  low-memory, no-provider, unknown, ambiguous, unsupported-platform, and
  single-concurrency cases. The exact-host regression additionally proves an
  unusable discarded adapter cannot downgrade a complete selected provider,
  while unknown selected-provider memory remains partial. A Windows production
  smoke exercises the direct
  bounded probe without recording its values. Desktop tests independently
  decode complete and partial reports and replace malformed/native failures
  with fixed content-free errors. Source audits prohibit process, network,
  model, and persistence surfaces. These tests select no profile and make no
  support or fallback claim.
- `apps/desktop/src/tts/hardware-profile-registry.test.ts`,
  `hardware-profile-matcher.test.ts`,
  `hardware-profile-compatibility.test.ts`, the bounded profile-preference
  suite, and `HardwareCompatibilityControls.test.tsx` cover M010's measured
  matching boundary. They verify immutable evidence hashes and strict
  authority/result ancestry; every resource/provider boundary and max-plus-one;
  incomplete/unknown facts, rejected entries, ties, stale/future preferences,
  and the development gate; one concurrent probe and pre-start recheck; and
  keyboard, focus, status, forced-color, reduced-motion, and content-safety
  behavior. M010 Milestone 6 adds the immutable supported Piper entry, explicit
  Piper/Qwen selection, stop-before-switch behavior, profile-aware native
  start, and one-tree supervisor coverage. The production Chromium foundation
  smoke covers the compact panel without reducing the fixed reader viewport.
  Deterministic tests load no model and cannot make a host support claim.
- M010.1 Milestone 6 extends those same boundaries with exact Piper/joe
  English, Chatterbox Spanish/English, Qwen/Serena Spanish, and Qwen/Aiden
  English bindings. Registry, matcher, coordinator, process-client, UI, Python
  adapter/service, and Rust supervisor tests prove language/profile closure,
  supported versus development-only selection, exact configuration gates,
  one-child replacement, and content-safe failures without loading models.
- `packages/shared/src/contracts/audio-frame.test.ts` verifies payload-free frame metadata, branded ownership identities, exact sample-derived whole-millisecond calculations, aggregate-before-truncation behavior, numeric and duration-overflow boundaries, contiguous sequencing, unique frame IDs, stable format, segment termination, and content-free errors without audio devices or payloads.
- `packages/shared/src/contracts/buffer-status.test.ts` verifies payload-free, session-bound buffer snapshots; explicit playable-duration units; low/target/maximum ordering; below/exactly-at/above-target states; bounded duration; underrun counts; and rejection of invalid state combinations, payload fields, fixed waits, and private text without implementing a buffer or player.
- `packages/shared/src/testing/manual-clock.test.ts` verifies an explicit-start, manually advanced test clock; deterministic first-scheduled ordering for equal-time callbacks; pending-work inspection and cleanup; invalid-input rejection; and safe millisecond overflow handling without reading real time or scheduling real timers.
- `packages/shared/src/testing/synthetic-document.test.ts` verifies a labeled synthetic multi-spine document fixture with navigation, headings, paragraphs, dialogue, a scene boundary, and local image metadata; named malformed inputs; and a deterministic scripted fake source without archives, filesystems, network access, a DOM, sanitization, or rendering.
- `packages/shared/src/testing/fake-tts-source.test.ts` verifies a manually-clocked, metadata-only fake TTS source with scripted delays, frame durations, recoverable and fatal errors, immediate cancellation acknowledgment, and deliberately late completions whose session, generation, and segment identities let consumers reject stale work. It never loads a model, emits audio payloads, starts a process, contacts a service, or uses hardware.
- `packages/shared/src/testing/fake-audio-pipeline.test.ts` verifies a manually-clocked metadata-only audio source and sink. It records accepted, stale-session, stale-generation, duplicate, out-of-order, sequence-gap, and end-of-stream outcomes, with only accepted active frames contributing to its diagnostic playable-duration total. It never creates audible output, stores audio, opens an audio device, or implements a production buffer or player.
- `packages/shared/src/contracts/serialized-conformance.test.ts` and `services/tts/tests/test_contract_conformance.py` consume the same checked-in manifest of synthetic serialized fixtures and validate it against the same offline canonical Draft 2020-12 schemas. The TypeScript suite also requires every generated standalone predicate to return the same result as a freshly compiled canonical-schema validator for every fixture. The corpus covers every current root contract family, supported and unsupported versions, omitted optional fields, closed unknown fields, strict numeric types and bounds, and explicitly labels its only narration-text fixture as sensitive. Neither test starts a model, server, process, network connection, audio device, or runtime service.
- `services/tts/tests/test_benchmark_corpus_authority.py` freezes the Milestone 6 synthetic Spanish corpus bytes, code-point/UTF-8 counts, order, category/Unicode coverage, Milestone 5 size boundaries, privacy canaries, ignored raw layout, and tracked-artifact exclusions. `services/tts/tests/test_benchmark_summary_authority.py` validates the private allowlist-only summary schema plus sample-derived duration/RTF, fixed observation counts/order, nearest-rank distributions, sustained totals, cancellation cleanup, and explicit RAM/VRAM role semantics. Mutation tests reject sensitive text, unknown fields, negative values, unsupported versions, arithmetic drift, and invalid percentiles. These default tests load no candidate dependency, model, audio, or hardware.
- `services/tts/tests/test_benchmark_harness.py`, `test_benchmark_candidate_adapters.py`, and `test_benchmark_isolation.py` prove the candidate-neutral protocol, exact arithmetic and bounds, bounded diagnostic redaction, allowlisted promotion, frozen-manifest dispatch, local hash/offline/provider/profile checks, complete-waveform metadata mapping, spawned-worker timeout/termination, stale-frame rejection, and cleanup. Candidate libraries are mocked and process tests use only a repository fake; default checks do not load weights or require candidate environments or hardware.
- `services/tts/tests/test_benchmark_preflight.py` and `test_benchmark_cli.py` prove the closed private-stdin command, clean-revision binding, exact artifact measurement, offline controls, exact Windows firewall rule, approved host projection, AC/sleep/operator conditions, role-specific RAM/VRAM/disk headroom, non-promotable pilots, and fixed content-free failures. Production host probing is manual and hardware-specific; deterministic tests inject repository, host, and network probes.
- `services/tts/tests/test_benchmark_quality.py` proves the explicit-opt-in
  disposable listening boundary with mocked candidates: fixed corpus parity,
  whole-session cleanup on failure, opaque filenames, candidate/text/canary
  exclusion from evaluator pages, independently shuffled scorecards, exact
  sample matching, closed 1-5/`not-applicable` inputs, aggregate arithmetic,
  single-evaluator non-promotion, and path-confined cleanup. It writes only
  temporary fake bytes and loads no candidate library, model, NumPy runtime, or
  audio device.
- `services/tts/tests/test_benchmark_memory.py` and
  `test_benchmark_raw.py` prove transitive PID-only process-tree accounting,
  exact 50-millisecond RAM and one-second WDDM baseline semantics, PID-tagged
  dedicated-memory aggregation, the paired PyTorch allocator high-water mark,
  mandatory positive balanced-role signals, CPU-role GPU exclusion, bounded
  content-free v2 raw observation storage, private-value rejection, and
  duplicate-session rejection without loading a model.
- `services/tts/tests/test_benchmark_v7_authority.py` freezes M010.1's
  result-blind bilingual product/evaluation inputs before audio generation. It
  verifies exact profile, candidate manifest, Spanish/English normalization
  corpus, balanced synthetic evaluation corpus, raw/summary schemas, and
  admitted candidate lock hashes; exact bounded candidate order and intake
  decisions; closed schema conformance; content privacy; and strict
  authority-tree plus Git-ancestry ordering for later result files. M010.1
  Milestone 2 replaces the historical English-rejection regression with
  closed `narration-bilingual-v2` acceptance while retaining rejection of
  English on historical and Piper profiles. These tests load no candidate
  library, model, audio, or hardware and make no English-engine or
  candidate-pass claim.
- M010.1 Milestone 2 covers all 16 frozen normalization cases, deterministic
  source mapping and Spanish regression, bounded language persistence,
  accessible explicit selection, exact profile/language admission before
  child start, and identity-first stale-audio containment. The Chromium smoke
  verifies the closed radio group and storage envelope; the packaged native
  smoke performs the same preference path alongside its supervised fake TTS
  lifecycle. The additive v2 normalizers are separate from the byte-frozen v1
  normalizer and Spanish table; focused v6/v8 authority tests protect those
  historical hashes from implementation drift.
- `services/tts/tests/test_benchmark_v8_authority.py` preserves that complete
  v7 base and validates the result-blind v8 amendment before audio generation.
  It verifies exact Qwen 1.7B CustomVoice / Serena / Spanish and Qwen 1.7B
  CustomVoice / Aiden / English identities, the reused lock/model revision,
  cloud/cloning/design exclusions, unchanged v7/corpus bytes, closed v8
  schemas, candidate-language-stage-lock binding, private-content rejection,
  and complete v7-plus-v8 authority-tree ancestry. The combined focused suite
  passes 14 tests without loading a model, audio, or hardware.
- `services/tts/tests/test_benchmark_bilingual_screen.py` proves the v8
  control/screen protocol without loading a candidate. It freezes one cold
  load, one warm first attempt for each of five cases per language, four
  cancellation trials per evaluated language, the independent Serena/Spanish
  and Aiden/English identities, 24 kHz mono output, and content-safe
  machine-rejection derivation with quality correctly marked
  `not-admitted`.

M010.1 result-bearing Qwen controls must run sequentially from a clean
committed checkpoint under the exact candidate interpreter. Set
`HF_HUB_OFFLINE=1` and `TRANSFORMERS_OFFLINE=1`, use the ignored local model
root `models/qwen3_1_7b_customvoice_cuda`, and pass a closed JSON request to
`python -m benchmarks.bilingual_screen_cli preflight` before replacing
`preflight` with `machine`. The exact interpreter must have one enabled
outbound-block Windows Firewall rule named
`VoxLeaf TTS Benchmark Offline`; failure to prove that rule stops before
inference. Raw sessions remain ignored under `benchmarks/tts/raw/v8` and must
be validated and deleted through
`python -m benchmarks.bilingual_screen_result_cli`, never copied into tracked
documentation.

The hardware/manual boundary is separate from these tests. The completed `v2`
cycle ran five cold loads, 24 warm generations, 12 sustained generations, and
five cancellation trials for each exact candidate on the documented Windows
host. One disposable blinded 24-sample session was evaluated by one fluent
Spanish listener and then fully deleted. The content-free
[`selection-v2`](../../benchmarks/tts/selection-v2.md) matrix records why both
roles fail; default tests and CI still load no model or generated audio.

- `pnpm.cmd --filter @voxleaf/shared generate:check` deterministically verifies that committed TypeScript wire DTOs, self-contained standalone validators, and the Python offline schema registry match the canonical JSON Schema files. Generation fails on an unregistered runtime helper, runtime `require`, `eval`, or dynamic `Function` construction.
- `packages/shared/src/contracts/tts-protocol-control.test.ts`, `services/tts/tests/test_protocol.py`, and the test-only Rust protocol fixture module consume the same closed protocol-v1 fixture set. They prove all 15 control kinds, unsupported versus malformed classification, nested identity and narration relationships, exact/max-plus-one text and identifier bounds, format arithmetic, unknown-field rejection, and immutable accepted values.
- `services/tts/tests/test_service.py` drives the model-free Python lifecycle and real module subprocess over fragmented/coalesced binary standard-stream records. It proves handshake/load/warm/generate ordering, metadata-before-one-audio-record publication, one-active/no-queue backpressure, cancellation and late suppression, content-free failure/timeout/crash handling, zero retry, cleanup, protocol-only stdout, and empty stderr without importing Qwen, Torch, CUDA, a model, or an audio device.
- `services/tts/tests/test_qwen_adapter.py` remains model-free while
  byte-comparing the exact adapter constants and candidate-lock hash to frozen
  `profile-v3`. Injected Qwen, Torch, and NumPy modules cover exact versions,
  candidate-environment ownership, offline controls, artifact hashes/sizes,
  revision receipts, model configuration, CUDA/bfloat16 admission, frozen load
  and benchmark-generation arguments, the product-only 250-codec-token clamp
  matching protocol v1's 480,000-sample ceiling, complete-waveform
  format/finiteness/size failures, content-free engine failures, and cleanup.
  Importing the adapter does not import Qwen or Torch.
- `services/tts/tests/test_piper_adapter.py` and
  `test_piper_service.py` remain model-free while byte-comparing the exact
  candidate lock and frozen v6 identity. Injected Piper and ONNX Runtime
  modules cover interpreter ownership, exact versions, artifact hashes,
  CPU-only provider admission, offline controls, native waveform validation,
  bounded linear 22,050-to-24,000-Hz mono conversion, content-free failures,
  cleanup, and protocol service routing. Importing the adapter does not import
  Piper or ONNX Runtime.
- `packages/epub/src/index.test.ts` proves the sole validated `openEpubPublication` runtime export and the typed narration-preparation operation on an opened handle. Synthetic book and locator contract checks remain owned by the shared contract suites; the obsolete EPUB-only duplicate and bootstrap dependency probes have been retired. `packages/epub/src/document/document-model.test.ts` exercises the public closed block/inline/navigation/resource/locator shapes, readonly recursive collections, opaque identifier separation, spine/non-spine documents, and explicit resource-read/locator-resolution/close lifecycle. Package-internal path, archive, processing-budget, XML-event, package, identity, navigation, XHTML projection, resource, and locator suites exercise untrusted ingestion with synthetic in-memory inputs, strict byte/count/depth/ratio/text/semantic-block limits, injected cancellation/deadlines, namespace-aware XML including a built-in entity split across the 64-KiB input boundary, fixed content-free failures, and no filesystem, network, worker, or DOM use. The XML/package regressions accept and omit valid legacy `meta name/content` compatibility values plus the inert HTML doctype in content documents while continuing to reject mixed/malformed metadata, package/container or non-HTML doctypes, public/system identifiers, internal subsets, custom entities, XInclude, and external-resource processing instructions. `packages/epub/test-support/epub-fixture.ts` supplies test-only deterministic arbitrary-ZIP, minimal-EPUB, comprehensive-EPUB, and documented byte-mutation builders with fixed order, timestamps, attributes, compression, and writer capabilities; `packages/epub/src/testing/epub-fixture.test.ts` proves repeated byte identity, fixed metadata, rich public opening, malformed construction, stale-checked mutations, caller-owned inputs, and no network or worker behavior. `packages/epub/src/public/open-epub-publication.test.ts` reuses the minimal builder to drive repository-authored in-memory EPUB bytes through the public opener and proves immutable semantic/navigation/resource/locator assembly, compatibility opening, exact resolution, close, every closed detail-to-`OperationalErrorV1` mapping, unknown-exception redaction, value-based invalid/cancelled results, and no network or worker capability. `packages/epub/src/integration/ingestion-matrix.test.ts` drives minimal, comprehensive, and adversarial deterministic EPUB bytes through the public boundary and proves representative failure at every ingestion stage, every untrusted-input detail family, rich deterministic success, shared-contract acceptance, lazy resource behavior, locator exact/recovery behavior, lifecycle closure, failure cleanup, privacy redaction, and absence of external capabilities. `packages/epub/src/document/xhtml-projector.test.ts` additionally proves allowlisted block/inline order, inherited language and direction, ordinary/code whitespace policy, opaque local links and images, inert external-link labels, omission of active/style/hidden/foreign/remote content, transactional failures, exact/max+1 content-document-byte and semantic-block accounting, and internal globally unique source-ID capture without changing semantic output. `packages/epub/src/resource/opened-publication.test.ts` proves lazy local GIF/JPEG/PNG/WebP reads, declared-size and signature gates, opaque immutable descriptors, independent caller-owned allocations, read-scoped and close-triggered cancellation, single-read concurrency, idempotent release, and closed-handle behavior without caching or external capabilities. `packages/epub/src/locator/locator-index.test.ts` proves final preorder assignment, exact/max+1 source-ID acceptance, deterministic duplicate/invalid/collision replacement, exact-byte and spine binding, shared-decoder round trips, Unicode code-point offsets, cancellation, immutability, and content-free failures. `packages/epub/src/locator/locator-resolver.test.ts` proves exact full-tuple resolution, wrong-book and malformed rejection, nearest offset/anchor/spine/book-start recovery, deterministic earlier-spine tie breaking, canonical immutable output, cancellation, and content-free failures without prose, page, or layout search. CFI parsing remains unsupported and deferred; public narration preparation is implemented and covered by the focused suites below, while application rendering, position restoration, and persistence remain desktop-owned.
- The completed
  [M003.1 ExecPlan](../plans/completed/M003-001-bounded-epub2-and-ncx-compatibility.md)
  admits ADR-0048's bounded OPF `version="2.0"`/NCX profile alongside the
  unchanged EPUB 3 profile. `buildMinimalEpub2Fixture` covers direct and
  deprecated-wrapper metadata, exact OPF/NCX relationships, optional validated
  guide data, and inert NCX/XHTML 1.1 doctypes. Focused package tests cover
  bounded NCX depth/nodes/labels/targets, malformed and hostile relationships,
  limits, cancellation, privacy, caller-input ownership, and absence of
  network/Worker capability. A post-close grammar regression additionally
  proves that `pageList` labels cannot appear after its first `pageTarget`.
  The paired EPUB 2/3 fixture proves equivalent
  semantic, resource, locator, reader/restoration, and narration behavior with
  deliberately distinct exact-byte identities. Current evidence passes EPUB
  35 files/653 tests; the completed downstream evidence passes desktop 53
  files/536 Vitest tests plus 18 Node tests,
  Playwright 7 tests, and the packaged native-startup matrix. DTBook, OEB
  content, SVG spine content, guide-as-navigation recovery, arbitrary DTDs or
  entities, CFI, fixed/active/protected/remote/media-dependent publications,
  and full EPUBCheck conformance remain outside the profile.
- `packages/epub/test-support/epub-fixture.ts` is also the sole test-only source for reader navigation, reflow/restoration, valid/malformed raster, and exact/max-plus-one long-chapter EPUB bytes. Browser, benchmark, and native smoke helpers import those named builders directly; their expected structural locator fields are repository-authored constants rather than parser-derived fixture output.
- `packages/epub/test-support/narration-normalization-corpus.ts` is the accepted Task 1.2 test-only neutral/Spanish policy table. Its 62 frozen synthetic-sensitive cases record source semantics, per-unit effective language, exact expected narration text, ambiguous/unsupported preservation, and protected boundaries across whitespace, line breaks, hyphenation, punctuation, abbreviations, numbers, dates, times, currency, percentages, symbols, code, Unicode, mixed language, malformed input, and foreign names. `packages/epub/src/testing/narration-normalization-corpus.test.ts` proves category/edge coverage, unique identity/source signatures, deep immutability, and content-free closed validation failures. Tasks 3.1-3.4's `packages/epub/src/narration/narration-normalizer.test.ts` drives the complete accepted table through production source projection/token mapping and normalization, proving exact neutral/Spanish output, composed invariants, second-pass idempotence, legal retained origin spans, source immutability, deep freezing, exact limits, and content-free failures. Task 4.1's `packages/epub/src/narration/narration-boundary-scanner.test.ts` drives the same corpus through deterministic source-offset sentence/dialogue/clause/protected-token scanning and adds focused terminal-cluster, quotation, malformed fallback, structural metadata, two-pass work, exact/max-plus-one protected-token, and privacy evidence. Tasks 4.2-4.3's `packages/epub/src/narration/narration-segment-packer.test.ts` drives those scans through cancellable block-local target/hard packing and adds heading/scene-break, boundary-priority, exact source/code-point/UTF-8-byte, combining/protected-token, oversized unprotected-token splitting, indivisible-sequence limit failure, retained unit/text/byte ceilings, deterministic work/yield cancellation and retry, range-order, batch-slicing independence, immutability, and privacy evidence. Task 4.4's `packages/epub/src/narration/narration-prepared-segment.test.ts` validates complete packed output before publication, resolves every canonical half-open endpoint and continuation exactly, proves monotonic block-local repeat stability and deep freezing, wraps prepared values through `decodeNarrationSegmentV1` with test-only identities, and rejects inconsistent source identity without exposing sensitive text.
- `apps/desktop/src/integration/package-reader-matrix.test.tsx` loads those sanctioned test-support builders through Vitest while exercising runtime behavior only through the public `@voxleaf/epub` root and desktop application boundaries. Its deterministic matrix proves real-byte open, semantic render, exact/recovered/unavailable target navigation, canonical save, close, same-byte reopen/exact restore, nearest-offset recovery, different-byte isolation, malformed/future-state fallback and preservation, over-limit chapter rejection, valid/signature-mismatched/missing-reference raster outcomes, stale successful-open cleanup, and content-free storage/results with no console logging.
- `apps/desktop/src/vite-config.test.ts` freezes the renderer/native watcher
  boundary: Vite ignores `apps/desktop/src-tauri/**`, leaving Rust source and
  generated-target observation to Tauri/Cargo and preventing Windows `EBUSY`
  failures on the locked development executable.
- `apps/desktop/src/file-ingress/local-epub-file.test.ts` verifies exact/max-plus-one size preflight without allocating a 100-MiB fixture, invalid sizes, caller-owned bytes, post-read length mismatch, active `FileReader` abort, and fixed content-free read failures. `apps/desktop/src/publication/publication-session.test.ts` proves one cancellable/replaced publication lifecycle, stale-success cleanup, shared close, reopen, and package-error redaction. `apps/desktop/src/publication/local-publication-open.test.ts` composes both boundaries and proves the real invalid-input path, replacement-at-selection cleanup, abort/stale-read rejection, bounded-byte handoff, closed read/package/close outcome mapping, unmount cleanup, and unexpected-failure containment. `apps/desktop/src/persistence/reader-position-repository.test.ts` proves the asynchronous replaceable Web Storage adapter, exact-identity lookup, strict nested/shared and app-local decoding, fixed-key isolation, most-recent replacement, 128-state eviction, serialized-size rejection, malformed-current repair, unsupported-version preservation/write disablement, no coercion or sensitive fields, independent preference/position migrations, and content-free read/write failures. `apps/desktop/src/persistence/reader-position-save-coordinator.test.ts` uses a manual clock and lifecycle port to prove the exact 499/500 ms passive boundary, latest-only supersession, immediate position/preference coalescing, passive-to-settled promotion, hidden/`pagehide`/close flushes, serialized bounded writes, stale-book rejection, failure containment, and content-free records. `apps/desktop/src/persistence/reader-position-restore-coordinator.test.ts` proves exact and nearest-valid resolution, every fixed repository fallback, identity mismatch, resolution failure, stale-read cancellation, one preference read per application owner, and close containment without exposing content. `apps/desktop/src/publication/reader-lifecycle.test.ts` proves immutable idle/opening/ready/empty/failure/closing states, zero-locator empty classification, prior-publication clearing, stale completion rejection, shared close, reopen, cleanup invalidation, renderer-failure cleanup, and content-free failures. `apps/desktop/src/reader/large-chapter-rendering.test.ts` proves recursive below/exact/above semantic-block and projected-node boundaries plus exact 250-block scheduling, one pending yield, cancellation, and stale-callback rejection. `apps/desktop/src/reader/SemanticDocument.test.tsx` proves exhaustive semantic headings, paragraphs, block quotes, ordered/unordered lists, text, emphasis, strong text, code, line breaks, inherited language/direction, source order, React text escaping, available/inert internal-target presentation, accessible unloaded raster fallback, omission of publisher attributes/styles/identities/URLs from rendered markup, first/next incremental batches, and no partial content above the ceiling. `apps/desktop/src/reader/active-visual-locator.test.ts` injects deterministic viewport, block, caret, scheduler, and observer ports to prove top/partial/between/end selection, source-order ties, exact code-point mapping, ambiguous-caret and structural block-start fallback, package normalization, geometry omission, duplicate suppression, visibility-bounded measurement, callback coalescing, nested suspension, and exhaustive cleanup. `apps/desktop/src/reader/ReaderPublication.test.tsx` proves canonical coordinator state, same-spine passive active-locator updates, exact and recovered target resolution, non-spine unavailability, chapter boundaries, hierarchical TOC order, fixed unavailable explanations, TOC/internal/chapter convergence, application-owned skip/return focus without URL mutation, passive focus/storage isolation, explicit-navigation tracker suspension and destination focus, initial target materialization/range settlement without focus movement or premature save, settled explicit/preference-reflow save intents, last-valid-locator preservation/recovery around an oversized destination, and omission of publisher anchors, hrefs, source fragments, DOM IDs, and browser-history mutation. `apps/desktop/src/reader/images/raster-image-policy.test.ts` verifies narrow GIF/JPEG/PNG/APNG/WebP metadata parsing, exact/max-plus-one dimensions/pixels/frames, static-only policy, malformed/type-mismatched rejection, and equal-or-stricter policy construction. `apps/desktop/src/reader/images/raster-image-source.test.ts` verifies one-decode concurrency, live source/pixel capacity, postdecode agreement, cancellation, fixed errors, no network calls, and exact object-URL release/close behavior. `apps/desktop/src/reader/images/publication-raster-image-loader.test.ts` verifies one serialized resource-read/decode path, the eight-outstanding-operation ceiling, queued cancellation, fixed unknown/read-failure fallback, caller-owned byte clearing, shared idempotent close, and content-free results. `apps/desktop/src/reader/images/SemanticRasterImage.test.tsx` verifies visibility-gated loading, semantic/missing alternative-text presentation, local ready rendering, late-result rejection, abort/release on unmount, final `<img>` failure fallback, and omission of resource identity. `apps/desktop/src/App.test.tsx` verifies the accessible six-state surface, busy/status semantics, accept hint, browser-picker cancellation, same-input clearing, validated metadata plus starting-spine semantic rendering without resource/target resolution when navigation is empty, zero-content recovery, exact/recovered restoration before reader settlement, delayed recovered-position rewrite, StrictMode mount-probe survival without closing live narration/restoration/persistence/application resources, final position flush ordering before replacement/close, preference writes, explicit close/reopen, fixed open/close/render failure messages, private-filename/metadata/error omission, stale-result rejection, render-boundary cleanup, real-unmount cleanup, and the independent synthetic raster-probe presentation.

The App restoration boundary also has colocated pure coverage in
`apps/desktop/src/app-reader-restoration.test.ts`: exact publication-reference
and sequence matching, absent/loading/ready states, all terminal settlement
statuses, no-op reference preservation, shallow-frozen accepted transitions
with unchanged nested references, and exact presentation shapes across position,
settlement and preference statuses. The projection omits publication identity,
locators and non-book-start reasons. `apps/desktop/src/App.test.tsx` additionally
retains an old callback across same-book publication replacement and delivers
conflicting repeated settlements; neither can change the accepted active state.
Existing preparation, initial book-start/exact/recovered behavior, notice
precedence, DOM identity, StrictMode and save-after-settlement cases remain.

The native harness keeps CLI parsing, path resolution, process/session creation
and final cleanup in `apps/desktop/scripts/native-startup-smoke.mjs`. Internal
helpers under `apps/desktop/scripts/native-smoke/` separate resource observations
(`resource-observation.mjs`), TTS scenarios (`tts-scenarios.mjs`) and reader
scenarios (`reader-scenarios.mjs`). Imports do not start runtime work. The colocated
`apps/desktop/scripts/native-smoke.node-test.mjs` suite runs through the existing
desktop `test` command and covers calculations, malformed logs, local URL
classification, sampler draining/failures, polling failures and bounded seek
observation. The latter requires a fresh settling transition after arming and
retains brief transitions between polls; pre-arm, previous-seek and stopped
observations cannot satisfy it. Native deadlines, scenario order, synchronization
assertions and resource cleanup remain in force.

- ADR-0041 supersedes the older App-surface clauses above: the current suite
  proves one stable custom Open a book action, no empty-state Settings or
  compatibility chrome, replacement/unmount cleanup, and no manual raster
  probe. Raster owners and the packaged production-path fixture retain the
  security evidence.
- `apps/desktop/scripts/native-webdriver-client.node-test.mjs` uses a loopback fake server to prove Tauri capability construction, W3C element/script/window-rect/CDP command routing, session cleanup, and containment of transport/protocol details behind fixed codes without launching a browser or native process.
- `apps/desktop/tests/browser/foundation.smoke.spec.ts` runs the production Vite build in Playwright's pinned Chromium and proves the local open/render/image/navigation/layout/focus path, application-owned skip/return links, validated global preference persistence, and zero non-loopback requests. `active-visual-locator.smoke.spec.ts` drives the production tracker through top, partial-crossing, between-block, and terminal-block geometry with native caret invocation, then proves the debounced content-free position envelope without focus, URL, page-error, or network side effects. `reader-reflow-restoration.smoke.spec.ts` opens a repository-authored long reflow fixture, captures one nonzero semantic code-point through test-side Range instrumentation, and proves the same canonical range returns to the reading line across every closed text-scale, line-spacing, content-width, and theme token, superseding changes, 1,280/768/360/320-pixel viewports, and Chromium CSS zoom while focus and URL remain unchanged. Its keyboard scenario uses native Tab, End, Enter, Space, and PageDown behavior to prove skip/return focus, preference operation, TOC/chapter navigation, status semantics, focus preservation, narrow layout, forced colors, dark system media, reduced motion, and zero remote requests. The restoration scenario reloads and reselects the exact bytes to prove preference plus exact code-point restoration without focus movement, mutates only the synthetic saved offset, reloads/reselects again, and proves nearest-valid recovery plus post-settlement canonical rewrite and a content-free notice. The tests validate both bounded envelopes and absence of passage/filename data. `large-chapter.smoke.spec.ts` proves the 10,001-block fallback appears before publisher content and remains closable. Chromium evidence remains complementary to the packaged WebView2 matrix and is not a screen-reader-product certification.
- `apps/desktop/tests/browser/reader-performance.benchmark.spec.ts` is a separate native-Windows Playwright benchmark. It retains Task 1.6's complete/incremental synthetic DOM profiles at 250, 2,000, 10,000, 20,000, and 50,000 blocks; generated one/eight-image and combined envelopes; and accepted prototype gates. Task 3.6 adds the production Vite/React exact-limit EPUB case, holds after the first 250-block commit, observes all 39 remaining callback-to-DOM commits, navigates to a deep target, reflows preferences, and measures incremental plus full-application DOM/heap/Chromium working-set growth. The command builds required workspace packages, records only content-free metrics, remains excluded from ordinary browser tests and CI, and does not replace Task 5.4's native WebView2 performance/resource evidence.
- `services/tts/tests/test_health.py` imports the repository source package in a fresh isolated interpreter with closed stdin and a five-second timeout. It verifies the exact version, no loaded `voxleaf_tts.*` runtime submodules, no child-process startup audit events, successful exit, and empty stdout/stderr without requiring a model or hardware.
- `apps/desktop/src-tauri/src/tts_protocol_probe.rs` has model-free Rust tests for exact and max-plus-one frame/control/audio/identity/narration bounds, malformed/truncated/version failures before payload acceptance, deterministic parent/child validation, and the one-active/no-queue guard. `tts_service_protocol.rs`, `tts_service_fake_child.rs`, and `tts_service_supervisor.rs` add strict control/audio parsing, pre-allocation rejection, canonical child ordering, native identity creation, fixed failures, persistent lifecycle, one-active backpressure, cancellation termination, explicit restart, shutdown, and Windows descendant containment. The release supervisor host exercises the real child-process matrix.
- `apps/desktop/src/tts/transport-probe.test.ts` proves the low-level binary response. `process-client.test.ts` proves canonical control decoding, exact order, active/stale identity classification, one-unit ownership, finite/size gates, concurrent rejection, cancellation, late-byte zeroing, close/release, and fixed failures. The packaged lifecycle probe then exercises the same production client through real Tauri commands. None of these suites loads a model, persists audio, or logs narration text.

The formatting, linting, type-checking, and production builds in `pnpm.cmd check` are deterministic validation stages, but they are not substitutes for behavior tests once product logic exists.

### Desktop presentation and semantic comparison coverage

`apps/desktop/src/tts/product-narration-presentation.test.ts` directly checks
exact availability/profile messages, recovery/failure/preparation/playback
precedence, all service-state variants and ordered failure guidance.
`ProductNarrationControls.test.tsx` retains component actions, subscriptions,
startup cancellation and disclosure coverage, including the absent-error guard.

`apps/desktop/src/reader/SemanticDocument.test.tsx` additionally observes
completed flat/list descendants across controlled yields, partial progress and
order, destination entry/exit and range boundaries, absent/removed destinations,
ref cleanup, service replacement and document/context replacement. It uses
public callbacks and refs without replacing React memoization. These observations
cannot independently isolate outer list-group memoization or the context branch
when a replacement document also creates a new plan; exact static comparator
equivalence and the unchanged `pnpm.cmd benchmark:reader` gate complement them.

The existing `ReaderSettingsDialog.test.tsx` remains unchanged for the local
`readerControlsDisabled` naming item. Source equivalence supplies the boolean
proof; no redundant test or new helper is needed.

`HardwareCompatibilityControls.test.tsx` characterizes deferred true/false
results for profile, language and reset through supplied callbacks and coordinator
fallbacks: pending order, retained disabled controls, success-only recovery,
arguments/receivers and a separate deferred recheck. Exceptional rejection and
pending-notification paths retain exact `try/finally` source equivalence; these
tests do not claim exhaustive exception execution coverage. The original
handlers passed the added characterization before the shared local function.
Piper/Chatterbox Spanish and English exact-host gates passed before and after.

Host validation must use actual package/model final paths in the same managed
tree. Tool-inherited AppData redirection into Codex's MSIX LocalCache can trigger
the native containment guard even outside the sandbox; package-identity API
result 15700 alone does not rule this out. Use a supervised ordinary local
PowerShell context and retain the containment checks. The generic native smoke
requires its model-free environment; enable real model triples only for the
model-backed arms. See the [diagnosis and execution evidence](../plans/evidence/desktop-ui-logic-readability/host-context-recovery.md).

Execution evidence is retained in the
[completed readability plan](../plans/completed/desktop-ui-logic-readability.md).

### Native local-file open flow

ADR-0009 also requires native Windows WebView2 evidence because jsdom and Chromium cannot prove packaged file-input behavior. `pnpm.cmd test:native-startup` builds and launches the release executable, first proves the M007 low-level protocol probe plus the supervised model-free typed-client lifecycle with bounded binary delivery and cancellation, then creates disposable repository-authored synthetic files outside the repository to verify:

1. a valid synthetic EPUB reaches success and shows only its repository-authored title/authors, never its filename;
2. selecting that same EPUB again reopens it successfully and closes the prior publication;
3. cancelling the picker preserves the prior ready or idle state without an error;
4. replacing an opening/ready book with a malformed EPUB reaches the fixed invalid state and cannot restore stale metadata;
5. exactly 104,857,600 bytes passes the early size gate and then reaches the package's fixed invalid/unsupported/resource outcome, while 104,857,601 bytes reaches the fixed too-large state without a read; and
6. the input clears after every selection and no path, filename, bytes, MIME claim, package detail, or raw browser error appears in the UI or console.

Do not use or commit a private or copyrighted EPUB for this matrix. The checked-in harness creates and removes the valid fixtures, sparse boundary files, and isolated WebView2 profile itself. Same-file reselection, picker cancellation, ready replacement, exact/max-plus-one boundaries, recovery, and privacy assertions operate on packaged file inputs and disposable files. To deterministically hold one active read long enough to prove replacement cancellation, the harness substitutes exactly one pending test-controlled `FileReader` inside the packaged WebView, verifies one abort and detached handlers, and then lets the replacement plus both boundary cases use the native WebView implementation. This timing control is test-only and adds no production hook, dependency, Tauri command/plugin/capability, path contract, or permission.

### Native startup and CSP regression

The white-window defect demonstrated that the Chromium production-preview smoke does not apply the packaged Tauri CSP: the former Ajv runtime compilation was blocked before React mounted even though browser and unit tests passed. Run `pnpm.cmd test:native-startup` on native Windows to build the release executable and launch it through Tauri's loopback-only WebDriver bridge with a disposable isolated WebView2 profile. The packaged matrix verifies the hidden supervisor host's normal/cancel/crash/restart/shutdown/descendant-cleanup matrix; root/main mount; the M007 low-level protocol exchange; typed model-free service start/prepare/generate/health/shutdown; exact binary WebView response and release; active cancellation with zero stale publication; repository-authored comprehensive EPUB open; same-file reselection and old-image URL release; picker cancellation; ready-publication replacement; deterministic active-read cancellation; exact/max-plus-one file-size boundaries and valid recovery; local Blob decode; the narrow window without horizontal overflow; logical Tab/End order plus keyboard skip/return, PageDown, TOC, and chapter operation; application-owned destination focus; 125% page scale; dark system theme, forced colors, reduced motion, and visible focus; closed preference persistence; canonical continuation persistence; complete process closure; restart with the same disposable profile; exact-file reselection; exact continuation/preference restoration without moving the focused file input; publication close/image removal; zero page/console errors; and zero external requests. The harness allows 90 seconds for each cold WebView startup on hosted Windows runners and exposes only fixed stage/failure-code pairs; it never logs the fixture, filename, URL, page error, console value, driver response, publication content, locator, preference values, image bytes, local executable paths, or synthetic PCM, and removes its temporary profile and files.

The completed [five-pass case5.4](../plans/completed/five-pass-audit-revalidation-and-corrections.md)
requires WebDriver deadline classification through response-body consumption,
including a response whose headers arrived before its body stalled. Explicit
operation cancellation takes precedence over request timeout; a completed
malformed JSON body remains response-invalid. Session deletion keeps its
independent cleanup signal. The owning Node tests use held loopback responses;
native acceptance must use the final shared client after this correction.

Task 2.5 replaced runtime compilation with committed generated predicates, made Ajv generation/test-only, removed `unsafe-eval`, and added a Vite production-build guard that rejects every Ajv module plus runtime `eval`/`Function` construction. Re-run `pnpm.cmd test:native-startup` after every Tauri/WebView2, CSP, shared-validator generation, publication-open bundling, file-ingress, native-startup, or TTS binary-response change. The valid open/close proves that the generated book validator executes in WebView2, while the integrated ingress cases above retain Task 2.3's packaged interaction evidence.

This native command runs only on Windows and is separate from `pnpm.cmd check:portable`. The harness resolves PATH-installed `tauri-driver.exe` and `msedgedriver.exe` to absolute child-process paths while retaining `VOXLEAF_TAURI_DRIVER_PATH` and `VOXLEAF_EDGE_DRIVER_PATH` overrides. The authoritative Windows CI job checks Microsoft's documented machine/user registry locations for an installed Evergreen WebView2 Runtime, downloads and silently runs Microsoft's architecture-selecting bootstrapper only when the runtime is absent, and verifies a nonzero installed version. It installs exact `tauri-driver` `2.0.6`, builds pinned `msedgedriver-tool` revision `8c4b34f51b45f5cf08013366d703de464ab871d1`, downloads the EdgeDriver matching that runtime, verifies Microsoft's signature, and passes both explicit tool paths to the smoke. The driver processes use two ephemeral loopback ports and are test-only. The M007 child protocol itself opens no socket or network listener; it uses redirected standard streams owned by the release executable.

The M010 closeout run exposed a nondeterministic synchronization-probe race on
clean hosted Windows. The proof captured publication-DOM and range geometry
before a legitimate lazy raster/layout update triggered by its own reader
scroll had settled, so the same unchanged application could report the target
outside the reader and the DOM changed. The corrected test waits for a bounded
maximum of 24 animation frames and requires three consecutive content-free
stable geometry/DOM observations before registering the highlight and taking
the preservation baseline. It does not weaken viewport, focus, selection,
contrast, underline, DOM, URL, or two-post-registration-frame assertions.

### Native raster decode safety

ADR-0010 requires native Windows WebView2 evidence because jsdom cannot execute
`HTMLImageElement.decode()` or prove the packaged CSP. `pnpm.cmd
test:native-startup` opens the comprehensive repository-authored synthetic
EPUB, scrolls its image host into the lazy-load margin, requires a visible 1×1
`<img>` with semantic alt text and an application-created `blob:` source, then
replaces the publication and verifies that the image is removed with no
page/console error or external request. ADR-0041 removed the weaker manual
raster-probe button and its isolated application adapter; it is no longer a
setup or acceptance step.

The automated fixture proves publication integration without using private
input. Fixed unavailable state remains failure evidence and must not be
rewritten into success. Deterministic tests own exact/max-plus-one dimensions,
pixels, frames, concurrency, live capacity, cancellation, postdecode mismatch,
queued/stale work, byte clearing, and exact revocation behavior. Repeat native
startup after material Tauri/WebView2, CSP, Blob/object-URL, image-decoder,
raster-loader, or raster-boundary changes.

### Reader position and image lifecycle

The [reader lifecycle plan](../plans/completed/reader-position-and-image-lifecycle.md)
adds RPI-01/RPI-02/C1 regression coverage in the existing desktop suites and
`reader-image-lifecycle.smoke.spec.ts`. A shared synthetic twelve-image fixture
is also exercised by `test:native-startup`, including canonical checkpoint
survival through its actual process restart. Controlled missing-range geometry
is identified explicitly; ordinary browser layout is tested separately. Queue,
live-source and live-pixel pressure have separate deterministic cases. Existing
`benchmark:reader` and `benchmark:reader:native` thresholds remain the resource
and latency gates. The execution ledger records current results; older reader
PASS counts do not validate this follow-up. The delayed-image case controls only
decoder completion timing; real range geometry and persistence remain intact.
Unchanged-placement guards and genuine subsequent movement are tested together.

### EPUB ingestion matrix traceability

The public integration matrix uses the production defaults and public API. It proves one rich repeated success plus representative archive, package, navigation, semantic-document, resource, cancellation, locator, and closed-lifecycle failures. Every expected open failure returns a fixed shared-decoder-valid error without a partial publication, closes retained archive state, emits no sensitive canary or console output, and invokes no network or worker capability.

Exhaustive adversarial mutations and exact/max+1 limits remain in the package-internal owner suites, where strict policy and deterministic clock injection are available. The integration matrix contains a compile-time-exhaustive map from every `EpubIngestionPolicy` field to those owner tests. This split avoids generating impractically large default-limit archives and avoids exposing policy or clock overrides through the public API solely for tests.

### Focused test commands

Run these from the repository root in native Windows PowerShell:

```powershell
pnpm.cmd --filter @voxleaf/shared test
pnpm.cmd --filter @voxleaf/epub test
pnpm.cmd --filter @voxleaf/desktop test
pnpm.cmd --filter @voxleaf/desktop test:native-driver-client
pnpm.cmd test:browser
pnpm.cmd test:native-startup
pnpm.cmd benchmark:reader
pnpm.cmd benchmark:reader:native
cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml
uv run --project services/tts --locked pytest services/tts
```

Hardware-specific TTS execution is intentionally separate from root checks.
After the documented candidate-specific firewall and preflight setup, pipe the
same private standard-input payload to `pnpm.cmd benchmark:tts:measure`. Use
`purpose = "pilot"` first; an official run requires `purpose = "official"`,
a clean committed revision, and every preflight gate. Neither mode starts a
service, opens an audio device, or persists waveform samples.

The balanced `v2` preflight also requires the native
`GPU Process Memory(*)\Dedicated Usage` counter. Official execution samples
that PID-tagged WDDM value no faster than once per second while retaining
50-millisecond process-tree RAM samples and the isolated PyTorch allocator
peak. A missing/zero component is a measurement failure, not permission to
substitute total-device VRAM.

The `benchmark:tts:quality:*` commands are a separate explicit manual path.
Generation repeats official preflight and is the only benchmark command that
retains waveform data. It requires `qualityOptIn: true`, uses one known ignored
session, applies identical mono PCM16 conversion and hard file/session bounds,
and removes the complete session on generation failure. Finalization replaces
identity-bearing staging names with opaque random IDs before an evaluator sees
the files. Aggregation is promotable only with at least three complete
independently randomized scorecards; one evaluator is retained solely as
limited evidence. Cleanup must delete every generated WAV after the aggregate
is recorded.

Before accepting the final immutable scorecard, submission checks the combined
cards against the scoring rules for every candidate and dimension. Evaluators
can supply complementary scores. A rejected final card can be corrected and
resubmitted. If a file write, replacement or cleanup fails, the command emits
the bounded failure response. Resolve the filesystem condition and retry the
same command and session.

That rule remains the historical `v2`/`v3` benchmark implementation. ADR-0014
accepts one fluent maintainer for future constrained-demo quality feedback,
but such feedback is not a retroactive promotable `v3` aggregate and cannot be
duplicated into multiple evaluator identities.

The [VF-0082 follow-up](../plans/completed/reader-stop-quality-follow-up.md)
adds defensive rejection of overlapping ready-session operations under
[ADR-0077](../architecture/decisions/ADR-0077-exclusive-ready-quality-operations.md).
The existing `test_benchmark_quality.py` uses finite child processes and
synthetic sessions to pause actual publication, reject competing correction,
submission, aggregation, cleanup and derivation, preserve accepted bytes, and
retry after owner termination. It also retains the sequential invalidation and
stale-aggregate consumer controls. No model or acoustic quality claim follows.
Cleanup removes private session contents but retains its empty sibling lock;
do not remove that coordination file while a command may still own it.
R01's file-link admission finding adds a real-I/O model of Windows link
resolution, native hardlink rejection and descriptor/path mismatch protection.
The two native symlink cases skip only on Windows privilege error 1314; those
skips are not native acceptance evidence. See the linked follow-up ledger for
the independently accepted replacement strategy and recorded limitation.

VF-0074's `FSF-VF-0074` cases in `reader-reflow-restoration.smoke.spec.ts` bind
the checkpoint before Stop, release a delayed native image decode, follow real
tracker → App → persistence delivery, and reopen the same synthetic EPUB. The
image variant does not inject a tracker callback, save call or scroll event.
Controlled silent PCM/completion callbacks establish application timing, not
physical audibility. Keyboard movement and same-locator measured movement remain
successor controls; R7-04, CCF-C08, ordinary reflow and keyboard reading remain
the adjacent browser union.

The browser command requires one prior networked `pnpm.cmd test:browser:install`. Ordinary execution does not download browsers and can run offline after that setup. It uses a fresh isolated context, blocks and counts non-loopback requests, removes its fixed synthetic and reader-state storage keys, and lets Playwright stop the loopback preview server. Failure-only traces and screenshots are ignored artifacts and may contain only repository-authored synthetic test content. The native-startup command requires `tauri-driver` and a Microsoft EdgeDriver matching the installed WebView2 runtime; it uses the standard WebDriver launch path plus proxied CDP logging and creates no browser artifact. Chromium and WebView2 evidence remain complementary.

## M009 synchronization and heard-persistence validation

Completed M009 adds deterministic, browser, packaged, exact-host, and
repository/CI proof surfaces:

- `synchronization-authority.test.ts` verifies the closed event table,
  segment-level timing, invalidation-first navigation, bounded progress
  cadence, non-skipping persistence checkpoints, and the 24-pixel follow
  comfort region;
- `semantic-dom-range-mapper.test.tsx` verifies noncollapsed ranges across
  nested markup and Unicode code-point offsets without changing publication
  nodes;
- `synchronization-feasibility.smoke.spec.ts` proves production Chromium
  accepts the CSS Custom Highlight registry and CSSOM style rule, follows the
  target range, preserves focus and an independent user selection, leaves
  publication content and URL unchanged, and performs no external request;
  and
- the ordinary packaged native-startup smoke repeats the critical proof in
  WebView2 under the real content-security policy and keeps its zero runtime
  error and zero external-request assertions.

`narration-position-save-bridge.test.ts` proves that only exact starts and
matching completions reach persistence, periodic frame observations do not,
pause and buffering flush once per transition, and failure/cleanup finish the
temporary narration authority. `reader-position-save-coordinator.test.ts`
adds active-visual suppression, unmatched-completion rejection, start/end
advancement, hidden/`pagehide` interruption, reflow protection, and
mid-segment exact-file restoration. `App.test.tsx` proves the application
wiring: active visual movement cannot overtake the heard checkpoint,
completion advances it, and a later reflow cannot regress it after stop.
Existing repository and restore suites continue to prove exact/nearest-valid
recovery plus preservation of unsupported future envelopes.

The default proof uses only repository-authored synthetic EPUB content and
returns content-free booleans. It does not run Qwen or publish narration text
or audio. The separately invoked exact-host matrix described below supplies
M009 Milestone 6 evidence. Milestone 7 records complete-diff privacy/repository
review and passing required Ubuntu/Windows CI. The frozen and implemented behavior is documented in
[`../architecture/synchronization-authority-v1.md`](../architecture/synchronization-authority-v1.md).

## M009.1 reader-experience validation

Milestone 3 extends the same deterministic, Chromium, and packaged proof
surfaces for the fixed ready-publication shell. Component tests require one
reader-owned scroll root, compact narration detail closed by default,
persistent content-free playback/status/recovery actions, exact
loaded/target/estimate text, and no `progressbar`. Browser tests drive locator
tracking, reflow/restoration, and focus-safe following through that root at
narrow and high-scale layouts, then verify stable chrome under keyboard,
wheel, and touch input plus reduced-motion, forced-colors, replacement, and
close behavior. The packaged smoke repeats the sole-scroll-owner and compact
presentation assertions before its existing interaction and synchronization
matrix. These tests use only repository-authored synthetic publications.

Milestone 4 extends those surfaces with one retargeted application-owned
paragraph leaf. Reader and coordinator tests prove canonical block-start
resolution, ordinary-text click inertness, identity-first replacement,
settled placement, passive retargeting from an audible paragraph to an
actionable visible preview without an automatic restart, exact registered-block
pointer-hover preview, stable pointer transfer through the reader gutter from
publication text to the leaf, pointer-leave restoration, rapid-action
rejection, stale-completion suppression, restored checkpoints,
StrictMode-safe cleanup, and a single retained control.
Keyboard, pointer, and touch activation share the same action. Browser
foundation coverage checks a 44-pixel target, visible focus, forced-colors,
non-colour state text, touch behavior, and absence when narration is
unavailable. The packaged smoke covers the same bounded reader and
synchronization regression path without claiming a dedicated native leaf
assertion; no model is loaded by default.

The Milestone 4 packaged smoke and the final Milestone 6 local closeout smoke
pass on the current Windows host after their release builds. A
`webdriver-session-not-created` failure remains a known host-automation
boundary on affected runs and is not evidence about an application assertion;
required clean-host pull-request validation remains the authoritative packaged
gate. Pull request #142 passed both required foundation jobs and closes M009.1.
On Windows, all six Playwright tests can report passing before
the preview child remains attached and the bounded wrapper times out; this is
the documented M004 post-test teardown issue.

The final closeout also keeps synchronization perception independent from
deferred raster presentation. The comprehensive synthetic EPUB's last
paragraph owns a lazy local image, so the packaged proof selects a text-only
narration target before asserting stable publication DOM and follow geometry.
This prevents a legitimate raster mount from being misclassified as a
highlight mutation while preserving separate local-raster decode coverage.

### Hardware-specific visual-reader benchmark

Run `pnpm.cmd benchmark:reader` only from native Windows after `pnpm.cmd test:browser:install`. The benchmark launches fresh pinned Chromium processes and queries their numeric process IDs through CDP so a fixed PowerShell query can record aggregate working set. It emits only fixed fixture labels, block/image/node counts, durations, heap values, pixel counts, and byte totals. It disables trace, screenshot, and video capture; uses only repository-authored synthetic content and an in-memory generated EPUB for the production case; makes no external network request; and writes only ignored Playwright result artifacts.

The Chromium benchmark also runs six production open/navigation/image/close cycles. It instruments only application-created Blob URL ownership, `ResizeObserver`/`IntersectionObserver` lifetime, the number of bounded reader-storage writes, DOM/heap/working-set counts, and fixed durations. Each settled close must leave no active reader observer or Blob URL; storage writes must stop; DOM count must return to the same bounded idle envelope; first-to-last closed heap and working-set growth must remain below the documented stress ceilings. The same scenario proves an above-limit chapter has no partial content and that a later valid publication remains usable.

Run `pnpm.cmd benchmark:reader:native` from the same native Windows terminal after installing the packaged-startup prerequisites documented above. It builds the release executable and runs the exact-limit and six-cycle stress matrix in packaged WebView2. Page-scoped CDP supplies DOM, heap, and garbage-collection measurements. A fixed PowerShell query sums working set only for the known `tauri-driver` PID and descendants discovered from numeric PID/parent-PID relationships; it reads and emits no command lines, executable paths, window titles, or unrelated process details. The native report also records representative exact restoration and chapter navigation, preference reflow, exact-limit append/target timing, over-limit recovery, bounded storage, zero page/runtime errors, and zero external requests.

Both benchmarks are deliberately absent from `pnpm.cmd check`, `pnpm check:portable`, and GitHub Actions because their pass/fail latency and memory gates belong to the documented Windows reference host. Task 1.6 results and exact accepted limits are in [`../architecture/performance-budget.md`](../architecture/performance-budget.md#visual-reader-reference-limits). Re-run them after material changes to the semantic renderer, batching, reader styles, locator restoration/reflow, image lifecycle, Chromium/WebView version, native driver boundary, or reference hardware. Task 3.6 supplies production React measurements; Task 5.3 supplies native WebView2 interaction/restoration evidence; Task 5.4 supplies browser and native performance/resource-stress evidence.

## Milestone 5 narration-preparation validation

The completed [Milestone 5 plan](../plans/completed/M005-narration-text-preparation.md) defines the detailed test sequence. Task 1.2's corpus-integrity tests, Task 1.3's test-only profile/evidence tests, Tasks 2.1-2.3's production source-projector/token-mapper/bounded-window/publication-lifecycle tests, Tasks 3.1-3.4's production normalizer tests, Tasks 4.1-4.4's production boundary-scanner/semantic-packer/canonical-prepared-segment tests, Task 5.1's public-operation tests, Task 5.2's public EPUB-to-segment integration matrix, and Task 5.3's deterministic resource-bound tests pass. The source suites cover every current semantic block/inline member, nested quote/list order, inherited semantic context, empty and unspoken leaves, raster omission, Unicode-code-point parity with the locator index, BMP/astral/combining token spans, one-position line-break/raster placeholders, block-end locator endpoints, source reconstruction, exact/recovered/malformed/wrong-book/interior/end starts, continuation without token repetition, deterministic checkpoint/yield cancellation, one-active-operation behavior, raster-read overlap, retry, stale completion, idempotent close, deep immutability, compile-time union closure, and fixed content-free failures. The normalizer suite adds table-driven exact neutral/Spanish output, deterministic second-pass text, one mapped unit per source token, legal deletion/join/expansion spans, effective-language behavior, boundary protections, source immutability, composed invariants/privacy canaries, and exact parser-lookahead/per-source-expansion ceilings. The boundary and packing suites drive the complete accepted corpus through source projection, normalization, scanning, and stable block-local packing; assert exact sentence/dialogue/clause source offsets and priority, terminal/quotation fallback, protected and combining non-splitting, recognized scene-break exclusions, deep immutability, monotonic non-overlapping ranges, retained-output bounds, deterministic cancellation/retry, batch-slicing independence, exact 768-source-code-point, 640-narration-code-point, 2,048-byte, 256-protected-token, 8,832-retained-code-point, 26,624-retained-byte, and 4,096-retained-unit behavior, unprotected token hard splitting, and indivisible combining-sequence limit failure. Canonical prepared-range tests add exact endpoint and continuation resolution, stable block-local `LocatorRangeV1` values, unchanged `NarrationSegmentV1` wrapping with test-only identities, deep immutability, closed boundary-reason coverage, and content-free no-partial-result failure. Task 5.1 tests add public type/export coverage, public-opener smoke coverage, frozen batch/complete results, continuation without repetition, full containing-segment disclosure for interior starts (including reconstruction across bounded source windows), invalid request/start, pre-abort/retry, one-active-operation behavior, raster overlap, close cancellation, post-close failure, and fixed content-free errors. Task 5.2 adds one short provenance-labeled three-spine EPUB that covers headings, nested quotations/lists, dialogue, scene breaks, inline emphasis/strong/link/code, semantic line breaks, raster placeholders, a long sentence, accepted Spanish punctuation/abbreviation/date/time/currency/percentage forms, and an explicit foreign-language name. It uses only the package root opener and public handle, compares complete text/ranges across one- and four-segment batching, proves exact/recovered/gap/spine/end starts, revalidates every locator endpoint and shared narration wrapper, retains deeply equal displayed semantics, observes no public image read, and leaves network, worker, WebSocket, file-picker, DOM, storage, TTS, and audio spies untouched.

Tasks 3.4-5.3 now cover composed normalization, deterministic lexical
boundaries, cancellable profile-bounded semantic packing, canonical
locator-linked prepared output, the closed public batch operation, and the
broader repository-authored public-opener integration matrix. Task 5.3 adds
deterministic package-level tests for:

- exact alignment between production hard ceilings and the accepted profile,
  exact 512-unit checkpoint/4,096-unit yield cadence through 8,192 work units,
  and exact batch plus one-lookahead code-point/UTF-8-byte retention;
- 96 synthetic 400-code-point paragraphs consumed in 12 bounded
  eight-segment requests without retaining whole-publication output; and
- numeric-only high-water snapshots plus caller-cancellation and close evidence
  that no stale result is retained or published.

Use table-driven tests and fixed synthetic fixtures where exact text transformation is the observable behavior. Add fixed-seed randomized or property-style cases only if they materially improve invariant coverage without adding an unapproved dependency. Performance acceptance is based on deterministic counts, bytes, bounded collection sizes, and checkpoint distance; optional wall-clock observations are informational and must make no model, language-quality, latency, or hardware claim.

The focused commands are:

```powershell
pnpm.cmd --filter @voxleaf/epub typecheck
pnpm.cmd --filter @voxleaf/epub test
pnpm.cmd --filter @voxleaf/epub build
```

The final Milestone 5 tree passed all three commands, including 34 EPUB test files / 555 tests. Task 6.2 also passed `pnpm.cmd check:portable`, the authoritative native `pnpm.cmd check`, and both required pull-request jobs; the retained exact results are in the completed plan. No Markdown or Mermaid-specific validator is currently configured in the repository.

## Milestone 6 TTS feasibility validation

The [completed Milestone 6 plan](../plans/completed/M006-local-tts-feasibility-and-engine-profiles.md) retains the frozen `v2` authority, exact candidate-run evidence, limited one-evaluator Spanish quality result, license/offline/packaging audit, privacy cleanup, and repository closeout. The model-free Python suite contains 50 deterministic benchmark tests, and each isolated candidate environment has a locked dependency/import smoke.

Both exact profiles completed the required manual matrices on the measured host, but each failed at least one frozen role gate; ADR-0013 therefore selects neither profile. Disposable generated audio and private raw results were removed after content-safe summaries were derived. Pull request #97's final head (`0e05c58820e3647d0656d41e17b8749851f873b2`) passed the Ubuntu and Windows foundation jobs in GitHub Actions run `30182306655`.

These results validate development evidence only. They do not exercise or imply a production TTS process, selected engine profile, playback path, general hardware support claim, or installer.

The completed
[Milestone 6.1 plan](../plans/completed/M006-001-local-tts-profile-blocker-resolution.md)
has a frozen Qwen3-TTS 1.7B CustomVoice candidate manifest, isolated lock,
blinded Spanish built-in-speaker authority, schema-valid content-safe Serena
selection, frozen `v3`, a passing content-safe exact-host prototype result,
the completed failed official matrix, and model-free
authority/generation/scoring/cleanup/profile/prototype tests. Those default
tests do not load a model or require CUDA. The manual prototype proves bounded
complete-segment delivery, identity-first stale rejection, worker termination,
and cleanup; it does not prove native streaming or production transport. One
fluent maintainer accepted audible quality for a near-term demo and ADR-0015
now governs that constrained one-GPU development path. The accepted candidate-neutral
[`selection-v3`](../../benchmarks/tts/selection-v3.md) retains the failed
standard result and records the separate demo exception. Milestone 6.1 local
deterministic, candidate-import, repository/privacy, portable, and
authoritative Windows validation passed; pull request #104 also passed both
required foundation jobs on the exact evidence commit. Base voice cloning is
outside the current MVP. Whisper and VAD/energy analysis are excluded from
`v3`.

The completed
[Milestone 6.2 plan](../plans/completed/M006-002-qwen-short-segment-batch-feasibility.md)
has a frozen pre-result `v4` profile, normalized eight-unit/four-pair synthetic
corpus, closed raw and summary schemas, exact full-GPU and conditional
speech-tokenizer CPU identities, and deterministic authority enforcement.
`test_benchmark_v4_authority.py` verifies byte stability, corpus arithmetic,
pair and result order, no retries, strict authority ancestry fields,
conjunctive pass claims, conditional CPU admission, schema closure, and
private-content rejection without importing Qwen or requiring CUDA. Milestone
4 adds exact content-free placement evidence and model-free checks that only
the speech-tokenizer model/wrapper move to CPU while every other parameter
remains on `cuda:0`.
Milestone 2 adds the development-only one/two-unit request/result boundary,
exact 39-call frozen matrix construction, whole-batch identity invalidation,
content-free playback simulator, isolated Qwen list-call adapter, and reviewed
`benchmark:tts:batch` disposable-pilot command. Deterministic scenarios cover
ordered completion, swapped output, one-item failure, timeout, stale identity,
cancellation, OOM, cleanup failure, bounded retention, underrun arithmetic,
content-safe receipt output, and replay stability. Milestone 3 adds model-free
coverage for the five cold-load observations, exact official call/unit
counts, ignored raw result, five cancellation records, memory/cleanup shape,
closed safe-summary derivation, and opaque-session command input. The
candidate-environment run and base-environment derive/delete steps are
separate so the candidate lock remains unchanged. Milestone 3 executed the
disposable pilot and official full-GPU path. The committed safe result validates
the exact counts and cleanup but stops on `shared-gpu-memory` before any
reviewable audio, playback, or throughput evidence; the ignored raw session was
deleted. Milestone 4 executed the separately admitted targeted-CPU arm. Its
schema-valid safe result reproduces the same shared-memory stop and VRAM
boundary before media, and its private raw session was also deleted. Default
tests and CI remain model-free.

New official `benchmark:tts:batch` execution requires an explicit
`profileVersion` of `tts-short-segment-batch-profile-v13`. The disposable
mechanics pilot still uses v4. Official v13 uses the frozen v4 matrix and
candidate settings, with a separate byte-verified authority and raw session
directory. Candidate close and monitor shutdown failures produce a failed,
non-derivable receipt when required measurements cannot finish.
`benchmark:tts:batch:derive` uses the same explicit v13 version to read and
remove that session before deriving the summary. Legacy v4 derivation still
accepts its original input and cleans only the v4 session. V13 CPU admission
requires a qualifying committed v13 GPU result. Its pinned schema is checked
in the offline base environment before model acquisition. V13 has deterministic
checks and awaits hardware measurement.

Milestone 6 adds the separately frozen `v5` authority and
`test_benchmark_v5_authority.py`. Its model-free coverage verifies byte-stable
profile/corpus/schemas, complete GPU and CPU identities, exact schedules,
first attempts, CPU zero-CUDA/dedicated/shared-GPU use, missing/duplicate/
reordered occurrence rejection, authority ancestry, schema closure, private
content exclusion, CPU-solo and concurrent conjunctive conclusions, aggregate
RTF below one, and simultaneous 300-second, 40-unit, 28,800,000-byte PCM, and
two-active-unit retention limits.

Milestone 7 adds the model-free dual-worker contracts, deterministic
controller and fake workers, exact CPU/GPU Qwen adapter placement checks,
isolated worker-process boundary, bounded playback replay, and reviewed
`benchmark:tts:dual-worker` command. Deterministic tests cover GPU-first
dispatch and tie breaking, one-active-unit-per-worker enforcement, contiguous
publication, out-of-order completion, stale identity, timeout, crash,
cancellation, cleanup failure, head-of-line accounting, active-capacity
reservation, and every simultaneous retention bound. The command surface
accepts only frozen CPU-pilot or official-arm inputs and returns a
non-promotable mechanics receipt. It does not load a model, synthesize audio,
or create a hardware result. Milestone 8 completed the private hardware work:
CPU solo measured aggregate RTF 2.999, GPU solo measured RTF 1.467, and the
official concurrent arm stopped at `resource-limit`. A low-load diagnostic
later completed at aggregate RTF 1.429 but substantially slowed the GPU worker.
Accepted `selection-v5` rejects CPU-only and dual-worker scheduling. Default
tests and CI remain model-free.

## Exact M007 development-host diagnostic

`pnpm.cmd test:tts:exact-host` is the reviewed Windows/CUDA-only M007
Milestone 4 gate. It is excluded from root checks and CI and requires the
frozen native-only keys, verified ignored local artifacts, exact candidate
environment, and interpreter-bound outbound firewall block documented in
[`setup.md`](setup.md). The release host proves exact load/warm, one resident
model per service session, one active request and zero queue, bounded valid
binary delivery, busy rejection, identity-first process-tree termination,
zero returned stale audio, explicit clean reload, a second valid unit, and
shutdown. It emits only a fixed pass/fail line and retains no narration text or
audio. This is constrained exact-host service evidence, not playback,
sustainable throughput, distribution, or general hardware support.

## Exact M007 service-handoff matrix

`pnpm.cmd test:tts:handoff-host` builds the Windows/CUDA release host and runs
the v2 observer over the nine frozen M007 Milestone 5 cases with no retries.
The matrix covers cold
neutral and warm Spanish delivery, blocked-consumer backpressure, invalidation
before dispatch and after completion, accepted and mid-generation
cancellation, child crash, and application exit. Its runner samples descendant
RAM and dedicated/shared GPU memory, confirms one GPU allocator, checks
intermediate and final cleanup, and rejects listeners, external connections,
audio persistence, and content-bearing output. Each announced network sample
requires an owned process tree and successful TCP and UDP queries for IPv4 and
IPv6. The runner requires every ordered occurrence before the corresponding
cleanup acknowledgement. The counts describe those sampled instants. V2 adds a
version handshake
before starting the service and waits for four ordered zero-resource cleanup
acknowledgements outside the timed operations. The output line, queue, run
deadline and cleanup waits are bounded. Model-free tests cover the exchange.
V2 remains unmeasured on hardware.

The historical v1 authoritative run passed. Delivered units were 11.28 and 14.88
playable seconds at RTF 1.425 and 1.437; first-audio and completion p95 were
both about 21.38 seconds because this adapter publishes complete units only.
Native handoff p95 was about 0.234 ms, termination p95 about 5.70 ms, and
restart plus prepare p95 about 16.61 seconds. Peak descendants used about 4.71
GB RAM, 5.14 GB dedicated GPU memory, and 81.8 MB shared GPU memory; cleanup
returned all three measures to zero. The committed content-safe result is
[`service-handoff-result-v1-exact-host.json`](../../benchmarks/tts/service-handoff-result-v1-exact-host.json).
This matrix does not evaluate sustainable playback or select a production
profile.

## Milestone 8 deterministic buffer, playback, and control validation

The M008 deterministic desktop tests remain model-free and device-free:

```powershell
pnpm.cmd --filter @voxleaf/desktop exec vitest run src/tts/adaptive-buffer-authority.test.ts src/tts/playback-transition-policy.test.ts src/tts/adaptive-buffer-scheduler.test.ts src/tts/pcm-playback.test.ts src/tts/adaptive-preparation.test.ts src/tts/AdaptivePreparationControls.test.tsx src/tts/product-narration-coordinator.test.ts
```

The authority and scheduler tests retain exact/max-plus-one resource,
quick/prepared startup, refill, ordering, depletion, stale-output, and recovery
coverage. `pcm-playback.test.ts` adds one-unit-sink transfer, real payload
format validation, ordered Web Audio requests, manual-clock consumption,
pause/resume, zero-volume progress, `1.0x`-only admission, underrun counting,
end-of-range completion, and stop/seek/close cleanup. Its fake Web Audio
context verifies little-endian float32 decoding into one active mono 24-kHz
device buffer and opens no real audio device. These tests persist no payload,
read no private book content, and load no candidate or model.

M008.1 adds `playback-transition-policy.test.ts` plus scheduler/player/
coordinator cases for every frozen semantic delay, terminal ellipsis, numeric
metadata retention, one pending timer, exact audible-start order,
pause/remainder/resume, invalidation, real-buffer substitution, final-unit
completion, content-free metrics, and truthful transition status. These tests
allocate no silent PCM and leave the older adaptive low-buffer wait at zero.

`adaptive-preparation.test.ts` proves the bounded eight-observation
elapsed-time/sample-frame estimator, stopped-service estimate input, identity
reset, and the disabled-by-default interruptible 0/1/2/3-second
semantic-boundary wait decision. The scheduler matrix separately proves
target-bounded paused generation.
`AdaptivePreparationControls.test.tsx` verifies native labeled quick/prepared
selection, all admitted targets, progress and estimate announcements, planned
wait versus buffering messages, low-buffer warning, pause/resume/stop
availability, 5% volume steps, and the disabled `1.0x`-only speed selector.
The component receives no narration text, identity, or audio payload.

`product-narration-coordinator.test.ts` validates the application seam with
synthetic prepared segments and fake client/player boundaries: the model-free
runtime is not exposed, preparation starts at the active narration locator with
an abort signal, only one request is active, sole audio ownership transfers to
the player, passive visible-locator changes preserve active and paused work,
explicit targets make old work stale before cancellation, preparation failures
are fixed/content-free, and snapshots contain no text, paths, or work
identities. Process-client and Rust supervisor tests cover the narrow
content-free exact-configuration availability result.

The hardware-specific packaged path is:

```powershell
pnpm.cmd test:tts:adaptive-exact-host
```

It requires the exact native Qwen/Serena environment, prepared artifacts,
outbound-blocking firewall rule, Tauri driver, and matching EdgeDriver. The
runner first executes a model-free UI-contract preflight. That preflight
verifies stable narration/chapter action identities and fixed content-safe
invariant codes before the release build or model inference, so presentation
copy and button order are not test authority. It then creates and deletes a
synthetic Spanish EPUB, exercises either quick depletion/buffering or a
60-second stable-playback observation plus cancellation, then reloads for
one-minute prepared playback. M009 Milestone 6 additionally verifies exact audible transitions,
valid half-open ranges, readable focus-safe following, keyboard pause/resume,
passage seek, chapter restart, stale suppression, reduced motion, forced
colors, retained/discarded-unit bounds, and generated-audio cleanup. Late
programmatic visual samples are suppressed during active narration; bounded
wheel-driven viewport inspection is now required to preserve the active
identity, highlight, leaf, and play intent. Explicit leaf, passage, and
chapter actions still prove identity-first replacement. It checks all four
prepared choices, content-free timing
and resource metrics, cleanup, and zero external requests. Cleanup samples RAM
and VRAM until they return within the frozen bound or a 15-second deadline;
it does not assume a fixed one-second release time. Generated audio is never
written. This run is excluded from default checks and CI.

M010 Milestone 6 adds the combined exact-host command:

```powershell
pnpm.cmd test:tts:resilience-exact-host
```

It requires both exact interpreters, local artifact roots, their
interpreter-bound outbound firewall blocks, Tauri driver, and matching
EdgeDriver. The runner proves Qwen and Piper separately: first through the
service lifecycle and then through the packaged adaptive reader path. It
checks one active request, busy rejection, cancellation, reload, quick and
prepared playback, synchronized navigation/replacement, bounded ownership,
cleanup, zero generated-audio persistence, and zero external requests without
averaging incompatible profiles. The exact Piper arm passes with zero
dedicated GPU use. Its product fixture includes a synthetic 400-plus-code-point
paragraph and an expansion-heavy sentence containing numbers, uppercase
acronyms, Roman numerals, currency, and percentage forms. The corrected
`narration-piper-v2` path must split both into locator-contiguous,
text-complete, sub-20-second units. After fast Piper generation fills the buffer, the fixture explicitly
selects the next passage to create a deterministic active-cancellation window
instead of depending on timing. The Qwen service arm passes. Its packaged arm
uses the generic `7,196`-MiB total-VRAM requirement and corrective
development-only `6,508`-MiB available-VRAM threshold. Below that threshold
the runner requires the exact closed rejection, verifies zero external
requests and no model start, and continues to the supported Piper arm. At or
above it, Qwen is offered and the complete matrix runs. The latest exact-host
run reached actual Qwen playback and later stopped at the depletion
synchronization assertion; that limitation is retained rather than converted
into a passing resilience claim.

The product-coordinator regression also proves that a punctuation-only Piper
range creates no TTS request, consumes no narration sequence number, advances
through the bounded continuation, plays the next speakable locator-linked
range, and leaves paragraph-leaf replacement available. This is a Piper
dispatch rule; generic/Qwen preparation and M005 normalization output remain
unchanged.

The final content-safe packaged private-book regression exposed a separate
second-batch scheduler mismatch. Valid non-empty narration fragments can report
zero recognized sentence boundaries; M005 models that measurement as a
non-negative `Index`. Scheduler coverage now proves that
`sentenceCount: 0` retains a prepared segment with zero retained sentence
resources and dispatches it normally, while the product-coordinator regression
proves Piper synthesizes the fragment without entering preparation failure.
The rebuilt packaged confirmation crossed the former 16-unit boundary with 27
accepted units, 60.837 playable seconds, active playback, no failure, and a
ready service.

Corrective Milestone 6 coverage also separates hardware matching from native
runtime configuration. Rust rejects unknown profile identities at the
content-free boolean boundary; the typed process client sends only the bounded
profile ID and fails closed on false or invocation failure; coordinator tests
prove that a hardware-compatible but unconfigured profile enables no Play and
starts no child, and that configuration is checked again immediately before
start. The release-packaged Piper matrix passes through the real configured
native gate.

M008 Milestone 6 retains quick mode as the default, one minute as the initial
prepared and refill target, 10 seconds as low water, and `0` ms as the boundary
wait. The final accepted rerun measured 41.312 seconds command-to-audible,
16.480 seconds of start lead, one underrun, 19.49 buffering seconds per playback
minute, 24 ms cancellation, and zero external requests. The buffering result
fails the MVP target of at most 5 seconds per minute, so tests and documentation
must keep the exact path development-only and must not assert uninterrupted
playback or a standard profile.

The accepted M009 exact-host run measured six audible transitions, 0.7 ms p95
follow latency, a 40.815-second passage restart, a 40.913-second chapter
restart, no stale playback, one natural underrun/refill, 190 ms cancellation,
5,178 MiB peak dedicated GPU memory, zero retained units and audio files after
cleanup, and zero external requests. Its 378.46 buffering seconds per playback
minute is observation-only and remains above the MVP allowance.

The hardened M009.1 exact-host rerun passed after its 3.1-second model-free
preflight. It measured eight audible transitions, 296.1 ms p95 follow latency,
one natural underrun followed by refill, no stale playback, 172 ms
cancellation, 5,069 MiB peak dedicated GPU memory, resource release within
588 ms, zero retained units or audio files after cleanup, and zero external
requests. Its observed 291.3 buffering seconds per playback minute is
observation-only, confirms substantial run-to-run throughput variation, and
does not select or reject a new engine profile.

## M010 support and resilience closeout

The final
[`tts-support-matrix-v1`](../architecture/tts-support-matrix-v1.md) binds every
product support claim to immutable registry evidence and the frozen selection
records. Piper/davefx is `supported` only because v6 passed every machine,
quality, cancellation, memory, offline, cleanup, license, and packaging gate.
Qwen/Serena remains `development-only`; Qwen/Aiden and Supertonic/F1 remain
`unsupported`. Deterministic registry tests prove those exact states, evidence
hashes, margins, selection rules, one-tree replacement, and zero automatic
failover without loading a model.

Closeout validation runs:

```powershell
pnpm.cmd check
pnpm.cmd check:portable
git diff --check
```

The hardware-specific evidence remains the frozen v6 result and the separately
invoked `pnpm.cmd test:tts:resilience-exact-host` matrix described above.
Default checks do not rerun private/model-backed evaluation. Pull request #150
passed the required Ubuntu portable and Windows native checks, so M010 and the
related M008.1 closeout are archived.

## M010.1 bilingual profile integration

Milestone 6 preserves protocol v1 and adds exact language-bound implementations
for Piper davefx/Spanish, Piper joe/English, Chatterbox/Spanish,
Chatterbox/English, Qwen Serena/Spanish, and Qwen Aiden/English. Model-free
repository tests cover adapters, profile selection, native configuration,
hardware matching, language/profile switches, identity-first cancellation,
recovery, cleanup, and historical unsupported records.

The hardware-specific service matrix is manual, sequential, excluded from
default checks and CI, and requires all exact local assets plus
interpreter-bound outbound firewall rules:

```powershell
pnpm.cmd test:tts:bilingual-profiles-exact-host
```

Each of the six arms proves load/warmup, one bounded synthesis, busy handling,
cancellation and stale suppression, clean reload, a second bounded synthesis,
shutdown, and process cleanup. It emits only a fixed content-safe pass/fail
line, starts one model process at a time, and writes no generated audio. The
accepted exact-host run passed all six arms. This is service integration
evidence only; the separate M010.1 Milestone 7 packaged EPUB matrix now also
passes locally with portfolio-level performance/underrun evidence and final
privacy closeout.

M010.1 Milestone 7 adds a separate packaged portfolio validation command:

```powershell
pnpm.cmd test:tts:bilingual-portfolio-exact-host
```

It first runs the model-free UI/driver preflight, verifies the offline
environment and an enabled interpreter-bound outbound block for every exact
Python runtime, builds the release application once, and runs the existing
native lifecycle matrix. It then executes the six exact profile/language arms
sequentially through disposable Spanish or English EPUBs and the production
reader, coordinator, native supervisor, service adapter, in-memory player, and
synchronization path. Each arm exercises explicit language and profile
selection, quick and prepared playback, highlighting, leaf and chapter
navigation, pause/resume, stop/cancellation, bounded retention, resource
cleanup, application exit, and zero generated-audio persistence. The command
emits only content-free timing, underrun, intentional-transition, RAM/VRAM,
cancellation, synchronization, and cleanup observations. It is manual,
Windows/exact-host only, excluded from CI, and must not be run with private
EPUBs.

The two Piper arms retain language transitions, requested-profile confirmation
and the six playback speeds. They do not request activation of an alternate
profile: each language has one Piper profile, and the other visible option can
require an optional Chatterbox installation. The other portfolio arms retain
the alternate-profile exercise. Selecting only Piper with the runner's existing
profile/language filters still enforces its offline and process-cleanup checks.

Pull request #159 passed the required Ubuntu portable and Windows native checks
and merged the M010.1 closeout.

## M010.2 reader/settings/playback validation

M010.2 Milestones 1-5 are complete and Milestone 6 local automated validation
passes. The bounded preferences, reader-first Settings shell, and six-rate
boundary-deferred playback are implemented.
`reader-settings-playback-authority.test.ts` exhaustively freezes the exact
shell and responsive values, Settings ordering and lifecycle neutrality,
language/profile presentation, preference envelopes, every rate and invalid
input, source/effective-duration threshold arithmetic, backend candidates and
gates, and unchanged M005/protocol/support/resource boundaries. The checkpoint
passes 45 desktop test files with 454 Vitest tests plus 11 native helper tests
and desktop type checking.

Milestone 3 adds repository and lifecycle coverage for language preference v2
and narration-start preference v1. Tests prove valid v1/v2 Spanish and English
retention, English fallback for every safe failure/reset state, exact UTF-8
limits and future-version preservation, every closed Quick/Prepared target,
no write during default hydration, controls disabled before hydration, profile
filtering, explicit Development labels, and stop-before-reset ordering. The
outside-sandbox acceptance run passes 49 desktop files/499 Vitest tests plus
11 native helpers, desktop type checking, all six browser cases, the release-
packaged WebView2 startup smoke, and the complete portable gate.

The Milestone 2 synthetic comparison selected no backend. WSOLA passed signal
and lifecycle checks but exceeded the frozen CPU limit in Chromium and
packaged WebView2. `HTMLMediaElement.preservesPitch` passed Chromium but the
unchanged packaged Tauri CSP rejected its in-memory `blob:` WAV. The negative
control shifted pitch. No candidate reached listening; all experimental
adapters were removed and that historical v1 result retained `1.00x`.

ADR-0035 authorizes a distinct reduced-range v2 comparison without changing
those results. `reader-settings-playback-authority-v2.test.ts` now freezes
exactly `1.00x`, `0.95x`, `0.90x`, `0.85x`, `0.80x`, and `0.75x`; rejects all
other values; pins the media-element, Signalsmith 1.3.2, and new optimized
repository WSOLA identities; checks the fee-free licence manifest and
pre-install audit stop; proves the current CSP is unchanged and the only
prospective delta is `media-src 'self' blob:`; and retains the v1 arithmetic,
resource, lifecycle, privacy, host, and result-lineage gates.

`reader-settings-playback-authority-v3.test.ts` separately freezes the six
rates, selected/pending/active state, latest-pending behavior, next-complete-unit
activation, exact media and repository-WSOLA candidates, 1,000 ms p95 first
activation, 250 ms p95 recurring handoff, 200 MiB process-RAM ceiling,
lifecycle-neutral speed selection, zero settled `1.00x` stretcher ownership,
fee-free licence/CSP policy, and strict authority/result lineage. It rejects
mid-unit activation, recurring use of the first-activation allowance, queue
invalidation on speed selection, retained `1.00x` resources, and post-freeze
gate mutation. Merged authority commit `4132229` precedes all candidate work
and results; runtime remains `1.00x`.

Milestone 2B passed the media and incremental-WSOLA candidates in Chromium and
packaged WebView2, while Signalsmith failed before its first Chromium trial.
Under exactly one active local Piper process, media exceeded the frozen
additional-RAM limit at 180.973 MiB and WSOLA exceeded frozen start latency at
821.6 ms p95. No candidate reached listening. ADR-0037 selects none; all
experimental adapters, runners, dependency/CSP changes, and temporary speech
were removed. The observed managed-sandbox WebDriver session-creation failure
is infrastructure-only because the same packaged command and candidates
completed from normal local PowerShell.

All final acceptance evidence must now come from normal local PowerShell,
outside the managed automation sandbox. Sandbox-only output is exploratory and
must be repeated unchanged outside before it can pass or fail a task or reject
a candidate.

The historical Signalsmith-only Chromium runner was repeated outside the
sandbox from implementation commit `f2e5fed`. It again failed before its first
trial after the 15-second initialization boundary, produced no pitch/duration/
frame/start metrics, and measured 85.160 MiB additional process RAM. A
temporary diagnostic run surfaced only the runner's content-safe
`PitchPreservingBackendProbeErrorV2`; the exact adapter initialization stage
remains unresolved. This is not the WebView2 sandbox failure and should be
diagnosed before any future Signalsmith evaluation.

Milestone 2D ran the separate v3 comparison entirely in normal local
PowerShell. Both media and repository WSOLA passed Chromium, packaged WebView2,
one-Piper contention, lifecycle, cleanup, privacy, and Spanish/English
listening. The selected WSOLA path measured `605.4 ms` p95 first activation,
`10.1 ms` p95 recurring handoff, `24.715 MiB` additional process RAM, and
`3.077` CPU percentage points under contention. Listening minima were `5/4/5`
with no omitted or repeated word. ADR-0040 selects it; the final tree removes
the media path, test CSP, probes, runners, evaluator, and temporary WAVs while
retaining only the selected controller/worklet and content-safe result. The
new result regression test verifies one selected complete passer, zero
external/audio persistence, and no dependency/CSP expansion.

Milestones 3-5 extend the existing desktop, browser, and native-startup
coverage rather than create an unrelated harness. Their model-free tests
cover:

- fixed app bar and sole reader scroll ownership;
- accessible Settings drawer/sheet focus, Escape, focus return, narrow/wide
  layout, forced colors, and reduced motion;
- lifecycle neutrality when Settings merely opens or closes;
- English fallback and valid Spanish/English preference preservation;
- language-, support-, development-, hardware-, and runtime-gated profiles;
- bounded startup and playback preferences;
- the six-value WSOLA connection, boundary-deferred activation,
  effective-listening lead, and source-frame progress;
- unchanged source-frame/byte/unit ceilings and transition-pause timers; and
- pause, resume, seek, profile/language replacement, recovery, book
  replacement, exit, and exact release ownership at every admitted rate.

Milestone 6 adds the existing `test:tts:bilingual-portfolio-exact-host`
closeout path. It runs Piper Spanish/English, Chatterbox Spanish/English, and
development-only Qwen Serena/Aiden sequentially with one model child at a
time. Piper exercises all six rates, latest-pending selection, next-unit
activation, return to direct `1.00x`, and content-free activation/handoff
metrics. The 2026-07-31 host run measured first activation at 750/300 ms and
recurring backend overhead at 0 ms p95; both Piper arms sustained one minute
without underruns. Chatterbox sustained the same observation at RTF 0.83/0.85.
Qwen truthfully depleted once and refilled at RTF 2.12/2.04. All arms passed
highlight/follow, navigation, cancellation, cleanup, zero external requests,
and zero generated-audio persistence. `test:browser`, `test:native-startup`,
`check:portable`, and `check` also pass outside the sandbox. Required PR checks
and maintainer confirmation of every admitted rate subsequently passed, so
M010.2 is complete.

The current Piper speed smoke requires a new confirmed-rendering receipt at
each sampled rate change in the same playback run. The browser estimates
both output endpoints on the same AudioContext clock. The worklet reports
the last quantum's actual end frame. Timestamp-capable direct playback
schedules the initial source 256 frames ahead at 24 kHz (about 10.7 ms)
to bind its start and duration to the context clock. This lead contributes
to the observed handoff. Playback can continue when an output clock is
unavailable, while the speed smoke requires both timing witnesses.
First activation counts measured rate preparation and the
eligible-boundary-to-render interval once,
even when they overlap. The eligible boundary follows the previous complete
unit and any scheduled transition pause. Recurring samples require no new
rate preparation and use the eligible-boundary-to-render interval alone.
The smoke uses the limits from the [playback authority](../architecture/reader-settings-playback-authority-v3.md#result-blind-evaluation).
A stable playback observation counts the rendered delta from the settled
chapter run. The 2026-07-31 values retain their historical scope.

Exact-host listening uses repository-authored synthetic text and content-free
measurements only. Default CI remains model-free. No private EPUB, waveform,
model artifact, path, or raw host identity may enter a result or fixture.

## M011 packaging and release validation

M011 Milestones 1 through 6B and the renewed Milestone 7 local decision are
implemented at their documented boundaries. Under ADR-0049 and release authority
v2, Piper is local/portfolio GO, Chatterbox runtime and the optional package are
GO on a compatible host within their separate scopes, and ordinary Download is
GO only after both live gates pass. Signed public publication remains pending
external authorization.
The milestone results below retain their original artifact identities. See the
[support matrix](../architecture/tts-support-matrix-v2.md#profile-identity-and-executable-versions)
for current Piper versions and Chatterbox v9 admission and
[v9 validation](#local-chatterbox-v9-validation) for the current commands.
Representative compatible-host evidence supports
the requirements-defined classes; signed public publication remains separate.
Its completed
[`ExecPlan`](../plans/completed/M011-package-validate-and-release-mvp.md)
retains the originally planned clean normal-user Windows package matrix as
useful regression coverage, not as an exhaustive per-device support gate.

Milestone 3 adds these repository-owned commands:

```powershell
pnpm.cmd package:piper-core
pnpm.cmd package:piper-core:check
```

The build uses only fixed HTTPS build inputs plus the two exact ignored local
voice roots, constructs an atomic deterministic payload under ignored
`services/tts/release/core/dist`, verifies every manifest path/size/SHA-256,
creates the fixed ZIP, and runs Spanish/English smoke with Python socket APIs
denied. It persists no audio or narration text. `package:piper-core:check`
revalidates the complete installed file set, archive, authority hashes, and
tracked content-safe evidence. Maintainers use
`pnpm.cmd package:piper-core:write-manifest` only when intentionally updating
the frozen payload authority; ordinary validation must not rewrite it.

Focused deterministic coverage is in `test_release_core.py` and the native
`tts_release_core` tests. They prove traversal rejection, exact-manifest
acceptance, substituted/truncated/stale rejection, atomic failure cleanup,
prior-package preservation, fixed profile mapping, and content-free errors.
The native verifier embeds the trusted manifest and accepts only the fixed
install-relative `resources/tts/voxleaf-piper-core-v1` root.

Milestones 4A-4B added these historical v2 authority/build commands:

```powershell
pnpm.cmd package:chatterbox-optional:check-source
pnpm.cmd package:chatterbox-optional:check-acquisition
pnpm.cmd package:chatterbox-optional
```

These unversioned aliases still select v2. The two checks validate its source
and acquisition manifests
without networking, reading model bytes, creating a runtime, or enabling an
end-user download. The build command is maintainer-only and writes ignored
runtime/ZIP/part outputs; `--no-sync` is used only after the exact environment
has already been synchronized. The current v9 builder requires lock
synchronization and rejects `--no-sync`. `test_release_chatterbox.py` and
`tts_optional_chatterbox` native tests cover historical and current authority, mutable source
rejection, safe model-load sites, deterministic splitting, closed redirects,
wrong/truncated/oversized artifacts, cancellation, bounded reassembly/
extraction, staging cleanup, runtime tampering/staleness, atomic promotion, and
absence of profile mutation before explicit activation. Two outside-sandbox
builds produced identical v2 hashes/sizes. An authorized maintainer published
the exact resulting parts under `chatterbox-runtime-v2` at that checkpoint.
Current ordinary acquisition selects v9 behind both live gates. That
reproducibility result applies to the original v2 artifacts.

Milestone 5 adds these Windows-only commands:

```powershell
pnpm.cmd package:windows:check
pnpm.cmd package:windows
pnpm.cmd package:windows:lifecycle
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/test-windows-package-lifecycle.ps1 -Product chatterbox-validation
pnpm.cmd package:windows:signed
```

The standalone check validates the frozen version, NSIS/current-user target,
resource allowlist, exclusion boundary, uninstall hooks, required Piper resources
and equality of the staged and authoritative distribution manifests.
`pnpm.cmd package:windows:verified-core` verifies the staged payload files
against the distribution before building. The lifecycle receipt identifies the
exact installer exercised on Windows.
The rebuilt unsigned build's installer identity is emitted into generated
package evidence rather than fixed in this packaged documentation.
Milestone 6A extends the outside-sandbox lifecycle harness across the ordinary
and isolated validation identities. It backs up and restores pre-existing
application data, hash-checks exact optional/preference fixtures through repair,
and executes six silent outcomes: default preserve, Chatterbox only,
preferences/recovery only, both explicit options, legacy combined removal, and
invalid values preserve. Every arm verifies unrelated siblings plus an external
synthetic EPUB sentinel and leaves the interactive NSIS journey for the clean-
host manual arm. The exact validation artifact is `181,685,311` bytes with
SHA-256
`262391035327925b3bf5a9ea422ba381e89c59a20fc1cec1966ee37ae34f775f` and
passed Windows Defender; Defender was not run against the current ordinary
hash, and SmartScreen was not observed.
The signed command is fail-closed and remains unexecuted without an authorized
external certificate. The local results are representative product evidence;
they do not claim identical behavior on every Windows computer.

Milestone 6 adds an installed-artifact form of the native harness. It accepts
exactly one absolute executable and does not build or select a repository
binary implicitly:

```powershell
$app = (Resolve-Path "$env:LOCALAPPDATA\VoxLeaf\voxleaf-desktop.exe").Path
node apps/desktop/scripts/native-startup-smoke.mjs "--executable=$app"
```

An earlier current-host release rehearsal used that boundary for complete installed
Spanish and English Piper matrices, including all six playback rates, and
recorded zero external requests and zero generated-audio files. Two consecutive
installer/first-start/repair/uninstall cycles and a predecessor-installer
Defender scan also passed. The rehearsal exposed package-only stack-allocation,
bytecode-mutation, canonical-Windows-path, and stale-local-package defects;
focused regressions now protect each fix. Under authority v2, this is valid
representative-host evidence for systems that meet the published requirements.

The first independent Windows-host attempt exposed a blank console when the
private packaged Python/Piper child started. Standard-stream redirection alone
does not suppress a console-subsystem child window under a GUI parent. The
supervisor now applies Windows `CREATE_NO_WINDOW` to its child command before
spawn; the focused Windows regression freezes that flag, and the rebuilt
installed Piper matrix proves that protocol, narration, cancellation, and
cleanup remain intact. Any additional visual regression run must use the current
hash above rather than an earlier installer.

Evidence supporting or extending the Milestone 7 decisions must distinguish:

- exact shipped Node, Rust, base Python, and core/optional-profile dependency
  audits, including packages the advisory source cannot identify;
- integrity and licence/provenance validation for every bundled or explicitly
  acquired runtime, engine, phonemizer, model, and voice;
- install, first start, repair/reinstall, manual version replacement,
  application restart, and uninstall without developer tools or a manual
  firewall rule;
- a synthetic/public-domain Spanish and English journey across restoration,
  narration, all six playback rates, synchronization, cancellation, recovery,
  cleanup, privacy, accessibility, resource, and hostile-EPUB regression;
- normal reading/narration with external connectivity unavailable and zero
  generated-audio persistence; and
- deterministic optional-Chatterbox acquisition tests for consent, closed
  manifest identity, size/disk limits, wrong digest/version, traversal,
  interruption, cancellation, atomic install, restart recovery, explicit
  activation, removal, and unchanged Piper availability;
- additional representative compatible-GPU Chatterbox arms covering absent/declined,
  verified download, Spanish/English offline narration, cold load, RTF,
  RAM/VRAM, application restart, removal, and Piper use afterward; and
- Piper-core portfolio, optional-Chatterbox, and signed public-installer
  evidence as separate decisions.

M011 audit, Piper-core assembly, optional runtime assembly, v2 acquisition-
authority, and local installer commands now exist. The current optional
manifest records the published runtime and is downloadable only after renderer
and native live compatibility gates pass.
Bounded application-data
removal and the representative package journeys pass. Cross-version replacement
and interactive uninstall remain useful future regression coverage, not an
engine-functionality veto. The exact final Piper hash is an unsigned local/
portfolio candidate rather than a trusted public distributable.

ADR-0045 historically added a separate local validation build for the
representative compatible GPU computer. Its static and native results proved
the isolated product identity, gated acquisition, and absence of bundled
Chatterbox bytes while the ordinary manifest was withheld. ADR-0050 and
Milestone 6B retire that overlay, its package commands, and the
`chatterbox-acquisition-validation` Cargo feature after promoting the closed
path into ordinary VoxLeaf. Keep its exact hashes/results as historical M011
evidence; do not use the removed commands as current validation authority.

All final M011 commands run outside the automation sandbox under the existing
repository testing rule.

### Completed Milestone 6B ordinary-release proof

Milestone 6B adds a compile-time release boundary that excludes the exact
repository/environment fallback branches retained for development. Focused Rust
tests run with that feature and prove that valid or hostile `VOXLEAF_TTS_DEV_*`,
`VOXLEAF_TTS_PIPER_*`, and `VOXLEAF_TTS_CHATTERBOX_*` inputs cannot select a
development interpreter/model root. The validation-only
`VOXLEAF_CHATTERBOX_VALIDATION_PACKAGE_ROOT` hook must also be unavailable in
the ordinary release. With installed data absent or invalid, the
release-locked profile must be `ChildUnavailable`; with valid data, the command
program is the absolute private `runtime/python.exe`, `PYTHONPATH` contains only
package roots, `PYTHONNOUSERSITE=1`, and `PYTHONHOME`, `PYTHONUSERBASE`,
`VIRTUAL_ENV`, `CONDA_PREFIX`, and `CONDA_DEFAULT_ENV` are removed.

Static ordinary-package validation requires that release-only boundary and
excludes the validation overlay and development candidates. It also proves that
the native host gate blocks exact one-below/unknown fixtures before any network
action and that exact-threshold compatible fixtures can reach consent.
The existing `package:windows:lifecycle` script continues to prove install,
first-start, repair, uninstall, and data-class cleanup; it does not by itself
prove real Chatterbox acquisition or synthesis. The existing bilingual portfolio
harness depends on explicit development variables, so 6B adds a focused
ordinary-installed sibling harness rather than relabeling either result.

The ordinary installed harness runs under a process-scoped hostile environment:
development keys and Python/virtual-environment keys are removed or poisoned,
and a misleading `PATH` puts sentinel Python/Rust/Cargo/Node/uv/pip names first.
It records content-safe executable/root ownership and Boolean/status/measurement
results only. Python, Rust, and other tools may remain installed because the
compile-time boundary and hostile-environment assertions—not destructive host
preparation—prove independence. One representative compatible host then covers
ordinary gate, disclosure/consent, cancellation/cleanup, complete verified
download, activation, Spanish/English offline narration, restart, removal,
reinstall, and Piper after removal.

The checked-in ordinary-release harness proves this journey under the hostile
environment. All 6B acceptance commands run from normal local PowerShell outside
the sandbox.

The historical Milestone 6B unsigned ordinary installer is `181,589,616` bytes
with SHA-256
`ca3064deea286d7cd71a7a1fb97beb002d6b525ad881fcb834c9f80ac7cc7f0a`.
Its receipt separately records the installed NSIS payload identity because it
need not equal the pre-bundle build executable. The lifecycle matrix passes
install, first start, repair, default preserve, Chatterbox-only removal,
preferences-only removal, both explicit removal choices, the legacy combined
choice, invalid-value preservation, unrelated-file preservation, and restoration
of pre-existing application data. The ordinary journey then passes clean and
hostile release boundaries, live gate, consent, real cancellation/staging
cleanup, verified acquisition, offline Chatterbox Spanish/English, restart,
removal, offline Piper Spanish/English, Chatterbox reacquisition, and uninstall.
The receipt records no private book text. Renewed Milestone 7 supersedes this
identity with the exact `aca8ff0d...` candidate documented below.

### Superseded preliminary Milestone 7 decision and closeout result

The 2026-08-03 preliminary Milestone 7 run consumes completed M003.1. ADR-0049 then corrects
the decision boundary to record Piper portfolio GO, conditional compatible-host
Chatterbox GO, compatibility-gated ordinary Download, and signed public
publication pending external authorization. The following commands ran from normal local PowerShell outside
the sandbox:

| Command or gate                      | Result                                                                                                                                                                                                |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm.cmd check:portable`            | Pass: shared 20 files/209 tests, EPUB 35/653, desktop 53/536 plus 18 Node, Python 384, type/lint/format/build stages.                                                                                 |
| `pnpm.cmd check`                     | Pass: the preceding suites plus Rust formatting/lint, 72 Rust tests, and native release build.                                                                                                        |
| `pnpm.cmd audit:release`             | Pass with 17 Rust informational notices and explicit blind spots for `chatterbox-tts`, `resemble-perth`, Torch, and Torchaudio.                                                                       |
| `pnpm.cmd inventory:release:check`   | Pass/current.                                                                                                                                                                                         |
| `pnpm.cmd package:piper-core:check`  | Pass/current.                                                                                                                                                                                         |
| `pnpm.cmd package:windows:check`     | Pass/current.                                                                                                                                                                                         |
| Historical validation-package check  | Preserved historical evidence; it is not ordinary-release authority.                                                                                                                                  |
| `pnpm.cmd test:browser`              | Pass, 7/7, including the bounded EPUB 2/NCX browser journey.                                                                                                                                          |
| `pnpm.cmd test:native-startup`       | Pass with packaged WebView2, lifecycle/restoration/synchronization, zero external requests, and no page/console error.                                                                                |
| `pnpm.cmd benchmark:reader:native`   | Pass: 10,000 blocks, 158-ms selection to first content, 9.5-ms maximum scheduler callback, bounded cleanup, and no retained resource owner.                                                           |
| Exact-host portfolio preflight       | Test-only suites pass; real preflight reports `Exact bilingual portfolio configuration is unavailable.` before model work.                                                                            |
| `pnpm.cmd package:windows:lifecycle` | Stops before mutation with `windows-release-lifecycle-preexisting-install`; both local product identities already exist, so a fresh run needs an explicitly prepared host or user-authorized removal. |

The lifecycle stop is a safe historical host-state observation, not a product
assertion. It does not replace the subsequently renewed evidence below. Required
pull-request checks from that snapshot remain historical.

### Renewed Milestone 7 exact-artifact validation

Renewed Milestone 7 validates installer SHA-256
`aca8ff0d233d5d996012eb43708765aba77dced3c1924de1d0b8c7f570fc4fdc`
from normal local PowerShell outside the sandbox:

| Command or gate                                          | Result                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm.cmd package:windows:ordinary-chatterbox:preflight` | Pass for the ordinary and hostile release-runtime boundaries plus both live host gates.                                                                                                                                                                                                                          |
| `pnpm.cmd package:windows:lifecycle`                     | Pass for install, first start, repair, all six uninstall data choices, unrelated-file preservation, and restoration of pre-existing application data.                                                                                                                                                            |
| `pnpm.cmd package:windows:ordinary-chatterbox`           | Pass for cancellation cleanup, verified acquisition, offline Chatterbox Spanish/English, restart, removal, offline Piper Spanish/English, reacquisition, and uninstall; all four TTS arms record zero underruns, external narration requests, generated-audio files, stale playback, and retained cleanup units. |
| `pnpm.cmd package:windows:ordinary-chatterbox:evidence`  | Pass; generated evidence v2 records both exact-artifact receipts, installed binary SHA-256 `3583333a1e2edb71277c562c78a2cc8378705fdf3cd050a896ff15168442da45`, `unsigned-local`, and `publicPublicationAllowed: false`.                                                                                          |
| `pnpm.cmd check:portable` and `pnpm.cmd check`           | Pass: shared 20 files/209 tests, EPUB 35/653, desktop 53/542 plus 32 Node, Python 386, Rust 79 default plus 80 release-locked, and all format/lint/type/build stages.                                                                                                                                            |
| `pnpm.cmd test:browser`                                  | Pass, 7/7, including the bounded EPUB 2/NCX browser journey.                                                                                                                                                                                                                                                     |
| `pnpm.cmd test:native-startup`                           | Pass with packaged WebView2 after one bounded internal PageDown wait retry; startup/restart, local EPUB, reader, synchronization, cancellation, cleanup, persistence, zero errors, and zero external requests pass.                                                                                              |
| `pnpm.cmd benchmark:reader:native`                       | Pass at 10,000 blocks: `180.6` ms selection-to-first-content, `10.1` ms maximum scheduler callback, and zero final observers/object URLs.                                                                                                                                                                        |
| Release audit and current authorities                    | `audit:release`, the 400-component inventory, Piper core, Chatterbox source/acquisition, and ordinary Windows static authority pass; the four optional-graph advisory blind spots remain disclosed.                                                                                                              |
| Documentation, diff, tracked artifacts, and privacy      | Prettier and relative links pass for all 16 modified Markdown files, `git diff --check` passes, and all 825 tracked paths report zero prohibited private/release artifacts, high-confidence secrets, local scan context, or sensitive diff matches.                                                              |

The ExecPlan records the current Chatterbox/Piper startup, RTF, RAM, VRAM, and
cancellation measurements. PR #207's Windows native, Ubuntu portable, and
production-dependency checks pass on the exact implementation-and-evidence head,
so M011 is archived. Trusted public signing remains separately externally
authorized. Do not rerun `pnpm.cmd package:windows` after these hash-bound
receipts unless a new installer identity and both host journeys will be renewed
again.

## Validated audit follow-up regression coverage

The [completed execution plan](../plans/completed/validated-audit-follow-up.md) and its
[ledger](../plans/evidence/validated-audit-follow-up/execution-ledger.md) separate
current validation from the historical results above. The added cases cover
optional recheck/session reconciliation, keyboard focus during a pending probe,
manual reading after completion, and valid synthetic PCM below one millisecond
at direct and time-stretched rates. These PCM cases establish a contract edge;
they do not claim occurrence in any real model output.

Benchmark tooling regressions use synthetic adapters and deterministic sample
permutations. Fragmented diagnostics are checked beyond the retained capture
limit, missing runs cannot earn privacy/cleanup PASS, and displayed listening
order follows the actual shuffled sample records. Historical maps, evaluations,
corpus and quality decisions are unchanged; no model evaluation is implied.

Compiled NSIS fixtures exercise independent preference-removal postconditions
with locked files, inaccessible parents and reparse points. Lifecycle fault
fixtures invoke the real PowerShell script under owned temporary roots. Before
installation the script records the verified absent destination and recovery
paths; cleanup removes the owned installation before restoring original data.
Missing/failing uninstallers retain the backup and recovery journal. Forced
termination or power loss requires journal-guided recovery. A personal existing
installation still blocks the real lifecycle gate without separate authorization.
An owned verified uninstaller copy runs with NSIS relocation disabled; its
120-second wait and ten-second termination bound are exercised by the hanging
uninstaller fixture. Failed cleanup is not retried automatically and cannot
expose restored user data to an unverified installation.

The native synchronization feasibility fixture waits for its requested viewport
size and two rendering opportunities before measuring the offscreen target.
The existing condition and WebDriver deadlines bound this readiness step. The
target, highlight/follow assertions and product behavior are unchanged.

## Deferred coverage

The secure EPUB, reader, narration-preparation, M007 service/protocol, M008
exact-development quick/prepared flows, M009 segment synchronization, and
M010 Windows host matching/recovery now have their scoped deterministic,
packaged, and exact-host evidence. Default tests and CI still load no candidate
or model; model-backed timing, profile, navigation, persistence, and cleanup
matrices remain separate exact-host commands. Non-Windows hardware support,
automatic updates, enterprise sandboxing, and cross-platform packaging remain
deferred. The minimum bilingual Piper payload and local Windows installer path
are implemented. Additional Windows and GPU combinations, cross-version
replacement, and interactive optional acquisition/removal remain useful future
coverage. The examples below are test directions, not a requirement to test
every possible PC before declaring requirements-based support.

## Test levels

### Unit

Examples:

- EPUB path validation.
- Text normalization.
- Sentence and paragraph chunking.
- Queue bounds and ordering.
- Reading-session invalidation.
- Buffer calculations.
- Position persistence.
- Reading-locator serialization, resolution, and nearest-valid fallback.
- Reflow calculations preserve the logical reading location.
- Startup gating uses playable audio duration rather than elapsed wall-clock time.
- Quick-start and explicit prepared-playback targets remain distinct.
- Duration, complete-unit, payload-byte, prepared-text, and active-work bounds
  apply simultaneously at the approximately 30-minute ceiling.
- Playback-only pause continues only same-identity bounded generation; explicit
  stop and invalidating actions clean up.
- Low-buffer warnings, involuntary rebuffering, and intentional adaptive
  boundary waits are independently observable.
- Every prepared semantic boundary maps to its frozen playback-transition
  delay, including the terminal-ellipsis override.
- One transition timer blocks only an already-buffered successor; pause/resume
  preserves its remainder, invalidation suppresses late callbacks, and real
  buffering or final completion adds no timer.

### Integration

Examples:

- EPUB navigation and spine extraction from a small safe fixture.
- Mapping between sanitized rendered content, prepared narration segments, and stable reading locators.
- Desktop-to-TTS protocol.
- TTS service lifecycle.
- Cancellation across the process boundary.
- Audio frame ordering.

### End to end

Critical journeys:

- Open a valid EPUB.
- Display it as a readable reflowable ebook rather than a plain narration transcript.
- Navigate to a passage, close the book, reopen it, and verify that the same passage is visible.
- Start playback.
- Verify that narration starts from the visible passage and keeps the active paragraph on screen.
- Verify that playback starts as soon as approximately 15 seconds of playable audio is buffered, without a fixed 15-second delay.
- Verify that explicit 1-, 2-, 5-, and 10-minute prepared-playback targets show
  content-free progress and do not change quick-start behavior.
- Verify that playback-only pause can build valid lead only to the frozen
  maximum, while explicit stop and invalidation release work and audio.
- Verify that nearing the generation frontier warns and then enters a truthful
  buffering state, with intentional boundary waits measured separately.
- Verify that adjacent generated units retain the frozen semantic separation
  without adding silence before first audio, after a real underrun, or after
  the final unit.
- Pause and resume.
- Seek to another paragraph.
- Change chapters.
- Recover from model-loading failure.
- Close the book and release resources.

### Performance

Report separately:

- Cold model load.
- Warm time to first audio.
- Playable audio depth when playback starts.
- Delay between satisfying the initial audio threshold and audible playback.
- Real-time factor.
- Buffer underrun frequency and duration.
- Intentional adaptive low-buffer-wait count and duration, reported separately.
- Intentional semantic transition count and duration, reported separately from
  audible playback and involuntary buffering.
- Cancellation latency.
- CPU, GPU, VRAM, and RAM use.

Performance tests may be hardware-specific, but their input text and procedure must be reproducible.

## Fixtures

The R7 regression group uses manual microtasks for save-drain completion, explicit
containment failures for recheck admission, and authoritative audible settlement
while preference reflow is pending. The browser case controls animation frames
and audio completion through the production reader/player path. Public EPUB
cases compare full text/ranges at batch sizes 1/8/16 and fresh continuations for
straight, curly and guillemet quotes crossing the source-window boundary in five
profile/language branches. Fixed-size quotation state remains work-accounted.

Native acquisition tests use real stalled loopback headers/body and require
accepted cancellation, task settlement and staging cleanup within two seconds.
This fixture budget is not a universal transfer/disk performance promise. A
barrier-controlled command-helper race proves profile binding in both native
feature modes; it does not establish concurrent starts from the ordinary UI.
Benchmark teardown fixtures retain benign process ownership across injected
join/close/survival failures and clean their owned child after injection ends.


The MAF regression group covers cooperative reader-wrapper cleanup, actual
PowerShell enumeration/read failures, malformed direct Python UTF-8 text,
optional removal versus native admission, partial host-runner initialization,
v12 cancellation-language provenance, empty DOM range geometry, combining-mark
numeric boundaries, updated valid PDH samples, healthy profile reselection and
completed Prepared-to-Quick transitions. Its synthetic process tests preserve
ordinary handle/Job ownership and use barriers instead of model timing.

Reader wrapper arms advance only after terminal exit and cleanup acknowledgement.
RAM observation fails when enumeration fails or a still-live owned process
cannot be read; a verified exited child may disappear. Handoff setup failures
retain the primary error and report cleanup failure separately without private
exception details. v9/v11 evaluation and frozen optional v7 are outside this
correction group.

See the [MAF execution ledger](../plans/evidence/minimal-audit-findings-corrections/execution-ledger.md)
for current host receipts, gate selection, failed attempts and artifact reuse.
The Piper generator includes both offline voice smokes; do not repeat those
smokes as separate acceptance runs after the same successful generation.

Fixtures must be:

- Synthetic and committed directly.
- Public-domain with provenance documented.
- Small enough for fast deterministic tests.

Do not use copyrighted commercial books.

## Minimal playback audit coverage

`MPA-` regressions extend the real registered-worklet, paired-port backend and
coordinator fixtures. They cover terminal disposal versus reusable Stop/end,
processor errors before/during/between units, stale-node isolation and paused
navigation selection/reset/storage failure. The selected controls suite remains
an unchanged consumer gate. Chromium adds slow/direct/slow context reuse and an
injected native error reaching explicit recovery, alongside the retained NLC
completion and FIFO race scenarios. Its pinned browser maps `onprocessorerror`
to `ErrorEvent("error")`; the injection asserts that the handler was invoked.
It does not demonstrate an ordinary-input crash. One fresh packaged Piper EN
speed arm complements these tests. See the
[execution plan](../plans/completed/minimal-playback-audit-corrections.md) for exact
commands, preserved failed fixture diagnostics and evidence reuse limits.


## R8 bounded correction coverage

`R8-` and `r8_` extend existing fixtures and runner leaves for PNG eXIf,
quality-adapter cleanup, zero-RAM observations, repeated TOC focus, replacement
during optional removal, modal focus, fallback aliases and recovery eligibility.
The [ExecPlan](../plans/completed/eight-revalidated-findings-minimal-corrections.md)
selects one combined EPUB/desktop/Python check per final relevant input set,
filtered Chromium journeys, native-runner tests, existing Piper integrity, one
build and model-free plus Piper EN WebView2 arms. Historical receipts are not
current acceptance. Retain failed receipts and renew only invalidated checks.

The six maintainer quality generators close once. A cleanup-only exception uses
the fixed cleanup error and removes the workflow's disposable outputs; an
existing generation error retains precedence. The v12 owned-session case also
removes its owned root while preserving externally supplied machine sessions.
Successful opt-in private quality outputs retain their existing policy. The
Windows RAM probe preserves zero as an observed minimum, so stop reports the
existing memory-unavailable result. No model execution or real memory exhaustion
is used by these tests; product audio persistence and runtime adapters are unchanged.

## Visible locator and Unicode compound coverage

The [VUC plan](../plans/completed/visible-locator-unicode-compound-corrections.md)
adds the mid-unit Pause/inspect B/Resume-follow A/Stop/Play composition. Its
Chromium regression verifies sampled B, settled visible A, the next prepared
source range, heard checkpoint preservation and closed audio contexts. Existing
RAC-07 passive inspection, PSC-03 B-first Play and R7-04 reflow cases remain
separate controls. Settled follow updates the visible narration start without
turning it into a passive persistence write.

Numeric regressions preserve unsupported Unicode numeric compounds through the
existing separator guards in the mutable normalizer. They cover Arabic-Indic,
fullwidth, supplementary-plane and non-decimal numbers, numeric prefixes/suffixes,
letter/punctuation controls, source mapping, code and foreign-language isolation.
The public matrix checks all three current profiles, multiple segments,
one/many batching, exact endpoints and immutable displayed documents. Accepted
grammar, frozen profiles, bounds and cancellation policy remain unchanged.

## Reader placement, JPEG density and confirmed rendering

The [RIA ExecPlan](../plans/completed/reader-image-audibility-minimal-corrections.md)
selects one combined group of eleven desktop suites and eleven Chromium cases,
three TypeScript static commands, the existing native harness leaf, one native
build and the existing image and six-rate Piper EN native modes. It retains
initial failures and permits renewal only for changed inputs or diagnosed faults.

`RIA-01` covers late availability replay at initial oversized placement and after
navigation during handoff, readable recovery, and absence of synthetic saves.
`RIA-02` uses the existing repository-authored 3x2 JPEG with bounded EXIF density,
both byte orders, rotation, real rounding/fallback, physical limits, mismatch,
cancellation and release. Chromium and WebView2 exercise the same image fixture.
`RIA-03` controls device resume and worklet processing independently, joins the
real player with persistence/recovery, and covers fresh activation, stale callback
suppression and short start/end ordering. RIA-C1's withheld-processing experiment
reproduces pre-start WSOLA clock consumption; its correction anchors the existing
nominal source clock to processing acknowledgements, including resume.

The desktop-local rendering flag distinguishes an allocated unit from confirmed
processing. Direct playback requires successful resume plus source-clock advance;
WSOLA requires processing evidence for the current activation. Only confirmed
start publishes a segment start; resume does not repeat it. Exact ended delivery
still owns completion and the last frame. Command-to-audible and playback duration
use that rendering authority, excluding device-start/resume waits. These are
software rendering observations, not physical-speaker latency measurements.

## Confirmed chat findings coverage

The [CCF ledger](../plans/evidence/confirmed-chat-findings/execution-ledger.md)
records focused pre-edit failures, corrected fixtures, combined host checks and
the input proof required to retain an unaffected result. Historical PASS records
remain historical. The current-contract vectors cover explicit identifier edge
whitespace, internal controls and scalar/UTF-8 limits across TS, Python and Rust;
they do not change or establish full Unicode parity for frozen Chatterbox bytes.

<a id="L2171"></a>

Playback duration now sums confirmed output sample frames at 24 kHz, separately
from source progress and wall-clock time. Direct playback samples its bounded
source clock and final frame. WSOLA reports cumulative output frames periodically
and on pause/end; the current-unit identity and monotonic bounds reject obsolete
receipts. Completion folds short units even when no coordinator tick occurred.
Paused intervals and device activation waits do not add rendered duration.
Command-to-audible remains the elapsed time to the first software confirmation;
callback delivery can make it an upper bound on actual processing start. Neither
metric establishes physical speaker latency. Native CCF assertions compare
completed-unit metric deltas with the backend's rendered output-frame count.

On interruption, including Stop, the slowed-playback counter freezes the last
accepted cumulative worklet receipt. It is a lower bound on rendered duration,
not exact accounting of the interrupted unit. Output after that receipt can be
omitted, including all output from a short interrupted unit. The 6,000-frame
reporting cadence does not bound the discrepancy: queued delivery can lag further.
Immediate cancellation and rejection of obsolete receipts remain authoritative;
the counter does not require a final Stop acknowledgement or a delayed Stop.
VF-0050 records this precision limitation separately from natural-end coverage.

Release-harness regressions use disposable filesystem/PowerShell seams. They
distinguish proven no-launch recovery from uncertain partial installation,
preserve primary failures when diagnostics fail, and reject noncanonical Cargo
output/compiler configurations before build/signature/evidence steps. A
canonical rebuild with identical output bytes remains valid. No real installer
journey, signing, model inference or user-data deletion is implied by those tests.

The VF-0036 inert-inline-anchor correction restores one semantic block around
transparent anchors and keeps real block descendants. Stored locator tuples from
older projection implementations have no projection-version provenance. The same
book bytes do not identify which projection generated an old tuple; an apparently
exact legacy locator can therefore resolve to another passage. Existing
exact/nearest-valid recovery remains in force. A newly measured manual position
can be saved and reopened, but this correction promises neither lossless historical
migration nor a blanket reset of saved books. Current correction evidence is
indexed in the [deep-findings execution ledger](../plans/evidence/deep-findings-minimal-corrections/execution-ledger.md).

Prospective batch/dual-worker evidence follows [benchmark safety v1](benchmark-safety-v1.md).
`test_benchmark_safety.py` exercises original/admitted/restored settings, failed-run
recovery, one-use sessions, substituted inputs, real frozen derivation and private
cleanup. Its finite spawned adapters prove distinct queued/completed/adapter-entry
phases, including two overlapping entries; they do not run a model. Retain the
existing isolation, controller/runtime, command, v5/v13/v14 authority and result
tests when changing these owners. The read-only `benchmark:tts:safety:observe`
command checks the native observation boundary without writing power settings.
No hardware measurement or acoustic acceptance follows from these controls.

## Regression and preservation cases

For a behavioral fix, capture both the defect and a nearby passing preservation
case on the baseline. Repeat both with the same expectations on the exact patch.
Identify which case distinguishes the fix and which guards working behavior.
Use existing coverage when it exercises the same path. If an input or host
constraint prevents comparison, follow the [reviewed alternative](findings/README.md#correct-the-causal-family-with-a-bounded-change)
and record the missing proof. A static controller comparison cannot supply
execution evidence.

## Presentation and audiovisual evidence

Exercise affected controls in the running target. Check layout, focus, keyboard
access and reader position at relevant viewport sizes. Use timed observations
for motion, audio transitions and synchronization. A still image establishes
appearance only. Chromium results cannot replace a required WebView2 check.

Where available, an audiovisual review can help locate a cut, repeated phrase,
late highlight or unexpected scroll. Use approved synthetic fixtures only.
Never transmit private book content, generated book audio or user recordings.
Keep permitted captures in [private scratch](evidence-retention.md) and report
only content-free observations. Retain required timing measurements, native
tests and human listening evaluations.
