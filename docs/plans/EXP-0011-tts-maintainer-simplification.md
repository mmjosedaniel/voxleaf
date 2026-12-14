# ExecPlan EXP-0011 — Simplify TTS packaging and benchmark tools

**Proposed on 2026-12-13 against `037dee6`. Execution pending.** Reassess
after EXP-0009 and [EXP-0010](completed/EXP-0010-piper-core-reproducibility.md).
Preserve their accepted file ownership, recovery and package identities.

## Outcome and scope

Remove unused maintenance code and repeated work where callers and evidence
support it. Keep the [existing module layout](../development/tts-service-organization.md)
and preserve the commands, serialized records, errors and offline checks.
The audit found 70 internal import edges among 47 Python modules outside
tests and no cycle. These figures are a baseline for comparison. There is
no target file count or deletion quota.

Keep distributed service files, generated schemas, dependency locks, release
artifacts and [historical identities](../architecture/decisions/ADR-0080-standalone-source-provenance.md)
unchanged. Defer changes to `service.py` and `adapters/fake.py` to EXP-0012.

## Stage 1 — Check consumers before removing names (R1 and R2)

Rebuild the reference map across Python, tests, CLI scripts, automation,
dynamic lookups, public imports and documented procedures. Check the
maintainer wheel and any compatibility aliases or `__module__` assignments.
Preserve uncertain public interfaces and record the reason.

| Module | Explicit re-exports | No observed Python use | Private candidates |
| --- | ---: | ---: | --- |
| [Chatterbox](../../services/tts/src/voxleaf_tts/release_chatterbox.py) | 53 | 22 | `_commit_sha`, `_current_runtime_evidence`, `_file_record`, `_nonnegative` |
| [Piper](../../services/tts/src/voxleaf_tts/release_core.py) | 19 | 3 | `_file_record`, `_manifest_records`, `_nonnegative_int` |

Remove confirmed unused private re-exports. The other 18 names may serve
external callers. Avoid deleting the original implementations when only
a re-export is redundant. Retire `TOKENIZERS_LICENSE_SOURCE` only if the
exact licence provenance and required notice still have a maintained home.

Check unused `_sequence` definitions in the v10 and v11 benchmark modules.
Remove only imports that become unused. Evaluate the v7/v8
`validate_schemas` option against all supported callers. Keep mandatory
schema verification. In the [candidate manifest](../../services/tts/benchmarks/adapters/manifest.py),
check construction, equality, serialization and field access before removing
`PiperGenerationSettings` or its field. Preserve strict validation of every
frozen setting and the resulting candidate identity.

## Stage 2 — Keep package validation near its data (R5)

Trace `_verify_local_archive_parts` and `_verify_local_archive_members`.
Move them to [Chatterbox integrity](../../services/tts/src/voxleaf_tts/packaging/chatterbox_integrity.py)
only if the move reduces coupling. Keep orchestration, command handling and
file promotion explicit. Preserve independent version rules and the boundary
between publication records and local packages. Avoid new import cycles,
generic utility modules and forwarding functions.

Check whether `atomic_stage` has a supported caller outside tests. Consider
retiring it only if first build, failed promotion, sole-backup preservation
and the next retry are covered on the actual Piper `build_package` path.
Preserve both ordinary output replacement and the four-output manifest
update. Keep the helper if removing it would lose behavior or compatibility.

## Stage 3 — Avoid repeated validation work (R6)

- In [v12](../../services/tts/benchmarks/v12_authority.py), check whether the
  v8 object obtained through v11, v10 and v9 can serve the same load. Reuse
  it only within that operation and preserve all identity checks. A fresh
  load must still detect modified inputs. Avoid a global cache.
- In [the handoff observer](../../services/tts/benchmarks/service_handoff_cli.py),
  decode each record once. Preserve validation of the greeting, event shapes,
  ordering, limits, cleanup acknowledgements and rejection of trailing data.
  Keep diagnostics free of content. Change direct callers of `_parse_event`
  together. Preserve process and firewall behavior.
- Separate a long function only where one responsibility becomes easier
  to check. Preserve the [retired runner boundary](../architecture/decisions/ADR-0082-retire-standalone-tts-evaluations.md).
  Skip changes justified solely by line count.

## Execution and essential evidence

Apply [AGENTS.md](../../AGENTS.md), [safe refactoring](../development/agentic-refactoring.md)
and [independent review](../development/agentic-change-review.md). Confirm the
actual base and preserve it. Use a fresh `change_reviewer` for readiness,
the same `regression_controller` before edits and after stable stages and
corrections, one `code_worker` writer, fresh patch reviews and a fresh
`final_reviewer`. The coordinator decides acceptance.

Choose affected cases by node ID from [the test directory](../../services/tts/tests/)
with `uv run --project services/tts --locked pytest`. Compare the same selected
inputs before and after. Use relevant import or CLI checks for removed names,
synthetic package and recovery cases for moved logic, and only the affected
benchmark identity and handoff cases. Verify one valid input and the affected
failure or retry. Reuse matching results. Do not launch historical studies,
real engines or full package builds for maintenance-only changes.

| Decision | State | Evidence to record |
| --- | --- | --- |
| Removals | Pending | Consumers, retained contracts and actual deletions |
| Packaging | Pending | Ownership, imports, unchanged outputs and recovery |
| Benchmarks | Pending | Validation work removed and identity checks retained |
| Integration | Pending | Base, final diff, essential results, limits and reviews |

Record skipped candidates with reasons. Follow [plan closure](../../.agents/PLANS.md)
and [evidence retention](../development/evidence-retention.md). Keep blocked
work open and [Git operations](../development/git-workflow.md) separate.
