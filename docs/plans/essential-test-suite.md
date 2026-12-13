# ExecPlan — Keep only essential VoxLeaf tests

**Status — Planned. Implementation and test runs have not started.**
Branch `codex/essential-test-suite` starts at
`1f59d6dd2f7fe6b1c15e8952f9fea1af8b6e230c` on `main`. Begin only when the
maintainer requests execution.

## Outcome

Remove as many tests as possible while retaining the smallest defensible
set that detects material failures in the supported product and its delivery.
Reopen the entire inventory, including the 4,692 cases provisionally marked
for retention. The seven known duplicates are the first candidates. Neither
seven nor the initial estimate of 23 removable runtime registrations is a cap.
There is no deletion quota. Prefer the cheapest reliable check that fails
for the relevant defect and runs wherever that protection is needed.

Report actual removals separately from type checks, helper reuse, changed
scheduling and build savings. A loop hiding multiple scenarios, a skipped
test or a narrower PR filter earns no credit for deleting cases.

## Starting evidence

The [previous plan](ci-optimization.md) changed selection and parallelism
and removed zero tests. The 2026-12-13 static audit found 2,644 declarations
in 222 files. The following figures count distinct registered cases after
parameter expansion, once across jobs, operating systems and feature modes.
The VL identifiers below refer to that audit. All decisions can be recovered
from the paths, inputs and behaviors here without a private report.

| Family | Cases | Coverage to account for |
| --- | ---: | --- |
| Desktop Vitest | 1,437 | Reader, settings, lifecycle, presentation, playback and recovery |
| EPUB Vitest | 1,146 | Safe ingestion, semantic locations and narration preparation |
| Shared Vitest | 212 | Public contracts, validators and test doubles |
| Python | 1,375 | Service, adapters, packages and 762 cases in benchmark test files |
| Node | 343 | 297 desktop, 34 evidence and 12 tooling cases, including named subtests |
| Rust | 226 | 222 names registered across the two hosts and modes plus four local v8 cases |
| Chromium | 115 | Real browser interactions with simulated IPC |
| Playwright measurements | 7 | Separate Windows benchmark configuration |
| **Total** | **4,861** | Includes conditional and manual cases |

Windows registered 297 desktop Node cases versus 263 on Ubuntu, with 85
skipped there. Ubuntu skipped 51 Python cases. Ten Rust names appeared as
ignored, including three subprocess fixtures invoked by other tests.
Reconcile these differences before calling anything dead. Review standalone
commands, native WebView2 journeys and distribution checks separately.

