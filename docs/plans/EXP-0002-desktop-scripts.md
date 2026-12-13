# ExecPlan EXP-0002 — Simplify desktop automation and native verification scripts

**Proposed on 2026-12-13. All four stages are pending.**

Planning branch `codex/exp-0002-desktop-scripts` starts at
`d60496e05d45637e28e066676b3a6ed2d40f4c7d` on `main`, after
[EXP-0001](EXP-0001-residual-cleanup.md). The starting findings come from
static inspection. The suspected command-line failures need reproduction.

## Outcome and scope

Make it clear which native check ran, how it observed the reader and who
owns cleanup. Keep the nine desktop script entry points callable at their
current paths. Only stage 1 changes the treatment of invalid arguments.
Stages 2–4 preserve valid calls, observable failures, timing budgets,
diagnostics, output formats, test coverage and resource ownership.

Work in [apps/desktop/scripts](../../apps/desktop/scripts/). Keep JavaScript
and the existing tools. Extract modules when they own a distinct behavior
or remove duplicated decisions. Avoid a fixed file count, a line quota or
a general utilities directory. Leave product code, CI selection, host
configuration, frozen inputs, dependencies and release artifacts unchanged.
Defer restructuring the adapter layout host, Windows
installer, acquisition and recovery flows. Verify their existing interfaces.

## Execution and handoff

Follow [AGENTS.md](../../AGENTS.md), the [review workflow](../development/agentic-change-review.md)
and the [refactoring guide](../development/agentic-refactoring.md).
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

Keep four separately reviewable changes, one future PR per stage. After
each stable patch, obtain a fresh `change_reviewer` verdict. Keep a
recoverable snapshot including new files and deletions so the next review
can isolate its own changes even when files overlap. Use ignored `tmp/`
only if needed for continuity. Have `final_reviewer` check the combined
journeys. Follow [Git permissions](../development/git-workflow.md) for
branch changes, staging, commits, pushes and PRs.

## Stage 1 — Validate native commands before acquiring resources

Trace the [native runner](../../apps/desktop/scripts/native-startup-smoke.mjs)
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
[executable resolver](../../apps/desktop/scripts/native-smoke-invariants.mjs).
Retain fixed, content-free errors. Limit CLI changes to the cases above.

**Acceptance.** Invalid calls exit unsuccessfully without creating scratch
data, launching processes or reporting success. Valid calls select the same
work as before. Exercise the entry point as well as the parser. Confirm that
an operation deadline after launch still settles work before cleanup and
that failed cleanup cannot produce a passing result.

## Stage 2 — Decouple instrumentation tests and share URL classification

Replace the four source-reading blocks in [the native tests](../../apps/desktop/scripts/native-smoke.node-test.mjs)
that extract code from [TTS scenarios](../../apps/desktop/scripts/native-smoke/tts-scenarios.mjs).
Expose the startup, synchronization, highlight marker and seek-settlement
probes as importable units. Use the same serialized code in WebView2 and
the existing isolated test environments. Keep browser code self-contained
and pass inputs explicitly. The [reflow measurement](../../apps/desktop/scripts/native-smoke/reader-reflow-measurement.mjs)
shows how to share a browser function without capturing Node bindings.

Unify the two startup, one reader and one TTS resource filters with the
classifier in [resource observation](../../apps/desktop/scripts/native-smoke/resource-observation.mjs).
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
   used by the [portfolio](../../apps/desktop/scripts/bilingual-portfolio-host.mjs),
   [bilingual service](../../apps/desktop/scripts/bilingual-tts-profiles-host.mjs),
   [reader corrections](../../apps/desktop/scripts/reader-corrections-host.mjs)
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

Group [reader scenarios](../../apps/desktop/scripts/native-smoke/reader-scenarios.mjs)
under `native-smoke/reader/` by interaction and restoration, synchronization,
image lifecycle and performance. Preserve trusted keyboard input, focus, selection, reflow
settlement, image placement before decode and measurement thresholds.
Keep the shared reflow helper and its declaration usable by the
[Chromium benchmark](../../apps/desktop/tests/browser/reader-performance.benchmark.spec.ts).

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
all seven Node test entry paths in the [desktop package](../../apps/desktop/package.json),
the [root commands](../../package.json), [Windows release checks](../../apps/desktop/scripts/windows-release.mjs),
[PowerShell build](../../scripts/build-windows-release.ps1) and
[CI invocation](../../.github/workflows/foundation-checks.yml). Account for
every existing scenario after any moves or splits.

## Focused verification

Use [the pinned tools and relevant checks](../development/testing.md)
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
several groups together. On Windows, use the [native prerequisites](../development/setup.md#native-smoke-prerequisites)
and `pnpm.cmd test:native-startup` for the integrated WebView2 path.
Select affected performance or exact-host journeys only with the necessary
host and authorization. Use synthetic publications and keep book text,
audio, local paths and credentials out of reports. Record unverified
paths separately. A simulated driver cannot establish real audio, GPU
or native timing results. Keep
[CI routing](../../scripts/ci-impact.mjs) intact even where it selects the
full pipeline.

On failure isolate the first changed behavior against the stage baseline.
Preserve recovery material and unrelated edits. Correct or undo only the
responsible change and repeat affected checks and reviews. On resumption
confirm the latest snapshot. Record [evidence](../development/evidence-retention.md)
once, including commands, inputs, verdicts, skips, remaining risks and the
next action. Accept each stage only when the required evidence supports it.

| Stage | Status | Evidence still needed |
| --- | --- | --- |
| 1. Native command handling | Pending | Reproduction, corrected invalid cases and valid controls |
| 2. Instrumentation | Pending | Shared browser payloads, URL parity and import safety |
| 3. TTS hosts and scenarios | Pending | Profile, process, playback and cleanup parity |
| 4. Reader and startup | Pending | Reader journeys, consumer paths and integrated review |
