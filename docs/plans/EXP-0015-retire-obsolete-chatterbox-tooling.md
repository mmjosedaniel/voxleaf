# ExecPlan EXP-0015 — Retire obsolete Chatterbox tooling

**Proposed on 2026-12-14 against `904885f`. Execution pending.**

## Outcome and dependency

Start only after [EXP-0014](completed/EXP-0014-republish-chatterbox-v9.md) is accepted
and integrated. Recheck its actual commit, public delivery evidence and
installed-client results. If acceptance is incomplete, keep this plan open.

Remove obsolete Chatterbox maintenance commands, code, fixtures, tests and
documentation wherever each removal is demonstrably safe. Preserve v9
delivery, reproducible inputs, admission, recovery and meaningful independent
checks. Exclude GitHub releases, tags, public assets, installed directories,
user data, model downloads and changes to other providers.

## Version boundaries

Use the [support matrix](../architecture/tts-support-matrix-v2.md#profile-identity-and-executable-versions)
and the accepted distribution decision. Confirm each row against the
current code before acting.

| Runtime | Status for ordinary users | Maintenance decision |
| --- | --- | --- |
| v1 | Withheld | Inspect the [withheld manifest](../../services/tts/release/optional/chatterbox/optional-package-manifest-v1.json) and rejection paths before retiring preparation code. |
| v2, v3, v5, v6, v7 | Obsolete for installation | Keep recognition and safe explicit cleanup of owned roots. Preserve shared inputs, provenance and checks still used by supported profiles. |
| v4 | Unpublished local candidate | Evaluate its adapter and layout separately. Retire only proven unused paths. |
| v8 | Local opt-in candidate | Preserve the [protocol v2 and provider-loss experiment](../architecture/decisions/ADR-0078-version-chatterbox-provider-loss.md), its v7 lock and recovery coverage. Changing its status requires a separate decision. |
| v9 | Sole ordinary runtime | Preserve the accepted public parts, protocol v1, installed identity, acquisition and rollback. |

Package numbers are independent of model, profile and benchmark versions.
Keep `chatterbox-multilingual-v3-cuda-bf16-default-v4` and all verified
historical evidence intact. Do not rename a profile to match a package.

## 1. Trace consumers before editing

Follow [independent review](../development/agentic-change-review.md) and
[refactoring guidance](../development/agentic-refactoring.md). The coordinator
confirms the new base, local changes, scope and interfaces. Obtain a fresh
plan review and a baseline from `regression_controller`. Use one writer at
a time and assign implementation to `code_worker` as appropriate.

Map these edges from the integrated tree, including dynamic dispatch,
generated outputs and external command contracts.

- [Package scripts](../../package.json), [CLI dispatch](../../services/tts/src/voxleaf_tts/release_chatterbox.py),
  [CI selection](../../scripts/ci-impact.mjs), workflows, smoke defaults,
  Windows builds, release inventory and [inclusion policies](../development/tts-service-organization.md#distribution-inclusion-policies).
- [Acquisition construction](../../services/tts/src/voxleaf_tts/packaging/chatterbox_authority.py)
  derives successor data from v2 and v3. The [source builder](../../services/tts/src/voxleaf_tts/packaging/chatterbox_sources.py)
  uses eight frozen v3 inputs and the corrected generated registry for v9.
  Check the [frozen sources](../../services/tts/release/frozen/chatterbox/)
  against [ADR-0080](../architecture/decisions/ADR-0080-standalone-source-provenance.md).
- `test:chatterbox:v9:security` uses [a v6-named script](../../scripts/test-chatterbox-v6-security.py)
  with `--v9`. `test:chatterbox:v9:preparation` includes v7 and v8 cases.
  Inspect individual assertions and [smoke selection](../../scripts/test-chatterbox-runtime-smoke.py).
  Follow v8 feature flags, v7 inputs and shared helpers to their last use.
- Trace the [native loader](../../apps/desktop/src-tauri/src/tts_optional_chatterbox.rs)
  through discovery, cancellation, explicit removal and the next action.
  Distinguish a retained directory from an executable package.

## 2. Decide each removal

Apply the [EXP-0013 removal check](completed/EXP-0013-retire-obsolete-experimental-infrastructure.md#verify-every-candidate-before-removal)
to every candidate, including newly orphaned files, symbols, dependencies,
commands, fixtures, tests and documents. Keep one concise record per item
with its purpose, consumers, decision, evidence and surviving protection.

| Decision | Required action |
| --- | --- |
| Keep | Identify the live behavior, independent check, frozen input or historical obligation. |
| Migrate first | Move a live responsibility, update every caller and prove equivalence before removing its former owner. |
| Remove | Demonstrate that all consumers and obligations are gone or covered independently, then verify the affected next action. |
| Blocked | Retain the item, document missing evidence and continue with unrelated safe candidates. |

A version label, empty search or passing suite alone cannot justify removal.
For each removed test, name the surviving assertion and failure it detects,
or explain precisely which retired behavior ended the obligation. Preserve
negative checks that would catch drift in the producer. Avoid replacing
independent expected values with output from the code under test.

## 3. Retire in small, reversible groups

1. Remove obsolete entry points and unreachable branches together with
   callers, CI selectors and instructions. Preserve supported invocations.
   Resolve any public contract change explicitly before removal.
2. Isolate shared code only where needed. Remove proven orphans after
   migration. Retain original receipts, required manifests, locks, notices
   and immutable evidence. Regenerate affected outputs with their owners.
3. Reconcile tests and fixtures, then repeat the consumer search. Update
   guidance and links. Record any durable change to a prior decision in
   a linked ADR. Preserve historical results with their original scope.

If a group changes accepted v9 identities, drops a live guard or breaks
recovery, restore only that group's own edits and reassess. Never execute,
migrate or delete an older installation to test the cleanup.

## Essential checks and acceptance

- Reuse matching EXP-0014 evidence. Compare affected v9 source, package,
  publication and runtime records with the accepted baseline. Use
  `pnpm.cmd package:chatterbox-optional:v9:check-source` and
  `pnpm.cmd package:chatterbox-optional:v9:check-acquisition` for their
  respective boundaries. Check inventory only when its inputs change.
- Select focused CLI, packaging, security or opt-in v8 cases only for
  changed paths. For native changes use the relevant [retained-root cases](../../apps/desktop/src-tauri/src/tts_optional_chatterbox/tests.rs)
  with synthetic fixtures. Verify that observation and cancellation
  preserve older roots, verified v9 wins, and explicit cleanup touches
  only owned roots. Avoid full suites or repeat downloads for unchanged
  behavior.
- Compare the stable patch with the same `regression_controller`. Obtain
  fresh independent patch and integrated reviews. Recheck affected cases
  after corrections. Confirm every removal decision, surviving command
  and affected link. Report actual deletions separately from moves,
  replacements and skips. There is no deletion quota.

## Execution record

Keep [evidence](../development/evidence-retention.md) concise and sanitized.
Exclude machine paths, private locations, credentials, responses, books
and audio. Follow [Git permissions](../development/git-workflow.md). After
acceptance [archive this plan](../../.agents/PLANS.md), repair links and
record the PR and commit when merged. Leave unresolved required work open.

- [ ] Confirm EXP-0014 integration, baseline and independent plan review.
- [ ] Record per-item decisions, surviving checks and blocked candidates.
- [ ] Retire proven orphans and verify affected behavior and guidance.
- [ ] Record counts, review verdicts, limitations and acceptance.
