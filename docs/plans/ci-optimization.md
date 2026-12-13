# ExecPlan — Faster VoxLeaf CI with essential regression coverage

**Status — Proposed, awaiting execution.** Prepared 2026-12-12 on `main` at
`a6fa816b3e0095902c6d2dd19f266ef719ac16bb`. No milestone has started.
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

- [ ] Recheck HEAD, working changes, required checks and recent completed
  runs in this repository. Record event, SHA, queue time, slowest job,
  step durations, total runner minutes and retries. Separate bot traffic
  from per-run cost. Reuse existing logs.
- [ ] In [Foundation](../../.github/workflows/foundation-checks.yml) and
  [Release audit](../../.github/workflows/release-audit.yml), prevent duplicate
  `agent/**` push and PR runs. Check whether pre-PR pushes have consumers
  before removing that trigger. Preserve PRs targeting `main`, pushes to
  `main`, manual runs and cancellation of superseded work.
- [ ] In [Dependabot](../../.github/dependabot.yml), group compatible minor
  and patch version updates for Cargo, Python development tools and Actions.
  Start with a limit of two open version PRs per affected entry. Keep security updates,
  major upgrades, npm grouping and Piper core constraints separate.
- [ ] Trace [package scripts](../../package.json), workspace pretests and the
  [Playwright server](../../apps/desktop/playwright.config.ts). Reuse shared and
  EPUB builds within a job only while inputs match. Preserve `generate:check`,
  clean-checkout commands and the existing WebView2 executable reuse.

**Exit** — Compare commands and collected cases with the baseline. Account
for every removed invocation and show where its assertions still run.

## Milestone 2 — Select checks by impact

- [ ] Use one small selection policy across both workflows. Compare the PR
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

- [ ] Keep one representative VF-0051 case in the short EPUB suite. Retain
  all three [dense list cases](../../packages/epub/src/integration/narration-preparation-matrix.test.ts)
  in the full matrix. Keep [VF-0048, RCF-16 and the real lazy-image deadline](../../apps/desktop/tests/browser/reader-narration-bugfixes.smoke.spec.ts)
  in affected and full Chromium runs. Consider
  two workers only if measurements show stable isolation and a gain.
  Delete a test only after identifying equivalent assertions, inputs,
  platform and failure detection in a retained test. Otherwise reschedule it.
- [ ] Run full Foundation and Release audit weekly, on manual dispatch and
  on the exact release candidate before distribution. Preserve the separate
  Chatterbox candidate workflow, pinned tools, read-only permissions and
  failure diagnostics. Keep `check`, `check:portable` and `test:browser` complete.

**Exit** — Every baseline suite has an owner and trigger. Mandatory failures
block acceptance. A skipped suite has an explicit reason.

## Milestone 3 — Verify coverage and savings

- [ ] Exercise the selector with a compact table covering editorial versus
  bundled docs, mixed changes, a renamed or deleted file, locks, a bot PR,
  an unknown path, a missing base and a broken selector. Confirm a failing
  selected check cannot appear successful or leave required checks pending.
- [ ] Use focused local checks and reuse matching hosted results. Verify
  the final candidate with full Windows, Ubuntu, Chromium and release checks
  once hosted execution is authorized. Compare collected cases and outcomes.
  Keep hosted verification pending if that evidence is unavailable.
- [ ] Compare like-for-like runs by change type and runner. Report sample
  sizes, median elapsed time, runner minutes, queue time and failures.
  Request independent patch review for changed coverage. Update the
  [testing guide](../development/testing.md) with actual selection
  rules and how to request a full run.

**Exit** — Demonstrate lower cost or latency for routine changes without
lost regression coverage. If a route misses a required check, restore full
execution for it before further optimization.

## Handoff

Next action after authorization is milestone 1. Record decisions, observed
results, outstanding gaps and review verdicts here as work progresses.
No implementation, test run or Git operation is authorized by this document.
