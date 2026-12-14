# ExecPlan EXP-0009 — Protect TTS package files during cleanup and recovery

**Proposed on 2026-12-13 against `037dee6`. Execution pending.**

## Outcome and scope

A maintainer can rebuild, interrupt and retry a package without deleting
unrelated files or restoring parts from a different package. The services
audit found two risks by inspection. Reproduce each on disposable inputs
before changing behavior. The affected code runs in the Python builders.
The installed reader's removal and recovery logic is outside this plan.

- **F1.** [Chatterbox](../../services/tts/src/voxleaf_tts/release_chatterbox.py)
  passes prefix matches to promotion for deletion. Its splitter cleans up
  even if staging creation failed. The builder also reuses `.s`.
  [Piper](../../services/tts/src/voxleaf_tts/release_core.py) sweeps staging
  directories by prefix. Check ownership in each path independently.
- **F2.** Chatterbox recovery compares the ZIP to the package directory
  for v2 through v7. [PackageLayout](../../services/tts/src/voxleaf_tts/packaging/chatterbox_integrity.py)
  also admits v8 and v9. Apply [ADR-0070](../architecture/decisions/ADR-0070-explicit-placement-and-recovery-boundaries.md#package-recovery)
  before the first restore.

Preserve the public commands, filenames, size limits, package contents,
error codes, consent boundaries and [frozen inputs](../architecture/decisions/ADR-0080-standalone-source-provenance.md).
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

Follow [AGENTS.md](../../AGENTS.md) and the [review workflow](../development/agentic-change-review.md).
The coordinator verifies the actual base, current diff and recoverable
inputs. Obtain a fresh `change_reviewer` plan review before edits. Keep the
same `regression_controller` from baseline through each stable stage and
correction. Use `code_worker` for implementation with one writer at a time,
fresh independent patch reviews and a fresh `final_reviewer` for the combined
failure and retry paths. The coordinator decides acceptance.

Use `uv run --project services/tts --locked pytest` from the repository root
with focused node IDs from [Chatterbox tests](../../services/tts/tests/test_release_chatterbox.py)
and [Piper tests](../../services/tts/tests/test_release_core.py). Start with
`ncc_package_builder`, `spm_core_builder`, the split and recovery cases and
only the affected promotion failure parameters. Extend a case when an
assertion is missing. Reuse matching results and confirm the selected cases
ran. Use synthetic data without downloads, real voices or installer runs.

| Decision | State | Evidence to record |
| --- | --- | --- |
| Cleanup ownership | Pending | Baseline and final file sets, collision, rollback and retry |
| Backup recovery | Pending | v8/v9 mismatch, coherent retry and preserved standalone split |
| Integration | Pending | Exact inputs, focused results, verdicts and remaining limits |

Update this record as work proceeds. Follow [plan closure](../../.agents/PLANS.md)
and [evidence retention](../development/evidence-retention.md). Archive after
acceptance and repair incoming and outgoing links. Leave blocked work open.
[Git operations](../development/git-workflow.md) require separate authorization.