| Hosted comparison | Foundation elapsed | Context |
| --- | ---: | --- |
| [Initial push](https://github.com/mmjosedaniel/voxleaf/actions/runs/49066706700) | 25m25s | 37m32s of job time including release audit |
| [Parallel candidate](https://github.com/mmjosedaniel/voxleaf/actions/runs/49114117920) | 12m53s | A 60s VF-0051 deadline had only 323ms left |
| [Serial correction](https://github.com/mmjosedaniel/voxleaf/actions/runs/49117424777) | 15m57s | Native Windows finished last |
| [PR 14](https://github.com/mmjosedaniel/voxleaf/actions/runs/49119374182) | 14m41s | Windows frontend finished last |
| [Merged main](https://github.com/mmjosedaniel/voxleaf/actions/runs/49119525111) | 14m24s | 36m17s of Foundation jobs, 37m56s with [release audit](https://github.com/mmjosedaniel/voxleaf/actions/runs/49119525149) |

These are individual observations. The last push reduced elapsed time by
43.3% against the initial push while summed job time rose by 24s. The full
normalizer file took 1.47s on Windows. Its five duplicated rows have no
individual timing in that log.

## Execution boundaries

Follow [AGENTS.md](../../AGENTS.md), [review](../development/agentic-change-review.md)
and [Git permissions](../development/git-workflow.md). The coordinator owns
scope, documentation, verification and acceptance. Use one writer per checkout
and at most four supporting threads. Before cutting coverage, obtain an
independent plan review from `change_reviewer` and a baseline from
`regression_controller`. Reuse that controller on the stable patch. Assign
test and CI edits to `code_worker` in bounded batches. Use fresh independent
reviewers for patch and integrated acceptance.

Limit changes to tests, their fixtures and helpers, type-check inclusion,
CI commands, workflows, selectors and affected guidance. Preserve product
behavior, public APIs, release gates, pins and [frozen source and benchmark
identities](../architecture/decisions/ADR-0080-standalone-source-provenance.md).
Respect the [independent Windows jobs](../architecture/decisions/ADR-0081-independent-windows-ci-jobs.md).
Use synthetic inputs. Avoid private paths, books, audio and credentials in
evidence. No model downloads, live GPU measurements, distribution, branch
protection changes, hosted operations or Git mutations without separate
authority. If a real product defect surfaces, keep its reproducer, report it
and proceed with independent cleanup.

## Progress

- [ ] 1. Establish the baseline and identify indispensable behaviors.
- [ ] 2. Retire the first seven duplicates and resolve the type and policy cases.
- [ ] 3. Minimize every remaining family and remove unused support code.
- [ ] 4. Repair weak checks and investigate the four browser failures.
- [ ] 5. Narrow expensive CI work and reduce avoidable native build cost.
- [ ] 6. Reconcile coverage, verify the patch and record independent reviews.

Update these items during execution. Distinguish completed work from blocked
checks and unmeasured hosted impact.

## 1. Establish what must survive

Confirm branch, status, current revision, diff and applicable guidance.
Compare the actual checkout to the audit base. Reuse matching collection
results and job logs. Refresh changed or ambiguous suites with focused
collection, such as dynamic Vitest listing, pytest collection, Playwright
listing and Cargo listing in the affected modes. Inspect generated cases,
shared setup, nested Node tests, conditional registration and direct
invocations from scripts. Reconcile drift instead of forcing old totals.

For each family map the supported trigger, observable result, failure it
detects, relevant boundary, next action and cheapest surviving check.
Group cases with identical justification and list exceptional inputs.
Use a compact working record under ignored `tmp/evidence/` if needed.
Prioritize duplicate assertions over the same result, repeated matrices,
tests of hand-built constants, obsolete experiments and overlapping layers.

Preserve EPUB rejection and resource limits, locators and accessibility,
audible progress, passive scrolling, Stop, cancellation, stale sessions,
seeking, replacement and recovery. Keep Quick and Prepared thresholds,
the complete-tail rule, bounded audio, privacy, typed IPC, process ownership,
package integrity and rollback. Include successful use after failure.
Keep distinct platform, feature or browser behavior wherever a cheaper
test cannot observe it.

## 2. Start with concrete removals

Check equivalent setup, parameters, assertions and selection before each
cut. For an overlapping group, use an existing failure or a focused,
reversible fault in disposable inputs to show the retained check catches
the failure. Never leave a fault in production or edit frozen inputs.
Verify the normal case after restoring the input.

| Remove | Retained protection |
| --- | --- |
| VL-1929, 1932, 1935 in SFA-02 at `packages/epub/src/narration/narration-normalizer.test.ts` | F4-01 in the same file covers `ø8`, `8字` and plain `8`, including English output, source mapping, code and foreign text. Keep the other four SFA-02 rows. |
| VL-1938, 1941 in MAF-08 in that file | F4-01 also covers `8\u0301` and plain `8`. Keep the other four MAF-08 rows and preserve both regression references. |
| VL-4003, `test_v7_has_no_result_bearing_file_before_authority_commit` in [v7](../../services/tts/tests/test_benchmark_v7_authority.py) | VL-4010, `test_v8_supersedes_resultless_v7_before_any_result` in [v8](../../services/tts/tests/test_benchmark_v8_authority.py), checks the same empty `*result-v7*.json` set and the supersession field. Ensure v7 validation still reaches it. |
| VL-4648, `optional_download_gate_accepts_every_exact_numeric_threshold` in [host profile detection](../../apps/desktop/src-tauri/src/host_profile_detection/tests.rs) | The first assertion of VL-4653, `optional_download_gate_requires_the_closed_platform_cuda_and_bfloat16_facts`, checks the same threshold snapshot. Keep that positive control and numeric, platform, CUDA and bfloat16 negatives in all applicable modes. |

Move the nine purely compile-time registrations to type checking. Preserve
readonly, nominal identity, negative type examples, public signatures and
exact unions in `document/document-model.test.ts`, `index.test.ts` and the
six narration files for boundary scanning, normalization, prepared segments,
packing, source projection and source tokens under `packages/epub/src`.
Keep the runtime export check. For the other four document-model cases,
remove self-checks on objects constructed and frozen by the test. Verify
the relevant shape, immutability, navigation and absence of private fields
on actual parser results in [public opening](../../packages/epub/src/public/open-epub-publication.test.ts)
and [resource access](../../packages/epub/src/resource/opened-publication.test.ts).
Reuse existing assertions where adequate.

The EPUB test project currently includes `src/**/*.test.ts`. Ensure moved
checks are compiled, excluded from production output and absent from Vitest
collection. Avoid empty test files. Confirm an incompatible type fails
the actual type-check command and restore it before acceptance.

In `apps/desktop/src`, review the `boundaries`-only cases in
`reader/reader-experience-authority.test.ts`, `tts/hardware-profile-authority.test.ts`
and `tts/reader-settings-playback-authority.test.ts`. Remove expired milestone
flags with no live obligation. If a frozen contract remains, check its keys
as well as values because an empty object passes `every`. In the v2 and v3
playback authority tests separate old `currentRuntime` claims from actual
speed selection in `ProductNarrationControls.test.tsx`. Keep meaningful
mutation and machine-limit checks.

## 3. Minimize the rest of the suite

Reassess all families in the inventory. For each retained group identify
a specific failure or necessary environment that would otherwise escape.
Compare positive, negative, boundary and recovery paths across unit,
integration and end-to-end layers. Eliminate repeated setup-only assertions,
redundant interior values and equivalent cases. Favor one representative
per equivalent class and keep both sides of actual decision boundaries.
Remove a historical test only when its obligation has ended or is checked
elsewhere. Check references in scripts, imports, commands, workflows,
fixtures and release evidence before removing helpers or files.

Review the 114 cases with repeated code. Start with separate coverage for
each distinct input and version. Merge setup or assertions where simpler.
Retire individual variants only with independent equivalence evidence.

- In `narration-normalizer.test.ts` compare the 5 and 16 language-tag
  rows and the 12 and 36 punctuation and lexical corpus rows. Preserve
  original-language checks, mapping and the identities of failing inputs.
- Compare the 9 relationship and 6 spine cases in
  `packages/epub/src/package/package-document.test.ts`. Keep distinct OPF
  failure codes and paths.
- Compare the three screen modules for corrective v9 and Chatterbox v10
  and v11 under `services/tts/tests`, plus the security, v6 and v7 authority
  modules. The 30 controls call version-specific implementations.
  Check the 762 Python benchmark cases for retired or redundant coverage,
  including fixtures that no longer exercise a real decision.
- Review remaining desktop, shared, browser, Node, Python, Rust and manual
  checks. Trace the cleanup, stdin and assignment-failure child fixtures
  before considering any ignored Rust case. Inspect operator-only controls
  separately from the regular CI set.

After each batch, identify removed behaviors, retained evidence, any reason
for keeping uncertain cases and orphan cleanup. If a surviving test cannot
distinguish a relevant failure, retain the original until coverage is proven.

## 4. Improve signal without expanding the suite unnecessarily

Prefer replacing weak assertions within an existing essential case.

- VL-0700 in `HardwareCompatibilityControls.test.tsx` inspects CSS strings.
  Verify the effective accessible behavior in an existing browser journey
  where possible. Drop incidental file-order checks without a contract.
- VL-4598 in `test_service_handoff_authority.py` validates every matching
  result but accepts an empty set. Verify the expected evidence policy and
  ensure missing required evidence fails.
- VL-4664 in native host detection searches source text. Protect the actual
  allowed probe surface, including indirect access, without making spelling
  or file layout the only evidence.

Keep VL-1465, 1466, 1523 and 1524 in
`apps/desktop/tests/browser/reader-narration-bugfixes.smoke.spec.ts`.
RCF-19, MPA-02 and both cancelled-recovery movement variants passed on main
but failed in the [first run](https://github.com/mmjosedaniel/voxleaf/actions/runs/49067226162)
and a [later run](https://github.com/mmjosedaniel/voxleaf/actions/runs/49120149327)
on the same dependency branch. Check whether injected
`ErrorEvent("error")` reaches `onprocessorerror` before judging recovery.
Use the recorded failures and a focused comparison if the relevant versions
are available. Fix a proven harness issue only. Preserve the recovery action
and next playback or manual position. No retries or relaxed deadlines to
conceal failures. Record unavailable comparisons as unresolved.

## 5. Reduce remaining CI cost

Recalculate after deletion. Keep full local commands reproducible. Inspect
[selection](../../scripts/ci-impact.mjs), its [tests](../../scripts/ci-impact.test.mjs),
[Foundation](../../.github/workflows/foundation-checks.yml) and the separate
[release workflow](../../.github/workflows/release-audit.yml).

- The two unquoted VF-0051 variants at 1,364 and 1,365 leaves cost 72.24s
  combined on Windows main. Short EPUB already omits them. Consider the same
  exclusion for isolated presentation PRs proven independent of preparation.
  Retain the quoted later window. Keep all three serial for parser, limits,
  preparation, traversal, matrix and related dependency changes. Preserve
  the distinct R7-05 quotation, batch and cold-resume paths.
- The 30.6s delayed image, 52.1s VF-0048 restart and 43.6s RCF-16 heard
  checkpoint protect different journeys. Preserve the real delay. Select
  them whenever their resources, navigation, playback, position, geometry
  or browser dependencies may change. Use stable identities for any proven
  exclusion. Preserve NCX, Stop and reopen, Pause and Resume once each
  on the short route. Do not expand existing short routes inadvertently.
- Exercise the selector with representative inclusions and exclusions,
  changed tests, deleted and renamed files, mixed changes, bots, uncertain
  history and workflow edits. Combine all affected paths. Fall back to full
  on ambiguity, surface selector errors and compare collected identities
  and multiplicities. Keep full manual, scheduled and release validation,
  privacy checks, platform-specific coverage and independent graph and
  inventory failures. Do not suppress the four dependency failures.
- On Windows main, Rust test builds took 106s and 12.94s versus 10.98s and
  6.24s of execution. Desktop and Python builds took 238s. Check redundant
  compilation, locked tool setup and safe same-job reuse. Implement only
  supported savings with correct invalidation and cold-start behavior.
  Preserve both Rust modes, separate checkouts, pinned tools, compiled NSIS
  and WebView2 on the freshly built executable. Never reuse untrusted
  build outputs or weaken distribution validation.

The five cases sum to 198.54s on one Windows frontend job. The two Windows
jobs started together and differed by 95s. Even removing all five from
that run could save at most 95s of elapsed time with other work unchanged.
On the native-limited correction it would have saved zero elapsed seconds.

## 6. Acceptance and handoff

- Reconcile per-family before and after cases, distinct declarations,
  removals, replacements, new checks, type-only moves, parameter changes,
  skipped or ignored cases and manual-only controls. Account for every
  missing identity and changed selection. Explain remaining essential
  groups, unresolved candidates and any scope that could not be checked.
- Run only [essential checks](../development/testing.md) for changed risks.
  Reuse matching evidence. Verify affected collections, changed cases,
  surviving controls and their relevant failure and next action. Check
  types and production boundaries, selector behavior and workflow syntax
  where changed. Require appropriate Windows evidence for host-specific
  claims. Avoid repeated full runs for unrelated edits.
- Update testing guidance and affected commands. Keep a compact
  [evidence record](../development/evidence-retention.md). Review the stable
  diff with the original regression controller, a fresh `change_reviewer`
  and then a fresh `final_reviewer`. Resolve actionable findings and repeat
  affected checks. Record the tested base, changes, verdicts and limits.
- Report elapsed and summed job time separately by route, including queues,
  setup, compilation and tests. If hosted comparison is later authorized,
  compare like events and cache states, use existing comparable samples and
  report sample size and medians where possible. Label projections and
  pending hosted validation explicitly. End with the local patch and a
  concise summary unless additional Git actions are expressly requested.
