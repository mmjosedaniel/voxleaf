# ExecPlan EXP-0011 — Simplify TTS packaging and benchmark tools

**Completed.** [PR #30](https://github.com/mmjosedaniel/voxleaf/pull/30)
merged into `main` as `1ea9dd1` on 2026-12-14.

Proposed on 2026-12-13 against `037dee6`. Execution followed
[EXP-0009](EXP-0009-tts-package-recovery.md) and [EXP-0010](EXP-0010-piper-core-reproducibility.md).

## Outcome and scope

Remove unused maintenance code and repeated work where callers and evidence
support it. Keep the [existing module layout](../../development/tts-service-organization.md)
and preserve the commands, serialized records, errors and offline checks.
The audit found 70 internal import edges among 47 Python modules outside
tests and no cycle. These figures are a baseline for comparison. There is
no target file count or deletion quota.

Keep distributed service files, generated schemas, dependency locks, release
artifacts and [historical identities](../../architecture/decisions/ADR-0080-standalone-source-provenance.md)
unchanged. Defer changes to `service.py` and `adapters/fake.py` to EXP-0012.

## Stage 1 — Check consumers before removing names (R1 and R2)

Rebuild the reference map across Python, tests, CLI scripts, automation,
dynamic lookups, public imports and documented procedures. Check the
maintainer wheel and any compatibility aliases or `__module__` assignments.
Preserve uncertain public interfaces and record the reason.

| Module | Explicit re-exports | No observed Python use | Private candidates |
| --- | ---: | ---: | --- |
| [Chatterbox](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/src/voxleaf_tts/release_chatterbox.py) | 53 | 22 | `_commit_sha`, `_current_runtime_evidence`, `_file_record`, `_nonnegative` |
| [Piper](../../../services/tts/src/voxleaf_tts/release_core.py) | 19 | 3 | `_file_record`, `_manifest_records`, `_nonnegative_int` |

Remove confirmed unused private re-exports. The other 18 names may serve
external callers. Avoid deleting the original implementations when only
a re-export is redundant. Retire `TOKENIZERS_LICENSE_SOURCE` only if the
exact licence provenance and required notice still have a maintained home.

Check unused `_sequence` definitions in the v10 and v11 benchmark modules.
Remove only imports that become unused. Evaluate the v7/v8
`validate_schemas` option against all supported callers. Keep mandatory
schema verification. In the [candidate manifest](https://github.com/mmjosedaniel/voxleaf/blob/f5a5d63a08a15d62c205eb81f131c5a5a73c29e7/services/tts/benchmarks/adapters/manifest.py),
check construction, equality, serialization and field access before removing
`PiperGenerationSettings` or its field. Preserve strict validation of every
frozen setting and the resulting candidate identity.

## Stage 2 — Keep package validation near its data (R5)

Trace `_verify_local_archive_parts` and `_verify_local_archive_members`.
Move them to [Chatterbox integrity](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/src/voxleaf_tts/packaging/chatterbox_integrity.py)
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

- In [v12](https://github.com/mmjosedaniel/voxleaf/blob/f5a5d63a08a15d62c205eb81f131c5a5a73c29e7/services/tts/benchmarks/v12_authority.py), check whether the
  v8 object obtained through v11, v10 and v9 can serve the same load. Reuse
  it only within that operation and preserve all identity checks. A fresh
  load must still detect modified inputs. Avoid a global cache.
- In [the handoff observer](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/benchmarks/service_handoff_cli.py),
  decode each record once. Preserve validation of the greeting, event shapes,
  ordering, limits, cleanup acknowledgements and rejection of trailing data.
  Keep diagnostics free of content. Change direct callers of `_parse_event`
  together. Preserve process and firewall behavior.
- Separate a long function only where one responsibility becomes easier
  to check. Preserve the [retired runner boundary](../../architecture/decisions/ADR-0082-retire-standalone-tts-evaluations.md).
  Skip changes justified solely by line count.

## Execution and essential evidence

Apply [AGENTS.md](../../../AGENTS.md), [safe refactoring](../../development/agentic-refactoring.md)
and [independent review](../../development/agentic-change-review.md). Confirm the
actual base and preserve it. Use a fresh `change_reviewer` for readiness,
the same `regression_controller` before edits and after stable stages and
corrections, one `code_worker` writer, fresh patch reviews and a fresh
`final_reviewer`. The coordinator decides acceptance.

Choose affected cases by node ID from [the test directory](../../../services/tts/tests/)
with `uv run --project services/tts --locked pytest`. Compare the same selected
inputs before and after. Use relevant import or CLI checks for removed names,
synthetic package and recovery cases for moved logic, and only the affected
benchmark identity and handoff cases. Verify one valid input and the affected
failure or retry. Reuse matching results. Do not launch historical studies,
real engines or full package builds for maintenance-only changes.

Record skipped candidates with reasons. Follow [plan closure](../../../.agents/PLANS.md)
and [evidence retention](../../development/evidence-retention.md). Keep blocked
work open and [Git operations](../../development/git-workflow.md) separate.

## Execution record

The execution base was clean `c7f5e547069f38433251d710ab303b2397c0b440`
on `codex/exp-0011-tts-maintainer-simplification`. It matched `main` and
`origin/main` after [EXP-0009](EXP-0009-tts-package-recovery.md)
and EXP-0010. The original proposal above used an earlier snapshot.

### R1 and R2 — Consumers and retained interfaces

The import and reference scan covered service sources, benchmark tools,
tests, package scripts, automation and documentation. It included aliases,
attribute lookups, dynamic imports, test substitutions and class
`__module__` assignments. The table above matched the base. The maintainer
wheel exposes the builders. The benchmark loaders live outside that wheel.

- Removed the seven private re-exports in the table. All seven original
  functions remain in their owning modules. Chatterbox now has 49 explicit
  re-exports and Piper has 16. Kept the 18 public names without observed
  Python uses, including constants and rendering functions. The public
  identities of `PackageLayout`, `ReleaseChatterboxError` and
  `ReleaseCoreError` still resolve through the builders.
- Kept `TOKENIZERS_LICENSE_SOURCE`. Its pinned URL and adjacent blob ID
  record the upstream licence provenance. The required notice, copy,
  length and hash checks are unchanged.
- Removed two unused `_sequence` definitions and the v10 `Sequence` import.
  The v11 result validator still needs that type. Removed the unused
  `validate_schemas` keyword in v7 and v8. Only v8 forwarded it, and no
  supported caller selected a different mode. An external script using
  this keyword must omit it. Both loaders always validate both schemas.
- Kept `PiperGenerationSettings` and its field. The frozen candidate
  constructor populates it. Hiding it from the representation still
  leaves it in equality and dataclass serialization. All generation values
  and the configuration digest retain their original checks.

### R5 — Local package integrity

Moved the two local archive checks and their shared `_check_output_type`
guard into the existing integrity module. All three function bodies were
identical in a source comparison. They now use the layout, block limits and
hashing functions in the same module. The builder still chooses the version,
preflights recovery before any move, promotes the outputs and assembles the
receipt. Publication checks remain separate. No forwarding layer was added.

Kept `atomic_stage`. The repository calls it only in tests, but the wheel
exposes it and [ADR-0065](../../architecture/decisions/ADR-0065-validated-runtime-and-narration-boundaries.md#native-loading-and-package-retry)
specifies its sole-backup guarantee. Its direct test covers repeated blocked
restoration before population. The multi-output builder tests cover a
different sequence. Piper staging, recovery, replacement and the four-output
manifest update are unchanged.

### R6 — Reuse within one operation

The v12 loader takes v8 from the verified v11 → v10 → v9 chain.
A fresh call rereads the inputs. The observer decodes each UTF-8 JSON
record once and passes the parsed value to the event validator. The
handshake, bounded reads, cleanup and network observations retain their
ordering. No further split of the process loop was needed.

### Verification on Windows

Used Python 3.12.10 and uv 0.11.29 offline. The sandbox could not persist
uv's interpreter cache, so the host ran the selected node IDs with
`uv run --project services/tts --locked pytest -v --tb=short`.
Sixteen cases passed on the clean base. The independent split case also
passed immediately before R5. The stage checks below passed all 17 again
plus two new parameters. None were skipped.

| Stage | Passed | Scope |
| --- | ---: | --- |
| R1/R2 | 6 | Explicit v2 CLI build alias with a test handler, fixed Piper manifest bytes and frozen v7, v8, v10 and v11 authorities |
| R5 | 6 | Ordered v4 receipt bytes, split gap, same-length ZIP mismatch, v8 visible and v9 backed tree mismatches before any move, repaired retries and independent split recovery |
| R6 | 7 | Frozen v12 controls, language substitution, closed event shapes and four synthetic pipe cases for success, replay, valid trailing data and malformed trailing JSON |

Additional comparisons used the same inputs on either side of the change.

- Import checks confirmed the original function owners and public class
  identities. Injected schema failures kept each loader's `schema` error.
  The next successful v8 call checked all four schemas.
- A v12 load called the v8 loader twice before R6 and once afterward.
  Changing the bytes returned for the v8 profile on the next read produced
  `authority-drift` in both versions. Restoring them gave equal values in
  a fresh object.
- The same synthetic exchange of 26 records took 47 JSON decodes before
  R6 and 26 afterward. The observer acknowledged all four cleanup phases.
  Extra valid data raised `trailing-native-output` and malformed JSON
  raised `native-output` without exposing the input. Both paths reaped
  the child. The two new pytest parameters retain these checks.
- Ruff formatting, Ruff lint and strict mypy passed on all 11 changed
  Python files. The internal graph remained at 47 modules, 70 import
  edges and zero cycles. No Python files were added or removed.

The checks used synthetic packages and child processes. The host probes
were substituted in the observer fixture. No historical study, real speech
engine, model download, firewall change or distribution build ran.
The distributed service, frozen inputs, schemas, locks and release records
remained unchanged.

### Review

The readiness reviewer and three independent patch reviewers returned
APPROVE. The same regression controller checked the pre-edit base and each
stable stage. The coordinator compared the candidate hashes before and
after review. The independent integrated reviewer returned APPROVE. The
coordinator accepted the three stages within the limits above.
[EXP-0012](EXP-0012-tts-service-contracts.md#execution-record) covers the
subsequent service and adapter changes.
