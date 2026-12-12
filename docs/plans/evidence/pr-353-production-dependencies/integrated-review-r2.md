# Integrated Review Report

- Review ID `P353-INT-R2`
- Task ID `P353`
- Verdict **APPROVE** for local preparation only
- Base commit and reviewed HEAD both `8dd4139afa9c94bdf09062a37fb444a1e71d8571` on `codex/agent-workflow-astra-63`

**Reviewed paths and identities.** The complete [P353-package-r2-INPUT](candidate-package-r2.md) set plus the manifest itself at `??`, SHA-256 `126a9404e53f5fdb657866407140becee9b31492f85e5a0757c383fa82f61804`, Git blob `3906f3c9b864a4e8989291db4e793ae8de99e486`.

**Identity recheck.** PASS. All 255 unique paths matched their porcelain status, SHA-256 and filter-aware Git blob before and after inspection. The 15 modified, 13 untracked, 150 ignored and 77 unchanged paths, branch, HEAD and empty index remained stable. All three reserved records were absent.

## Outcome coverage

- **Production audit.** The five planned Cargo updates and matching inventory clear the three reported Rust advisories and replace four withdrawn versions. The scanner retains its nine expected warnings, five Windows-reachable. Node, base Python and Piper passed. `pnpm.cmd audit:release` and `pnpm.cmd audit:chatterbox:v7` correctly exited 1 on 30 published filelock 4.2.1 findings. Production still selects v7. Opt-in v8 retains its v7 lock and protocol v2 entry point.
- **Local v9.** The reproducible Windows lock changes only filelock to 4.3.0 and its hashes. `pnpm.cmd audit:chatterbox:v9` exited 0 with 75 scanned and four URL skips. The [P353-PKG-R1](package-review-r1.md) finding is resolved. Generation and loading require the sole PerTh archive and matching revision `ce86c49d029f42272c1902eccb675556b9ed2330`. Stale provenance, substituted origins and revisions fail. Mandatory hashed synchronization and local-only acquisition and reconciliation guards remain intact.
- **CCF-C05.** V9 retains eight frozen v3 modules and the protocol v1 entry point. Only the canonical identifier changes within the nine reachable control schemas. Missing, corrupt or stale sources fail before synchronization. The [earlier package](local-package.md) disagreed on five vectors per field. The corrected embedded decoder passed 52 checks across `requestId` and `segment.sessionId`, including 16 exact acceptances, 36 expected rejections and 36 successful ASCII follow-ups. The wrong-schema-hash control failed as intended. These continuations exercise the decoder directly.
- **Artifact and execution.** The [final post-format build](local-package-r2.md) produced ZIP SHA-256 `0888dd7ecfa421210aba4f500a89bd5fd3bdad4d05363d27b1efc92a78052312`. All 79 installed versions, four URL identities, nine service sources and three ordered parts agree. Differences from the preceding C05 assembly were confined to the recipe and 20 `RECORD` files covering 25 excluded wrappers. Both distribution flags remain false. Real lock, dependency, runtime and msgpack probes passed. Synthetic Spanish and English GPU runs passed on their first attempts with bounded finite PCM, cancellation and zero observed network attempts or audio writes. The subsequent local integrity check passed.

## Test evidence reviewed

I inspected supplied Windows PowerShell evidence for Node 24.18.0, pnpm 11.15.1, uv 0.11.29, Python 3.12.10 and Cargo 1.97.1. I ran no tests or builds.

- `pnpm.cmd test:chatterbox:v9:preparation` passed 139 tests. `pnpm.cmd test:python` passed 1,323 with two skipped. Formatting, lint, typing, inventory, historical authority checks and 30 dependency graph tests passed.
- Unchanged native inputs support reuse of Rust formatting, both Clippy modes and `pnpm.cmd test:rust`. After the interrupted low-space run, the unchanged repeat passed 208 default and 207 release-locked tests, with nine and ten ignored respectively.
- The coordinator reported post-milestone exits of 0 for `pnpm.cmd inventory:release:check`, `pnpm.cmd package:chatterbox-optional:v9:check-source` and `pnpm.cmd test:chatterbox:v9:identifiers` against runtime manifest SHA-256 `9ddfeadc292c04405188c1a68e1a1b54c8b793c0e37f71ce4233efdfd7692142`.

**Findings.** None remaining in scope. The [configuration review](config-review-r1.md), controller comparisons and supplied [P353-PKG-R2](package-review-r2.md) verdict agree with this assessment.

**Remaining uncertainty.** The earlier English exit `0xC0000005` remains unexplained despite successful isolated and bilingual repeats. The exact cause of the interrupted native run remains unconfirmed. Four direct URLs lack advisory coverage. No hosted CI, installed desktop, human listening, general reliability or published v7 C05 acceptance is established.

**Required next action.** Keep production acceptance blocked on the published v7 findings. Any successor publication and admission require separate authorization, matching release evidence and a passing production audit. This verdict grants no Git, download, signing or publication authority.
