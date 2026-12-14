# ExecPlan — Keep only essential VoxLeaf tests

**Completed.** [PR #18](https://github.com/mmjosedaniel/voxleaf/pull/18)
merged all five accepted reductions into `main` as `88508e8` on 2026-12-13.

Branch `codex/essential-test-suite` started at
`1f59d6dd2f7fe6b1c15e8952f9fea1af8b6e230c` on `main`. The clean execution
base was `f61a0be54c3b6e9f223e64a6a1149f664ba1d35a`. Only this plan differed
from the audit base at the start of execution.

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

Follow [AGENTS.md](../../../AGENTS.md), [review](../../development/agentic-change-review.md)
and [Git permissions](../../development/git-workflow.md). The coordinator owns
scope, documentation, verification and acceptance. Use one writer per checkout
and at most four supporting threads. Before cutting coverage, obtain an
independent plan review from `change_reviewer` and a baseline from
`regression_controller`. Reuse that controller on the stable patch. Assign
test and CI edits to `code_worker` in bounded batches. Use fresh independent
reviewers for patch and integrated acceptance.

The first pass covers tests, their fixtures and helpers, type-check inclusion,
CI commands, workflows, selectors and affected guidance. The second request
also covers obsolete experimental tooling with no supported consumer. Preserve product
behavior, public APIs, release gates, pins and [frozen source and benchmark
identities](../../architecture/decisions/ADR-0080-standalone-source-provenance.md).
Respect the [independent Windows jobs](../../architecture/decisions/ADR-0081-independent-windows-ci-jobs.md).
Use synthetic inputs. Avoid private paths, books, audio and credentials in
evidence. No model downloads, live GPU measurements, distribution, branch
protection changes, hosted operations or Git mutations without separate
authority. If a real product defect surfaces, keep its reproducer, report it
and proceed with independent cleanup.

## Fifth pass on Vitest

Start from the 206-path fourth-pass tree at the same HEAD. Its SHA-256 is
`eac559217b1cede40cd6e6491d045daa29932a5a0efec51510f7e5c421626c5a`.
Of 4,018 cases, 2,707 belong to 115 Vitest files. Treat the audit's
13–39 candidates as hypotheses. Keep distinct failures even when titles
match. The previous pass records below describe their own inputs.

- [x] Recover the baseline, inspect the three inventories and trace
  consumers of the private shared package's testing entry point.
- [x] The plan reviewer approved. The original controller identified
  independent Reset failures, the first eviction at 65 and long quote
  crossings in both normalizers. After building both packages, 55 desktop,
  57 EPUB and 28 shared checks passed on the original inputs. Capture
  exports and clear shared compiler outputs with the original build graph.
- [x] Keep all hydration outcomes in the hook and representative mounted
  checks for stale work, no writes and usable current reads. Preserve
  rejected preference classes, Reset without an owner, terminal playback
  after late speed changes and the 64-item navigation boundary in both
  modes wherever they differ.
- [x] Keep language, punctuation, projection, profile, quotation state and
  cold resume coverage in EPUB. Preserve VF-0051 and frozen corpora.
  Retire unused scripted sources and sinks only from shared test support
  after checking imports and the testing API decision. Retain fixtures,
  IDs, clock error classes and the production entry point.
- [x] Check retained cases against disposable faults and intact inputs.
  Rebuild affected output, verify types and exports, compare expanded
  identities, selection, cost and line counts, and check evidence hygiene.
  Keep product logic, CI, timeouts, skips and runtime dependencies intact.
- [x] Obtain the same controller's comparison and independent patch and
  integrated reviews before acceptance.

### Fifth-pass results

| Component | Before | After | Removed | Remaining protection |
| --- | ---: | ---: | ---: | --- |
| Desktop Vitest | 1,399 | 1,385 | 14 | Preference ownership, Reset, playback completion and navigation |
| EPUB Vitest | 1,104 | 1,092 | 12 | Bilingual boundaries, source mapping, quotes and cold resume |
| Shared Vitest | 204 | 191 | 13 | Package boundary, contracts, fixtures and deterministic clock |
| **Vitest** | **2,707** | **2,668** | **39** | **1.44% removed** |
| All other runners | 1,311 | 1,311 | 0 | Unchanged since the fourth pass |
| **Repository** | **4,018** | **3,979** | **39** | **0.97% removed** |

- Desktop retired five mounted permutations. The hook checks six statuses,
  both late outcomes after unmount and both obsolete StrictMode outcomes.
  App still checks ready, unavailable and protected future values, real
  read and write order, a late success after unmount and a stale rejection
  alongside working current reads. Two invalid strings used the same
  closed lists as the retained CSS expression and ordinary string.
  Reset used to fail both repositories together. Five rows became three
  that distinguish success, failed start and failed playback, including
  which failure permits publishing the start preference. Count only two
  removals here. VF-0048 retains rejection and fulfillment at each of three
  endings, with Reset on empty tail, release and the next actual rate.
  Both start modes keep 64 without eviction, 65 with eviction and paused
  next and previous after advancing 70 of 112. Drop 63 in each mode.
- EPUB keeps the two omitted unit temperature inputs through public
  preparation, plus the complementary language and sign pairs in the
  normalizer. VF-0158 still exercises Unicode minus with a bare left value
  in English and two units in Spanish. SAF-12 owns ordinary uppercase
  articles and unsupported seconds. VF-0039 retains figure spaces for
  both, plus all five spaces after the lowercase article. R7-05 went
  from 15 to nine. The long opening quote rotates through straight,
  curly and guillemet forms in both legacy and bilingual normalization.
  Legacy Spanish, Piper and Chatterbox each retain one long rotation,
  all three batch sizes and exact continuation after reopening.
- Shared removed four files for the unused TTS and audio doubles and
  their nine cases. Removing the scripted document source retired two
  more. No in-tree caller used these beyond their own tests and export
  checks. [ADR-0006](../../architecture/decisions/ADR-0006-json-schema-contract-authority.md#test-support-publication)
  allows the private testing subpath to evolve. Seven runtime exports and
  associated types disappeared there. External test consumers are unknown.
  Clock validation still covers negative, NaN and infinite inputs, every
  operation's error, callback validity, overflow, ordering and cleanup.
  Two repeated combinations shared the same millisecond validator.

### Fifth-pass verification

On local Windows with Node 24.18.0, pnpm 11.15.1 and Vitest 5.0.5,
`pnpm.cmd build:packages` rebuilt shared from clean output and built EPUB.
All 49 production exports and the bytes of 99 emitted files outside
shared testing were unchanged. The six remaining test exports resolved
and no retired module remained. Recursive workspace type checks passed,
as did ESLint and Prettier on the 11 surviving edited TypeScript files.

- Compared `vitest list --no-static-parse --includeTaskLocation` with
  the matching earlier inventories by file, title and multiplicity.
  All 42 missing and three replacement titles reconcile to the focused
  runs, including the three revised Reset rows. No transfers or new
  declarations. The existing short EPUB expression selects 1,090 of
  1,092 after the cut, still omitting only the unquoted 1,364 and 1,365
  VF-0051 cases. The quoted case stays selected. These three were listed
  only. No CI, skip, timeout, production or frozen input changed.
- Temporary Vitest transforms exposed collapsed hydration statuses,
  stale effects, arbitrary strings, accepting either Reset success,
  missed rate release, eviction of the next boundary, negative clock
  inputs, broken Celsius ranges, Spanish spacing and quotation carry.
  Discard the cached desktop attempt that applied zero changes. The
  uncached run applied all five. For public EPUB checks the transform
  targeted the compiled entry point. The two cached fault transforms
  were removed and further probes disabled the transform cache.
- Eight retained R7-05 cases caught dropped quotation state. All three
  original Piper rotations tolerated that specific fault. The retained
  Piper case caught replaying two earlier segments on cold resume.
  With intact modules, the same focused `vitest run` selections at two
  workers passed 41 desktop, 45 EPUB and 15 shared cases (101 of 101).
  All six hook statuses passed again after their separate fault probe.
- One local comparison of the selected public EPUB matrix fell from
  17.21s to 9.72s (7.49s, 43.5%). This is the file's elapsed interval,
  excluding setup. Concurrent case durations overlap. Hosted elapsed
  time, summed job time and effects on the critical path remain unmeasured.

The 15 test and helper paths lost 1,235 lines and gained 170 (1,065
fewer). Two test files and two helpers disappeared. Vitest now spans
113 files. The repository has 2,285 declarations in 189 runtime files.
Of the original 4,861 cases, 841 were eliminated (17.30%) and 41 moved
earlier. Cumulative non-Markdown totals are 47,365 deleted and 1,545
added (45,820 fewer). The non-Markdown SHA-256 is
`b6c006fa5a5f8ad2d22bb699da1a27c2fed350eafca8057ba051f830fba081be`.

### Fifth-pass acceptance

One code worker implemented the changes after plan review. The original
regression controller approved the before and after comparison. The
independent patch and integrated reviewers both approved. The coordinator
checked the original results, the 17-path delta, evidence hygiene and
the fingerprints before and after review. The reviewed 218-path SHA-256
was `3cb1b4a7ddc8dd48c61f85f401402eb10f8fffa4f5228e2f22d38ac4422ed050`.
Only this record changed at closeout. The non-Markdown hash still applies.

## Fourth pass on Playwright

Start with 4,026 cases, including 113 Chromium journeys and seven separate
reader measurements. The accepted third-pass tree has 203 changed paths
on the same HEAD. Its full SHA-256 is
`92dd308c0e701016a7c460afd2a405794d319acec219612e93ad301e2e1ac562`.
Keep a recoverable copy. The earlier pass records below are historical.

- [x] Inspect both configurations, selection rules, browser fixtures,
  the corresponding unit and mounted checks and the native harness.
- [x] Review the plan and establish the regression baseline. Time the
  affected Chromium paths on the pinned local installation with one worker.
- [x] Remove redundant PNG decoder and bidirectional layout checks and
  the benchmark's comparison of local constants. Check equivalent coverage
  before retiring either controlled raster case, a Piper language, a
  synthesis failure state or the hidden Contents journey. Keep distinct
  failure paths. Review all seven measurements against the reader budget.
- [x] Reduce the cost of terminal audio fixtures without changing real
  playback, both rates, navigation targets, fresh ownership, exact heard
  and manual positions or subsequent actions. Keep the delayed image
  past the ingestion deadline unless the same integration is proved.
  No product edits, extra skips, new route filters, retries, relaxed
  assertions or longer timeouts.
- [x] Compare the collected identities, affected behavior, local timing
  and source delta. Check the same controller's comparison, independent
  patch review and final acceptance before closing the local record.

The plan reviewer approved the approach and the original controller
identified the pre-edit anchors. All 20 selected journeys reported success
before editing. The 30 focused desktop Vitest controls passed. Preserve
VF-0145 because the lower-level hidden-label check only follows destinations
within one document. Keep the real 30.15 s delayed image. Verify nonzero
viewport movement before manual return in both shortened audio scenes.

### Playwright decisions and local evidence

| Removed | Cases | Surviving failure detection |
| --- | ---: | --- |
| R8-01 standalone PNG decoder | 1 | The oriented EPUB opens real Blob URLs with both PNG byte orders. The raster policy checks all orientations and source tests reject wrong decoded dimensions. |
| VF-0096 small and plain anchor | 2 | The mounted range mapper checks directional wrappers across strong text and offset round trips for both inputs. Chromium checks actual RTL and Auto order and an inert external anchor. |
| Controlled raster observers 1.3 and 2.4 | 2 | The loader checks ninth-item priority at capacity. The mounted component rejects stale and foreign entries, resolves ties and ignores late callbacks. Real RPI-02 checks still cover decode, eviction, responsive geometry, reacquisition and disposal. |
| CFR-08 English and R8-08 unpaused | 2 | The English setting action rejects a needless restart, and the bilingual control exercises English selection. Spanish retains actual label reactivation. Both coordinator failure phases are checked. Paused Chromium still checks dead actions, unavailable recovery, explicit retry and Stop. |
| Local capacity constants | 1 | The scheduler and preflight tests exercise 250 blocks per yield, 10,000 blocks, 80,000 nodes and excess rejection. The six retained measurements enforce separate DOM, raster, combined, production rendering, reflow and lifecycle limits. |

VF-0048 and RCF-16 now share a 12-passage chapter. Even the restart at
anchor 2 spans more than one eight-segment preparation batch. Both require
real scroll displacement before returning to the top. VF-0048 exercises
three completions, two distinct restart targets, fresh generations and
three closed contexts. RCF-16 holds delivery of the last device event
at both 100% and 75%, checks the exact final heard offset, preserves
inspection and reopens at the subsequent manual save.

- On Windows with Node 24.18.0, pnpm 11.15.1 and Playwright 1.64.1,
  `playwright test --grep` passed 20 cases before and ten after. Reuse
  the unchanged NCX, VF-0145 and delayed image checks. The baseline
  preview did not exit automatically under isolation. After all cases
  finished, the coordinator verified its process tree, executable, start
  time and port and closed that preview. The runner exited successfully.
  A shell quoting failure before the second run was resolved by invoking
  the pinned CLI directly on the host. No test process or listener remained.
- The ten matching cases took 100.12 s before and 59.22 s after in summed
  test durations. VF-0048 fell from 52.3 to 27.8 s and RCF-16 from 42.9 to
  26.6 s. The seven retired CI cases took another 2.88 s in the baseline.
  At those rates the full route could save about 44 s of test work. The
  isolated route already omitted both long cases and the short route is
  unchanged. One sample per selection, with different process permissions.
  No estimate of elapsed CI, setup, builds or the manual benchmark.
- The selected Vitest run passed 30 lower-level checks. Seven in-memory
  changes to PNG dimension swapping, direction markup, priority dispatch,
  observer tie ordering, English owner reuse, failed-state Pause and batch
  size produced the expected failures across all seven files. With the
  original modules, all 13 selected controls passed. No source was mutated
  on disk. Desktop type checking, ESLint and Prettier passed.
- `playwright test --list` on both configurations and the existing tag
  selector test confirm 106 full, 103 isolated and three short Chromium
  cases, plus six manual registrations. No changed tags, added identities,
  transfers, skips or timeouts. The manual performance workloads were
  inspected and listed only. The earlier dependency-branch Playwright
  failures remain outside this verification.

Playwright went from 120 to 112 cases (6.67% removed). The other 3,906
cases are unchanged. This yields 4,018 registrations in 191 runtime files
and 2,296 declarations. From the initial 4,861, credit 802 eliminations
(16.50%) and keep 41 transfers separate. The five test files lose 398
lines and gain 168 (230 fewer). No files removed this pass. Cumulative
non-Markdown totals are 46,134 deleted and 1,379 added (44,755 fewer).
The non-Markdown SHA-256 is
`45dda1265c1592632f0d7a46f8bfa7dc6bda95871cdb09ceb9506f6b3a2b6857`.

### Fourth-pass acceptance

One code worker edited five test files after plan approval. The original
regression controller compared the baseline and candidate and approved it.
The independent patch and integrated reviewers also approved. RCF-19, the
other user of the device receipt counter, passed separately on the same
candidate. Its two-passage fixture still observes the first direct completion
and closes the context after the future worklet fails. The local server
and test processes exited. The coordinator verified both fingerprints
before and after review and accepted the six-path delta. The reviewed
206-path SHA-256 was
`249217f37172512e34da4223f67838aa4f97f0efefe2d0908d41fb0711016247`.
Only this record changed at closeout. The non-Markdown digest still applies.

## Third pass on experimental families

The maintainer explicitly authorized retiring complete experiments and
their tests when the product and distribution no longer need them. Start
at 4,609 registrations including 643 Python benchmark cases. The recoverable
second-pass patch contains 83 paths on the same HEAD. Its full SHA-256 is
`6eeba8eba9ed021906719289f6b0c2ae99d18238fbff0769a5e671fa4c75027e`.
The previous command-preservation boundary still applies to product,
distribution, host integration and evidence verification.

- [x] Snapshot the working tree and map experiment entry points and consumers.
  No local raw session directory was present in either documented namespace.
- [x] Obtain fresh plan review and the original controller's pre-edit
  comparison. Establish targeted baseline evidence for the surviving gates.
- [x] Retire candidate measurement, screening, listening, prototype, batch
  and dual-worker experiments, including their private machinery, commands
  and tests, wherever the consumer graph permits. Preserve the native
  service handoff, real runtime adapters and candidate environment locks.
  Keep frozen identities, archived result validation, product and release
  inputs and the safeguards for any remaining command. Document the decision,
  historical session recovery and the remaining verification entry points.
- [x] Reconcile cases and code against both baselines. Verify surviving
  imports, artifact identity, privacy, handoff and package boundaries.
- [x] Recheck the stable delta with the same controller, a fresh independent
  patch reviewer and a fresh integrated reviewer. Keep all work local.

The independent reviewer approved the plan. The original controller traced
the handoff to the firewall probe and Windows RAM and WDDM samplers. The
retained handoff tests stub those owners, so keep their focused tests as
well. The baseline passed 109 selected Windows cases. Reuse the matching
second-pass receipts for unchanged archive and service checks.

### Third reduction and final inventory

[ADR-0082](../../architecture/decisions/ADR-0082-retire-standalone-tts-evaluations.md)
records the new boundary. The first two passes below are historical.
The following figures use the same case definition throughout.

| Component | Original | Before third pass | Current | Removed this pass | Removed overall | Earlier transfers |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop Vitest | 1,437 | 1,399 | 1,399 | 0 | 31 | 7 |
| EPUB Vitest | 1,146 | 1,104 | 1,104 | 0 | 29 | 13 |
| Shared Vitest | 212 | 204 | 204 | 0 | 1 | 7 |
| Python benchmark files | 762 | 643 | 83 | 560 | 666 | 13 |
| Other Python | 613 | 587 | 564 | 23 | 48 | 1 |
| Desktop Node | 297 | 282 | 282 | 0 | 15 | 0 |
| Evidence and tools Node | 46 | 46 | 46 | 0 | 0 | 0 |
| Rust union | 226 | 224 | 224 | 0 | 2 | 0 |
| Chromium | 115 | 113 | 113 | 0 | 2 | 0 |
| Playwright measurements | 7 | 7 | 7 | 0 | 0 | 0 |
| **Total** | **4,861** | **4,609** | **4,026** | **583** | **794** | **41** |

This pass removed 583 cases (12.65%), including 560 of the 643 Python
benchmark cases (87.09%). The original inventory fell by 835 registrations
(17.18%). Credit 794 removals (16.33%). Keep the 41 earlier transfers
out of the removal count even where an experiment that absorbed an
assertion has since been retired. No cases were hidden by CI, skips,
timeouts or loops. The final 2,300 declarations span 191 runtime files.

Pytest lost 584 old names and gained one replacement name. One existing
v14 admission case now checks the frozen v14, v13 and v4 profile and schema
chain that it previously traversed. Count it as a retained case. The other
16 batch successor cases tested measurement proof, derivation or admission
for runners that no longer exist. A memory failure case with the same name
now exercises the Windows sampler directly.

### What was retired and what remains

The 22 removed scripts owned standalone speech experiments. They and the
Python-only bilingual runners had no runtime, release or native handoff
caller. No published measurements or candidate environments were removed.
The [archive guide](../../../benchmarks/tts/README.md) distinguishes verification
from execution. The [recovery guide](../../development/benchmark-safety-v1.md)
requires the launching revision for private sessions. The only remaining
references to retired Python entry points in the checked sources are
historical commands embedded in the byte-frozen v12 profile.

| Python benchmark group | Before | Kept | Reason |
| --- | ---: | ---: | --- |
| Harness, quality and bilingual baseline | 177 | 0 | Generation, listening and scorecard workflows retired |
| Batch execution | 66 | 0 | No batch measurement, derivation or command remains |
| Dual-worker execution | 98 | 0 | No separate pilot, diagnostic or official worker owner remains |
| CLI, isolation, memory, preflight, raw and safety | 137 | 17 | Nine effective firewall cases reject missing or partial protection. Eight process and GPU cases catch lost descendants, misreported memory, failed inspection and handle leakage. |
| Version authorities | 87 | 62 | Profiles, schema links, lock and source identities, ancestry, result substitution and false conclusions could otherwise change silently. |
| Other benchmark files | 78 | 4 | Preserve the original candidate allowlist, corpus integrity, safe diagnostics and the raw-artifact exclusion check. |

The remaining 564 other Python cases include 47 native handoff, 8 frozen
screen and prototype records, 99 runtime adapter, 54 service and 356 package
checks. The two obsolete execution files accounted for 12 speaker-screen
and 11 prototype tests. The native observer still starts a real desktop
process on an authorized host. Its separate offline checks guard handoff,
timeouts, termination, endpoint observation and fresh acknowledgements.
The reader's seven measurements address current rendering limits and
resource recovery. The first and second pass records explain the other
unchanged product and distribution groups.

### Third-pass checks and limits

The non-Markdown fingerprint is
`0405baba7d3aab92cbc2fd7f3e30016c1ad214f0a593813df85d38514d925e2e`.
It uses the same sorted path and byte convention as the previous passes
and excludes the archive guide as well as other documentation.

- The third pass deletes 82 execution modules and 30 test files. In the
  129 non-documentation paths, tests lose 13,821 lines and gain 15,
  tooling loses 29,489 and gains 33 and the script list loses 22.
  That gives 43,332 deleted, 48 added and 43,284 fewer lines. Against HEAD
  the full patch deletes 113 files and adds two type files and one ADR.
  Tests and support lose 15,802 lines and gain 1,118. All code and
  configuration combined lose 45,728 lines and gain 1,203, or 44,525 fewer.
- Windows pytest collected 647 cases. The 77 affected cases passed after
  changes, including the real child-process fixtures, controlled Windows
  policy observations, the v6 source-substitution checks and archived v5
  summaries. No real firewall rule or power setting was changed.
  Unchanged v4, v7–v12, screen, prototype and handoff record checks use
  matching baseline receipts. Ruff passed on the 35 remaining benchmark
  modules and test files. Clean project mypy passed on 90 source files.
- All 20 remaining benchmark modules imported. The surviving Windows
  samplers, firewall probe and three manifest loaders have identical syntax
  trees. Seven separate in-memory byte changes to v13 and v14 profiles and
  schemas and the v4 predecessor were rejected. The intact chain passed.
  The other 135 package scripts and dependency fields are unchanged.
  Runtime sources, native and release inputs, locks and workflows have no
  third-pass delta. Package integrity here relies on that comparison and
  prior matching results. No new installer, model or GPU run was attempted.
- The previous Windows timing sample included 152 now-retired cases.
  Their pytest call durations sum to approximately 2.10 s at the recorded
  precision. This is a partial estimate of Windows test work only. No
  projection for the other 431 cases, Ubuntu, setup, parallelism, release
  audit, build time or elapsed CI. No hosted run or new filter was used.
  External scripts importing retired modules must use the original source.
  The earlier dependency-branch browser failures remain unresolved.

### Third-pass acceptance

The plan reviewer approved the retirement scope before implementation.
One code worker made the tooling and test changes. The original regression
controller compared the recoverable base with the stable candidate and
approved it. A separate patch reviewer and then an independent final
reviewer approved that same candidate. The coordinator checked its identity
before and after review and accepted the local result. The 147 paths in
this pass bring the cumulative patch to 203 paths. Its reviewed SHA-256 was
`5a8ce8f30a6abb0dc758dc509cdae145ed29b78c9965924e58b51b970017fcdf`.
Only this plan changed at closeout. The code fingerprint above still applies.

For the Windows selection, use the service environment's `python -m pytest`
on the candidate adapter, corpus, memory, preflight and v3, v5, v6 and v14
benchmark test files plus `test_service_handoff_cli.py`. The raw artifact
check passed again after the archive guide changed. The coordinator also
verified 331 file links and 81 section references, `git diff --check` and
`pnpm.cmd check:evidence`. The review covered the recovery procedure by
inspection. No interrupted private session was available to exercise it.

## Second pass on the accepted local patch

The second request reopens all 4,672 registrations, particularly the 685
Python benchmark cases. Compare with the first pass before calculating
cumulative savings against 4,861. The recoverable local base includes all
59 paths, including the new EPUB type file and the deleted document test.
Its full SHA-256 is
`c59f4b78645b22a8e3ba2ae612f9bd67f7b08a4ae3cb0ca411e62b68061ae7ac`.
The first-pass record below describes that base.

- [x] Preserve the local base and its inventories. Trace experimental
  commands, loaders, historical consumers and frozen records.
- [x] Review the plan and baseline independently. Distinguish redundant
  inputs from different failure stages, ownership or real host behavior.
- [x] Delegate cuts to one writer. Check harness exceptions and cleanup,
  placement, result authority, quality and safety. Compare UI and EPUB
  matrices with their lower layers. Move type-only checks out of runtime.
  Review old experiments for retirement. Remove only proven orphaned
  experimental internals and their redundant support within this scope.
  Preserve supported commands, validation of published results, safety,
  package and provenance gates even where live execution is unavailable.
- [x] Compare targeted before and after checks, exercise representative
  faults, reconcile dynamic inventories and count transfers separately.
- [x] Inspect the exact delta with the original controller, an independent
  patch reviewer and an independent final reviewer before acceptance.

The plan reviewer approved the second pass and the original controller
checked the local base. Both identified the resultless v7 and v10 validators
as retirement candidates. Keep the loaders, archived and live evidence,
raw schemas and operator commands. Keep the documented v5 playback timing
and the cold-load cleanup obligations even without the old Git ancestry.

### Second reduction and cumulative totals

The first two columns of counts refer to the original and first-pass
inventories. Transfers include cases whose assertions still run in another
check. All figures count expanded registrations once across environments.

| Component | Original | First | Second | Removed now | Transferred now | Removed overall | Transferred overall |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop Vitest | 1,437 | 1,406 | 1,399 | 7 | 0 | 31 | 7 |
| EPUB Vitest | 1,146 | 1,111 | 1,104 | 7 | 0 | 29 | 13 |
| Shared Vitest | 212 | 209 | 204 | 0 | 5 | 1 | 7 |
| Python benchmark files | 762 | 685 | 643 | 32 | 10 | 106 | 13 |
| Other Python | 613 | 589 | 587 | 1 | 1 | 25 | 1 |
| Desktop Node | 297 | 282 | 282 | 0 | 0 | 15 | 0 |
| Evidence and tools Node | 46 | 46 | 46 | 0 | 0 | 0 | 0 |
| Rust union | 226 | 224 | 224 | 0 | 0 | 2 | 0 |
| Chromium | 115 | 113 | 113 | 0 | 0 | 2 | 0 |
| Playwright measurements | 7 | 7 | 7 | 0 | 0 | 0 | 0 |
| **Total** | **4,861** | **4,672** | **4,609** | **47** | **16** | **211** | **41** |

This pass removed 47 cases (1.01%) and reduced registrations by 63 (1.35%).
Both passes removed 211 cases (4.34%) and reduced registrations by 252
(5.18%). The benchmark subset lost 32 cases (4.67%) this pass and 106
(13.91%) overall. The second pass changed no selection, retries or skips.
The final 2,586 declarations span 221 runtime test files.

### What the second pass protects

- **Harness, quality and bilingual baseline (177).** Remove six assertions
  about built-in file and decoding exceptions, the legacy repeated-order
  accident, eight redundant exception and acquisition combinations, three
  repeated diagnostic inputs and one redundant false score. Keep all four
  runners, missing adapter, failed memory start, legacy classification,
  typed and untyped failures with ownership, independent retry and sink
  errors. Preserve multibyte and saturated capture, discarded fragments,
  true as an invalid integer, both score bounds, real and modeled lock
  links, blind ordering and cleanup after failure.
- **CLI, isolation, memory, preflight, raw and safety (137).** One interrupted
  publication probes the same writer for three filenames. Keep the three
  real retry paths because consumption, settlement and restoration own
  different state. A lost worker, exposed private path, reused process or
  wrong power setting can each invalidate evidence independently.
- **Batch (66) and dual worker (98).** One measured stop covers the shared
  dispatch gate. Both trial transitions remain. Replace three confounded
  CPU placement inputs with two independent failures for tensor and device
  map. Preserve the CUDA visibility gate, pre-load ownership of each cold
  worker, warmup, cleanup, eligibility and cancellation witnesses. Keep
  [v5 invalidation and diagnostics](../../../benchmarks/tts/README.md) and
  v13 historical derivation. Lack of old ancestry only prevents official
  v5 execution in this checkout.
- **Version authorities (87) and other benchmark files (78).** Retire five
  synthetic result checks for superseded v7 and v10, two lock substring
  checks already covered by exact hashes and runtime identity, one check
  against text never supplied, and the one-off v8 preflight publisher test.
  Keep schema and digest checks, v7 intake and its result ban, all five
  required v8 summaries plus validation of future matches, v10 configuration
  and v11 lineage. An archived result substitution must still fail.
  Separate screen and quality commands retain independent positive,
  missing, failed and path-substitution coverage where applicable.
- **Ten benchmark transfers.** Three screen success observations now use
  the actual positive results. Three quality checks inspect generated
  scorecards and HTML. Public process-tree sampling, worker redaction and
  oversized input retain descendant, privacy and failure identity checks.
  The tenth replaces a parallel arithmetic validator with duration, RTF
  and percentile faults in real summary promotion. The positive fixture
  goes through the production validator and remains available to v3.
- **Experimental tools.** No live command or in-tree non-test caller used
  the old v7 raw and summary validators, v10 summary validator, v8 early
  rejection publisher and builder, summary filename helper, or the v5
  pre-result checkpoint and direct raw writer. Retire these paths and
  their private support. Safety sessions own publication. Legacy readers,
  cleanup, frozen files, current CLI entry points, adapter profiles and
  package locks remain. Untracked external Python imports cannot be ruled out.
- **Other Python (587).** The isolated copied-runtime check already caught
  eager Qwen and Torch imports. It now also checks ONNX Runtime for Piper,
  counted as one transfer. Keep 99 adapter, 356 distribution, 47 handoff,
  54 service and 31 screen or prototype cases for the faults below.
- **Desktop, EPUB and shared.** Both sub-millisecond neighbors stay in the
  scheduler. The coordinator keeps single frames and exact boundaries at
  both speeds. Nine PN-02 cases cover automatic restart, explicit Resume,
  approximate, unavailable and rejected placement, saved position, Stop
  and manual intervention. Exact and clamped success use the same locator
  settlement. Drop five crossed rows. The normalizer still checks malformed
  tags and numeric grammar. Public preparation retains valid and malformed
  tags, regional forms, sign, decimal, range, spacing and source offsets
  across profiles after dropping three tag and four numeric rows. Five
  shared type examples move to the test project. Existing runtime cases
  verify decoded IDs and serialization. The first-pass reasons below still
  apply to unchanged families including Node, Rust and real browser checks.

### Second-pass evidence

The non-documentation SHA-256, using the first-pass convention, is
`48a21341a7880539cdce3dc9f2377716c22409717fd0da68da37914305da7198`.
This pass changes 40 non-documentation paths, adding 191 lines and deleting
1,294 (1,103 fewer). Tests and support account for 186 added and 882 deleted,
six experimental modules for 3 and 411, and test configuration for 2 and 1.
One new shared type file and no whole-file deletion this pass. Against HEAD
the 81 non-documentation paths include two new type files and the one deleted
EPUB runtime file. Tests and support lost 2,189 lines and gained 1,311.
Including tooling and CI, 2,605 deleted and 1,364 added give 1,241 fewer.

- Dynamic Vitest counts and pytest collection (1,230) match the table.
  Short EPUB selects 1,102, still omitting only the two unquoted VF-0051
  cases. Windows focused Vitest passed 26 desktop, 120 EPUB and 54 shared
  before, then 19, 113 and 49. TypeScript projects, ESLint and Prettier
  passed. Removing the five expected-error annotations in memory produced
  five TS2345 errors. Production shared compilation excludes test support.
- The initial Python selection passed 189 in isolation and 23 on the host
  after temporary path and access errors. A subsequent v5 and v8 check
  passed ten plus two host retries before removing their obsolete helpers.
  The candidate passed 180 selected cases. Rechecked five affected cases
  after splitting a long literal and moving redaction before worker launch.
  Ruff and project mypy passed. Reuse earlier results for unchanged inputs.
- In memory, omitting the archived Piper v8 file from discovery or skipping
  the second cold load escaped the old tests and failed the new ones.
  Independently removing device-map and tensor enforcement also failed.
  Fault injection changed no tracked input, model, package or host setting.
- Independent patch review found that a valid MOSS result at the Chatterbox
  path still passed. An in-memory substitution reproduced it. The existing
  v8 check now binds each archived name to its pinned SHA-256 before reading
  the result as JSON. The corrected check passed with intact inputs, rejected
  that substitution and a missing Piper result, and rejected an extra invalid
  result through the schema. Ruff and project mypy passed after correction.
  Static comparison found all 104 retained functions and classes unchanged
  across the six benchmark modules and no remaining in-tree callers of the
  retired entry points.
- Removed desktop and EPUB rows took approximately 1.25 s and 0.09 s of
  local test work respectively in one baseline sample. At those rates two
  full frontend jobs might save about 2.7 summed job seconds before
  overlap. No credit for Python, build time or elapsed CI time. Prior
  selection estimates below remain separate. No hosted run was performed.

### Second-pass acceptance

The independent plan review approved the scope. One code worker implemented
the changes. The original regression controller compared the recoverable
baseline and both candidates. The independent patch reviewer requested the
v8 fix above. Both approved the corrected patch. A separate final reviewer
approved the integrated result. The coordinator verified both fingerprints
before and after review, checked the evidence and accepted the local patch.
Only this record changed at closeout. The non-documentation digest still
applies. The 42 paths in this pass include two documentation updates.
The cumulative patch covered 83 paths. No remote commands, live experiments
or distribution builds ran in this pass. The earlier dependency-branch
Playwright failures remain outside local acceptance.

## First pass progress

- [x] 1. Establish the baseline and identify indispensable behaviors.
- [x] 2. Retire the first seven duplicates and resolve the type and policy cases.
- [x] 3. Minimize every remaining family and remove unused support code.
- [x] 4. Repair weak checks and investigate the four browser failures.
- [x] 5. Narrow expensive CI work and reduce avoidable native build cost.
- [x] 6. Reconcile coverage, verify the patch and record independent reviews.

### Local execution record

On 2026-12-13 the independent plan reviewer approved execution. The regression
controller traced the three duplicate families, ignored subprocess entry points,
native probe, browser recovery paths and delivery gates before edits. On
Windows, dynamic Vitest listing (`list --no-static-parse`), pytest collection
and Playwright listing agreed with the audit. Static Vitest listing alone
misses parameter expansion. Reuse unchanged conditional and operator-only
counts from the matching base. The eight original selector tests passed.

The seven duplicates and three expired boundary-only checks are gone.
The nine pure type cases and the type portions of four mixed cases now
compile in `packages/epub/test-support/contracts.ts`. Parser and resource
checks inspect real results. Incompatible document and resource IDs failed
the package type check with TS2322. Restoring the input passed. Wrong
expectations in a disposable F4-01 copy failed on all four distinct inputs.
The v8 guard rejected a synthetic v7 result. Both benchmark files belong to
the full Python command. The original Windows threshold group passed 4/4.

### Inventory reconciliation

The table separates disappeared registrations from actual removals. The last
column reserves all mixed or transferred obligations, even when the old
case also made redundant assertions. No new scenarios, exclusions, retries,
timeouts or skips contribute to the reduction.

| Family | Base | Current | Removed | Transferred or consolidated |
| --- | ---: | ---: | ---: | ---: |
| Desktop Vitest | 1,437 | 1,406 | 24 | 7 |
| EPUB Vitest | 1,146 | 1,111 | 22 | 13 |
| Shared Vitest | 212 | 209 | 1 | 2 |
| Python benchmark files | 762 | 685 | 74 | 3 |
| Other Python | 613 | 589 | 24 | 0 |
| Desktop Node | 297 | 282 | 15 | 0 |
| Evidence and tooling Node | 46 | 46 | 0 | 0 |
| Rust union | 226 | 224 | 2 | 0 |
| Chromium | 115 | 113 | 2 | 0 |
| Playwright measurements | 7 | 7 | 0 | 0 |
| **Total** | **4,861** | **4,672** | **164** | **25** |

Registrations fell by 189 (3.89%). Credit 164 (3.37%) as actual removals.
Of the 25 reserved above, 9 pure and 4 mixed cases retain their type checks,
6 speed checks retain the frame boundary through v3, 2 clock checks retain
initial emptiness and typed errors, 1 CSS case moves to Chromium, and
3 Python cases retain default failure identity, evaluator payload and
missing-dimension error code checks in public journeys. The public scorer
already checked the exception type and message, but its new `.code`
assertion can fail independently. The partial scorecard uses the smaller submission
fixture one for one. Two desktop authority titles, two selector titles and
reordered pytest parameter IDs have no deletion value.

The declaration count fell from 2,644 to 2,611 across 222 to 221 runtime
test files. Count test calls in the TypeScript syntax tree including
`it.concurrent.for` and nested `t.test`, pytest functions and Rust test
attributes. The new compile-only file replaces the deleted
`document/document-model.test.ts` outside discovery. Test files including
that addition lost 1,323 lines and gained 1,141 (182 fewer). Including
configuration and CI, excluding documentation, the net is 138 fewer
(1,327 deleted and 1,189 added). The 59 paths include the new compile-only
file, one deleted runtime file and 57 modified files.
No unused dependency, external fixture or command remained to remove.

### Why the remaining groups matter

- **Desktop.** App, ingress, opening, restoration, integration and Vite (174)
  catch invalid files replacing good sessions, wrong fallback, stale restores
  and unsafe packaging. Persistence and settings (230) catch partial writes,
  delayed reset, lost selection, keyboard traps and reopen drift. Reader
  (264) covers stale layout, image eviction, selection and visible anchors
  after resize. Speech (738) covers profile admission, recovery and IPC,
  bounded buffers, complete tails, underruns, actual PCM drain, cancellation,
  rate conversion, seeking and heard progress across replacement. V3 calls
  v2 then v1 for the six current speeds. Remove the six duplicate v1
  rows, preserve the v2 frame boundary via v3 and keep legacy-only rates in v1.
  Remove equivalent whole-second labels (7), lower RAM interiors (2),
  generic failures (2) and four PN-02 intent pairs already retired by Stop
  or failure. Keep paused and playing successes, unavailable geometry,
  manual inspection and explicit restart. One DOM assertion cannot detect
  a lost sample or the wrong saved passage.
- **EPUB.** Archive, container, paths, XML, security and package (310) catch
  ambiguous paths, decompression limits, malformed markup and distinct OPF
  codes including all 9 relationship and 6 spine variants. Book, document,
  navigation, locators, resource access, public opening and exports (240)
  catch wrong spine or auxiliary targets, leaked paths, mutable models,
  raster substitution and post-close reads. Narration (358) protects source
  mapping, boundaries and exact output. Keep all 5+16 language tags and
  12+36 corpus identities via shared helpers. The complete corpus already
  checks both expansion ceilings. Keep one Mn, Mc and Me for each hard
  split and oversize sequence. Integration (175) and fixture validation
  (28) catch inconsistent ranges across profiles, cold resume, shifted
  locators, stale ZIP mutations and missing limit evidence. Six redundant
  space/case/seconds combinations and five numeric cross-products gave way
  to every supported space and representatives for sign, direction,
  language and decimal form. Unit cases retain the exact numeric inputs.
- **Shared.** Wire contracts (163) catch incorrect sequence, units, bounds,
  private fields and mutable payloads across runtimes. The 15,000 ms
  snapshot already round-trips at the target. Primitive and entry checks
  (19) reject invalid identifiers, unsafe numbers and broken imports.
  Test doubles (27) protect deterministic clocks, stale work, error order
  and exhaustion used to drive race tests.
- **Python benchmarks.** Harness, quality and bilingual baseline (197)
  protect the two corpus loaders, blinded evaluation, score ordering,
  containment and retry. Each runner still handles typed and untyped
  failures. Exercise independent close, stop and double failures once in
  their common helper (32 to 11). Loading and evaluation keep the useful
  assertions from two alias or snapshot cases. Of five private scoring
  checks, two duplicate public aggregation, two pin incidental Python
  exceptions and one contributes the error code to public aggregation.
  Batch (67) retains distinct cancellation trials with one common cold and
  measured load. Dual worker (99) checks all 21 qualification decisions
  once, plus diagnostic success and denial before worker construction,
  and the 255/256/257 token boundary. CLI, isolation, memory, preflight,
  raw and safety (141) protect bounded pipes, identity, permission,
  redaction and cleanup. Each reason for official denial remains separate.
  The public memory call already exercises open and read failure.
  Version authorities (94) enforce frozen digests, conclusions and result
  lineage. V10/v11 public validation reaches the same schema mutation.
  Remaining adapters, screens, corpus and result checks (87) prevent
  fabricated evidence and wrong candidate selection. Bilingual, v9, v10
  and v11 each need their own successful, missing and failed observation
  to distinguish both audit conditions (32 to 12).
- **Other Python.** Package and distribution (356) retain input validation,
  digest mismatch, rollback, containment, historical locks and independent
  security/v6/v7 implementations. One equal-length tamper suffices for the
  same byte comparison. Check all three late backup positions on v6 and a
  representative on v2 and v3. Drop two private alias tests and a duplicate
  no-write path. Adapters (101) retain all literal input classes and both
  voices. Custom voice and incremental execution (31) keep each failure
  stage and one common cleanup failure or rollback path per shared owner.
  Handoff (47) requires the named v1 file, validates every other result
  and checks deadlines, fresh acknowledgements and zero residue. Service,
  health and conformance (54) protect frame order and restart after errors.
- **Node and Rust.** Node verifies installer identity, rollback, compiled
  NSIS, driver retries, process ownership, evidence privacy and independent
  release failures. DCR-11 runs 17 predicates through one caller and three
  through the other, checking the same submitted query and distinct failure
  surfaces. The argument vector already asserts the deadline. Rust keeps
  native schema, host, package, IPC, blocked stdin and teardown checks.
  Drop the test comparing its own probe constants. The real Windows probe,
  ancestor metadata and bounded report tests complement a static check of
  direct references and the manager lookup. It cannot establish arbitrary
  FFI behavior. The ten ignored names, including three subprocess entry
  points, remain. Windows listed 216 cases in each mode, 218 distinct.
  Of these, 99 check package integrity and release, 61 protect supervisor
  and child lifetimes, 27 cover protocols and handoff and 31 cover host
  detection and authority. Keep both Unix symlink controls for cache and
  package escapes and four local v8 checks for receipts, admission,
  removal and redirected ancestry.
  Windows-only Node subtests fell from 34 to 20. The Ubuntu desktop
  projection is 262 with 85 skips. The Ubuntu projection retains 51
  Python skips. Neither Ubuntu count was rerun.
- **Browser and operator.** Chromium alone sees actual focus, forced colors,
  motion overrides, raster decoding, CSS layout, AudioWorklet events and
  native browser scroll. The 113 journeys cover narration and recovery
  (73), reflow and restoration (21), image lifecycle (7), opening and
  browser controls (6), EPUB rendering corrections (3), viewport geometry,
  oversized chapter rejection and focus-safe following (1 each).
  Keep the ten-minute MAF-11 completion, Quick
  switch, saved position, explicit restart and context disposal. All four
  Prepared durations remain in scheduler, controls and coordinator tests.
  Keep all seven separate Windows measurements for rendering capacity,
  memory, reflow and lifecycle. No GPU, live model, installer or benchmark
  measurement was performed.

### Verification and CI impact

Windows local evidence used Node 24.18.0, pnpm 11.15.1 and Python 3.12.10.
The non-documentation candidate fingerprint is
`243cecc57afa2ee582bd9651799b483107911a978dd5482ecaaaef29605296b0`
(SHA-256 of sorted path, NUL, file bytes or DELETED, NUL, including new files).

- Package builds, TypeScript projects, ESLint, Prettier, Ruff, clean project
  mypy (202 files), Rust formatting and test Clippy passed. A tests-only
  mypy invocation missed the source package and its incremental cache
  misreported attributes. Full `mypy --no-incremental .` and the subsequent
  ordinary project check both passed.
  Production EPUB output contains no test or type-example files.
- Focused Vitest runs passed 446 EPUB, 39 affected integration rows,
  381 desktop, 15 hardware controls and 32 shared. Pytest passed 232
  selected cases. In the baseline sample 131 passed and 12 failed on
  long sandbox temporary paths. Those 12 passed on the Windows host.
  A substitute result failed the handoff check. Local Node selection
  passed 41 before and 26 after. Both Rust modes passed 31 focused checks
  each on the corrected patch, including the actual Windows probe.
- The original controller and the independent patch reviewer flagged
  incomplete coverage in VL-4664. Disposable source copies reproduced
  five missed changes in the first patch. The revised guard rejected
  all five (added parent helper, extra grouped Windows import, directory
  listing, qualified Windows reference and changed CUDA symbol) and both
  previous negatives (filesystem alias and indirect accessor). The intact
  copy passed. The injected source was data only. This lexical check
  needs review when the native API surface or import grouping changes.
- Chromium on Playwright 1.64.1 passed the four baseline recovery journeys
  and all six affected journeys after editing. Chromium 149 and 156
  delivered synthetic `error` to `onprocessorerror`. The dependency branch
  uses Playwright 1.65.2, absent locally. Its two recorded failures remain
  unresolved. No harness fix, retry or longer deadline was justified.
- Both workflows parsed locally. All eight selector cases passed.
  Multiset comparisons gave EPUB 1,111 full and 1,109 short (only the
  two unquoted rows removed), Chromium 113 full, 110 for isolated specs
  and three distinct short journeys. See [selection](../../development/testing.md#ci-selection).
  No execution was requested on GitHub.
- The earlier main sample (n=1) took 864 s elapsed and 2,177 summed
  Foundation job seconds, 2,276 with audit. It is a full push, so **zero**
  new filter savings apply. The local Node slice took 10.94 s then 10.89 s
  (one sample each, variable contention). Two fewer MAF-11 journeys might
  save about 6 s using the 3.2 s survivor as a proxy. No measured CI gain.
  Presentation PRs omit two Ubuntu rows. The earlier serial sample's
  slowest Ubuntu row was 20.905 s, giving at most 41.81 s of test work
  at those timings. Independent spec PRs also omit 126.3 s of historical
  Windows browser work. Summed savings could reach about 168 s at those
  rates. The jobs overlap, so elapsed savings depend on the critical path.
  Mixed, short, scheduled and manual routes gain nothing from these filters.
  Queue, setup, release audit and compilation savings are assumed zero.
  Cargo already shares artifacts within a job. Clippy, test and Tauri
  release outputs, locked driver installs and separate runners have
  different inputs. No reliable additional build reuse was established.

### Local acceptance

The plan reviewer approved the approach before editing. The original
regression controller and a separate patch reviewer both approved after
the VL-4664 correction. The independent final reviewer approved the
integrated patch and confirmed the conservative classification of the
missing-dimension case. The coordinator verified the candidate before
and after review, including the new type examples. Only this execution
record changed at closeout. The code fingerprint above still applies.

Acceptance covers the affected Windows checks and local selection
evidence. Unchanged groups rely on the matching inventory and inspection.
The full cross-platform suite, hosted workflows, dependency-branch
comparison and private operator exercises remain outside this evidence.
No product implementation, frozen input or dependency pin changed.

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
| VL-4003, `test_v7_has_no_result_bearing_file_before_authority_commit` in [v7](https://github.com/mmjosedaniel/voxleaf/blob/f5a5d63a08a15d62c205eb81f131c5a5a73c29e7/services/tts/tests/test_benchmark_v7_authority.py) | VL-4010, `test_v8_supersedes_resultless_v7_before_any_result` in [v8](https://github.com/mmjosedaniel/voxleaf/blob/f5a5d63a08a15d62c205eb81f131c5a5a73c29e7/services/tts/tests/test_benchmark_v8_authority.py), checks the same empty `*result-v7*.json` set and the supersession field. Ensure v7 validation still reaches it. |
| VL-4648, `optional_download_gate_accepts_every_exact_numeric_threshold` in [host profile detection](../../../apps/desktop/src-tauri/src/host_profile_detection/tests.rs) | The first assertion of VL-4653, `optional_download_gate_requires_the_closed_platform_cuda_and_bfloat16_facts`, checks the same threshold snapshot. Keep that positive control and numeric, platform, CUDA and bfloat16 negatives in all applicable modes. |

Move the nine purely compile-time registrations to type checking. Preserve
readonly, nominal identity, negative type examples, public signatures and
exact unions in `document/document-model.test.ts`, `index.test.ts` and the
six narration files for boundary scanning, normalization, prepared segments,
packing, source projection and source tokens under `packages/epub/src`.
Keep the runtime export check. For the other four document-model cases,
remove self-checks on objects constructed and frozen by the test. Verify
the relevant shape, immutability, navigation and absence of private fields
on actual parser results in [public opening](../../../packages/epub/src/public/open-epub-publication.test.ts)
and [resource access](../../../packages/epub/src/resource/opened-publication.test.ts).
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
[selection](../../../scripts/ci-impact.mjs), its [tests](../../../scripts/ci-impact.test.mjs),
[Foundation](../../../.github/workflows/foundation-checks.yml) and the separate
[release workflow](../../../.github/workflows/release-audit.yml).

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
- Run only [essential checks](../../development/testing.md) for changed risks.
  Reuse matching evidence. Verify affected collections, changed cases,
  surviving controls and their relevant failure and next action. Check
  types and production boundaries, selector behavior and workflow syntax
  where changed. Require appropriate Windows evidence for host-specific
  claims. Avoid repeated full runs for unrelated edits.
- Update testing guidance and affected commands. Keep a compact
  [evidence record](../../development/evidence-retention.md). Review the stable
  diff with the original regression controller, a fresh `change_reviewer`
  and then a fresh `final_reviewer`. Resolve actionable findings and repeat
  affected checks. Record the tested base, changes, verdicts and limits.
- Report elapsed and summed job time separately by route, including queues,
  setup, compilation and tests. If hosted comparison is later authorized,
  compare like events and cache states, use existing comparable samples and
  report sample size and medians where possible. Label projections and
  pending hosted validation explicitly. End with the local patch and a
  concise summary unless additional Git actions are expressly requested.
