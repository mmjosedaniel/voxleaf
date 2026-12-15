# ExecPlan EXP-0013 — Retire obsolete experimental infrastructure

**Completed on 2026-12-14.** [PR #32](https://github.com/mmjosedaniel/voxleaf/pull/32)
merged into `main` as [`904885f`](https://github.com/mmjosedaniel/voxleaf/commit/904885fc270667f371b618aa5f37d79500babc5f).
It included the [retirement of experimental tooling](#execution-record)
in `6bceeb4` and the [diagnostic privacy fix](#follow-up-on-filename-privacy)
in `4268f29`.

Proposed against `8fb9552`. Execution started at `f5a5d63` after
[EXP-0011](EXP-0011-tts-maintainer-simplification.md) and
[EXP-0012](EXP-0012-tts-service-contracts.md).

## Outcome and scope

Remove as much obsolete TTS and playback experiment code, test support and
data as the evidence permits. Keep the smallest set of checks that protects
current behavior, privacy, distribution and the evidence behind supported
profiles. Preserve development-only Qwen support, the installed reader,
public commands, package identities and recovery for old sessions. There
is no deletion target or requirement to build a replacement framework.

## Verify every candidate before removal

Apply this decision to **each file, symbol, test case, fixture, dependency
or document** proposed for removal, including newly orphaned items. A
directory, version number, passing suite or empty search cannot establish
safety. Record each candidate in the [execution record](#execution-record).
Checks may be shared when they cover the same inputs and risks.

1. Identify the original purpose, owner, protected failure and current
   obligation. Trace direct and indirect consumers, including dynamic
   loading, public entry points, paths, hashes, schema references, generated
   outputs, package builders, CI, documentation and recovery instructions.
2. Establish a recoverable baseline. Identify what would break or become
   unverifiable. For each test, name the surviving assertion that detects
   the same failure or explain why that behavior has been retired. A
   test-only consumer may still be the sole guard for a live requirement.
3. Decide **Keep**, **Migrate first**, **Remove** or **Blocked**. Remove only
   when no required consumer or obligation remains. If migrating, verify
   the replacement first and reassess the original. For linked removals,
   account for every member and every reference from outside the group.
   Leave uncertain candidates intact and continue independent work.
4. After each coherent change, repeat the affected checks and trace references
   again. Confirm the next supported action still works. If proof fails,
   restore only the task's affected edits, record the gap and reassess.
   Accept a removal only when both the decision and the resulting change
   have supporting evidence.

## Stage 1 — Establish the preservation boundary

Map [experiment records](../../../benchmarks/tts/), [Python tooling](../../../services/tts/benchmarks/),
[tests](../../../services/tts/tests/), desktop consumers and release inputs on
the execution base. Distinguish completed experiments from proposals with
no measured results. Record the starting inventory and essential checks.

[ADR-0082](../../architecture/decisions/ADR-0082-retire-standalone-tts-evaluations.md)
retired the runners and explicitly retained offline checks and inputs.
Before removing a protected check or record, document the narrower retention
policy in an ADR and link it from the [index](../../architecture/decisions/README.md).
Explain what remains verifiable and which capability
is being retired. Respect [ADR-0080](../../architecture/decisions/ADR-0080-standalone-source-provenance.md)
and [ADR-0051](../../architecture/decisions/ADR-0051-defer-qwen3-and-prioritize-piper-and-chatterbox.md).
Keep any unresolved conflict open. Never rewrite a historical measurement,
update a pinned digest just to pass, or assume pre-export Git objects exist.

## Stage 2 — Retire unused TTS validation and tests

- Start with batch v4, v13 and v14, dual workers v5, CustomVoice screens
  and the incremental cancellation prototype. Separate validation of old
  trial formats from live cancellation, memory and publication behavior.
- Trace v12 back through v11, v10, v9, v8 and v7. Check v3 and v6 loaders,
  `adapters/manifest.py`, `summary.py` and `archived_summaries.py` separately.
  Preserve the identity of each retained input and result. A hash check
  alone cannot replace required semantic or privacy checks.
- Review the corresponding tests case by case. Preserve raw-output exclusions
  and content checks in `test_benchmark_corpus_authority.py` independently of
  any retired corpus. Check the v6 fixture in `conftest.py` and the historical
  normalizer copy only after reviewing their last consumer.

Keep [native handoff](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/benchmarks/service_handoff_cli.py),
its v1/v2 validators, memory and firewall probes, and the separate
[packaging validators](../../../services/tts/src/voxleaf_tts/packaging/).
The handoff still verifies the v3 profile and Qwen lock.

## Stage 3 — Separate playback history from live coverage

Trace `reader-settings-playback-authority*.ts` v1–v3, their tests and the
[v3 result](../../../benchmarks/playback/boundary-deferred-v3-result.json).
Retire comparisons of discarded backends where safe. Check mixed tests
against the [live rate implementation](../../../apps/desktop/src/tts/narration-playback-rate.ts)
and [selected backend](../../architecture/decisions/ADR-0040-select-repository-wsola-for-boundary-deferred-playback.md).
Preserve the six rates, invalid preferences, duration rounding, pending
changes at unit boundaries, source progress, memory limits and the actual
desktop content security policy. Retain evidence for the selected backend.

Assess `synchronization-transitions.ts` separately. Map each protected
transition to the [reader contract](../../architecture/synchronization-authority-v1.md)
and actual controller coverage before considering removal. Preserve passive
scrolling, explicit navigation, invalidation and audible progress. Keep
reader performance checks and the active synchronization implementation.

## Stage 4 — Remove orphaned assets and dependencies

Rebuild the reference map after stages 2 and 3. Review profiles, corpora,
candidate manifests, schemas, fixtures, results, environment definitions
and locks, including MOSS, Supertonic and earlier Chatterbox variants.
Follow paths and digests transitively from each retained record. Keep
dependencies of preserved evidence even when application imports are absent.

Check the [Rust supervisor](../../../apps/desktop/src-tauri/src/tts_service_supervisor.rs)
for embedded Qwen and Chatterbox locks and [native handoff](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/apps/desktop/src-tauri/src/tts_service_handoff.rs)
for its embedded profile. Cross-check the Piper and Qwen adapter tests and
the [hardware registry](../../../apps/desktop/src/tts/hardware-profile-registry.test.ts),
including pinned Markdown. Preserve frozen package sources, notices and
release manifests. Use the owning builder for any affected generated output.

## Stage 5 — Reconcile guidance and verify the combined change

Review the feasibility and playback documents, [archive guide](../../../benchmarks/tts/README.md),
[service map](../../development/tts-service-organization.md), [testing guide](../../development/testing.md),
[recovery instructions](../../development/benchmark-safety-v1.md), package
scripts and [CI routing](../../../scripts/ci-impact.mjs). Update affected links
and commands. Preserve historical conclusions and their limitations. Check
that surviving tests are still collected and relevant changes still select
the required jobs. Never count a skip, exclusion or transfer as a deletion.

## Execution and essential evidence

Follow [AGENTS.md](../../../AGENTS.md), [safe refactoring](../../development/agentic-refactoring.md)
and the [review workflow](../../development/agentic-change-review.md). Obtain
independent readiness and patch reviews from fresh `change_reviewer` agents.
Use the same `regression_controller` before edits and on stable changes and
corrections. Keep one writer at a time. A fresh `final_reviewer` checks the
integrated result. The coordinator verifies the decisions and evidence.

Choose only essential checks for each affected boundary. Reuse matching
results. Capture the baseline before deleting any checks. Compare surviving
behavior on the same inputs before and after the change.

- Use selected node IDs with `uv run --project services/tts --locked pytest`
  and focused desktop cases with `pnpm.cmd --filter @voxleaf/desktop exec vitest run`.
  For a migrated guard, show a valid example and rejection of a relevant
  altered input using disposable data. Keep frozen files unchanged.
- Check affected imports, types, links, identities and the final diff.
  If native inputs change, verify both affected Rust configurations. Verify
  affected package or host paths only when needed. Do not relaunch retired
  experiments, download models or infer CI savings from test counts.

## Execution record

### Stage 1 · Preservation boundary

Clean base `f5a5d63a08a15d62c205eb81f131c5a5a73c29e7` was already checked
out on `codex/exp-0013-retire-obsolete-experimental-infrastructure`
from `main`. It matched `origin/main`. PR #31 follows PR #30 (`1ea9dd1`).
The Piper runtime manifest matches the SHA-256 in EXP-0012.
The readiness reviewer returned APPROVE. The regression controller traced
the original owners, adjacent behavior and next actions before edits.
[ADR-0084](../../architecture/decisions/ADR-0084-close-experimental-records.md)
records the new retention boundary before any removal.

The base has 93 TTS archive files, one playback result, 20 benchmark Python
modules and nine isolated project/lock pairs. Pytest collected 675 cases
in 42 test modules. Vitest collected 41 cases across the three comparisons,
v3 result and synchronization authority, including all five v1 rate
parameters. On Windows, 29 selected Python cases and 31 desktop cases
passed. Four additional desktop baseline cases covered language defaults,
migration and buffer limits. No change to an input was accepted on the
strength of an earlier experiment alone.

### Stage 2 · Trial formats and published records

The removed names were internal to the standalone benchmark directory,
outside the wheel. The search covered direct imports, re-exports, symbol
and module strings, CLI and package entry points, Python collection, CI,
Git checks, schema identifiers and archived paths. No service, package
builder, handoff command or reader imports these loaders. Use
`services/tts/benchmarks/` for the module names below and
`services/tts/tests/` for tests. Each row covers the complete file,
including private helpers, constants and synthetic fixtures unless stated.
The matching test for `vN_authority.py` is `test_benchmark_vN_authority.py`.

[The archive checks](../../../services/tts/tests/test_benchmark_archive.py)
verify the inputs and locks (I), closed result inventory, exact bytes and
offline schemas (R), speaker and cancellation outcomes (S), and machine
versus listening decisions (M). [Privacy](../../../services/tts/tests/test_benchmark_corpus_authority.py)
remains separate (P). For clarity the case names below use distinct
fragments of the original node IDs, with parameters grouped by purpose.

| Candidate and original cases | Decision, protected failure and remaining evidence |
| --- | --- |
| `v13_authority.py`, `v14_authority.py`, `test_benchmark_v14_authority.py` (1) | Remove both calls into v4 mechanics. `batch_successors` checks inheritance for two proposals with no trial. The v14 accepted-work rule never measured live cancellation. |
| `v4_authority.py` (8) | Migrate `authority_is_byte_frozen`, `committed_full_gpu`, `committed_cpu`, `archived_v4` to I/R/S. The two exact results bind the GPU stop to CPU admission. Retire raw pair/order/retry and arbitrary summary derivation. The other private content, conclusion and drift cases exercised that input API. P screens real output, I/R/S reject changed files and wrong conclusions. |
| `v5_authority.py` (12) | Migrate `authority_is_byte_frozen` and `committed_v5` to I/R/S. No further arm can qualify. Retire raw dispatch, CPU-worker simulation, prospective ancestry, substitute commits, drift and arbitrary summary admission, including four simulated retention overruns. P and exact solo results preserve privacy, CPU isolation, bounds and failed viability. No concurrent result exists. |
| `adapters/__init__.py`, `adapters/manifest.py`, `test_benchmark_candidate_adapters.py` (1) | Remove the marker, profile constructors, settings classes and loaders. The two-role loader and unknown-candidate exception have no surviving caller. I keeps the v1 manifest. No benchmark dataclass is part of the service protocol. |
| `test_benchmark_v3_authority.py` (2), `test_customvoice_screen_authority.py` (5) | Migrate v3 binding and pre-audio identities to I/R/S. Retire the synthetic summary, proposed successor and model-free prescreen, score calculation and eligibility checks. Keep Serena's actual selection, its original configuration and the v1 supersession evidence. Handoff reads `profile-v3.json` and the Qwen lock directly. |
| `test_incremental_prototype_authority.py` (3) | Migrate the published prototype schema, result and configuration binding to I/R/S. Retire prospective trial limits for the removed worker. S checks original trial order and zero stale units. Live service cancellation and Qwen publication tests remain. |
| `test_benchmark_v6_authority.py` (6), `conftest.py::benchmark_v6_repository` | Migrate profile, lock and successful result checks to I/R/M and the Piper adapter. Retire corpus schedule generation checks and three loader variants (current, tampered, missing). I checks the original normalizer directly. Keep the sole copy in `fixtures/v6/`. No temporary repository or loader is needed. |
| `v7_authority.py` (3), `v8_authority.py` (13) | Migrate the two profile identities, resultless v7 boundary and committed v8 summaries to I/R/M. Retire prospective intake, generated corpus properties, added/excluded voice combinations, synthetic candidate/language/stage, private input, incomplete tree and new-submission Git checks. All three altered commit/measurement cases and the altered file case targeted the old in-memory admission API. R now requires exact files, covers both commits and rejects extra results. P checks decoded content. The Qwen adapter retains the actual bilingual identities. |
| `v9_authority.py` (8), `v10_authority.py` (1), `v11_authority.py` (3) | Migrate each frozen predecessor and lock identity to I. Keep MOSS v9 and Chatterbox v11 as pending at measurement. Retire the v9 rejection policy, candidate correction replay, four advisory RTF inputs, rejection fixture, v11 advisory and rejection fixtures. R/M verify the actual records. V10 corrected CUDA inputs without producing a summary. |
| `v12_authority.py` (5) | Migrate frozen controls and language binding to I/R/M. Retire `test_v12_chatterbox_summary_accepts_advisory_performance` and injected language substitution and premature decision fixtures. The API for hypothetical summaries ends. M checks the recorded pending decisions and links each language to its own v8 machine result. |
| `archived_summaries.py`, `summary.py` | R retains all seven v4/v8 whole-result pins and resolves v4 raw and v1/v2 summary references locally. Remove the execution-ID lookup, incoming object comparison and schema-loading API. New standalone evidence cannot enter through an archival exception. |
| `test_benchmark_corpus_authority.py` (3) | Retain `test_raw_results_are_ignored_and_tracked_benchmark_artifacts_are_content_safe`. P checks both raw roots, suffixes, original v1 text and canaries, private paths and decoded result fields. Extend to v4, v6 and v7. Retire Spanish workload composition and its count-error test. I verifies corpus bytes from v3. |

Before removal, four archive checks passed alongside the old loaders.
P initially rejected intentional shared passages across v4/v6/v7. Restricting
the extra cross-corpus checks to output files preserved the original v1
exclusion. The five checks then passed, rejected 27 disposable read
substitutions and passed again. These included altered authority and
candidate files, an earlier lock, schema drift, the current or modified
normalizer, changed commit and result bytes, forced schema failure, wrong
language, premature selection, failed gates, text, canaries and private
fields and paths. No frozen file was written.

After retirement, 13 focused checks passed. The first patch review
requested changes. The regression controller independently identified
the same diagnostic leak. With a synthetic language substitution and a
malformed result, pytest displayed a sentinel five times. The result
reader now checks the digest of the bytes it decodes, even when a single
semantic test runs. The privacy scan reports fixed errors for malformed
JSON. The same two failures showed zero occurrences after correction.
The input check also verifies the v4/v5-linked normalization test corpus. All five valid
checks passed after 33 rejected alterations, including five changes made
after decoding to exercise semantic assertions independently of digests.

Later review identified two more diagnostic risks. In isolation, a
substituted prototype configuration identifier appeared twice, and an
unresolved private URI in a v4 schema reference appeared six times.
Each record, protocol and schema is now read and verified against its
original SHA-256 before interpretation. The schema test obtains its
digests from verified profiles. All four negative cases under pytest
`--tb=long` failed with zero marker echoes. The final probe rejected 34
alterations including an extra result. The five valid controls passed
after restoration. An incompatible schema injected after verification
also failed validation, then the original passed.

The independent content scan initially missed a canary and a path
escaped inside JSON keys. It now visits decoded keys as well as values.
All four escaped key/value probes failed with the expected fixed errors,
up from two. The standalone pytest failure for a disguised path in a key
printed zero marker occurrences. The original archive passed.

### Stage 3 · Playback and synchronization

The desktop comparison modules import each other and their tests. No
runtime, worklet, package or script imports them. The v3 result test
reads the published WSOLA decision directly. Its two cases and the
result bytes remain. Use `apps/desktop/src/tts/` for the following paths.

| Source | Disposition and remaining check |
| --- | --- |
| `reader-settings-playback-authority.ts` and test (14) | Remove v1 layouts, eleven-rate table and mock gates. The shell, bar and layout snapshots tested only these constants. Preferences and language live in persistence. Retire the old fallback, preference table, rate table, five 50–70% arithmetic cases, wall-clock and eligibility examples. Move the bounds case to the live functions. `adaptive-buffer-authority.test.ts` independently checks source duration, frames, bytes, units and entries. |
| `reader-settings-playback-authority-v2.ts` and test (8) | Remove the Signalsmith metadata, fee and candidate lists, machine limits, listening matrix and comparison freeze cases. Consolidate the six-rate and actual CSP assertions with v3. The selected implementation has no Signalsmith dependency. |
| `reader-settings-playback-authority-v3.ts` and test (11) | Move arithmetic and the three activation cases to [live rates](../../../apps/desktop/src/tts/narration-playback-rate.test.ts). Consolidate the frozen-array assertion there. Move the exact desktop policy and absence of `media-src` to the [result test](../../../apps/desktop/src/tts/reader-settings-playback-result-v3.test.ts). Retire candidate list, lifecycle snapshot, trial budgets, default ownership snapshot and listening/bounds snapshot. Scheduler boundary, PCM release and source-progress tests exercise actual behavior. |
| `narration-language.ts`, `narration-playback-rate.ts` | Remove the v1-only Spanish default and unused source-duration wrapper. Fold the two ratio helpers and frame check into the live APIs after the v1 caller goes away. Keep the English default, valid v1 migrations, exact six rates, bounded floor/ceiling arithmetic and activation order. No change to the player or scheduler. |
| `../reader/synchronization-transitions.ts` and `synchronization-authority.test.ts` | Remove the test-only row constructor, 16 rows, lookup, event list and three tests of their completeness, invalidation and persistence fields. Keep the written table, active policy, geometry and three direct tests. |

The [reader contract](../../architecture/synchronization-authority-v1.md#frozen-transition-table)
covers each transition. The controller coverage below was traced in source.
Only the selected cases in the verification record were executed.

| Transition | Actual coverage under `apps/desktop/src` |
| --- | --- |
| Start, segment start and completion | `product-narration-coordinator.test.ts` PSC-03, `pcm-playback.test.ts` exact FIFO transitions and `narration-position-save-bridge.test.ts` exact checkpoints without periodic writes |
| Pause, Resume, depletion and refill | Save bridge flush on pause/buffering, highlight RAC-07 Resume, PCM single underrun and refill target |
| Passive inspection, explicit visible target and reflow | Coordinator N02 and passive movement until explicit start, highlight CFR-17 and reader geometry |
| Previous, Next, chapter and leaf navigation | Coordinator stable prepared boundaries, RCF-06 and leaf invalidation, highlight chapter sampling and stale transitions, reader navigation focus |
| Stop, settings or publication replacement, failure and application cleanup | Coordinator CCF-C07, profile/language invalidation, replacement and joined close, PCM late failure containment, highlight terminal paths and save bridge close |

Six migrated checks passed before removal. Disposable specs failed on
an added media source and on rounding 22.8 frames down instead of up.
Dynamic collection changed from 41 to 11, with five retained and six
migrated destinations. One retained title now distinguishes two passing
candidates from the one selected backend. The case pins the authority
commit and requires a different listening commit. It does not prove
ancestry. The source count is 27 retired, six transferred
and three partially consolidated. No skip or filter counts as removal.

### Stage 4 · Assets and dependencies

After the Python and desktop changes, the second trace used file and
directory names, SHA-256, schema identifiers and references, Python and
TypeScript callers, embedded Rust paths, manifests, release inventory,
package scripts, CI and recovery. The following decisions apply separately
to each listed member. The reviewed pre-removal files matched the Git blobs.

| Candidate | Decision and evidence |
| --- | --- |
| `profile-v13.json`, `profile-v14.json`, `schemas/short-segment-batch-{raw,summary}-v{13,14}.schema.json` | Remove six files. V14 extends v13, which uses v4. No surviving schema points back to them. No measurements were published. ADR-0072 and ADR-0076 explain the intended safety rules. |
| `customvoice-spanish-screen-v3.json`, `schemas/customvoice-spanish-screen-result-v{1,3}.schema.json` | Remove the unscored successor and both unused output formats. The v1 screen's historical schema name describes a result never produced. V2 pins the v1 definition and explicitly records the absence of a scorecard. |
| `fixtures/summary-v1.valid.json`, `schemas/summary-v3.schema.json` | Remove the synthetic example and its sole consuming summary format. V3's actual decision is in selection v3. Keep summary v1 and v2 schemas because the v6 summary references both. |
| `candidates/{supertonic3_cpu,qwen3_0_6b_cuda}/{pyproject.toml,uv.lock}` under the benchmark tools | Remove both obsolete installers and their resolutions. The v1 manifest records the former project locations. No digest or runtime references either lock. The exact rejected identities, limited listening panel and failed gates remain in the manifest, selection v2 and ADR-0013. Neither original run has a promotable schema summary. |
| `candidates/{chatterbox_multilingual_v3,chatterbox_multilingual_v3_v2,chatterbox_multilingual_v3_v3,moss_tts_nano_100m_onnx_cpu,piper_1_4_2_cpu}/pyproject.toml` | Remove these five installation recipes. The retained lock metadata records direct requirements and resolutions. V7/v8 bind the first Chatterbox lock, v9 the CPU correction, v10 the CUDA configuration stop, v7/v9 MOSS, and v6/v7 plus the Piper adapter the benchmark Piper lock. The supported build has its own core project. |
| `qwen3_1_7b_customvoice_cuda`, `chatterbox_multilingual_v3_v4` | Keep both projects and locks. Rust embeds both locks and resolves the development roots. The Chatterbox model directory with a v2 suffix in setup is a separate path. Handoff embeds its own v1 profile and verifies Qwen. Keep observer v1/v2, their schemas, memory and firewall tests. |
| V3–v12 profiles, manifests, corpora, bound raw and summary schemas, decisions and published records | Keep exact inputs. The prototype documents admission before v3 failure. V5 binds v4 and supports ADR-0015's single worker. V6 binds the old normalizer. V8 inherits v7 and pins bilingual Markdown. V9–v11 preserve corrections, and v12 binds v11, v9 MOSS and both v8 controls. Hardware checks independently pin supported and rejected evidence. Neither a new hash nor a narrative substitute can verify those identities. |

The `jsonschema` and `referencing` imports remain in live validation.
The retired isolated requirements included Supertonic 1.3.1, Qwen TTS
0.1.1 with Torch and TorchAudio 2.9.1, the old Chatterbox variants
(including the 2.6.0 CUDA pair), MOSS and the Piper benchmark. No
supported Python, Rust, Node or release graph, notice, generated file
or native input changed. Nothing was uninstalled from the host.

The written selections also have distinct jobs. V2 and v12 are hardware
inputs. V4 is bound by v5. V3 records the failed standard evaluation
after the successful prototype. V5 records the concurrent stop absent
from both solo results. V6 separates CPU admission from distribution,
and v11 explains the routing to v12. Keep those decisions. The dated
v7 and v8 instructions describe the studies as run. ADR-0084 and the
archive guide explain the current boundary.

### Stage 5 · Integration and test accounting

Reconciled playback and synchronization descriptions, archive guidance,
recovery, test commands, service map, ADRs and EXP-0012 closure. Preserved
the original feasibility texts per ADR-0023. ADR-0084 and the testing
guide explain their historical paths. Eight links in three completed plans now point to
the corresponding Git blobs at `f5a5d63`. No active script invokes a
retired module. The unchanged handoff host command uses the surviving
CLI, resource samplers and firewall probe. The recovery guide's reference
`f61a0be` contains the old standalone commands.

The table counts collected cases, including parameters. A retained case
may have a corrected title or stronger assertions. A consolidation covers
any source with a transferred check, even if other assertions were
retired. Only the “Retired” column counts complete removals.

| Scope | Before | Retained | Retired | Transferred or consolidated sources | Destination cases | After |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Python service tests | 675 | 602 | 22 | 51 | 4 | 606 |
| Playback and synchronization files in stage 3 | 41 | 5 | 27 | 9 | 6 | 11 |

Python's 22 complete removals were the two-role loader, count-error
diagnostic, v14 inheritance, v3 synthetic format, v4 and v5 raw ordering,
four v5 overrun parameters, v6 schedule, v7 workload composition, v8
exclusions and two prospective tree checks, four v9 advisory parameters,
one advisory case each in v11 and v12 and the v3 screen successor.
The other 51 departed IDs had at least part of their protection retained
in I/R/S/M, P or the adapter checks. The earlier table distinguishes
verification of a frozen input from exercising a new trial. Six desktop
cases were transferred and three more partly consolidated. The difference
of 99 collected cases includes consolidation. No test was disabled or
excluded to obtain these counts.

Relative to the base, 56 files were removed. There were 14 Python tools,
14 Python test modules and one fixture provider, four desktop modules and
three test files, 11 JSON files, seven project definitions and two locks.
The file groups above name their members. Counting new files as well as
the tracked diff, Python and TypeScript outside tests changed by +13/−5,938
lines and tests including support by +552/−4,178. This removes 9,551 lines
net across those languages. Experimental JSON, TOML and locks account
for 3,773 further lines removed. Documentation and the plan move are
separate.

### Verification and review

On Windows with Python 3.12.10, uv 0.11.29, pytest 9.2.0, Node 24.18.0,
pnpm 11.15.1 and Vitest 5.0.5, the coordinator used the following checks.
The locked Python checks ran offline using the host interpreter cache
after sandbox access failed.

- `uv run --project services/tts --locked pytest --collect-only -q services/tts/tests`
  compared all node IDs, from 42 modules to 29. Selected pytest node IDs
  exercised the old loaders and results, including rejection and drift
  cases. The 13 post-retirement passes comprised the four archive cases,
  P, Piper and Qwen identity, Qwen exhausted publication, identity-first
  cancellation, handoff v1 authority and committed results, the clean
  observer pipe case and v2 acknowledgement count. After asset removal
  the five archive/privacy cases, adapter identities and v1 authority
  passed again. Each subsequent correction passed its affected pytest
  cases, Ruff format and lint and mypy. Disposable probes substituted
  reads or decoded values in memory. No published input changed.
- `pnpm.cmd --filter @voxleaf/desktop exec vitest list --staticParse=false`
  enumerated the affected cases. With `vitest run` and name filters,
  28 cases passed on the stable change. These covered the 11 affected
  cases and 17 controls for hardware identities and substitution, language
  default and migration, preferences, limits, save boundaries, pending
  rate, WSOLA ownership and progress, passive movement, explicit start
  and close. The corrected result title passed separately. Desktop
  `typecheck`, ESLint and Prettier passed on their affected scopes.
- Exercised `selectImpact` and `checksFor` locally with both pull request
  and push events. The combined patch selected full coverage, foundation
  and audit. The eight separate paths covered a removed Python validator,
  the archive tests, profile, lock, live rate, rate tests, reader table
  and normalization fixture. No CI configuration or job was changed.
- `pnpm.cmd check:evidence`, local Markdown link resolution and
  `git diff --check` passed. Rechecked references, schema IDs, SHA-256, package commands and native
  includes. A historical path in a frozen manifest is an original location.
  The remaining live locations resolve. No new package, generated contract,
  native input, host interaction or rendered surface was introduced.
  Full suites, builds, hosted CI, WebView2, GPU, model acquisition and
  original experiments were outside the focused checks. No timing or
  hardware claim follows from these counts.

The coordinator wrote the archive and guidance. A code worker owned
the desktop change during an exclusive handoff. Independent patch
reviews approved the desktop and archive scopes after the initial
diagnostic correction. Further reviewers requested the schema and key
fixes above. The same regression controller compared the original base,
stable changes and corrections, including the native handoff and the
reader's next actions. It found no outstanding regression.

### Acceptance

A fresh change reviewer approved the corrected patch. A separate final
reviewer approved the same 91-path candidate against `f5a5d63`. Both
reviews were static and used the focused results above. The fingerprint
before and after both reviews was
`3ac6456e8faa18b40e8d1cd4aa6b235e8b7d5bf42753fbb32c8a029f16b42c9e`.
It covers sorted changed and new paths as UTF-8, each followed by NUL,
the lowercase SHA-256 of its bytes or `-` for a deletion, and LF, hashed
together with SHA-256. All 90 retained data and environment files in the
original inventory matched the base byte for byte.

The coordinator accepted all five stages locally. The closure, archive
move and related links followed that review. The fingerprint above
applies to the original review, before the follow-up below.

### Follow-up on filename privacy

The [archive privacy check](../../../services/tts/tests/test_benchmark_corpus_authority.py)
could print a discovered filename in a pytest failure. Commit `4268f29`
keeps the reason code and uses the fixed label `corpus` for those files.
See the [diagnostic guide](../../../benchmarks/tts/README.md#understand-a-failed-check)
for the known corpus names and the meaning of the reason codes.

On Windows, the same disposable filename appeared twice per failure at
`6bceeb4` and zero times after the fix with `pytest --tb=long`. Malformed
JSON, a forbidden field, an escaped canary and an escaped private path
still failed for their original reasons. File inspection and read errors
returned `unreadable-artifact` without exposing the filename. A malformed
known corpus retained its fixed identifier. The unchanged archive passed,
as did Ruff and mypy for the affected file.

Independent plan, patch and final reviews approved the correction. The
same regression reviewer found no change to the detection rules. The
checks covered individual files under the usual pytest settings. Errors
while enumerating directories and output with `--showlocals` were outside
the verification scope.
