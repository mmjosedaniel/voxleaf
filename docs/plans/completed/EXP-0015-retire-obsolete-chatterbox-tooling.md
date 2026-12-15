# ExecPlan EXP-0015 — Retire obsolete Chatterbox tooling

**Completed on 2026-12-14 against `7780331`.**

## Outcome and dependency

Start only after [EXP-0014](EXP-0014-republish-chatterbox-v9.md) is accepted
and integrated. Recheck its actual commit, public delivery evidence and
installed-client results. If acceptance is incomplete, keep this plan open.

Remove obsolete Chatterbox maintenance commands, code, fixtures, tests and
documentation wherever each removal is demonstrably safe. Preserve v9
delivery, reproducible inputs, admission, recovery and meaningful independent
checks. Exclude GitHub releases, tags, public assets, installed directories,
user data, model downloads and changes to other providers.

## Version boundaries

Use the [support matrix](../../architecture/tts-support-matrix-v2.md#profile-identity-and-executable-versions)
and the accepted distribution decision. Confirm each row against the
current code before acting.

| Runtime | Status for ordinary users | Maintenance decision |
| --- | --- | --- |
| v1 | Withheld | Inspect the [withheld manifest](../../../services/tts/release/optional/chatterbox/optional-package-manifest-v1.json) and rejection paths before retiring preparation code. |
| v2, v3, v5, v6, v7 | Obsolete for installation | Keep recognition and safe explicit cleanup of owned roots. Preserve shared inputs, provenance and checks still used by supported profiles. |
| v4 | Unpublished local candidate | Evaluate its adapter and layout separately. Retire only proven unused paths. |
| v8 | Local opt-in candidate | Preserve the [protocol v2 and provider-loss experiment](../../architecture/decisions/ADR-0078-version-chatterbox-provider-loss.md), its v7 lock and recovery coverage. Changing its status requires a separate decision. |
| v9 | Sole ordinary runtime | Preserve the accepted public parts, protocol v1, installed identity, acquisition and rollback. |

Package numbers are independent of model, profile and benchmark versions.
Keep `chatterbox-multilingual-v3-cuda-bf16-default-v4` and all verified
historical evidence intact. Do not rename a profile to match a package.

## 1. Trace consumers before editing

Follow [independent review](../../development/agentic-change-review.md) and
[refactoring guidance](../../development/agentic-refactoring.md). The coordinator
confirms the new base, local changes, scope and interfaces. Obtain a fresh
plan review and a baseline from `regression_controller`. Use one writer at
a time and assign implementation to `code_worker` as appropriate.

Map these edges from the integrated tree, including dynamic dispatch,
generated outputs and external command contracts.

- [Package scripts](../../../package.json), [CLI dispatch](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/src/voxleaf_tts/release_chatterbox.py),
  [CI selection](../../../scripts/ci-impact.mjs), workflows, smoke defaults,
  Windows builds, release inventory and [inclusion policies](../../development/tts-service-organization.md#distribution-inclusion-policies).
- [Acquisition construction](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/src/voxleaf_tts/packaging/chatterbox_authority.py)
  derives successor data from v2 and v3. The [source builder](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/src/voxleaf_tts/packaging/chatterbox_sources.py)
  uses eight frozen v3 inputs and the corrected generated registry for v9.
  Check the [frozen sources](../../../services/tts/release/frozen/chatterbox/)
  against [ADR-0080](../../architecture/decisions/ADR-0080-standalone-source-provenance.md).
- At the base, `test:chatterbox:v9:security` used the v6 probe with `--v9`.
  See its [v9 replacement](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/scripts/test-chatterbox-v9-security.py).
  `test:chatterbox:v9:preparation` included v7 and v8 cases.
  Inspect individual assertions and [smoke selection](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/scripts/test-chatterbox-runtime-smoke.py).
  Follow v8 feature flags, v7 inputs and shared helpers to their last use.
- Trace the [native loader](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/apps/desktop/src-tauri/src/tts_optional_chatterbox.rs)
  through discovery, cancellation, explicit removal and the next action.
  Distinguish a retained directory from an executable package.

## 2. Decide each removal

Apply the [EXP-0013 removal check](EXP-0013-retire-obsolete-experimental-infrastructure.md#verify-every-candidate-before-removal)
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
  changed paths. For native changes use the relevant [retained-root cases](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/apps/desktop/src-tauri/src/tts_optional_chatterbox/tests.rs)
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

Keep [evidence](../../development/evidence-retention.md) concise and sanitized.
Exclude machine paths, private locations, credentials, responses, books
and audio. Follow [Git permissions](../../development/git-workflow.md). After
acceptance [archive this plan](../../../.agents/PLANS.md), repair links and
record the PR and commit when merged. Leave unresolved required work open.

- [x] Confirm EXP-0014 integration, baseline and independent plan review.
  [PR #33](https://github.com/mmjosedaniel/voxleaf/pull/33) integrated
  `7780331` with the same tree as the accepted `8f4aaaa` closeout.
  Rechecked the public tag, prerelease and three asset identities by
  anonymous metadata read. Reuse the accepted Windows journey and installed
  playback from EXP-0014. No package transfer or installation is required.
  The independent plan review approved tracing before deletion. The regression
  baseline covered selection, frozen inputs, rollback, observation, local
  candidates and native cleanup. All four source and acquisition checks and
  165 selected Python cases passed on the original tree. A short isolated
  temporary root avoided Windows path length failures in the first run.
  [ADR-0086](../../architecture/decisions/ADR-0086-retire-chatterbox-maintenance-interfaces.md)
  records the explicit decision on commands, generators and wheel exports.
- [x] Record per-item decisions, surviving checks and blocked candidates.
- [x] Retire proven orphans and verify affected behavior and guidance.
- [x] Record counts, review verdicts, limitations and acceptance.

### Command and consumer decisions

The maintenance boundary follows ADR-0086. Each version and suffix below
identifies a separate root script. For `package:chatterbox-optional` the
bare version suffix means build. The CLI test checks the complete remaining
set, including arguments. Removed commands have no workflow, desktop,
installed service or current guide consumer.

| Item | Decision and surviving check |
| --- | --- |
| Unversioned and `:v2` builds, `check-source`, `check-acquisition` | Remove all six. Both sets selected v2. Missing and retired versions fail before dispatch. Keep read-only v2 input checks for v9. |
| `:v3` build, `write-source`, `check-source`, `write-acquisition`, `check-acquisition` | Remove all five. Preserve v3 derivation and the original v3 manifest for the v4 host and v9 inheritance checks. |
| Each of `:v5`, `:v6`, `:v7` with build, `check-local`, `write-source`, `check-source`, `write-acquisition`, `check-acquisition`, `lock` | Remove 21. None is an installation target. Keep each original input and hashed lock. The successor tests independently check the reviewed changes at each edge. |
| `audit:chatterbox:v5`, `:v6`, `:v7` | Remove three historical audit shortcuts. The production audit, component inventory and update job select v9. The v8 experiment still uses the original v7 lock. |
| `test:chatterbox:v6:preparation`, `v7:preparation` | Remove both aggregates. The v9 preparation command now collects inherited checks, both local boundaries, observer and transaction cases. Generic pytest discovery remains available. |
| `test:chatterbox:v6:security` and both v6/v7 `security:baseline` commands | Remove the obsolete pin selections and transient requests for filelock 3.32.0, setuptools 83.0.0 and msgpack 1.2.1. Keep the real v9 namespace and lock checks in the renamed probe. |
| `test:chatterbox:v7:security` | Migrate to [`test:chatterbox:msgpack-security`](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/scripts/test-chatterbox-msgpack-security.py) for the shared 1.2.3 pin. Check legitimate decoding, six error paths, retention and network denial. |
| `test:chatterbox:runtime-smoke` | Remove v5 default and v5/v6/v7 modes. Explicit v9 checks all pins. Preserve the observer entry point used by native supervision and the explicit v9 invocation in exact-local replay. |
| v9 preparation, security, identifiers, runtime and dependency probes | Keep the documented entry points. The latter two also protect certifi, Pillow, transformers, tokenizers and hub behavior. Update [probe instructions](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/docs/development/dependencies.md#runtime-probes), [testing](../../development/testing.md#speech-and-package-checks) and [tool ownership](../../development/tts-service-organization.md#runtime-and-maintainer-tooling). |
| v1 and v2/v3/v5/v6/v7 records | Keep the withheld v1 recipe and manifest, previous receipts, publications, licences and evidence. No v1 builder exists. Native admission rejects schema v1 and noncurrent ordinary identities. Historical procedures remain scoped to their original results. |
| v4 and v8 | Keep all four package commands each. The [layout host](../../../apps/desktop/scripts/tts-adapter-layout-host.mjs) consumes v4 in preflight, candidate and desktop modes. The [v8 candidate](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/apps/desktop/src-tauri/src/tts_optional_chatterbox/exact_local_successor.rs) validates v7 first. Keep its Windows feature, v2 service, local receipt and owned Prepare test. Neither candidate publishes. |
| v9 and native recovery | Keep all v9 lock, build, source, local, acquisition, audit, Windows, admission and playback commands. Preserve native v2 correction validation as an independent check on the inherited authority. Retain the legacy profile root, `cb/{2,3,5,6,7}`, backup and staging guards in Rust and NSIS. The retained-root tests cover observation, cancellation, v9 priority, unsafe links and owned-only removal. |
| CI, inventory and other providers | Keep existing full fallback and build inclusion rules. No version-specific CI filter remains to remove. No dependency declaration, inventory input, installed payload, model, profile, benchmark or provider changed. |

### Python owners and fixtures

| Item at `7780331` | Decision, consumer and proof |
| --- | --- |
| `release_chatterbox.main`, `build_package`, `check_local_package`, `PackageLayout.dist`, `build_runtime_manifest`, `verify_package_tree` | Retire implicit v2 and obsolete output paths. Select v4, v8 or v9 before output access. Keep explicit historical layout and source lookups for inherited validation. CLI and direct-call negatives guard the boundary. |
| `LOCAL_RECEIPT_VERSIONS`, `_local_package_receipt`, `_copy_notices`, `_zip_package`, `_synchronise_environment` | Replace the old receipt split with the supported set. Remove the v2 licence and hash exceptions. Every supported build now produces a receipt and uses the tokenizers notice and hashed sync. V4 keeps its explicit no-sync option. |
| `PACKAGE_DIRECTORY_NAME`, `RUNTIME_MANIFEST_NAME`, `SOURCE_MANIFEST_NAME`, `RUNTIME_ARCHIVE_NAME` | Remove the implicit v2 constants and facade aliases. Explicit layouts own the corresponding names. |
| `chatterbox_security_authority.py`, `chatterbox_v6_authority.py`, `chatterbox_v7_authority.py` | Remove the three historical publication owners. Each tied its own build, review, release, sizes, parts, hashes and output directory to `security_acquisition_manifest`, `_publication_record`, `_runtime_evidence`, `write_security_authority` and `check_security_authority`. Remove v7's `_authority_payloads` too. Only old selectors and tests called these. Migrate v7 comparison and rollback first. |
| `successor_acquisition_manifest`, `SUCCESSOR_FIRST_RUNTIME_PART_URL`, `SUCCESSOR_ARCHIVE_SHA256`, `SUCCESSOR_RUNTIME_SHA256`, `SUCCESSOR_PARTS` | V9 overwrote the entire v3 archive, release, lock, paths and byte totals. Derive directly from validated v2 data, keeping v3 source validation, frozen adapter and service hashes, correction removal, cold start and free space. Compare the result against original v3 and v7 inputs and the unchanged v9 bytes. |
| `SUCCESSOR_BUILD_COMMIT`, `successor_runtime_evidence`, `write_successor_authority`, `check_successor_authority`, `write_successor_source_manifest` | Remove v3-only publication, reconciliation and writes. Keep `successor_source_manifest` for the v4 recipe and inherited source validation. Limit `write_security_source_manifest` and `publish_authority` to v9. |
| `load_runtime_evidence`, `_current_runtime_evidence`, `render_current_runtime_evidence`, `load_current_runtime_evidence`, `reconcile_runtime_evidence` | Remove the v2-only evidence reader and correction writer with `reconcile-evidence`. Their only outputs were historical receipts. Keep the original v2 and v3 evidence, the independent correction check in `load_acquisition_manifest` and native validation. |
| Wheel re-exports | Remove retired aliases and the old facade exports for `load_acquisition_manifest`, `successor_source_manifest`, `HISTORICAL_INSTALLED_BYTES`, `INSTALLED_BYTES_CORRECTION`, `CURRENT_INSTALLED_BYTES`, `CURRENT_DOWNLOAD_BYTES` and `CURRENT_TEMPORARY_BYTES`. Their owning module retains the input checks. Keep shared rendering, integrity types, module identities and the five shared provenance, free-space and cold-start constants. |
| `_HISTORICAL_BLOBS`, `historical_blob_fixture` | Remove the compressed autouse substitute and its base64 and zlib test imports. All nine decompressed entries matched the frozen v3 files. Recovery now reads the real frozen inputs. Keep the separate synthetic failure fixture in the source tests. |
| `successor_publication` and the three old `publication` fixtures | Remove with the v3/v5/v6/v7 writers. V9 uses `publication` and `republication` with independent tag resolution. Move `_original_authority` and `_assert_original_authority` with their transaction tests. |
| Frozen and local sources | Keep the ten files. Eight v3 modules and the corrected registry form v9. The original v3 registry still undergoes an independent corruption check. V4 uses the v3 lock and local allowlist. V8 adds the protocol v2 service and uses the v7 graph. |

### Test decisions

Names omit the common `test_` prefix. Each repeated name applies to every
listed former module. The surviving checks live in [sources](../../../services/tts/tests/test_chatterbox_sources.py),
[packaging](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/tests/test_release_chatterbox.py), [CLI](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/tests/test_release_chatterbox_cli.py),
[v8](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/tests/test_chatterbox_v8_preparation.py), [v9 preparation](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/tests/test_chatterbox_v9_preparation.py)
and [v9 admission](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/tests/test_chatterbox_v9_authority.py).

| Retired responsibility | Why its cases end and what still fails closed |
| --- | --- |
| In each of `chatterbox_security_authority`, `chatterbox_v6_authority` and `chatterbox_v7_authority`, `security_admission_preserves_models_and_bounds_but_replaces_unsafe_runtime` | The three historical admissions no longer generate releases. `v9_admission_preserves_models_and_limits_and_corrects_perth` checks the pinned v7 baseline, models, limits, provenance and measurements. |
| Same three modules, `unverified_publication_cannot_write_any_authority` | Each set of 13 mutations targeted a removed receipt format. `publication_drift_prevents_all_writes` rejects invalid live metadata without replacement. |
| Same three modules, `verified_publication_generates_exact_authority_and_detects_drift` | No historical writer remains. `write_reproduces_all_records_and_check_rejects_tampering` checks v9 round-trip and drift. |
| Same three modules, `changed_preparation_cannot_generate_acquisition` | The corresponding publication gates are gone. V9 retains its two negative checks. Original v5, v6 and v7 source digest pins now protect the inherited recipes and embedded lock digests. |
| `v7_cli_dispatch_never_uses_historical_authority`, `v6_acquisition_check_never_falls_back_to_historical_authority`, `v6_requires_publication_and_rejects_historical_reconciliation`, `v7_reconciliation_cannot_reach_other_authorities` | No v6/v7 publication dispatch or reconciliation command. `invalid_arguments_do_not_dispatch`, `v9_cli_selects_only_its_own_authority` and `v9_rejects_missing_publication_or_historical_reconciliation` check refusal and routing. |
| `security_successor_requires_fresh_sync`, `v6_no_sync_fails_before_source_or_output`, `v7_requires_sync_before_source_or_output` | No v5/v6/v7 builds. V8's `vf0114_successor_requires_hash_synchronization_before_package_access` and `v9_rejects_unsynchronised_build_before_access` preserve the guard. |
| `security_sync_requires_hashes`, `v6_sync_requires_its_exact_hashed_lock`, `v7_sync_uses_its_exact_hashed_lock` | No old environment creation. `v4_sync_retains_require_hashes`, `v9_sync_requires_its_own_hashed_lock` and the v8 lock comparison protect the remaining shared sync path. |
| `successor_publication_rejects_incomplete_or_substituted_assets`, `verified_successor_publication_writes_exact_isolated_authority` | V3 publication and writes ended. The v9 mutation and round-trip checks above still cover substitution and isolation. |
| `v2_notices_do_not_require_successor_license` | The v2 exception ended. `successor_license_copies_exact_upstream_bytes` and `successor_license_rejects_incomplete_or_mismatched_closure` verify mandatory notices. |
| `v2_runtime_evidence_is_content_safe_and_arithmetically_closed`, `v2_runtime_evidence_rejects_measurement_drift`, `current_runtime_evidence_reconciles_historical_bytes_with_manifest_authority`, `current_runtime_evidence_generator_is_idempotent_and_rejects_drift` | No remeasurement or correction of the historical v2 receipt is supported. The original evidence is byte-identical. `acquisition_manifest_matches_the_runtime_and_official_model_authority` and `published_withheld_manifest_rejects_runtime_identity_drift` still check the inherited authority. |

| Replaced or transferred cases | Surviving failure detection |
| --- | --- |
| `security_successor_has_an_independent_lock_and_output`, `short_output_root_is_explicit_absolute_and_versioned`, `successor_layout_keeps_v2_outputs_and_environment_isolated` | `supported_layouts_isolate_outputs_and_use_reviewed_locks` and `unknown_package_layout_fails` check the three actual destinations, relative-root rejection and unknown versions. |
| `security_graph_changes_exactly_the_two_vulnerable_pins`, `v6_is_an_independent_two_pin_hashed_successor`, `v7_is_an_independent_one_pin_hashed_successor`, `security_recipe_preserves_published_runtime_modules_and_models`, `v6_preserves_frozen_modules_models_and_python`, `v7_preserves_frozen_modules_models_and_python` | `inherited_sources_change_only_reviewed_lock_pins` checks each edge, 79 entries, hashes, exact pin changes, frozen bytes, model, Python, tag and provenance. |
| `security_recipe_rejects_changed_models_or_lock`, `v6_source_rejects_drift_without_rewriting_v5`, `v7_rejects_source_drift_preserving_v6` | `v9_writer_rejects_inherited_drift_before_replacement` rejects changed models, locks and modules at each predecessor and protects existing bytes. |
| `output_override_cannot_affect_source_authority`, `explicit_v2_alias_preserves_existing_command`, `v7_check_local_reports_current_artifact` | `invalid_arguments_do_not_dispatch`, `package_scripts_select_only_supported_commands` and `local_status_and_output_root` guard output scope, aliases and receipt status. |
| `successor_authority_binds_current_artifacts_and_inherited_profile_evidence`, `successor_source_rejects_lock_drift_until_explicit_regeneration`, `successor_copies_generated_modules_and_verifies_archive_identity` | `v9_inherits_reviewed_v3_profile_and_frozen_service`, `successor_source_rejects_lock_drift` and `v9_copies_generated_modules_and_verifies_archive_identity` check inherited fields, lock drift and archive membership. |
| Seven `five_pass_4_3_*` tests | Move unchanged names to v9. Exercise before/after moves and interruption, stage readback, denied backup, nonregular targets, failed restore, combined errors and committed cleanup. Keep v9 retry. |
| `native_observer_is_content_free_and_preserves_forwarding`, `rac_05_real_main_observes_writes_before_reporting_pass` | Move both to v9 with filelock 4.3.0. Keep network and audio denial through cleanup even if the engine swallows errors. |
| Existing selection, invalid arguments, v8 local-only and invalid probe parameters | Replace v2/v7 success with supported dispatch. Drop v8's removed reconciliation parameter. Add early rejection of retired selections, missing versions and obsolete probe options. |
| Existing runtime allowlist and fixed-byte cases | Exercise v4/v8/v9 instead of v2/v3. The unmodified `7780331` builder reproduced both original fixture hashes and supplied the three expected sizes and digests before migration. |
| Existing NCC, SPM, builder recovery and RAF-11 parameters | Use v9 for v6 outputs, failures, receipts and both post-retry checks. Remove the two receiptless v2/v3 build variations. Keep standalone receiptless split recovery in RCF-04 and the late backup checks for parts 2, 3 and 4. |

### Verification

- On Windows, compared pytest collection by module and function for the 12
  original and six surviving packaging test modules. Of 134 functions and
  301 cases, 29 functions (71 cases) ended with obsolete behavior. Nine
  functions (21 cases) moved. Eighteen (23 cases) became nine (23 cases).
  Added two guards (six cases) for the original registry and retired Python
  calls. Changed parameters on continuing tests added eight cases net.
  Final collection has 98 functions and 244 cases, down 36 and 57.
  No case was disabled or marked skipped.
- Ran `pnpm.cmd test:chatterbox:v9:preparation` with a focused pytest filter.
  All 220 selected cases passed. Left 23 unaffected path, loader, download,
  split and identifier cases out of this run. Production probe dependencies
  came from the offline cache. Compared filelock 4.3.0 and setuptools 84.1.0
  against their wheel records. Both before and after, the real probes passed
  five namespace rejections, lock controls and all six msgpack cleanup paths
  without network attempts. This checks libraries separately from inference.
- Repeated v4, v8 and v9 `check-source` and v9 `check-acquisition`. All passed.
  The v7 comparator matched the original generator before removal. The v9
  source, lock, acquisition, publication and runtime records match the
  accepted bytes. Verified all four Windows authority hashes, installer
  and installed application identities, 17 recorded steps and outcomes.
  The original [installed result](EXP-0014-republish-chatterbox-v9.md#acceptance-and-execution-record)
  still applies to those inputs. No new installed run, native build, inventory,
  hosted CI or model transfer. No user data, remote writes or Git mutations.
- Ruff format and lint and strict mypy passed on the eleven changed Python
  files in the service. Prettier passed on the root package. Checked the
  surviving command targets and simulated push and pull request paths.
  Both select full Foundation and dependency audit coverage.
- Including new files, maintainer Python changed by +87/−1,166 lines, probes
  by +217/−234, tests by +707/−1,975 and the command file by +3/−43.
  Net reduction excluding documentation is 2,404 lines. Nine Python files
  were deleted. The two renamed probes are counted separately. Of 41 old
  script names, 40 retired and one moved. The plan archive is a move.
- In a disposable copy, the three supported source writers reproduced their
  recipes. The actual v9 receipt and independently confirmed tag commit
  reproduced all three records through the CLI. Other files were unchanged.
  Compared 30 optional records and notices, ten frozen inputs and twelve
  Chatterbox profile inputs byte for byte against `7780331`.
- The plan and first patch reviews approved. The original regression
  controller found no regression. The coordinator then retained five
  shared wheel exports, confirmed their original values and reran the
  affected stale-PerTh negative, Ruff and strict mypy successfully.
  The patch reviewer approved the adjustment and the same controller
  found no regression.
- Integrated review **REQUEST_CHANGES** on the probe negatives. Both
  v9 switches had been combined and msgpack had an extra positional path.
  Reproduced all three false passes by allowing one retired flag at a
  time and stopping at argument parsing. Separated the options and supplied
  only the required paths. All six affected cases passed and all three
  parser mutations now failed their tests. Ruff and strict mypy passed.
  Final focused coverage is 215 matching cases plus six rechecked cases,
  with the 23 unrelated cases still deselected.

### Acceptance

- The focused preparation run used pytest with this selection.

  ```text
  -k "not (saf_download or optional_runtime_paths or safe_model_loader or embedded_runtime or spm_split or split_refuses_unowned or identifier_probe or v9_only_changes_the_canonical_identifier)"
  ```

- Rechecked `test_v9_rejects_source_drift[perth-stale]` and both v9
  package checks after the export adjustment. The same regression
  controller found no regression in the corrected probe cases. Independent
  patch re-review **APPROVE**. Integrated re-review **APPROVE**. The evidence check, command and link inspection and
  whitespace checks passed.
- Coordinator acceptance **PASS** for the maintenance change. Existing
  automation that still selects an obsolete package must choose a supported
  version explicitly. There is no promise of a historical rebuild. The
  [distribution assessment](../../development/release-security-and-distribution.md#current-assessment)
  retains its original host and release limits.
- [PR #34](https://github.com/mmjosedaniel/voxleaf/pull/34) merged into `main`
  as [`4870238`](https://github.com/mmjosedaniel/voxleaf/commit/48702382acf532771cd015c1c28761a8df8e8e41)
  with the same tree as the reviewed [`3d39519`](https://github.com/mmjosedaniel/voxleaf/commit/3d39519edea39f902a76f76dfe29270cd3c33081).
