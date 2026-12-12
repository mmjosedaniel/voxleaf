# Change Review Report

Review ID: `P353-CONFIG-R1`  
Task ID: `P353`  
Verdict: **APPROVE** for local dependency preparation only  
Base commit and reviewed HEAD: `8dd4139afa9c94bdf09062a37fb444a1e71d8571` for both on `codex/agent-workflow-astra-63`

**Reviewed paths and identities.** The complete 74-path set in [P353-config-r1-INPUT](candidate-config-r1.md), plus the manifest itself at `??`, SHA-256 `1a7b477f1892ba5fc70259865dc03c7440a82928fdfdca71b99caeba9becdce4`, Git blob `0e5b7d1ddc88caae44bd00c7706db27485f5edbd`.

**Identity recheck.** PASS. Before and after inspection, all 75 unique paths matched their statuses, SHA-256 values and filter-aware blobs. Branch, base, HEAD, empty index and complete worktree delta remained stable. The reserved report path was absent.

**Acceptance review.** The Cargo lock and generated inventory change only serde_json to 1.0.157, serde, serde_core and serde_derive to 1.0.230, and pin-project-lite to 0.2.19, with matching checksums and Cargo lock digest. This clears the three reported Rust advisories and replaces four withdrawn versions without relaxing scanner policy. The v9 proposal changes only filelock from 4.2.1 to 4.3.0 and its two hashes. All 78 other pins and hash sets remain intact. The release audit, inventory and both v7 and local v8 packaging still use the v7 lock. No production selector, source, test assertion or release exception changed.

**Test evidence reviewed.** The coordinator supplied Windows PowerShell results for the frozen configuration with Node 24.18.0, pnpm 11.15.1, Cargo 1.97.1, cargo-audit 0.22.2 and uv 0.11.29. I inspected the supplied receipts and did not run checks.

- `pnpm.cmd inventory:release`, `pnpm.cmd inventory:release:check`, `pnpm.cmd format:check:rust`, `pnpm.cmd lint:rust`, `pnpm.cmd test:rust` and `pnpm.cmd format:check:typescript` passed. Rust default and release-locked runs reported 208 and 207 passed, 9 and 10 ignored, respectively. Both passed strict duplicate-key rejection and protocol-version checks.
- `uv run --project services/tts --locked pytest services/tts/tests/test_release_dependency_graphs.py` reported 30 passed and a cache-write warning. The tests retain explicit v7 policy and inventory assertions. The v7 source and acquisition checks and v8 source check passed.
- Two `pnpm.cmd package:chatterbox-optional:v9:lock` runs produced identical bytes. The empty-target Windows Python 3.12 hash-required dry run resolved 79 packages. `python -B tmp/evidence/pr353-dependency-refresh/compare.py`, scoped link and identity checks, `pnpm.cmd check:evidence` and `git diff --check` passed.
- `pnpm.cmd audit:chatterbox:v9` exited 0 with no reported findings and the same four URL skips. `pnpm.cmd audit:chatterbox:v7` and `pnpm.cmd audit:release` exited 1 on the 30 published filelock findings. The release audit passed Node, base Python, Piper and Rust with all nine expected Rust warnings, five Windows-reachable.

**Findings.** None in the reviewed scope.

**Remaining uncertainty.** The four direct URLs still require manual provenance review. Dependency resolution establishes no packaged runtime behavior, delivery or hosted CI result.

**Required next action.** None for this milestone. Keep production acceptance blocked on the published v7 findings. A successor requires separate packaging, verification, publication authority, admission review and a passing production audit. This report grants no Git or release authority.
