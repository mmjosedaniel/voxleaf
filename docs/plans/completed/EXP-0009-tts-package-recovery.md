# ExecPlan EXP-0009 — Protect TTS package files during cleanup and recovery

**Completed.** [PR #28](https://github.com/mmjosedaniel/voxleaf/pull/28)
merged F1, F2 and the Piper output checks into `main` as `6db995c` on 2026-12-13.

## Original scope and acceptance criteria

A maintainer can rebuild, interrupt and retry a package without deleting
unrelated files or restoring parts from a different package. The services
audit found two risks by inspection. Reproduce each on disposable inputs
before changing behavior. The affected code runs in the Python builders.
The installed reader's removal and recovery logic is outside this plan.

- **F1.** [Chatterbox](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/src/voxleaf_tts/release_chatterbox.py)
  passed prefix matches to promotion for deletion. Its splitter cleaned up
  even if staging creation failed. The builder also reused `.s`.
  [Piper](../../../services/tts/src/voxleaf_tts/release_core.py) swept staging
  directories by prefix. Check ownership in each path independently.
- **F2.** Chatterbox recovery compared the ZIP to the package directory
  for v2 through v7. [PackageLayout](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/src/voxleaf_tts/packaging/chatterbox_integrity.py)
  also admits v8 and v9. Apply [ADR-0070](../../architecture/decisions/ADR-0070-explicit-placement-and-recovery-boundaries.md#package-recovery)
  before the first restore.

Preserve the public commands, filenames, size limits, package contents,
error codes, consent boundaries and [frozen inputs](../../architecture/decisions/ADR-0080-standalone-source-provenance.md).
Keep the Piper manifest discrepancy, general cleanup and service changes
in EXP-0010 through EXP-0012. Do not update release records in this plan.

## Stage 1 — Establish which files each builder owns

Trace `split_archive`, both `build_package` paths and `atomic_stage` through
preparation, promotion, rollback and cleanup. Use small, isolated temporary
directories. Record names and content hashes before and after each failure
and the next attempt. Exercise the actual builder paths with the existing
synthetic fixtures. Never point a failure probe at a real release directory.

1. Place an unrelated file such as `runtime.zip.part-001.bak` and a
   directory with a similar prefix beside a valid split. Cover replacement
   through the outer builder as well. Retire only obsolete regular parts
   with the exact archive name and suffix `.part-001` through `.part-004`.
   A directory even at an exact part name is not a valid part. Preserve
   unknown entries and refuse an ambiguous set before replacing anything.
   Keep the archive verifier strict. Test the retry after the conflict clears.
2. Exercise staging collisions, including a failed create before the
   splitter's cleanup, a pre-existing Chatterbox workspace and another
   Piper build's staging directory. Clean only directories the operation
   owns. Preserve uncertain or active data and support a safe retry.
   Keep temporary paths short enough for Windows. Preserve existing
   refusal or recovery behavior for ambiguous backups.
3. Verify that a failed replacement leaves the previous set recoverable.
   A failure disposing of backups after commit must preserve the newly
   committed set. Check a successful retry and the absence of leaked
   task-owned staging. If changing staging names, make sure the existing
   fault injection still reaches the intended rename.

## Stage 2 — Verify the complete Chatterbox recovery set

Use the selected package layout or its canonical version definition in
`_recover_outputs`. Avoid a second version list. Resolve the visible and
backup candidates for the archive, ordered parts and expected package tree
before moving anything. A standalone split can have no package tree.
Preserve that case separately from a build that requires one.

For v8 and v9, construct matching parts and ZIP with a missing part held
only in backup. Change a file in the corresponding tree while preserving
its size. A mismatch, missing required tree or invalid ZIP must leave the
entire set intact and report `chatterbox-package-recovery-required`.
Restore the matching fixture and prove the first retry succeeds. Keep
coverage of a previous version, a complete visible set with a retired
part, and rollback if a restore fails partway through.

## Execution and essential evidence

Follow [AGENTS.md](../../../AGENTS.md) and the [review workflow](../../development/agentic-change-review.md).
The coordinator verifies the actual base, current diff and recoverable
inputs. Obtain a fresh `change_reviewer` plan review before edits. Keep the
same `regression_controller` from baseline through each stable stage and
correction. Use `code_worker` for implementation with one writer at a time,
fresh independent patch reviews and a fresh `final_reviewer` for the combined
failure and retry paths. The coordinator decides acceptance.

Use `uv run --project services/tts --locked pytest` from the repository root
with focused node IDs from [Chatterbox tests](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/tests/test_release_chatterbox.py)
and [Piper tests](../../../services/tts/tests/test_release_core.py). Start with
`ncc_package_builder`, `spm_core_builder`, the split and recovery cases and
only the affected promotion failure parameters. Extend a case when an
assertion is missing. Reuse matching results and confirm the selected cases
ran. Use synthetic data without downloads, real voices or installer runs.

## Execution record

The proposal used `037dee6`. Execution started from clean
`24a29cff41dcc7cf74f26e51e39b58558f4e4cf3` on
`codex/exp-0009-tts-package-recovery`. Only the four proposed plans
differed from `main`. The coordinator and a fresh plan reviewer approved
the scope before edits. The regression controller traced both builders,
standalone splitting, restoration, promotion and the next attempt at that base.

Checks ran from the repository root on Windows with uv 0.11.29, Python
3.12.10 and pytest 9.1.1. After the sandbox denied a local cache write,
the focused command used the existing environment offline with Python
downloads disabled. Append the selected node IDs to
`uv run --project services/tts --locked pytest -v --tb=short`.
For each selector, prefix the name below with `test_` and use its file
under `services/tts/tests/`.
Groups without a parameter select all cases of that function.

### Preservation cases

In `test_release_chatterbox.py` the promotion and staging cases were

- `ncc_promotion_failure_restores_previous_package`
- `ncc_failed_restore_preserves_backup_across_retry`
- `spm_chatterbox_preserves_previous_set[promote-part]`
- `spm_chatterbox_retains_backup_with_truthful_commit_status[cleanup]`
- `spm_split_io_failure_preserves_previous_parts[write]`
- `spm_split_success_removes_stale_parts_only_after_preparation`

The recovery cases in that file were

- `rcf_04_receiptless_retired_part_cannot_rejoin_committed_archive`
- `rcf_04_restoration_failure_preserves_preflight_set`
- `rcf_04_recovers_only_coherent_missing_archive_parts`
- `raf_11_late_retired_backup_cleanup_retry_preserves_committed_set[6-3]`

In `test_release_core.py` the Piper cases were

- `atomic_stage_retains_sole_backup_across_blocked_retries`
- `spm_core_preserves_complete_previous_set[promote-3]`
- `spm_core_retains_recovery_material_and_reports_commit_boundary[cleanup]`
- `spm_core_successful_first_build_and_replacement`

All 14 passed on the unchanged base. The following checks used disposable
trees, synthetic runtimes and the existing `ncc_package_builder` and
`spm_core_builder` fixtures.

### F1 — Cleanup ownership

Extended the split success case above. Added Chatterbox
`split_refuses_unowned_directory_before_replacement` and
`builder_refuses_ambiguous_outputs_before_replacement`, and Piper
`core_staging_preserves_other_owners` and
`core_nested_creation_failure_cleans_owned_staging`. With the original
builders, 10 of these 11 cases failed. Relative paths and SHA-256 snapshots
showed lost lookalikes, replaced or retired directories, removal of foreign
workspaces and a leaked Piper directory after nested creation failed.
The part backup directory was already refused.

Both Chatterbox entry points now restrict replacement and retirement to
regular files in the four literal part slots. The builder refuses unexpected
part names that would invalidate its receipt. An ordinary standalone split
leaves unrelated names alone. Recovery with a part backup still refuses an
ambiguous set. The splitter, the short `.s` workspace and both Piper paths
acquire their own directory before recovery. Piper promotes a child and
keeps the parent until cleanup.

All 24 selected cases passed after F1 with no skips. The two `.s` hooks
still reached the injected promotion failure. These cases checked the
original bytes on refusal, successful retry after moving a conflict,
retirement of the stale fourth part, rollback, retention after failed
rollback and preservation of a committed set after backup cleanup failed.
The Chatterbox builder and test SHA-256 prefixes were `c3a80c53ccea` and
`8281bfb0fd61`. The corresponding Piper prefixes were `1db02f7f6e23`
and `4846da134cf1`.

The original regression controller and a fresh independent patch reviewer
both returned APPROVE for F1. The coordinator confirmed the same inputs
before and after review. These checks cover fixed obstacles and sequential
retries. They do not establish mutual exclusion across processes writing to
the same destination.

### F2 — Recovery preflight

The seven parameters of Chatterbox
`builder_preflights_recovery_before_any_move` used a tiny tree and two
ordered parts. With the F1 builder, `6-mismatch` already passed. In all three
v8 cases the builder moved files and completed the build despite the
invalid set. The three v9 cases initially stopped in
the historical test fixture before recovery (test SHA-256 prefix
`549c08d47d93`). That fixture now delegates the exact v9 C05 schema pair to
the original frozen reader. Its checked-in SHA-256 remained
`bd6cf2e3b0c49b3ca2ba9877bf2ccd6ea83bac1630b086c0b8f65f538d7e64b5`.
Rerunning just the three v9 parameters with the corrected fixture
(`745312d691d6`) reproduced all three incorrect restores before the
production fix.

| Parameter | Condition before the first attempt |
| --- | --- |
| `6-mismatch`, `8-mismatch` | Second part in backup, same-size change in the visible tree |
| `9-backed-mismatch` | Tree, ZIP and second part in backup, same-size change in the backed tree |
| `8-missing-tree` | Missing required tree with a recoverable second part |
| `9-invalid-zip` | Ordered parts match the bytes of an invalid ZIP |
| `9-tree-only-mismatch` | Backed tree differs from the visible ZIP and parts |
| `8-zip-directory` | A directory occupies the ZIP path |

Both full-builder preflights use the selected `PackageLayout`. Recovery
checks the output types, resolves visible paths and backups, compares the
ordered part bytes to the ZIP and verifies the member names, sizes and
SHA-256 against the tree before any restore. Standalone splitting needs
only its archive and parts. A failed restore still compensates earlier
moves separately from validation.

On Chatterbox builder `f79f6a8bf932` and test `745312d691d6`, all 19
selected cases passed with no skips. The seven parameters above required
`chatterbox-package-recovery-required`, zero calls to `Path.replace` and
unchanged names and hashes. Once corrected, each first retry restored the
expected backups and passed `check_local_package`. The other 12 were

- the four recovery cases above, the failed restore across retry, the split
  success case and `spm_split_preserves_ambiguous_sole_stale_part_backup`
- `split_refuses_unowned_directory_before_replacement` for `part`, `stale`
  and `backup`
- `builder_refuses_ambiguous_outputs_before_replacement` for `lookalikes`
  and `part`

The Piper inputs were unchanged after F1. Its results were reused.

### F2 correction — An orphaned receipt

The original regression controller and an independent F2 patch reviewer
both returned REQUEST_CHANGES. The exception for a sole surviving tree
also let a backed receipt move when no ZIP or parts existed. A later
promotion could then discard that only copy.

On `f79f6a8bf932`, the new `builder_preserves_orphan_receipt_backup`
case failed. The first move consumed `.local-build-evidence-v9.json.previous`.
The correction changes one condition. If recovery has backups but no ZIP,
the backed tree must be the only candidate. The receipt case and
`ncc_failed_restore_preserves_backup_across_retry` both passed on
`fd03be6c97b6` with test `afb1cb0c9091`. The orphan stayed untouched
until moved aside, the first retry passed the local check and the saved
bytes were preserved. The sole surviving tree remained recoverable.
Other F2 selections did not enter the changed branch.

The original regression controller and a fresh independent patch reviewer
both returned APPROVE on the corrected F2 candidate. The coordinator verified
the reviewed file hashes before and after each review.

### Integration and limits

The passing stage selections covered 33 distinct pytest cases across the
revisions above, 26 for Chatterbox and seven for Piper. Overlapping cases
were counted once. The correction reran the two cases that exercise its
branch. The table identifies the Python files at initial acceptance by SHA-256.

| File | SHA-256 |
| --- | --- |
| `release_chatterbox.py` | `fd03be6c97b6fd58d47209eed10187a76c6f3000a128e795e1451e56638385ce` |
| `release_core.py` | `1db02f7f6e231bce295c40bd6c4812242a8656a6e1294e30636c58ad271a0d47` |
| `test_release_chatterbox.py` | `afb1cb0c9091c3bc3baff750a4d8ffde69f0ba726bdd226d378c9bc6bb4478af` |
| `test_release_core.py` | `4846da134cf1718d67c9a5e91e84a070925b27e30e128d5dcf664b8dd9228869` |

The checks were local and synthetic. They exercised Windows file operations
in temporary directories. They did not build a distribution, download or
install packages or weights, run inference, launch the desktop or invoke CI.
Concurrent promotion by separate writers to one destination remains untested.
The release manifests, locks, frozen inputs and application runtime were
unchanged. [EXP-0010](EXP-0010-piper-core-reproducibility.md) subsequently
resolved the Piper manifest discrepancy.

A fresh integrated reviewer returned APPROVE for the combined failure and
retry paths. The coordinator accepted the reviewed inputs and archived
this record under the [plan closure](../../../.agents/PLANS.md) and
[evidence retention](../../development/evidence-retention.md) guidance.
[Git operations](../../development/git-workflow.md) require separate authorization.

### Follow-up in PR #28 — Piper output types

PR #28 started with
the original fix at `5202661a71e16b3cde053f481817701c549468c1`. The staging
fix left a separate risk at the final output paths. On that clean base,
five cases of `test_core_refuses_wrong_output_type_before_any_move` failed.
A directory and its marker disappeared at both the ZIP path and its
`.previous` path. The builder also replaced a file at the package directory,
a directory at the manifest and one inserted at the evidence path during
assembly. `test_core_build_without_manifest_leaves_metadata_backups_alone`
already passed (test SHA-256 prefix `8f293084cd27`).

Piper now checks all selected destinations and backups before restoring
and again before promotion. Only the package directory permits recursive
cleanup. A normal build still reads the tracked manifest and leaves the
metadata backups alone.

All 14 selected cases passed on Windows with the offline pytest command
above, Piper builder `340376f83544` and test `2fd98f5b508c`. The six cases
above used `spm_core_builder` in temporary directories. The five conflicts
returned `piper-core-recovery-required` with no output moves and unchanged
paths and hashes. Each first retry after moving the obstacle aside passed
`check_tracked_manifest` and preserved the foreign bytes. The ZIP backup
case also verified restoration of the earlier tree backup.

The other eight cases were the four Piper preservation cases listed above,
the `rollback` parameter alongside `cleanup`, both staging ownership cases
and `test_caf_r4_3_recovery_preflights_the_entire_output_set`. The original
limits on concurrent writers and real distributions still apply.

The independent plan and patch reviewers returned APPROVE. The same
regression controller compared the clean base with the patch and approved
the preservation and retry paths. A fresh integrated reviewer returned
APPROVE. The coordinator verified the reviewed inputs and accepted the fix.
