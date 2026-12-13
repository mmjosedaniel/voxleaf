# ExecPlan — Faster VoxLeaf CI with essential regression coverage

**Status — Foundation passed on `c2a6477` in 15m57s with the VF-0051
correction. Narrower routes and hosted peak memory remain unmeasured.**
Implementation and focused local checks were authorized on
`codex/ci-optimization`, initially clean at `066450c9a3dd7de8dc487640e973f4e07c67eef4`.
On 2026-12-13 the maintainer authorized commit, push and hosted checks
on this branch. Pull requests, merge and distribution remain separate.
The extensions to milestones 4–7 initially covered local work. The
maintainer then authorized one commit, a push to the same branch and
one manual run of each workflow. Preserve the intermediate results.
Follow [planning](../../.agents/PLANS.md), [review](../development/agentic-change-review.md)
and [Git permissions](../development/git-workflow.md) when resuming.

## Outcome and limits

Reduce time to a trustworthy PR result and total runner minutes. Preserve
Windows behavior, release checks and reproducible full local commands.
Keep product behavior, frozen inputs, release policy, repository protections
and existing PRs unchanged. No GPU runs, live model downloads or publication.

Use the prior audit to prioritize work. Measure the current baseline separately.
The legacy repository's 16 successful main runs had a median of 28m59s.
Across five recent comparable runs, median Windows time was 28m, including
18m for `pnpm.cmd check` and 6m46s for Chromium. In the
[new repository's first run](https://github.com/mmjosedaniel/voxleaf/actions/runs/49066706700),
three VF-0051 cases took about 66s of the 121s Ubuntu EPUB suite.

Provisional elapsed-time targets in minutes, excluding queue time, are
1–2 for editorial changes, 3–5 for small isolated changes, 5–8 for frontend,
8–15 for native or speech changes and 20–30 for full verification.
Report misses and causes. Never weaken a check to meet a target.

## Milestone 1 — Remove repeated work

- [x] Recheck HEAD, working changes, required checks and recent completed
  runs in this repository. Record event, SHA, queue time, slowest job,
  step durations, total runner minutes and retries. Separate bot traffic
  from per-run cost. Reuse existing logs.
- [x] In [Foundation](../../.github/workflows/foundation-checks.yml) and
  [Release audit](../../.github/workflows/release-audit.yml), prevent duplicate
  `agent/**` push and PR runs. Check whether pre-PR pushes have consumers
  before removing that trigger. Preserve PRs targeting `main`, pushes to
  `main`, manual runs and cancellation of superseded work.
- [x] In [Dependabot](../../.github/dependabot.yml), group compatible minor
  and patch version updates for Cargo, Python development tools and Actions.
  Start with a limit of two open version PRs per affected entry. Keep security updates,
  major upgrades, npm grouping and Piper core constraints separate.
- [x] Trace [package scripts](../../package.json), workspace pretests and the
  [Playwright server](../../apps/desktop/playwright.config.ts). Reuse shared and
  EPUB builds within a job only while inputs match. Preserve `generate:check`,
  clean-checkout commands and the existing WebView2 executable reuse.

**Exit** — Compare commands and collected cases with the baseline. Account
for every removed invocation and show where its assertions still run.

## Milestone 2 — Select checks by impact

- [x] Use one small selection policy across both workflows. Compare the PR
  merge base to its head, or the previous and current push SHAs. Include
  deleted paths and both sides of renames. Combine all applicable rows.
  Use full coverage for missing history, incomplete diffs, unknown paths,
  CI policy changes or ambiguous dependencies. Fail visibly if selection
  breaks. Keep the four existing job names and report each selection reason
  inside the workflow so required checks always resolve. Treat filenames
  as data and avoid inserting them into shell commands.

| Change | Essential coverage |
| --- | --- |
| Every PR and main push | Evidence and privacy checks. Only explicitly identified editorial files may stop here. |
| Code or test changes | Relevant format, lint, types, generated contracts, changed tests and affected consumers. Prefer Ubuntu for portable checks. |
| Reader or EPUB | EPUB safety, locators, navigation and a short Chromium journey covering reading, playback controls and saved progress. Run the complete affected matrix for parsing, preparation, timing, recovery or rendering changes. |
| Native shell, Windows integration or packaging | Windows build, applicable NSIS, file and process checks and WebView2 startup. Keep Rust default and `release-locked-runtime` on Windows and Ubuntu for Rust changes. Include the bundled `docs/user/windows-release.md` in packaging checks. |
| Speech, shared contracts or benchmarks | Affected Python, TypeScript and Rust callers, cancellation and protocol checks, platform-specific cases and relevant benchmark tooling. Include frozen source checks when touched. |
| Dependency graphs, locks, inventory, audit or release inputs | Run `audit:release` and `inventory:release:check` independently of affected product suites. A stale inventory must still fail. |

- [x] Keep one representative VF-0051 case in the short EPUB suite. Retain
  all three [dense list cases](../../packages/epub/src/integration/narration-preparation-matrix.test.ts)
  in the full matrix. Keep [VF-0048, RCF-16 and the real lazy-image deadline](../../apps/desktop/tests/browser/reader-narration-bugfixes.smoke.spec.ts)
  in affected and full Chromium runs. Consider
  two workers only if measurements show stable isolation and a gain.
  Delete a test only after identifying equivalent assertions, inputs,
  platform and failure detection in a retained test. Otherwise reschedule it.
- [x] Configure full Foundation and Release audit weekly, on manual dispatch and
  on the exact release candidate before distribution. Preserve the separate
  Chatterbox candidate workflow, pinned tools, read-only permissions and
  failure diagnostics. Keep `check`, `check:portable` and `test:browser` complete.

**Exit** — Every baseline suite has an owner and trigger. Mandatory failures
block acceptance. A skipped suite has an explicit reason.

## Milestone 3 — Verify coverage and savings

- [x] Exercise the selector with a compact table covering editorial versus
  bundled docs, mixed changes, a renamed or deleted file, locks, a bot PR,
  an unknown path, a missing base and a broken selector. Confirm a failing
  selected check cannot appear successful or leave required checks pending.
- [x] Use focused local checks and reuse matching hosted results. Compare
  collected cases, request independent review of coverage and update the
  [testing guide](../development/testing.md) with actual selection
  rules and how to request a full run.
- [x] Verify the milestone 3 candidate with full Windows, Ubuntu,
  Chromium and release checks. Compare cases and outcomes.
- [x] Compare the manual full runs by runner, including the Foundation
  follow-up for VF-0051. Record sample sizes, median elapsed time, runner
  minutes, queue time, failures and timing margins.
- [ ] Compare matching runs for narrower change types when available.
  Check peak memory under hosted load if telemetry is available.

**Exit** — Demonstrate lower cost or latency for routine changes without
lost regression coverage. If a route misses a required check, restore full
execution for it before further optimization.

## Milestone 4 — Audit necessity and performance

- [x] Start read-only at `04c79e2`. Compare existing logs and available history
  for EPUB, Chromium, frontend and shared contracts, Python/TTS and benchmarks,
  Rust and native tooling. Separate setup, compilation, tests and waiting.
- [x] For each candidate identify the location, behavior and regression it
  protects, cost, proven overlap, risk, alternative and likely elapsed impact.
  Separate concurrent test totals from critical-path and runner time. Check
  frequent changes, including actual Dependabot paths, as well as full runs.

**Exit** — Keep the milestone 3 timings and coverage as an intermediate
reference. Choose only changes supported by the audit.

## Milestone 5 — Optimize and verify locally

- [x] Evaluate matrix simplification, waits, impact routing and concurrent
  Chromium/native compilation. Compare latency and total runner cost. Preserve
  audit and inventory failures, native Windows/WebView2 and full commands.
  Keep distinct inputs and assertions unless equivalent coverage is proven.
- [x] Implement with one writer after capturing the reference. Repeat focused
  checks, regression comparison, independent patch and integrated review.
  Record outcomes, any retired or redistributed cases, reasons and limits.

Revised guides in minutes excluding queueing are 1 for documentation, 2–4
for minor changes, 3–5 for frontend, 6–10 for Rust/TTS and 12–15 for full.
Keep the previous targets and measurements separate. No target justifies
weaker checks. Report measured and estimated effects separately.

## Milestone 6 — Distribute Windows work

- [x] Split Windows into independent native and frontend jobs. Preserve all
  four existing job names and account for the new check. Use isolated
  workspaces, pinned dependencies and one build of each input per job.
  Keep both Rust modes, Python, the Tauri build and its WebView2 smoke
  together. Keep the offline Cargo witness, locked Python and compiled NSIS
  regressions alongside Node, TypeScript and Chromium.
- [x] Select the three short Chromium journeys by stable tags. Detect a
  missing journey. Compare the collected suites and exercise failure paths.
  Reassess ordinary reader, dependency and mixed changes without weakening
  integrated coverage or release gates.

## Milestone 7 — Review functional coverage and validate

- [x] Look for retired behavior, equivalent parameter sets, implementation
  details, old benchmark dependencies, redundant host checks and repeated
  setup. Require matching failure detection before retiring any case.
- [x] Check the final patch locally and request regression, independent and
  integrated reviews. Compare critical paths and summed job time using
  existing logs. Track hosted verification under milestone 3.

## Execution record

On 2026-12-12 the pre-edit regression review traced all four jobs, the
Windows-only process and compiled NSIS checks, and the independent inventory
failure path. GitHub reported no active branch rules or required contexts on
`main` at `a6fa816`. Neither the tracked callers nor the available runs showed
a pre-PR consumer of `agent/**` pushes. Preserve all four check names.

### Hosted baseline, before changes

The first `main` push at `a6fa816` completed both workflows on attempt one.
Elapsed time was 25m25s including queueing, with 37m32s of summed job time
(n=1, no failures). Queue estimates use run creation to job start. Job time
uses start to finish, without rounding or billing multipliers.

| Job | Queue | Job time | Selected step times |
| --- | ---: | ---: | --- |
| [Windows](https://github.com/mmjosedaniel/voxleaf/actions/runs/49066706700/job/150930628697) | 3s | 25m22s | check 15m40s, Chromium 6m28s, drivers 61s, WebView2 26s |
| [Ubuntu portable](https://github.com/mmjosedaniel/voxleaf/actions/runs/49066706700/job/150930628497) | 3s | 5m48s | portable checks 5m21s |
| [Ubuntu Rust](https://github.com/mmjosedaniel/voxleaf/actions/runs/49066706700/job/150930628738) | 3s | 4m39s | lint 102s, tests 127s |
| [Windows production graphs](https://github.com/mmjosedaniel/voxleaf/actions/runs/49066706904) | 2s | 1m43s | graphs 37s, inventory 3s |

Separately, 13 Dependabot PRs triggered both workflows. At sampling their
13 completed audit runs had median elapsed, queue and job times of 193s,
88s and 100s respectively (21m22s summed job time, no retries). Six failed
at inventory. Their still-running Foundation jobs were excluded. The new
groups cover version updates for Cargo, four Python tools and Actions only.
No grouped PR savings are measured.

### Implementation and local evidence

- The hosted logs show eight shared/EPUB compiler invocations on Windows
  and six on Ubuntu portable. The full path now requests two per job during
  TypeScript checking. It bypasses only the subsequent pretest rebuilds,
  final package rebuilds and Windows browser package rebuild. The generated
  check, Vitest, desktop Node tests and root tests remain. Playwright keeps
  its own Vite build because Tauri supplies its own build environment.
  WebView2 still opens the release executable from that job.
- [Selection rules and release procedure](../development/testing.md#ci-selection)
  cover the five routes. The full fallback applies to this patch itself.
  A single worker remains in Chromium. No tests were deleted.
- With Node 24.18.0 and pnpm 11.15.1 on Windows, dynamic Vitest collection
  before and after edits found 212 shared, 1,146 EPUB and 1,437 desktop cases.
  Playwright listed 115 cases in eight files both times. The short EPUB
  list differed by exactly the two unquoted VF-0051 inputs. All three passed
  locally in 22.35s, 21.95s and 22.52s. The omitted cases accounted for
  44.31s locally and 46.65s in the baseline Ubuntu log. These are individual
  case times, not measured reductions in elapsed CI time.
- The three short browser cases passed on local Windows. An earlier option,
  VUC-01, timed out waiting for its first saved checkpoint with the original
  browser code both in isolation and on the host. The isolated preview needed
  cleanup before the host run. The baseline hosted run passed VUC-01 and
  all 115 cases. VUC-01 remains in affected and full runs unchanged.
- TypeScript checks, 18 generated contracts, 34 evidence tests, 10 tooling
  tests including six selector tests, actionlint 1.7.12, scoped formatting
  and lint, and offline inventory verification passed. The CLI used real
  Git history for the plan-only push and PR, and chose full checks for
  unavailable history and both manual and weekly events.
- Local simulations checked the five selections against the parsed workflow
  steps. Injected failing commands propagated through the Bash frontend
  step and both PowerShell Chromium branches. These checks cannot observe
  the GitHub check lifecycle. The two Dependabot entries outside the change
  (npm and Piper core) retained their original settings.
- The first regression and patch reviews found that Chromium alone missed
  physical file and packaged Blob checks. The corrected selector includes
  native opening, image and restart paths in Foundation, following
  [ADR-0009](../architecture/decisions/ADR-0009-capability-free-local-file-ingress.md),
  [ADR-0010](../architecture/decisions/ADR-0010-bounded-raster-image-decode.md)
  and [ADR-0071](../architecture/decisions/ADR-0071-reader-checkpoint-and-image-lifetime.md).
  Isolated unit tests remain short. Distribution policy changes select full.
- After the correction, all six selector tests and the CLI scenarios passed
  again. Checking the 1,044 tracked and new paths individually kept locks,
  manifests, shared contracts, release inputs and CI policy on the full
  path. The inventory checker rejected synthetic drift with exit code 1.
  All 52 local guide and plan references resolved.

### Local acceptance

The same regression controller found no remaining coverage gaps after
correction. Independent patch review and integrated final review both
returned **APPROVE** for the local scope. The coordinator verified that
the nine reviewed files were stable across review, then updated only this
record. No Git changes were staged. The branch protection state is unchanged.

### Hosted candidate on 2026-12-13

The [Foundation run](https://github.com/mmjosedaniel/voxleaf/actions/runs/49069529231)
and [Release audit](https://github.com/mmjosedaniel/voxleaf/actions/runs/49069531542)
were dispatched manually at `04c79e25b291369e9b488858ac625ff61c58516a`.
The audit passed for Node, Rust, the base service, Piper and optional
Chatterbox. The inventory was current. The audit still reports its four
known coverage gaps for chatterbox-tts, resemble-perth, torch and torchaudio.
The local focused replay passed PSC-03 followed by VUC-01 in one Chromium
worker. The cause of the earlier checkpoint failure remains unknown.

Both workflows passed on attempt one without interruption. This is the
**intermediate milestone 3 reference**, one manual full run per workflow.
Foundation elapsed was 23m09s. Audit elapsed was 1m51s in parallel.
Total job time was 31m28s. Versus the original push these observations
differ by 2m16s elapsed (8.9%) and 6m04s of job time (16.2%). Each sample
has size one, so its median equals that observation. Runner variation,
including faster Rust compilation, and restored uv caches prevent assigning
the entire difference to the patch. There are no hosted measurements for
the four narrower selections.

| Job | Queue | Job time | Selected step times |
| --- | ---: | ---: | --- |
| [Windows](https://github.com/mmjosedaniel/voxleaf/actions/runs/49069529231/job/150939598883) | 4s | 23m04s | check 14m11s, Chromium 6m15s, drivers 51s, WebView2 23s |
| [Ubuntu portable](https://github.com/mmjosedaniel/voxleaf/actions/runs/49069529231/job/150939598664) | 4s | 3m28s | portable checks 3m06s |
| [Ubuntu Rust](https://github.com/mmjosedaniel/voxleaf/actions/runs/49069529231/job/150939598891) | 4s | 3m09s | lint 64s, tests 83s |
| [Windows production graphs](https://github.com/mmjosedaniel/voxleaf/actions/runs/49069531542/job/150939604541) | 4s | 1m47s | graphs 45s, inventory 3s |

Both hosts ran the same 212 shared, 1,146 EPUB and 1,437 desktop Vitest
cases, 18 generated contracts, 34 evidence and 10 tooling tests (six new).
Each host built the two packages once. Windows passed 297 desktop Node,
1,375 Python, 209 and 208 Rust tests (9 and 10 ignored), compiled NSIS,
115 Chromium cases including VUC-01, and packaged WebView2 startup with
the checked binary. Ubuntu passed 178 desktop Node (85 skipped), 1,324
Python (51 skipped) and 167 and 166 Rust tests (one ignored per mode).

### Milestone 4 — Read-only audit at `04c79e2`

The 13 earlier Dependabot Foundation runs have now finished on their first
attempt. Median elapsed time was 29m40s, Windows queue 3m47s, Windows job
28m04s and summed job time 36m15s per run. Foundation alone used 7h46m26s
across those runs. The 11 successful runs had the same elapsed median and
36m40s median job sum. Both failures included Ubuntu VF-0044 in
`apps/desktop/src/App.test.tsx` (reopen after repair). One also failed
Windows Chromium on RCF-19, MPA-02 and two cancelled recovery paths.
These are observations on different dependency changes. They establish
neither the cause of the failures nor the cost of grouped updates.

Replaying the actual path sets through the PR selector gave 13 full routes.
Four changed the service uv lock, four changed Cargo inputs, two changed
Node manifests and locks, and three changed Actions pins. A dev-tool PR
title cannot prove the runtime graph unchanged. Keep full checks, including
the independent inventory failure path. No saving per bot run is assumed.
The available history has no matched pairs for lighter routes.

The following times come from the original Windows run at `a6fa816`.
Case sums are useful for ranking. Concurrent tests, parallel jobs and time
already included in a parent command cannot be added to elapsed time.

| Location and protected behavior | Cost and evidence | Decision and likely elapsed effect |
| --- | --- | --- |
| EPUB `narration-preparation-matrix.test.ts`, VF-0051 | 95.72s for three cases. The 1,364 and 1,365 leaves straddle the structural limit. The quoted later window also crosses a 4,096-character prefix. | Keep all three, cancellation, batches of 1 and 8, next spine and cold deep resume. Measure overlap of independent publications with real cooperative yields, bounded by the 60s case deadline. |
| Same file, R7-05 | 49.55s for 15 cases. Five profile/language combinations rotate three leading quotation forms through the long paragraph. Both families together occupy 145.27s of a 162.35s file in a 163.40s suite. | Keep the unmatched, literal and language controls, batches of 16, 1 and 8 and cold suffix. Concurrent cases could hide yield waits on the critical path. Summed CPU work remains. |
| Chromium `reader-narration-bugfixes.smoke.spec.ts` | Nine slowest cases took 215.5s of 388s with one worker. VF-0048 took 51.9s across natural completions and restart. RCF-16 took 42.8s for direct and worklet completion, viewport retention and checkpoint reopen. Delayed raster loading took 30.6s. | Production paragraph pauses and receipt timing are part of the scenarios. The image must first be encountered after 30 real seconds. Keep the 30.15s wait, full journeys and one worker. No safe reduction demonstrated. |
| Frontend and shared contracts in `package.json` | Six repeated TypeScript builds consumed 0.61s between compiler start and completion, excluding pnpm. Desktop Vitest took 41.17s, shared 1.92s. | Keep contract generation checks and both suites where affected. Avoid only repeated builds. Distinct app recovery failures above rule out treating Chromium as a substitute. Consider the existing short route for isolated test edits. |
| Python service and `services/tts/tests/test_benchmark_{summary_authority,isolation}.py` | pytest took 93.31s, mypy about 7.5s and packaging under 1s. File completion gaps around 8s and 7s include fixture work. | Keep privacy/schema, worker isolation, cancellation, frozen-source and handoff watchdog tests. Linux skips 51 cases. Timings do not identify interchangeable inputs or removable waits. No saving assigned. |
| Native Rust in `apps/desktop/src-tauri` | Windows Clippy took about 102s. Test compilation took about 102s and 13s against 6.30s and 6.25s executing tests. Release compilation took 234s. | Preserve both feature modes on both hosts and the exact release binary for WebView2. Dropping assertions would leave most compilation cost and lose platform and runtime checks. |
| Desktop `scripts/windows-release.node-test.mjs` and `native-webdriver-client.node-test.mjs` | Windows Node tests took about 103s including concurrent compiled NSIS (19.18s) and locked-file recovery (10.65s). WebDriver deadline and user cancellation took 6.54s together. | Keep real OS failures, recovery and DELETE ownership. Measure closing leftover HTTP connections after assertions. The fixture can finish sooner without necessarily shortening the Node suite. |

At `04c79e2` Windows VF-0051 and R7-05 still took 92.37s and 45.88s
of a 153.68s file in a 154.65s suite. On Ubuntu they took 39.89s and
21.99s in 71.55s. The nine slowest Chromium cases summed to 212.9s,
including 51.8s, 42.7s and 30.5s for the same first three. Windows shared,
desktop Vitest, desktop Node and pytest took 1.78s, 34.58s, 98.65s and
83.52s. WebDriver deadline and user cancellation still took 6.54s.
Windows Rust tests compiled in 87s and 11.56s and ran in 6.18s and 6.16s.

Tauri release compilation took 198s. Even perfect overlap with Chromium
could save at most 198s from those two phases. Playwright serves a Vite
build from the same desktop `dist` that Tauri builds and embeds. Concurrent
rebuilds can replace files during a read, and CPU contention can disturb
real playback. A separate job would duplicate Windows setup and package
builds, add queue exposure and consume more job time even if latency fell.
Keep them sequential. No overlap saving is counted.

For planning only, retaining the applicable steps from the manual run
gives the following estimates in minutes and seconds. Use the longest
job for latency and add jobs for resource use. Exclude queues, keep
checkout and selection in every job, approximate frontend work from
portable command timestamps, and for short runs subtract 27.93s of
unquoted Ubuntu cases and use Chromium startup plus three cases. Setup,
parallel work, caching and test variance limit these estimates.

| Selection | Longest job | Job sum | Evidence |
| --- | ---: | ---: | --- |
| Editorial | 0m22s | 1m03s | Estimate |
| Short | 2m19s | 3m49s | Estimate |
| Reader | 7m00s | 10m20s | Estimate |
| Foundation | 23m04s | 30m03s | Estimate |
| Full | 23m04s | 31m28s | Measured at milestone 3 |

Reader exceeds the revised guide because Chromium alone takes over six
minutes. Foundation and full exceed it because the Windows job also
compiles both test modes and the release binary and runs host checks.

### Milestone 5 — Local candidate based on `04c79e2`

The pre-edit regression review checked publication ownership, global
test cleanup, cancellation, HTTP teardown and affected consumers. After
the hosted reference finished, the implementation worker changed only
the two test files and selector with its tests. No production changes,
new workers, skipped assertions, retries or deadline changes.

- The two independent groups in the [EPUB matrix](../../packages/epub/src/integration/narration-preparation-matrix.test.ts)
  now use Vitest's bounded concurrency and per-case `expect`. Each owns
  its publications, closes them in `finally` and yields through the real
  scheduler. Other cases, including global spies, stay sequential. At
  most three dense cases or five quotation cases now overlap, increasing
  simultaneous live fixtures. No peak memory or CPU saving is claimed.
- The [WebDriver test server](../../apps/desktop/scripts/native-webdriver-client.node-test.mjs)
  listens for close, stops accepting connections and closes remaining
  sockets only in teardown. The client must still classify the held body,
  time out or observe cancellation and finish session deletion first.
- The [selector](../../scripts/ci-impact.mjs) now sends isolated speech
  and narration unit-test edits to short. Across all 1,044 tracked paths,
  exactly 28 desktop and nine EPUB unit-test paths moved from foundation
  to short. The changed tests still run on Ubuntu. Production changes and
  mixed changes retain their stronger checks. The 13 recorded Dependabot
  path sets still select full. The milestone 5 patch itself selects full.

Focused Windows checks used Node 24.18.0, pnpm 11.15.1 and Vitest 5.0.5.
One local observation per group on each side, with a reusable earlier
serial VF-0051 result. Times below omit Vitest startup. Serial VF-0051
uses the sum of the three sequential case durations. Concurrent durations
use first start through last completion. Node reports whole-file duration.

| Focused check | Before | After | Observed difference |
| --- | ---: | ---: | ---: |
| EPUB Vitest `-t 'VF-0051 drains'`, 3 passed | 66.83s | 28.64s | 38.19s |
| EPUB Vitest `-t 'R7-05 carries'`, 15 passed | 32.00s | 17.04s | 14.96s |
| `node --test apps/desktop/scripts/native-webdriver-client.node-test.mjs`, 23 passed | 7.58s | 1.62s | 5.96s |

Concurrent case sums increased to 85.25s and 80.92s as each case includes
time waiting for others. The longest cases took 28.64s and 7.67s against
60s and 30s limits. The hosted run with the longest Windows check among
the 13 bots ([job](https://github.com/mmjosedaniel/voxleaf/actions/runs/49066776833/job/150930855458))
had serial VF-0051 and R7-05 sums of 104.83s and 54.57s. Hosted concurrency
and timing margin remain unverified.

No tests were retired. Dynamic `vitest list --no-staticParse --json`
matched all 1,146 EPUB names and multiplicities against the pre-edit list.
Short retained 1,144 and differed only by the same two unquoted VF-0051
cases. All six `node --test scripts/ci-impact.test.mjs` checks passed,
including isolated TS and TSX tests, production and mixed changes. EPUB
type checking and scoped ESLint and Prettier passed.

**Projection only.** Apply the local elapsed ratios (0.429 for VF-0051
and 0.532 for R7-05) to each host's corresponding serial costs from
milestone 3, holding other steps constant. The resulting scenario removes
about 74s from Windows and 33s from Ubuntu portable in full runs. Only
about 10s of the Ubuntu change applies on short, where just one VF-0051
case runs. No WebDriver saving is included because other Node files can
outlast it. These rounded values exclude queues. They are neither hosted
observations nor a forecast of the number of PRs on each route.

| Route | Estimated longest job | Estimated job sum | Revised elapsed guide |
| --- | ---: | ---: | ---: |
| Editorial | ~0m22s | ~1m03s | 1m |
| Short | ~2m08s | ~3m39s | 2–4m |
| Reader | ~7m00s | ~9m47s | 3–5m |
| Foundation | ~21m50s | ~28m16s | 6–10m |
| Full | ~21m50s | ~29m41s | 12–15m |

The most substantial potential reduction is moving eligible test-only
edits from foundation to short. The 37 paths count eligible files. Actual
PR frequency is unknown. Reader still waits for full Chromium. Rust/TTS work that
touches release inputs takes full. Keep all release, inventory, Windows
and WebView2 checks despite the missed guides. A future hosted comparison
requires separate authorization for the local patch and matched runs.

### Local acceptance on 2026-12-13

The same regression controller found no lost coverage after implementation.
The independent change reviewer and integrated final reviewer both returned
**APPROVE** for the local scope. The coordinator confirmed that the six files
remained stable across reviews (`66939DFF…E4C3`) and then updated only this
record, separating the verified milestone 3 dispatch from the open matched
comparison. Evidence checks, 55 local references and whitespace checks
passed. The milestone 5 patch remains unstaged on top of `04c79e2`.
No further commit, push, PR, merge or hosted run was performed.

### Milestones 6–7 — Starting point on 2026-12-13

The maintainer approved the local extension after review of the split.
The coordinator saved the six-file milestone 5 diff at `04c79e2`
(`89730FD6…FC54`) and collected 115 Chromium cases before editing.
The earlier overlap analysis considered concurrent builds in one workspace
or moving only Chromium. Redistributing the TypeScript and Node suites as
well changes the critical path. Separate checkouts prevent writes to the
same Vite output. The regression controller traced both setups, the shared
package outputs, installer regressions and error propagation before edits.

### Milestone 6 — Windows and browser selection

[ADR-0081](../architecture/decisions/ADR-0081-independent-windows-ci-jobs.md)
records the split. Both jobs run on Windows Server 2022. The new
`Windows frontend foundation` job owns browser failure artifacts. Its
Node tests use the pinned NSIS compiler, an offline Cargo build and
the locked Python interpreter. `Windows native foundation` checks the
committed Rust graph, both Rust configurations, evidence and Python.
It runs `build:packages` before Tauri and opens that binary in WebView2.
The frontend job builds both packages during TypeScript checking or
explicitly before standalone Chromium on the short and reader routes.
Ubuntu and Release audit steps are unchanged. Review both Windows results.
No branch protection was changed.

For PRs and pushes the [selector](../../scripts/ci-impact.mjs) now records
`shortChromium` separately. A diff consisting entirely of Rust source under
`src-tauri/src`, the desktop Cargo manifest or lock, Python benchmark modules
or `services/tts/uv.lock` cannot change the current Vite preview or simulated
IPC inputs. Keep three tagged journeys in that case. The 112 others remain
in the full browser run, including mixed changes, uncertain history, manual,
weekly and distribution checks. Revisit this list if the preview starts
using a real backend. Keep the full EPUB suite and both hosts' product
tests for these inputs. The `full` dependency level still includes the
production audits and inventory. The short EPUB filter is unchanged.

On the same 1,044 paths as milestone 5, exactly 11 levels changed.
Seven desktop Vitest files covering the app, restoration, Vite configuration,
settings and package integration now take short. Ubuntu runs the same
desktop suite using jsdom or mocks. Two architecture diagrams and two
portfolio images have documentation-only consumers. Their editorial route
retains evidence checks, which do not inspect image pixels or metadata.
Separately, 133 Rust or benchmark sources and three Cargo or uv inputs
qualify for the browser-only reduction in isolation.

### Milestone 7 — Functional audit and local evidence

The audit traced callers and assertions and retained all cases.

- In the milestone 3 Windows log, 75 cases in
  `reader-narration-bugfixes.smoke.spec.ts` summed to 308.66s. Trusted
  keys, wheel, scrollbar ownership, missing ranges and Stop during
  recovery exercise distinct state transitions. Keep them on reader and
  rendering changes. A single Chromium worker avoids new timing contention.
- Historical benchmark tests still check version-specific admission.
  V13 reuses a V4 fixture and checks old derivation. V14 imports V13 data
  and checks cancellation evidence. Preserve each frozen identity. The
  Vite watch test guards exclusion of locked Tauri build files.
- Both DCR-11 callers use similar PowerShell inputs but have different
  wrapper and failure paths. NSIS, file-lock and process tests still
  need Windows. Portable tests alone cannot exercise those failures.
  Portfolio generation uses two builds for byte equality and a public
  open for navigation. No material gain was established for changing it.
- Ten untracked Markdown privacy tests now reuse a single empty temporary
  repository sequentially, saving nine fixture initializations and baseline
  commits. Each overwrites the entire report, runs the real checker and
  checks location and redaction independently. Staged, corrupt index and
  historical checks still own separate repositories. The 34 tests passed
  before and after in 9.27s and 8.28s respectively (one local observation
  each). No fixture directory remained.

On Windows with the pinned Node and pnpm, `node --test scripts/ci-impact.test.mjs`
passed all eight tests. The new collection guard checks for exactly one
active case per short tag. Playwright discovery before and after matched
all 115 file, title and expected-status entries. Only three tags were added.
The actual `playwright test --grep "@ci-short-"` passed all three (10.1s
including startup). Desktop type checking, scoped Prettier and ESLint and
actionlint 1.7.12 passed. Existing milestone 5 evidence remains applicable
to the unchanged EPUB and WebDriver files.

The coordinator compared the parsed workflows against `04c79e2`. Eleven
route scenarios preserved the selected commands. A complete run covers
all 15 focused commands in `pnpm check`, plus the independent native
workspace build. Injected exit code 37 stopped each of the four new
PowerShell command blocks and both Chromium branches at the first failure.
The CLI checked real PR and push history, unavailable history and manual
and scheduled events. Local checks cannot observe GitHub scheduling.

### Projected performance after the split

Use a job's command start timestamps to partition the original Windows
duration. Count setup on both jobs, Cargo graph resolution only on native,
NSIS only on frontend, and one extra workspace package build for native.
Add the milestone 5 EPUB ratios on frontend and Ubuntu portable only.
For the browser exception, retain startup and the three case durations.
Take the slower job for elapsed time and sum all jobs for resource use.
Exclude queue time and billing multipliers. The model holds setup speed
constant and omits small changes such as the new collection guard and
privacy fixture saving. These projections predate the final hosted runs.

| Inputs | Measured Windows before split | Split alone | Split with local optimizations |
| --- | ---: | ---: | ---: |
| Milestone 3 manual full run (n=1) | 23m04s | ~12m47s | ~11m33s |
| Successful historical Dependabot PRs (n=11), median | 28m04s | ~14m49s | ~14m18s |

For the manual reference, native projects to 11m07s and frontend to
11m33s. The split adds about 50s of job time over milestone 5, for about
30m31s summed across five jobs versus 37m32s in the original push. The
extra light Windows checkout adds roughly 19s of job time on editorial,
short and reader runs without changing their modeled longest job.
Reader remains around 7m because full Chromium takes over six minutes.
Isolated Rust changes still wait about 11m for native, above the 6–10m
guide. These projections assume both Windows runners are available.

All 13 historical dependency path sets still select both security gates.
Four Cargo and four service lock PRs qualify for short Chromium. Two Node
and three Actions PRs retain the full browser suite. Of the 11 successful
PRs, seven qualify. In that sample, modeled Windows job time sums to about
251 minutes versus 299 observed, including a median of 60s extra setup
per split. Four modeled critical paths still exceed 15m. Exclude the two
failed runs from timing comparisons. None of these estimates establishes
new hosted reliability or the cost of actual grouped PRs.

### Local acceptance through milestone 7 on 2026-12-13

The original regression controller found no lost coverage after the split.
The independent patch reviewer and integrated final reviewer returned
**APPROVE** for the local scope. The coordinator checked the same 14 files
before and after review (`4A41D749…704B`), then updated only this record.
All 206 local documentation references, evidence and whitespace checks
passed. At local acceptance the checkout was still on `04c79e2` with the
later work unstaged.

### Hosted validation of milestones 4–7 on 2026-12-13

After authorization, the coordinator verified all 14 staged files against
the accepted patch, ran the evidence and whitespace checks and confirmed
that the pushed branch pointed to `abef7a6f39b7cafe0813763529a1b27fd433dd8e`.
[Foundation](https://github.com/mmjosedaniel/voxleaf/actions/runs/49114117920)
and [Release audit](https://github.com/mmjosedaniel/voxleaf/actions/runs/49114121638)
were manually dispatched on that commit. All five jobs selected full and
passed on attempt one. No retry or cancellation occurred. Foundation ran
from 13:15:02 to 13:27:55 UTC. The audit ran concurrently for 2m08s.

| Job | Queue | Job time | Selected step times |
| --- | ---: | ---: | --- |
| [Windows frontend](https://github.com/mmjosedaniel/voxleaf/actions/runs/49114117920/job/151080395025) | 5s | 12m47s | TypeScript and tooling 5m04s, browser install 13s, Chromium 6m28s |
| [Windows native](https://github.com/mmjosedaniel/voxleaf/actions/runs/49114117920/job/151080395304) | 4s | 12m41s | Rust and Python 5m47s, build 4m04s, drivers 61s, WebView2 25s |
| [Ubuntu portable](https://github.com/mmjosedaniel/voxleaf/actions/runs/49114117920/job/151080395208) | 4s | 5m36s | portable checks 5m10s |
| [Ubuntu Rust](https://github.com/mmjosedaniel/voxleaf/actions/runs/49114117920/job/151080395297) | 4s | 3m31s | lint 72s, tests 95s |
| [Windows production graphs](https://github.com/mmjosedaniel/voxleaf/actions/runs/49114121638/job/151080409440) | 5s | 2m03s | graphs 59s, inventory 3s |

| Reference | Foundation elapsed with queue | Longest job | Sum across both workflows |
| --- | ---: | ---: | ---: |
| Original push `a6fa816` | 25m25s | 25m22s | 37m32s |
| Manual milestone 3 `04c79e2` | 23m09s | 23m04s | 31m28s |
| Manual milestones 4–7 `abef7a6` | 12m53s | 12m47s | 36m38s |

Each row has one full run per workflow, so its median is that observation.
The two Windows jobs overlapped for 12m40s. The longest job met the
12–15 minute guide. Elapsed time fell by 12m32s (49.3%) versus the push
and by 10m16s (44.3%) versus the matching manual event. Summed job time
fell by only 54s (2.4%) versus the push and **rose by 5m10s (16.4%)**
versus milestone 3. The latter difference consists of 144s on Windows
Foundation, 128s on Ubuntu portable, 22s on Ubuntu Rust and 16s on audit.
Job time excludes queues, billing multipliers and rounding.

The longest job exceeded the projection by 1m14s and the sum by 6m07s.
The uv caches were restored. The two independent Windows setups cost
time, and unchanged work varied considerably. For example, Ubuntu pytest
took 69.20s versus 34.92s at milestone 3 and 69.34s on the original push.
The samples cannot isolate the effect of the split on resource use.
No grouped Dependabot PR or narrower selection was timed on this SHA.

Both hosts passed 18 generated contracts, 212 shared, 1,146 EPUB and
1,437 desktop Vitest cases, 34 evidence and 12 tooling tests. The latter
include two additional selector and collection checks. Desktop Node,
Python and both Rust modes matched the milestone 3 pass, skip and ignore
counts on each host. Windows passed compiled NSIS, all 115 Chromium cases
with one worker and WebView2 startup on the freshly built executable,
including local image decoding and restart recovery. No case was removed.
All five production graphs passed and the independent inventory was current.
The same four optional Chatterbox gaps remain. Rust reported nine
informational advisories, five reachable on Windows.

### Timing margin and local follow-up

| Hosted measurement on `abef7a6` | Windows | Ubuntu |
| --- | ---: | ---: |
| EPUB suite elapsed | 96.30s | 111.86s |
| Matrix file elapsed, 162 cases | 95.23s | 110.63s |
| Longest of three concurrent VF-0051 cases, 60s limit | 49.568s | 59.677s |
| Longest of 15 R7-05 cases, 30s limit | 13.003s | 16.495s |

The three Ubuntu VF-0051 cases took 59.109s, 59.372s and 59.677s.
Their sum of 178.158s includes overlapping waits. The narrowest margin
was 323ms. All passed, but small scheduling delays could exhaust it.
After the pre-edit regression review the worker restored only VF-0051
to the serial registration from `04c79e2` on both platforms. This avoids
a platform exception and keeps the real scheduler, 60s deadline, all
inputs, cancellation, ordered traversal, cold resume and cleanup. R7-05
retains concurrency with more than 13s of margin on both hosts. The short
route already ran just one VF-0051 case.

On local Windows with Node 24.18.0, pnpm 11.15.1 and Vitest 5.0.5,
`vitest run src/integration/narration-preparation-matrix.test.ts -t 'VF-0051 drains' --reporter=verbose --logHeapUsage`
passed all three targeted cases in 89.06s including startup. Durations
were 29.582s, 29.483s and 29.625s. Vitest reported 84, 85 and 87 MB of
heap at the end of each case. Hosted logs did not report peak memory.
No CPU or peak memory saving is established.

Dynamic collection matched the preserved 1,146 full and 1,144 short
names and multiplicities, including 15 R7-05 cases in each. The saved
UTF-8 text represented two lone surrogates as replacement characters.
The comparison restored the two original test names from the unchanged
archive path and OCF fixtures. EPUB test types, scoped ESLint and Prettier
passed. The same regression controller confirmed the serial block matches
`04c79e2` and R7-05 is unchanged from `abef7a6`.

**Estimate only.** Substituting the milestone 3 Windows serial sum
(92.37s) for the longest concurrent case (49.57s) would add about 43s to
the critical path if everything else stayed constant, or about 13m36s
including the observed queue. This assumes the three concurrent cases
started together. The 12m53s result belongs only to `abef7a6`. The
estimate predates the Foundation measurement below.

### Acceptance of the local follow-up on 2026-12-13

Independent patch and integrated final reviews both returned **APPROVE**
for the local scope. The coordinator verified the reviewed matrix
(`77964e2`) and plan (`2a164cb`) before and after review, then updated
only this record. Evidence, whitespace and all 20 local plan references
passed. After local acceptance the maintainer authorized one commit and
push of the matrix correction and this plan, followed by one manual
Foundation run. Compare the four Foundation jobs separately from the
earlier totals that also include the release audit.

### Hosted VF-0051 follow-up on 2026-12-13

[Foundation](https://github.com/mmjosedaniel/voxleaf/actions/runs/49117424777)
passed on `c2a6477c61b39d20a88111edd7443dada5ffded9` on the first manual
attempt. All four jobs selected full. Elapsed time was **15m57s** from
13:47:46 to 14:03:43 UTC. The longest job exceeded the 15-minute guide
by 53s excluding its 4s queue. Release audit was outside this dispatch.

| Foundation job | Queue | Job time | Change from `abef7a6` |
| --- | ---: | ---: | ---: |
| [Windows native](https://github.com/mmjosedaniel/voxleaf/actions/runs/49117424777/job/151090798989) | 4s | 15m53s | +3m12s |
| [Windows frontend](https://github.com/mmjosedaniel/voxleaf/actions/runs/49117424777/job/151090798645) | 4s | 14m14s | +1m27s |
| [Ubuntu portable](https://github.com/mmjosedaniel/voxleaf/actions/runs/49117424777/job/151090799075) | 3s | 4m32s | −1m04s |
| [Ubuntu Rust](https://github.com/mmjosedaniel/voxleaf/actions/runs/49117424777/job/151090798950) | 4s | 3m50s | +19s |

Foundation finished 9m28s earlier than the original push (37.2%) and
3m04s later than `abef7a6`. The four jobs summed to 38m29s versus 34m35s
on `abef7a6` (+11.3%). Each revision has a single observation. The
13m36s estimate assumed other work would stay constant. Windows native
finished last and does not run the EPUB tests. Its Rust and Python checks
took 7m05s (+78s) and its build took 5m16s (+72s). WebView2 passed on the
new executable. Chromium passed all 115 cases on Windows frontend.

Both hosts passed all 1,146 EPUB cases. The longest serial VF-0051 case
took 20.905s on Ubuntu and 34.262s on Windows, leaving 39.095s and
25.738s respectively under the unchanged 60s limit. The three cases
summed to 51.102s and 98.107s respectively. The concurrent R7-05 group
retained all 15 cases, with maxima of 11.816s and 15.826s against 30s.
The logs contained no peak memory measurement.
