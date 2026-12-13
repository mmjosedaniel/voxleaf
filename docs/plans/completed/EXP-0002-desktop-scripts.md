# ExecPlan EXP-0002 — Simplify desktop automation and native verification scripts

**Completed.** [PR #21](https://github.com/mmjosedaniel/voxleaf/pull/21)
merged all four accepted stages into `main` as `3506473` on 2026-12-13.

Planning branch `codex/exp-0002-desktop-scripts` started at
`d60496e05d45637e28e066676b3a6ed2d40f4c7d` on `main`, after
[EXP-0001](EXP-0001-residual-cleanup.md). The starting findings came from
static inspection. The execution record below documents their reproduction.

## Outcome and scope

Make it clear which native check ran, how it observed the reader and who
owns cleanup. Keep the nine desktop script entry points callable at their
current paths. Only stage 1 changes the treatment of invalid arguments.
Stages 2–4 preserve valid calls, observable failures, timing budgets,
diagnostics, output formats, test coverage and resource ownership.

Work in [apps/desktop/scripts](../../../apps/desktop/scripts/). Keep JavaScript
and the existing tools. Extract modules when they own a distinct behavior
or remove duplicated decisions. Avoid a fixed file count, a line quota or
a general utilities directory. Leave product code, CI selection, host
configuration, frozen inputs, dependencies and release artifacts unchanged.
Defer restructuring the adapter layout host, Windows
installer, acquisition and recovery flows. Verify their existing interfaces.

## Execution and handoff

Follow [AGENTS.md](../../../AGENTS.md), the [review workflow](../../development/agentic-change-review.md)
and the [refactoring guide](../../development/agentic-refactoring.md).
Confirm the branch, actual revision, local edits and callers before writing.
The nine entry points are `native-startup-smoke.mjs`, `windows-release.mjs`,
`ordinary-chatterbox-release-host.mjs`, `tts-adapter-layout-host.mjs`,
`bilingual-portfolio-host.mjs`, `bilingual-tts-profiles-host.mjs`,
`reader-corrections-host.mjs`, `exact-tts-host.mjs` and `resilience-tts-host.mjs`.

The coordinator owns scope, documentation and acceptance. Obtain an
independent plan review from `change_reviewer` before implementation.
Assign bounded edits to `code_worker` with one writer per checkout. Use the
same `regression_controller` before and after each stage for the affected
behaviors, including failures and the caller's next action.

Keep four separately reviewable changes. After
each stable patch, obtain a fresh `change_reviewer` verdict. Keep a
recoverable snapshot including new files and deletions so the next review
can isolate its own changes even when files overlap. Use ignored `tmp/`
only if needed for continuity. Have `final_reviewer` check the combined
journeys. Follow [Git permissions](../../development/git-workflow.md) for
branch changes, staging, commits, pushes and PRs.

## Stage 1 — Validate native commands before acquiring resources

Trace the [native runner](../../../apps/desktop/scripts/native-startup-smoke.mjs)
from argument parsing through fixture selection, dispatch and cleanup.
Reproduce each suspect case with controlled inputs. Use an isolated
temporary root, an accessible fixture executable and a stubbed launch
boundary. Check the selected scenario and any leftover directory. An
earlier failure to locate the executable would mask the timeout issue.
If a case cannot be confirmed, preserve its behavior and record the gap.

| Input | Expected result |
| --- | --- |
| Invalid or repeated `--operation-timeout-ms=` value | Reject before creating a temporary directory. Preserve the existing 1–1,800,000 ms range and 30-minute default. |
| `--reader-performance` with `--adaptive-tts-exact-host` | Reject both argument orders. A successful benchmark cannot stand in for a requested TTS run. |
| `--scrollbar-probe-only` with another primary mode | Reject the conflict. Keep the existing exclusivity of `--exercise-nov23-reader`. |
| `--exercise-reader-corrections` without adaptive TTS | Reject the orphan option. Preserve the valid combination with adaptive TTS and playback speeds used by the reader wrapper. |

Resolve one primary mode and its options before side effects. Use that
decision for the run label, fixtures and dispatch. Keep default startup,
valid focused probes, profile and language checks, the unavailable-profile
path and both `--executable` forms handled by the
[executable resolver](../../../apps/desktop/scripts/native-smoke-invariants.mjs).
Retain fixed, content-free errors. Limit CLI changes to the cases above.

**Acceptance.** Invalid calls exit unsuccessfully without creating scratch
data, launching processes or reporting success. Valid calls select the same
work as before. Exercise the entry point as well as the parser. Confirm that
an operation deadline after launch still settles work before cleanup and
that failed cleanup cannot produce a passing result.

## Stage 2 — Decouple instrumentation tests and share URL classification

Replace the four source-reading blocks in [the native tests](../../../apps/desktop/scripts/native-smoke.node-test.mjs)
that extract code from [TTS scenarios](../../../apps/desktop/scripts/native-smoke/tts-scenarios.mjs).
Expose the startup, synchronization, highlight marker and seek-settlement
probes as importable units. Use the same serialized code in WebView2 and
the existing isolated test environments. Keep browser code self-contained
and pass inputs explicitly. The [reflow measurement](../../../apps/desktop/scripts/native-smoke/reader-reflow-measurement.mjs)
shows how to share a browser function without capturing Node bindings.

Unify the two startup, one reader and one TTS resource filters with the
classifier in [resource observation](../../../apps/desktop/scripts/native-smoke/resource-observation.mjs).
Preserve protocol and hostname rules. Malformed URLs remain external.
Keep both browser resource observations and driver network logs, including
their distinct error handling. Report counts without leaking resource URLs.

**Acceptance.** Tests execute the actual payloads without matching source
text, stage labels or formatting. Cover cancellation during preparation,
highlight identity after DOM replacement, fresh versus stale seek events,
coalesced transitions and observer teardown. Compare both URL consumers
on the existing local, external and malformed inputs. Importing helpers
must cause no filesystem, process, timer, hardware or console activity.

## Stage 3 — Share TTS configuration and split voice scenarios

1. Centralize the common profile IDs, language pairs and environment keys
   used by the [portfolio](../../../apps/desktop/scripts/bilingual-portfolio-host.mjs),
   [bilingual service](../../../apps/desktop/scripts/bilingual-tts-profiles-host.mjs),
   [reader corrections](../../../apps/desktop/scripts/reader-corrections-host.mjs)
   and native runner. Keep scenario selection and order explicit. Preserve
   the six bilingual combinations. Reader corrections and adapter layout
   use only the four Piper and Chatterbox pairs. Keep the narrower resilience
   options, profile switching and speed flags specific to each caller.
   Keep independent expected values in tests.
2. Share executable resolution and the synchronous service launch used by
   `exact-tts-host.mjs`, `resilience-tts-host.mjs` and
   `bilingual-tts-profiles-host.mjs`. Preserve per-command validation,
   arguments, environment, ten-minute timeout, exit status and diagnostics.
   Keep `runPortfolioArm` asynchronous. Its IPC cleanup acknowledgement and
   watchdog must still prevent starting another run after uncertain cleanup.
3. Split `runAdaptiveTtsExactHostMatrix` into cohesive operations for startup
   and cancellation, synchronization, playback speeds, depletion and refill,
   keyboard navigation and reporting. Keep scenario order, shared deadlines,
   sampling and teardown under one owner. Pass each operation only the
   dependencies it needs. Keep the existing scenario calls working. Use
   `tts-host/` for shared host configuration and `native-smoke/tts/` for
   browser scenarios where grouping the extracted modules helps.

**Acceptance.** Compare selected profiles, ordered arguments, effective
deadlines, environment isolation and error paths before and after.
Check that the portfolio wrapper passes the timeout argument only once.
Verify that the next profile starts only after confirmed cleanup. Preserve
the six playback speeds, timing and resource measurements, failure codes
and observer cleanup on cancellation and failure. Use simulated launches
for argument checks and distinguish them from real speech evidence.

## Stage 4 — Simplify the reader and startup coordinator

Group [reader scenarios](../../../apps/desktop/scripts/native-smoke/reader-scenarios.mjs)
under `native-smoke/reader/` by interaction and restoration, synchronization,
image lifecycle and performance. Preserve trusted keyboard input, focus, selection, reflow
settlement, image placement before decode and measurement thresholds.
Keep the shared reflow helper and its declaration usable by the
[Chromium benchmark](../../../apps/desktop/tests/browser/reader-performance.benchmark.spec.ts).

Reduce the startup entry point to configuration, scenario selection,
coordination and result reporting. Separate fixture preparation,
diagnostics and session lifecycle where that makes ownership clearer.
Keep operation cancellation independent of cleanup. Preserve request
draining, session deletion, process identity checks, exit confirmation
before restart and recovery data when ownership cannot be verified.

**Acceptance.** Exercise startup, reader interaction, restart and failure
cleanup. Verify the same assertions, metrics, deadlines and retry limits.
Move helpers or tests only when useful. Resolve module-relative paths and
update affected imports, command lists and documentation together. Check
all seven Node test entry paths in the [desktop package](../../../apps/desktop/package.json),
the [root commands](../../../package.json), [Windows release checks](../../../apps/desktop/scripts/windows-release.mjs),
[PowerShell build](../../../scripts/build-windows-release.ps1) and
[CI invocation](../../../.github/workflows/foundation-checks.yml). Account for
every existing scenario after any moves or splits.

## Focused verification

Use [the pinned tools and relevant checks](../../development/testing.md)
from the repository root. Build workspace packages with `pnpm.cmd build:packages`
when needed. Compare the original and changed paths with the same inputs.
Reuse matching results. Extend an existing case only for a missing failure
mode. Avoid a new test for each extracted function.

For focused Node checks use `node --test --test-name-pattern="PATTERN" FILE`
with the relevant file under `apps/desktop/scripts/`. Select the smallest
set covering the change and verify the intended cases actually ran.

| Stage | Focused coverage |
| --- | --- |
| 1 | Native smoke deadlines and ownership (`SAF-13`), WebDriver executable resolution, the four command cases above and the valid reader wrapper. |
| 2 | Native smoke `VF-0159`, highlight identity, seek observation and settling, URL classification, performance logs and import safety. |
| 3 | `bilingual-portfolio-host.node-test.mjs` selection and `MAF-01` cleanup, adapter layout selection, native smoke polling, `VF-0165`, `VF-0169` and `R7-G8`. |
| 4 | Native smoke `PSC-CI`, `NOV23`, `RPI-CI`, restoration and retries. Include affected WebDriver checks and the existing `validateClosedReleaseValues` checks in `windows-release.node-test.mjs`. |

For shared changes use `pnpm.cmd test:native-smoke-harness` when it covers
several groups together. On Windows, use the [native prerequisites](../../development/setup.md#native-smoke-prerequisites)
and `pnpm.cmd test:native-startup` for the integrated WebView2 path.
Select affected performance or exact-host journeys only with the necessary
host and authorization. Use synthetic publications and keep book text,
audio, local paths and credentials out of reports. Record unverified
paths separately. A simulated driver cannot establish real audio, GPU
or native timing results. Keep
[CI routing](../../../scripts/ci-impact.mjs) intact even where it selects the
full pipeline.

On failure isolate the first changed behavior against the stage baseline.
Preserve recovery material and unrelated edits. Correct or undo only the
responsible change and repeat affected checks and reviews. On resumption
confirm the latest snapshot. Record [evidence](../../development/evidence-retention.md)
once, including commands, inputs, verdicts, skips, remaining risks and the
next action. Accept each stage only when the required evidence supports it.

| Stage | Status | Evidence |
| --- | --- | --- |
| 1. Native command handling | Accepted | Reproduced before edits. Entry and cleanup checks passed. |
| 2. Instrumentation | Accepted | Identical browser observations and URL parity. |
| 3. TTS hosts and scenarios | Accepted | Launch traces and simulated playback reports matched. |
| 4. Reader and startup | Accepted | WebView2, caller checks and integrated review passed. |

## Execution record

Execution began on `codex/exp-0002-desktop-scripts` at plan commit
`52ecff5f2b71c0a7cae274ededcf587e42aa0e74`, with a clean worktree.
The independent plan reviewer approved the scope before edits. The same
regression controller checked each stage before and after implementation.
One code worker owned the scripts. The coordinator owned verification,
this record and the local handoffs.

Local evidence is in ignored `tmp/evidence/exp-0002/`. Each numbered
snapshot holds all scripts, this plan and a SHA-256 manifest. Use the numbered
patches in order, each against its immediate
predecessor, starting with `stage0` at the plan commit. Each patch includes
its own record and new files. Review snapshots precede the corresponding
record updates. These snapshots predate the combined pull request.

Windows checks used Node 24.18.0, pnpm 11.15.1 and Rust 1.97.1.
The configured EdgeDriver 155 did not match WebView2. The CI-pinned tool
obtained the Microsoft-signed driver 158.0.4370.61 in the ignored evidence
directory. Only test processes used it with WebView2 158.0.4370.61 and
tauri-driver 2.0.6. On the original inputs, `pnpm.cmd test:native-smoke-harness`
built the packages and passed 71 tests. `pnpm.cmd test:native-startup`
built the app and passed in real WebView2 with synthetic books and a
simulated speech service.

### 1. Command handling

The unmodified runner was exercised with `node tmp/evidence/exp-0002/observe-cli.mjs base`.
A child preload supplied an accessible executable, isolated temporary root
and simulated launches, stopping at the first scenario-specific interaction.
An invalid deadline and a repeated deadline each left one empty directory,
which the probe removed. Performance won over adaptive TTS in both orders.
Scrollbar lost to performance or adaptive in either order. Corrections
alone dispatched ordinary startup. November already rejected scrollbar.

The CLI now resolves one mode, executable, deadline and TTS options before
resource acquisition. Validation errors print a fixed message without the
stack. Valid timing and post-launch cleanup remain unchanged. The same
probe without `base` rejected all 11 invalid calls with status 1, no scratch
and no launch. The seven valid controls reached identical dispatch,
supervisor and cleanup boundaries. These intentional stops do not establish
successful narration or benchmark completion.

On the base, the executable and MAF-01 focused checks passed 5/5.
On the patch, `node --test` with `SAF-13|MAF-01|resolves one absolute|native smoke CLI|native smoke selects`
across native smoke, WebDriver and portfolio passed 21/21. Real Windows
process trees covered settlement, uncertain ownership, failed cleanup
and retained recovery data. The wrapper used simulated runner work and
real IPC. Terminal status and cleanup acknowledgement govern advancement,
even when a scenario prints its own success before cleanup.
Prettier, ESLint and diff checks passed. Regression comparison found
no unintended change. Independent patch review approved `review1.patch`
(`49b0fb19af7de93e74a58ca94e7bfe91819176fa06e1b02335f28b9ee7b839ee`).

### 2. Browser observations

The runner and isolated tests now import the same self-contained scripts
for audio context accounting, highlight identity, marker capture, fresh
seek detection and teardown. The four browser resource counts and the
driver log parser share one URL predicate. The observers still collect
their own evidence and handle log errors independently.

`node --test` on the native smoke suite with
`VF-0159|highlight identity|seek observation|next-seek settling|URL and performance-log|fresh helper`
passed 14/14 on each side. The VM and JSDOM checks include stale and
coalesced events, observer shutdown, malformed URLs and import safety.
`node tmp/evidence/exp-0002/browser-probes.mjs` compared the original
payloads from the Stage 1 snapshot and the new exports on separate
synthetic pages in headless Edge 159. All 14 observations matched,
including a real DOM range, mutation delivery and an AudioContext
create/close cycle. This exercised neither a speech engine nor WebView2.
Prettier, ESLint and diff checks passed. Regression comparison found
no unintended change. Independent patch review approved `review2.patch`
(`3d7fbcc678b50b08bd10d10e66c70e502ce851e20becb2557a20df70f6feb2be`).

### 3. Speech verification

The six ordered pairs and their environment keys now live in
[profiles](../../../apps/desktop/scripts/tts-host/profiles.mjs). The three
synchronous launchers use [one service runner](../../../apps/desktop/scripts/tts-host/service.mjs).
Portfolio still supervises asynchronously. Adapter arguments retain the
leading timeout. Supervised invocations append one timeout at the end.
The matrix now names each operation and owns sampling and teardown.
[Playback checks](../../../apps/desktop/scripts/native-smoke/tts/playback.mjs),
[reader corrections](../../../apps/desktop/scripts/native-smoke/tts/reader-corrections.mjs),
[synchronization](../../../apps/desktop/scripts/native-smoke/tts/synchronization.mjs)
and [reporting](../../../apps/desktop/scripts/native-smoke/tts/report.mjs)
have separate modules. The public scenario calls are unchanged.

Focused `node --test` runs across native smoke, bilingual portfolio
and adapter selection passed 31/31 before and after. They covered
MAF-01, parent cleanup, selection and switches, polling, sampler drain,
NOV17, VF-0165, VF-0169, R7-G8, speed fixtures and import safety.
The following local Node probes used controlled responses.

- `observe-host.mjs` produced identical traces for 22 launch, environment,
  filtering and failure cases. It checked the original timeout before any
  substitution. The adapter and reader still use only four pairs.
- `matrix.mjs base` against the Stage 2 snapshot and `matrix.mjs` against
  the candidate produced matching event and report hashes for Piper
  completion including six speeds and the terminal scene, Qwen stable
  playback and Chatterbox cancellation, depletion and refill. Only the log
  line endings varied between capture methods.
- `tts-failure.mjs` injected failures during startup cancellation and
  the first quick-start attempt. Both versions propagated the same error
  after sampler stop, observer stop, media reset and window restore.
  The first probe expected a label without its attempt suffix. Correcting
  the probe on the base established the matching inputs. Earlier setup
  failures and sampler-stop rejection still rely on outer session cleanup.

These results cover orchestration with simulated speech. No configured
exact-host model environment was available for real inference, listening,
GPU or speech timing. Prettier, ESLint and diff checks passed.
Regression comparison found no unintended change. Independent patch
review approved `review3.patch`
(`4933b7bc8e79e39512ef77bf3dad4c8a6c875d274487f575b747756630762b38`).

### 4. Reader and startup

[Reader scenarios](../../../apps/desktop/scripts/native-smoke/reader-scenarios.mjs)
still expose ten operations. Interaction and restoration, synchronization,
image lifecycle and performance now have separate modules. The runner
delegates fixture creation, file handling, reader checks and diagnostics.
[Session management](../../../apps/desktop/scripts/native-smoke/session.mjs)
keeps the driver, child and process identities together through partial
startup, restart and cleanup. Both launches share session creation, log
activation and mount checks. Restart still waits for verified exit before
reusing the profile. Cleanup drains requests independently of cancellation.

The 53 focused baseline tests all ran again within the following checks.

- `pnpm.cmd test:native-smoke-harness` passed 73/73, including real Windows
  process trees, injected failures, retained recovery data, keyboard input,
  restoration, image placement, decoding and import safety.
- Focused `node --test` runs for WebDriver, portfolio and Windows release
  passed 21/21, including retries, IPC cleanup and closed release values.
  `consumers.mjs` verified nine commands, seven Node test entries, module
  paths, documentation links, PowerShell and CI references, and the unchanged
  Chromium reflow import and declaration.
- The simulated CLI probe repeated all eleven invalid and seven valid
  controls. `missing.mjs` matched the previous unavailable-profile success,
  wrong reason, malformed driver log and external resource outcomes. All
  four deleted the simulated session and left no temporary data.

Real WebView2 checks used synthetic publications. The same app executable
ran `--exercise-nov23-reader` and `--reader-performance` before and after
the split. All five keyboard, focus and position observations matched.
Both runs retained the report schema, rendered 10,000 blocks and completed
six resource cycles with no remaining object URLs or tracked observers.

| WebView2 measurement in ms | Before | After | Limit |
| --- | ---: | ---: | ---: |
| Largest rendering batch | 9.5 | 10.3 | 16 |
| Target ready | 359.5 | 306.7 | 1,000 |
| Preference reflow | 82.6 | 76.9 | 250 |

These are individual checks against existing budgets. The pre-stage
startup run and the integrated `pnpm.cmd test:native-startup` rebuild both
exited successfully. They covered local file boundaries, keyboard and
scrollbar interaction, images, synchronization, restart, exact position
and preference restoration, and cleanup. The speech service was simulated.
No external requests or browser errors were reported.

Prettier, ESLint and diff checks passed. Regression comparison found no
unintended change. Independent patch review approved `review4.patch`
(`18dc0122f053ad2743a215b486b57b0ca528417d0bc241cd142eb05bb10d86d8`).

### Integrated scope and limits

The initial snapshot matched all 31 original inputs at `52ecff5` byte for
byte. The four reviews covered the scripts in their corresponding snapshots.
The startup entry point went from 2,062 to 588 lines and the adaptive matrix
from 1,473 to 120. Explicit imports, dependencies and smaller operations
increased non-test JavaScript from 14,101 to 14,660 lines across 20 to 37
modules. Public commands, test entry paths, dependencies, product sources
and CI routing stayed unchanged.

The existing early success message and the sampler failure path described
above remain limitations. Real model inference and GPU behavior require a
configured host. The separate Chromium benchmark, full pipeline, installer
and release workflows were outside the focused run. Windows coverage here
is specific to the tested WebView2 environment.

### Local handoff

The independent final reviewer approved the combined candidate
`integrated.patch` (`7a9a92636dc3b093fb53217489bc77656533351d753b141d85f57edd5ef2d053`).
Only the acceptance record changed after that review. The coordinator
verified the script hashes, checked the documentation and consumers,
and ran `pnpm.cmd check:evidence` and `git diff --check`.

The coordinator captured terminal status separately from scenario output.
Baseline startup, pre-split startup, both pairs of focused reader runs and
the final rebuilt startup exited with status 0. The focused pairs used
one binary (SHA-256
`7793cd71c9434ddf3e4c5a097fc5edc36612346529aa54135fce883591c141a8`).
The final startup rebuilt it (SHA-256
`16e16b4437bb0ddd966cb8fcd62ead1732ba292ab5f50f6863835fc460af1b7f`).
No application or driver processes or new native startup directories
remained after the runs. Older host directories were left untouched.

The four incremental patches are `stage1.patch` through `stage4.patch`
under `tmp/evidence/exp-0002/`. Each includes its plan update. From the
repository root, `python -I -B tmp/evidence/exp-0002/replay.py stage1 stage2 stage3 stage4`
reconstructs the series in memory and checks each result against its
snapshot. The four incremental patches document review boundaries within
the single merged change.
