# Change Review Report

- Review ID `P353-DIST-R1`
- Task ID `P353`, milestone 3
- Verdict **APPROVE** for distribution preparation only
- Base and reviewed HEAD `7f9cf81f13a0e1cd9d9c3fdc100fe09514bdd677`
- Reviewed paths and identities include all of [P353-dist-r1-INPUT](candidate-dist-r1.md) plus the manifest itself, `??`, SHA-256 `2d11747d60b9c61f818e569cf4b8d6fee28dc20da4554f5b119630a3b042446c`, Git blob `474b4eeae63558ddfa9aca44fecd1927743ba15e`.
- Identity recheck **PASS**. All 152 paths, statuses, hashes and blobs matched before and after review. Branch and HEAD remained unchanged, the index stayed empty and both reserved records remained absent.

**Acceptance review.** The generator and loader require `mmjosedaniel/voxleaf` and `chatterbox-runtime-v9`. They reject stale local metadata and substituted targets. Historical authorities, ordinary v7 selection, opt-in v8, protocol v1, CCF-C05 and PerTh protections remain intact. V9 acquisition and reconciliation remain blocked. Both local receipt flags are false.

I independently matched the names, lengths and SHA-256 hashes of all three ordered parts and the 5,031,935,515-byte ZIP to the [distribution measurements](distribution.md#exact-local-build) and fresh receipt. The ZIP digest is `84aeab013c82746531032f710a26c6993295f8bb16eb7118e97088815a8e7a62`. The host inspection verified the disclosed PerTh model, two tokenizer examples and notices, excluded the six voice models and resolved all four scan hits against tracked or upstream files. The controller comparison agrees. The [prior approvals](closeout.md) cover only the earlier local package.

**Test evidence reviewed.** The [host commands and results](distribution.md) match the frozen inputs. Two expected failures and eight controls became ten passes. Preparation passed 143 tests and Python passed 1,327 with two skipped. Source, v7 acquisition, formatting, lint, typing, candidate audit, security probes, 52 identifier cases, 36 continuations, 26 combined vectors, bilingual GPU synthesis and cancellation, and post-probe integrity passed. I inspected supplied evidence without running tests or builds.

**Findings.** None.

**Remaining uncertainty.** Four direct URLs lack advisory coverage. Credential matching covered files under 8 MiB. The earlier English crash remains unexplained. Production still selects vulnerable v7. Public delivery and native admission remain unverified.

**Required next action.** Recheck the frozen identities and exact parts before the separately authorized release steps. Require public readback before integration. This verdict grants no Git, publication or native admission authority.
