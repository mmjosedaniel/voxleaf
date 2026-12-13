# ExecPlan — Faster VoxLeaf CI with essential regression coverage

**Status — Local work accepted. Hosted validation pending (9 of 10 items complete).**
Implementation and focused local checks were authorized on
`codex/ci-optimization`, initially clean at `066450c9a3dd7de8dc487640e973f4e07c67eef4`.
Hosted execution and Git mutations remain outside the authorized scope.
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
- [ ] Once authorized, verify the final candidate with full Windows, Ubuntu,
  Chromium and release checks. Compare cases and outcomes, then compare
  like-for-like runs by change type and runner. Report sample sizes, median
  elapsed time, runner minutes, queue time and failures.

**Exit** — Demonstrate lower cost or latency for routine changes without
lost regression coverage. If a route misses a required check, restore full
execution for it before further optimization.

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

### Pending

No candidate runs have been requested. After authorization, run both
workflows on the same candidate SHA. Verify all four check conclusions,
including failure propagation and inventory diagnostics. Collect comparable
editorial, short, reader, native and full samples before judging targets.
There are no post-change hosted samples. Reduced compiler invocations and
smaller selected suites establish less work. They do not quantify elapsed
or billed time savings. Recheck the local VUC-01 discrepancy separately.
