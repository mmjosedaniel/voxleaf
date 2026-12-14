# ExecPlan EXP-0010 — Reproduce the Piper core from the checked-in inputs

**Proposed on 2026-12-13 against `037dee6`. Execution pending.** Start with
the accepted [EXP-0009](completed/EXP-0009-tts-package-recovery.md) changes. Confirm
the actual starting revision and any intervening changes to the builders.

## Outcome and evidence so far

Resolve F4 so the [documented Windows build](../development/setup.md#build-the-windows-package)
can produce a Piper package accepted by the desktop. At the audit revision,
four of the ten Python files under `voxleaf_tts/` differed in size and
SHA-256 from the [tracked runtime manifest](../../services/tts/release/core/runtime-manifest-v1.json).
The table records source bytes from Git. A fresh build is still unverified.

| Module | Manifest bytes | Source bytes |
| --- | ---: | ---: |
| `engine.py` | 2,100 | 2,154 |
| `generated/protocol_schemas.py` | 38,079 | 46,811 |
| `protocol.py` | 13,959 | 14,913 |
| `service.py` | 15,081 | 16,325 |

The [core project](../../services/tts/release/core/pyproject.toml) installs
the local Python package. The [builder](../../services/tts/src/voxleaf_tts/release_core.py)
reinstalls it, copies the selected files and compares a newly generated
manifest byte for byte. The tracked evidence agrees with the tracked
manifest. That agreement alone cannot establish reproducibility.

## Stage 1 — Locate the first divergence

1. Verify the pinned Windows tools, lock, source manifest, notices, inventory
   and [voice prerequisites](../development/setup.md#download-the-piper-voices).
   Preserve prior outputs. Use an isolated build location and identify the
   exact files at checkout, installation, staging and manifest generation.
2. Compare the actual installed wheel contents selected by `_copy_site_packages`
   with [the allowed module set](../../services/tts/tests/test_adapter_layout.py)
   and the manifest. Check both names and bytes, including generated schemas.
   Distinguish line endings, packaging transformations and protocol changes.
3. Exercise the ordinary `pnpm.cmd package:piper-core` path with its existing
   manifest check. Record the first real error. An unavailable voice, cache
   or tool cannot prove `piper-core-runtime-manifest-stale`. If the clean
   build already agrees, explain the discrepancy and skip regeneration.

## Stage 2 — Reconcile source selection and release identity

Establish which service the ordinary Piper profile is intended to ship.
Trace [protocol versioning](../architecture/tts-service-protocol-v1.md#versioning),
[the separate Chatterbox variant](../architecture/decisions/ADR-0078-version-chatterbox-provider-loss.md)
and [distribution policy](../development/tts-service-organization.md#distribution-inclusion-policies).

- If the approved payload is reproducible, fix the input selection or
  packaging step responsible for drift. Require exact verified sources for
  the complete set. Never assemble an approximate mix of historical files.
- If current service bytes are required, review the intended payload delta,
  compatibility, provenance and affected evidence before changing identity.
  Use the owning schema generator for generated code and the documented
  `pnpm.cmd package:piper-core:write-manifest` only for an intentional
  identity update. Review the generated manifest and package evidence
  together. Preserve [frozen inputs](../architecture/decisions/ADR-0080-standalone-source-provenance.md)
  and keep a new distribution decision in an ADR if needed.
- Keep strict verification in Python, the [native reader](../../apps/desktop/src-tauri/src/tts_release_core.rs)
  and the [Windows build](../../scripts/build-windows-release.ps1). Do not
  hand-edit hashes or silently accept unverified changes. Report an unresolved
  choice of payload explicitly if the evidence cannot establish the target.

## Stage 3 — Prove the next ordinary build

Use the [maintainer checks](../development/setup.md#build-the-piper-core-payload).
Run the normal builder with manifest writing disabled on clean inputs after
any correction. Verify the resulting package with `pnpm.cmd package:piper-core:check`,
including the builder's Spanish and English offline smoke results. If the
stage 1 build already supplies this evidence, reuse it.

Verify the Windows packaging path once. The verified-core route
`pnpm.cmd package:windows:verified-core` can reuse the identical core just
built. Check it with `pnpm.cmd package:windows:check`. Record the route
actually used and the identity embedded by Rust. Keep build evidence
separate from installation, signing or publication. Those actions are
outside this plan. Update the setup or troubleshooting guide if needed.

## Execution and acceptance

Apply [AGENTS.md](../../AGENTS.md) and the [review workflow](../development/agentic-change-review.md).
Get an independent `change_reviewer` plan review. Establish a recoverable
baseline with one `regression_controller` and reuse it after each stable
change or correction. Assign implementation to `code_worker` with one writer.
Require fresh patch and integrated `final_reviewer` reviews. The coordinator
checks results and decides acceptance. Keep [Git operations](../development/git-workflow.md)
separate.

Select only [essential checks](../development/testing.md). Prefer extending
the existing module-copy check or a focused [core builder case](../../services/tts/tests/test_release_core.py)
if it can detect the actual drift cheaply. Avoid repeated builds on identical
inputs. Never include model files, archives, personal paths or audio in Git.

| Decision | State | Evidence to record |
| --- | --- | --- |
| Reproduction | Pending | Base, installed and staged identities, actual first failure |
| Source and release identity | Pending | Cause, selected remedy and reviewed byte changes |
| Acceptance | Pending | Ordinary rebuild, package checks, verdicts and limits |

Keep missing prerequisites and unverified steps open. Follow
[plan closure](../../.agents/PLANS.md) and [evidence retention](../development/evidence-retention.md)
when the combined candidate is accepted.
