# Integrated Review Report

- Review ID `P353-ADMIT-INT-R1`
- Task ID `P353`, milestone 5
- Verdict **CHANGES_REQUESTED**
- Base and reviewed HEAD `1283448f9b9635a730cb86f9a2fd7948576786a6` on `codex/agent-workflow-astra-63`
- Reviewed identities include the complete [P353-admit-r1-INPUT](candidate-admit-r1.md) plus the manifest itself at `??`, SHA-256 `c87f8be96e58abaaaf3e4fbcc60f0273eef452a0291889f293cd8194bc319254`, Git blob `137d697502b5cf55879c6cb6ac3b8ddaa33d4cab`.
- Identity recheck **PASS**. All 274 unique paths, statuses, hashes and filter-aware blobs matched before and after inspection. Branch, base, HEAD, complete delta and empty index remained stable. All three reserved records remained absent.

## Finding

**P3 — The shared smoke command rejects the current runtime.** [Shared runtime probes](../../../development/dependencies.md#shared-chatterbox-runtime-probes), lines 370–373, instruct maintainers to use `--package-version 7` with the candidate interpreter. The current [v9 validation procedure](../../../development/testing.md#local-chatterbox-v9-validation) links this section for its environment. Following the shared command against v9 reaches the filelock assertion in `scripts/test-chatterbox-runtime-smoke.py:145` and requires 4.2.1. The admitted interpreter contains 4.3.0. The version-specific commands at `testing.md:481–482` correctly select 9 and explain the successful host observations. Make the shared command version-specific or parameterize it explicitly, preserving historical v7 instructions.

## Outcome coverage

- **Dependency gates.** The five Cargo updates remain intact. Production audit, inventory, exact interpreter licences and weekly Windows resolution select v9. Filelock 4.3.0 replaces the pin responsible for 30 reported v7 advisories. The other 78 pins and four URL gaps remain unchanged. VF-0175 coverage includes a successful 79-package Windows plan and incompatible-wheel rejection.
- **Distribution and publication.** The [distribution evidence](distribution.md) resolves the earlier PerTh finding and verifies C05 identifiers, eight retained service modules, three disclosed vendor resources and separate voice models. Public prerelease `479138658` matches the preparation commit and all three approved parts. Admission rejects substituted metadata, sources, locks and assets. Injected partial-write recovery preserves prior authorities.
- **Native admission.** Only verified `cb/9` runs ordinarily through protocol v1. Consent, cancellation, reconfirmation, failed Check, successful retry without reacquisition, rediscovery, integrity and owned removal are covered. Retained v7 survives until explicit removal. Opt-in v8 preserves its own receipt, v7 lock and protocol v2 without download or removal. Windows resources and compiled NSIS fixtures agree.

## Test evidence reviewed

I inspected the [Windows host commands and results](admission.md) and raw receipts. I ran no tests or builds. Both Rust suites, four v8 controls, Python, TypeScript, Node, package checks and native probes passed. The initial portable command stopped at a test import. Corrected formatting, lint and typing passed, followed by separate successful remaining suites and build. The integrated acquisition log establishes local-copy bilingual GPU synthesis and cancellation. The reserved acquisition log supplies no result. Supervised startup observed no networking or audio writes.

The controller comparisons, earlier preparation approvals and `P353-ADMIT-R1` support the implementation findings. The [December audit](../../../development/findings/audits/2026-12-11-chatterbox-v9-admission.md) identifies two pre-existing maintenance cases that do not invalidate these results.

**Remaining uncertainty.** Four URLs lack advisory coverage. Six anonymous range samples establish partial access. Full HTTP transfer, installer lifecycle, human listening and signing remain unverified. The earlier English exit on another assembly remains unexplained.

**Required next action.** Correct the shared command, check affected guidance and renew both reviews on the revised candidate. Verify hosted checks separately on the authorized pushed revision. This report grants no Git or publication authority.
