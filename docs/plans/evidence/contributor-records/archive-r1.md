# Change Review Report

**Review ID** CR4-REVIEW-R1

**Task ID** CR4

**Verdict** CHANGES_REQUESTED

**Base and reviewed HEAD** `8c830ba4313c92c2f40b67398c99a7f69411b469`

**Reviewed paths and identities** `tmp/evidence/contributor-archive/CR4.json`, ID `CR4`, SHA-256 `75c30304718a275794453170ba485b302c3402145822e7cf99767b2e1433baac`.

**Identity recheck** PASS. All 1,185 entries, 399 changes, HEAD and empty index matched before and after review. Both reserved reports remained absent.

**Acceptance review** All 340 deleted blobs match shared ancestor `b3b20ab7fd9d4ec5b5a8a45bfcec792604213627`. All 356 citations resolve to 239 files or directories. Reversing the references reproduced all 57 historical plan bodies byte-for-byte. The original plans support title-free lookup, and the prior 14 entries and contributor verdicts remain available. Two protected dependencies were missed.

**Test evidence reviewed** Coordinator-reported host PowerShell with Node 24.18.0 and pnpm 11.15.1. `git diff --check`, `pnpm.cmd check:evidence` and `pnpm.cmd test:evidence` exited 0 with 34/34 tests passing. Host Python checks covered recovery, rejection cases, links, rendered titles, visible text and protected inputs. No runtime checks apply.

**CR4-F1 · P2** `docs/plans/evidence/five-pass-audit/review-CI-R1.md`. `docs/development/dependencies.md:208` directs readers to the current RustSec assessment. Its `ci-follow-up.md:79–80` explicitly depends on an accompanying independent report. The patch removes that report, `FPA-CI-CR-R1-20261112`, without a specific citation from either document or the recovery table. This disconnects the maintained security evidence from its independent assessment. Retain the report in place.

**CR4-F2 · P2** `docs/plans/evidence/ci-reliability-and-dependency-updates/implementation-manifests.md`. The retained release-audit reviews `ci-m4-r01.md` through `ci-m4-r03.md` and both M5 reviews identify temporary manifests by digest. The deleted file contains the matching reconstruction blocks and encoding instructions. Moving it to history removes the portable inputs of retained release reviews from the checkout, contrary to milestone 4’s dependency protection. Keep the manifest file and its original plan link in place.

**Remaining uncertainty** No permanent loss was observed. Git recovery succeeds for both dependencies.

**Required next action** Restore the two dependencies, update the affected counts and references, check retained authorities for equivalent prose and digest dependencies, then resubmit the corrected candidate with refreshed host evidence.
