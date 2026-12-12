# Change Review Report

- Review ID `P353-PKG-R2`
- Task ID `P353`
- Verdict **APPROVE** for local preparation only
- Base commit and reviewed HEAD both `8dd4139afa9c94bdf09062a37fb444a1e71d8571` on `codex/agent-workflow-astra-63`

**Reviewed paths and identities.** The complete [P353-package-r2-INPUT](candidate-package-r2.md) set plus the manifest itself at `??`, SHA-256 `126a9404e53f5fdb657866407140becee9b31492f85e5a0757c383fa82f61804`, Git blob `3906f3c9b864a4e8989291db4e793ae8de99e486`.

**Identity recheck.** PASS. All 255 unique paths matched their porcelain status, SHA-256 and filter-aware Git blob before and after inspection. Branch, base, HEAD, empty index and complete delta remained stable. The set contained 15 modified, 13 untracked, 150 ignored and 77 unchanged inputs.

**Acceptance review.** The [P353-PKG-R1](package-review-r1.md) finding is resolved. V9 generation and loading require the sole approved PerTh archive and matching source revision `ce86c49d029f42272c1902eccb675556b9ed2330`. The regenerated recipe, unchanged lock, inventory and final build agree. Tests reject stale provenance and substituted hosts or revisions even with an updated lock digest. The previous assembly fails the recipe check. The controller comparison agrees with this assessment.

Only filelock changes among the 79 dependency pins. V9 retains mandatory hashed synchronization, local-only receipts and acquisition and reconciliation guards. Eight frozen v3 modules and the v1 entry point remain intact. Only the canonical identifier changes within the nine reachable control schemas. Published v7 and opt-in protocol v2 candidate v8 retain their historical recipes and selectors.

**Test evidence reviewed.** I inspected the supplied Windows PowerShell logs and [corrected host results](local-package-r2.md) for Node 24.18.0, pnpm 11.15.1, uv 0.11.29 and Python 3.12.10. I ran no tests or builds.

- The focused provenance check went from five failures and one passing control to six passes. `pnpm.cmd test:chatterbox:v9:preparation` passed 139 tests. `pnpm.cmd test:python` passed 1,323 with two skipped. Python formatting, lint and typing, TypeScript formatting, inventory and v7/v8 authority checks passed. The [earlier native results](local-package.md) remain applicable because native, toolchain, runner and inventory inputs are unchanged. After the earlier storage-related interruption, both Rust variants passed with 208 and 207 tests.
- `pnpm.cmd package:chatterbox-optional:v9 --output-root $root` produced final ZIP SHA-256 `0888dd7ecfa421210aba4f500a89bd5fd3bdad4d05363d27b1efc92a78052312`. The receipt and artifact comparison confirm the recipe, lock, all 79 installed versions, four direct URL identities, nine service sources and three ordered parts. `pnpm.cmd package:chatterbox-optional:v9:check-local --output-root $root` passed after the probes with both distribution flags false.
- `pnpm.cmd test:chatterbox:v9:identifiers` passed 52 checks and 36 ASCII continuations, resolving the original five mismatches per field. The wrong-schema-hash control failed as intended. The v9 lock, dependency, runtime and msgpack security probes passed. Both language smokes passed on their first attempts with bounded finite PCM, cancellation and zero observed network attempts or audio writes.
- `pnpm.cmd audit:chatterbox:v9` exited 0 with 75 scanned and four URL skips. `pnpm.cmd audit:release` and `pnpm.cmd audit:chatterbox:v7` exited 1 solely on the 30 published filelock 4.2.1 advisories. Node, Rust, base Python and Piper passed.

**Findings.** None remaining in the reviewed scope.

**Remaining uncertainty.** The earlier English process exit `0xC0000005` remains unexplained. The four direct URLs remain outside advisory coverage. Local observations establish no general reliability, installed desktop behavior or published v7 C05 acceptance.

**Required next action.** Proceed to independent integrated review. Production acceptance remains blocked on the published v7 findings. This approval grants no Git, publication or admission authority.
