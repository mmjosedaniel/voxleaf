# Integrated Review Report

- Review ID `P353-ADMIT-INT-R2`
- Task ID `P353`, milestone 5
- Verdict **APPROVE**
- Base and reviewed HEAD `1283448f9b9635a730cb86f9a2fd7948576786a6` on `codex/agent-workflow-astra-63`
- Reviewed identities include the complete [P353-admit-r2-INPUT](candidate-admit-r2.md) plus the manifest itself at `??`, SHA-256 `946d7fb99507b4dbe462e17267086098c1712f525b1c554423ee4500ea203c38`, Git blob `ba18ac1949844a69bba65f0f74d02e1037696fb8`.
- Identity recheck **PASS**. All 280 unique paths, statuses, SHA-256 values and filter-aware blobs matched before and after inspection. Branch, base, HEAD, complete delta and empty index remained stable. All three reserved records remained absent.

## Outcome coverage

The [R1 integrated finding](admission-integrated-r1.md) is resolved. Both [shared smoke commands](../../../development/dependencies.md#shared-chatterbox-runtime-probes) select v9 and match the Spanish and English validation procedures. Historical v7 retains its explicit selector and filelock 4.2.1 requirement. The plan preserves both prior verdicts and links the renewed reviews.

Manifest comparison and reconstruction of the earlier documentation hashes confirmed the bounded correction. Production code, tests, configuration, package inputs and previously inspected host evidence remain unchanged.

- **Dependency gates.** Production audit, inventory, licences and Windows resolution agree on v9 with filelock 4.3.0. The other 78 pins remain intact. VF-0175 covers successful Windows planning and incompatible-wheel rejection.
- **Distribution and publication.** The [distribution evidence](distribution.md) establishes corrected PerTh provenance, C05 identifiers, approved vendor resources and separate voice models. Public prerelease `479138658` matches the preparation commit and three approved parts. Metadata rejection and partial-write recovery remain covered.
- **Native admission.** Verified `cb/9` uses protocol v1. Consent, cancellation, reconfirmation, failed Check, retry without reacquisition, rediscovery and explicit removal retain their coverage. Historical v7 remains cleanup-only. Opt-in v8 retains its own receipt, v7 lock and protocol v2.

## Test evidence reviewed

Both distribution smoke logs report filelock 4.3.0, bounded PCM, cancellation and zero observed network attempts or audio writes. The [Windows host results](admission.md) remain applicable, including the corrected portable-check continuation, both Rust suites, compiled NSIS fixtures, exact native replays and supervised bilingual GPU startup. The coordinator reports successful command comparison, 103 scoped links, `pnpm.cmd check:evidence` and `git diff --check`. I ran no tests or builds.

**Findings.** None remaining in scope. The renewed `P353-ADMIT-R2` verdict agrees. The two previously identified maintenance cases remain separate.

**Remaining uncertainty.** Four direct URLs lack advisory coverage. Six public range samples establish partial access. Full HTTP delivery, v9 installer lifecycle, signing and human listening remain unverified. The earlier English exit on another assembly remains unexplained.

**Required next action.** Complete the reserved closeout and verify hosted checks on the separately authorized pushed revision. This verdict grants no Git or publication authority.
