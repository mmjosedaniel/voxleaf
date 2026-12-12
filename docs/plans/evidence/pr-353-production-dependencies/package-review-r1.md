# Change Review Report

- Review ID `P353-PKG-R1`
- Task ID `P353`
- Verdict **CHANGES_REQUESTED**
- Base commit and reviewed HEAD both `8dd4139afa9c94bdf09062a37fb444a1e71d8571` on `codex/agent-workflow-astra-63`

**Reviewed paths and identities.** The complete [P353-package-r1-INPUT](candidate-package-r1.md) set plus the manifest itself at `??`, SHA-256 `ce3110eb9c256ef87179287ec0c0c19e30264a221a061a15e8e5f0c979654c2b`, Git blob `ce5be37237e22f494617f0c899c794b57804dfaa`.

**Identity recheck.** PASS. All 197 unique paths matched their porcelain status, SHA-256 and filter-aware Git blob before and after inspection. Branch, base, HEAD, empty index and complete delta remained stable. There were 15 modified, 10 untracked, 95 ignored and 77 unchanged inputs. All three reserved terminal records were absent.

## Finding

**P2 — The new v9 source manifest identifies the wrong PerTh revision.** `chatterbox_authority.py` in `security_source_manifest` copies v7 provenance and `load_source_manifest` requires the historical `PERTH_SOURCE` value. Consequently `source-manifest-v9.json:51` identifies `ce86c2b567491eef3108ed3c137bd7bf1ddda52e`, while `chatterbox-v9/requirements.lock:1011`, the inventory and `v9-build-c05.log:63` identify `ce86c49d029f42272c1902eccb675556b9ed2330`. The assembled runtime manifest binds both conflicting files. `check-local` accepts them because it checks each against its repository copy. The artifact comparison checks the URL against inventory without comparing its revision with the recipe. `test_chatterbox_v9_preparation.py:45` expressly inherits the old provenance.

The discrepancy predates v9 in v7. Reproducing it in the new package gives maintainers a conflicting source reference for one of the four packages outside advisory coverage. The installed dependency and lock agree. Preserve their pins, hashes and all historical authorities. Make v9 alone generate and require the actual locked PerTh revision, assert agreement with the lock and reject the stale source reference. Regenerate the recipe, rebuild and recheck the resulting artifact and affected evidence.

## Acceptance review

The native lock and inventory changes are confined to the five planned crates. The v9 lock changes only filelock to 4.3.0 and its hashes. V7 remains the ordinary release, audit and inventory selection. V8 retains its separate protocol v2 path and v7 lock. V9 requires hashed synchronization and rejects acquisition and reconciliation before dispatch. The unsupported layout test moves to version 10 while new tests cover version 9, corrupt sources, receipt and part changes.

Only v9 selects the 38,079-byte C05 registry from `426ec7df2aa5d67d0aacfd2654035547985cdccd`. The other eight service modules retain their v3 identities. Within the nine reachable v1 schemas only the primitive identifier changes. The host-profile change is outside that graph. The protocol and entry point remain v1. The prior [configuration review](config-review-r1.md) and controller comparisons support these preservation conclusions. Their scope and comparisons did not establish agreement between the PerTh recipe and lock revisions.

## Test evidence reviewed

I inspected the supplied Windows PowerShell evidence and [host observations](local-package.md) for Node 24.18.0, pnpm 11.15.1, uv 0.11.29, Python 3.12.10 and Cargo 1.97.1. I ran no tests or builds.

- `pnpm.cmd test:chatterbox:v9:preparation` reported 135 passes. `pnpm.cmd test:python` reported 1,319 passes and two skips. `pnpm.cmd typecheck:python` passed on 198 files. The coordinator reported passing Python formatting, lint and standalone Ruff checks for the identifier probe.
- `pnpm.cmd inventory:release:check`, `pnpm.cmd format:check:rust`, `pnpm.cmd lint:rust` and `pnpm.cmd format:check:typescript` passed. After a low-storage run with native failures and a stalled fixture, unchanged `pnpm.cmd test:rust` passed 208 default and 207 release-locked tests, with nine and ten ignored. The exact cause of the earlier stall was not established.
- `pnpm.cmd audit:chatterbox:v9` exited 0 with 75 scanned and four URL skips. `pnpm.cmd audit:release` and `pnpm.cmd audit:chatterbox:v7` exited 1 on the 30 published filelock 4.2.1 advisories. Node, Rust, base Python and Piper passed. The v7 source and acquisition checks and v8 source check passed.
- `pnpm.cmd package:chatterbox-optional:v9 --output-root $root` produced ZIP SHA-256 `dbbd6bb0bc787a00e718d3ce278ac72792b6fc09bf504012148cbabe6349c155`. The receipt records three ordered parts and both distribution flags false. `pnpm.cmd package:chatterbox-optional:v9:check-local --output-root $root` passed twice. The stale build failed source verification.
- `pnpm.cmd test:chatterbox:v9:identifiers` reproduced five mismatches per field on the old interpreter. The rebuild passed all 52 checks, including 16 exact acceptances, 36 expected rejections and 36 ASCII continuations. The wrong-schema-hash control failed as intended.
- `pnpm.cmd test:chatterbox:v9:security --temporary-root $scratch` and the dependency, runtime and v7 msgpack probes passed. Successful Spanish and English smoke runs observed bounded finite PCM, cancellation, zero network attempts and zero audio writes.

**Remaining uncertainty.** The first English process exited `0xC0000005` before reporting. The isolated retry and full bilingual repeat passed without establishing a cause. These observations establish no reliability, installed desktop, published v7 C05 or general production acceptance.

**Required next action.** Correct and re-review v9 provenance on a newly frozen candidate. Keep production acceptance blocked on the published v7 findings. This report grants no Git, publication or admission authority.
