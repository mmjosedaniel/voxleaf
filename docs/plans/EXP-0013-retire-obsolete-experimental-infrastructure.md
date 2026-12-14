# ExecPlan EXP-0013 — Retire obsolete experimental infrastructure

**Proposed on 2026-12-14 against `8fb9552`. Execution pending.**
Recheck the actual base after [EXP-0011](completed/EXP-0011-tts-maintainer-simplification.md)
and review the outcome of [EXP-0012](completed/EXP-0012-tts-service-contracts.md).
The initial audit was static. All candidates below are pending individual review.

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

Map [experiment records](../../benchmarks/tts/), [Python tooling](../../services/tts/benchmarks/),
[tests](../../services/tts/tests/), desktop consumers and release inputs on
the execution base. Distinguish completed experiments from proposals with
no measured results. Record the starting inventory and essential checks.

[ADR-0082](../architecture/decisions/ADR-0082-retire-standalone-tts-evaluations.md)
retired the runners and explicitly retained offline checks and inputs.
Before removing a protected check or record, document the narrower retention
policy in an ADR and link it from the [index](../architecture/decisions/README.md).
Explain what remains verifiable and which capability
is being retired. Respect [ADR-0080](../architecture/decisions/ADR-0080-standalone-source-provenance.md)
and [ADR-0051](../architecture/decisions/ADR-0051-defer-qwen3-and-prioritize-piper-and-chatterbox.md).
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

Keep [native handoff](../../services/tts/benchmarks/service_handoff_cli.py),
its v1/v2 validators, memory and firewall probes, and the separate
[packaging validators](../../services/tts/src/voxleaf_tts/packaging/).
The handoff still verifies the v3 profile and Qwen lock.

## Stage 3 — Separate playback history from live coverage

Trace `reader-settings-playback-authority*.ts` v1–v3, their tests and the
[v3 result](../../benchmarks/playback/boundary-deferred-v3-result.json).
Retire comparisons of discarded backends where safe. Check mixed tests
against the [live rate implementation](../../apps/desktop/src/tts/narration-playback-rate.ts)
and [selected backend](../architecture/decisions/ADR-0040-select-repository-wsola-for-boundary-deferred-playback.md).
Preserve the six rates, invalid preferences, duration rounding, pending
changes at unit boundaries, source progress, memory limits and the actual
desktop content security policy. Retain evidence for the selected backend.

Assess `synchronization-transitions.ts` separately. Map each protected
transition to the [reader contract](../architecture/synchronization-authority-v1.md)
and actual controller coverage before considering removal. Preserve passive
scrolling, explicit navigation, invalidation and audible progress. Keep
reader performance checks and the active synchronization implementation.

## Stage 4 — Remove orphaned assets and dependencies

Rebuild the reference map after stages 2 and 3. Review profiles, corpora,
candidate manifests, schemas, fixtures, results, environment definitions
and locks, including MOSS, Supertonic and earlier Chatterbox variants.
Follow paths and digests transitively from each retained record. Keep
dependencies of preserved evidence even when application imports are absent.

Check the [Rust supervisor](../../apps/desktop/src-tauri/src/tts_service_supervisor.rs)
for embedded Qwen and Chatterbox locks and [native handoff](../../apps/desktop/src-tauri/src/tts_service_handoff.rs)
for its embedded profile. Cross-check the Piper and Qwen adapter tests and
the [hardware registry](../../apps/desktop/src/tts/hardware-profile-registry.test.ts),
including pinned Markdown. Preserve frozen package sources, notices and
release manifests. Use the owning builder for any affected generated output.

## Stage 5 — Reconcile guidance and verify the combined change

Review the feasibility and playback documents, [archive guide](../../benchmarks/tts/README.md),
[service map](../development/tts-service-organization.md), [testing guide](../development/testing.md),
[recovery instructions](../development/benchmark-safety-v1.md), package
scripts and [CI routing](../../scripts/ci-impact.mjs). Update affected links
and commands. Preserve historical conclusions and their limitations. Check
that surviving tests are still collected and relevant changes still select
the required jobs. Never count a skip, exclusion or transfer as a deletion.

## Execution and essential evidence

Follow [AGENTS.md](../../AGENTS.md), [safe refactoring](../development/agentic-refactoring.md)
and the [review workflow](../development/agentic-change-review.md). Obtain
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

All five stages are pending. Expand this table during execution. Use a
path and symbol or test ID where a file contains multiple decisions.

| Candidate | Purpose, consumers and risk | Decision and evidence before removal | Surviving check or retired obligation | Result after change and gaps |
| --- | --- | --- | --- | --- |
| `benchmarks/tts/profile-v3.json` | Native handoff verifies its digest | Pending verification on execution base | [Handoff profile check](../../services/tts/benchmarks/service_handoff_authority.py) | Pending |
| `test_v12_chatterbox_summary_accepts_advisory_performance` | Checks a synthetic summary | Pending review of summary consumers | Establish whether the rule is still required | Pending |

Reconcile every deletion with its entry and account for retained, migrated
and blocked items. Record the actual base, files and test cases removed,
transfers, checks, limitations and review verdicts. Leave required missing
proof open. Follow [evidence retention](../development/evidence-retention.md)
and [plan closure](../../.agents/PLANS.md). Keep [Git operations](../development/git-workflow.md)
separately authorized.
