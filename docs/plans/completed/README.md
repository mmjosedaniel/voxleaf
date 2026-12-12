# Completed plans

Use the [roadmap](../roadmap.md) for current priorities. Each plan records
its own decisions, approvals, failures and limits. Passing CI or a local test
applies to the recorded revision, artifact and environment. Check the main
branch for incorporation and the [current release assessment](../../development/release-security-and-distribution.md#current-assessment)
before making a support claim.

Move finished plans here after validation and final decisions. Add a short
link under the relevant topic. Keep later work in its own plan or ADR and
link follow-ups without rewriting the original outcome. Follow the
[evidence retention policy](../../development/evidence-retention.md).

## Completed plans

[Product milestones](#product-milestones) · [Contributor workflow](#contributor-workflow-and-validation)
· [Releases](#releases-security-and-dependencies) · [Findings](#findings-and-follow-ups)
· [Maintenance](#code-organization-and-maintenance) · [Archived reviews](#archived-documentation-reviews)

### Product milestones

- [M001 · Engineering foundation](M001-engineering-foundation.md)
- [M002 · Shared contracts and test harness](M002-shared-contracts-and-test-harness.md)
- [M003 · Secure EPUB ingestion and document model](M003-secure-epub-ingestion-and-document-model.md)
- [M003.1 · EPUB 2 and NCX compatibility](M003-001-bounded-epub2-and-ncx-compatibility.md)
- [M004 · Reflowable reader and position restoration](M004-reflowable-visual-reader-and-position-restoration.md)
- [M004.1 · Native WebDriver startup smoke](M004-001-native-webdriver-startup-smoke.md)
- [M005 · Narration text preparation](M005-narration-text-preparation.md)
- [M006 · Local TTS feasibility and profiles](M006-local-tts-feasibility-and-engine-profiles.md)
- [M006.1 · Profile blocker](M006-001-local-tts-profile-blocker-resolution.md)
- [M006.2 · Qwen short segments and batch feasibility](M006-002-qwen-short-segment-batch-feasibility.md)
- [M007 · Local TTS service and process protocol](M007-local-tts-service-and-process-protocol.md)
- [M008 · Adaptive prebuffering](M008-bounded-adaptive-prebuffering.md)
- [M008.1 · Boundary-aware audio transitions](M008-001-boundary-aware-audio-transitions.md)
- [M009 · Synchronized reading and narration](M009-synchronized-reading-and-narration.md)
- [M009.1 · Reader experience](M009-001-reader-experience-stabilization.md)
- [M010 · Hardware profiles, fallback and resilience](M010-hardware-profiles-fallback-and-operational-resilience.md)
- [M010.1 · Bilingual narration and candidate screening](M010-001-bilingual-narration-and-candidate-screening.md)
- [M010.2 · Reader settings and playback controls](M010-002-reader-settings-and-playback-controls.md)
- [M011 · Packaging and MVP release validation](M011-package-validate-and-release-mvp.md)

### Contributor workflow and validation

- [Reduce routine contributor records](contributor-records.md)
- [Contributor workflow and Astra 6.3](agent-workflow-astra-63.md)
- [Codex contributor model rollout](codex-model-rollout.md) · [historical source comparison](README.md#archived-documentation-reviews "git show b3b20ab7fd9d4ec5b5a8a45bfcec792604213627:docs/plans/evidence/codex-model-rollout/historical-comparison.md") · [archived diagram review](#archived-documentation-reviews)
- [Agent guidance simplification](agent-guidance-simplification.md)
- [Documentation consolidation and review closeout](documentation-consolidation-and-review-closeout.md)
- [Development guidance and Chatterbox command clarity](development-guidance-and-command-clarity.md)
- [Findings registry and cumulative logic-audit workflow](findings-registry-and-audit-workflow.md)
- [Test integrity and lifecycle harness safety](test-integrity-and-harness-safety.md) · main `26ecd6c` (#271)
- [Documentation consistency and historical tooling](documentation-consistency-and-historical-tooling.md) · planning `5b93ced`
- [`refactor-validation-efficiency.md`](refactor-validation-efficiency.md)
- [PR #229 evidence retention](pr-evidence-retention.md)
- [Portfolio readiness and presentation](portfolio-readiness-and-presentation.md)
- [Portfolio maintainability review](portfolio-maintainability-review.md)

### Releases, security and dependencies

- [Production dependency correction for PR 353](pr-353-production-dependencies.md)
- [CI reliability and dependency updates (VF-0174–0185)](ci-reliability-and-dependency-updates.md)
- [Windows build privacy](windows-build-privacy.md)
- [Chatterbox V7 msgpack security refresh](chatterbox-msgpack-security-refresh.md) · integration `5695f4ed4a52885e6d6aa03976d23b5c34defde8`
- [Chatterbox v6 filelock/setuptools refresh](chatterbox-filelock-setuptools-security-refresh.md)
- [Chatterbox certifi and Pillow update](chatterbox-certifi-pillow-security-refresh.md) · integration `194846a` (#266)
- [Optional download diagnostics](optional-download-diagnostics.md) · [v5 refresh](chatterbox-certifi-pillow-security-refresh.md)
- [Piper ONNX Runtime PR #249](piper-onnxruntime-pr-249.md)
- [Piper runtime PR #218](piper-runtime-pr-218.md)
- [Piper ONNX Runtime PR #219](piper-onnxruntime-pr-219.md) · its Piper 1.4.2 baseline predates PR #218
- [Development toolchain PR #222](development-toolchain-pr-222.md)
- [Legacy runtime cleanup](legacy-runtime-cleanup.md)
- [Chatterbox security dependencies](chatterbox-security-dependency-refresh.md)

### Findings and follow-ups

- [Hidden navigation label titles (VF-0145)](hidden-navigation-label-titles.md)
- [November 23 corrections (VF-0145 deferred to the follow-up)](november-23-findings-corrections.md) · [Implementation review](../evidence/november-23-findings/implementation-review-r03.md)
- [November 17 corrections (VF-0093–0132)](november-17-findings-corrections.md) · [Implementation approval](../evidence/november-17-findings/implementation-review-r05.md)
- [Reader Stop and quality follow-up (VF-0074, VF-0082)](reader-stop-quality-follow-up.md) · delivered in `cafb59e` · main `e85837d` (#325) · [R02 approval and closeout](../evidence/reader-stop-quality-follow-up/closeout-r02.md) · [PR #325 test-call and fixture-path corrections](../evidence/reader-stop-quality-follow-up/ci-follow-up.md) · [PR #325 browser manual-gesture correction](../evidence/reader-stop-quality-follow-up/ci-browser-follow-up.md) · [PR #325 native link assertion correction](../evidence/reader-stop-quality-follow-up/ci-symlink-follow-up.md) · [PR #325 unsafe lock preflight correction](../evidence/reader-stop-quality-follow-up/ci-lock-preflight-follow-up.md)
- [Five-search corrections (VF-0074 inconclusive, VF-0082 excluded at closeout)](five-search-findings-minimal-corrections.md) · delivered in `c407cfa` · main `e85837d` (#325) · [R04 approval and closeout](../evidence/five-search-findings/execution-closeout-r04.md)
- [Four-pass findings corrections](four-pass-findings-corrections.md)
- [Deep validation (VF-0034–0055, including the VF-0050 diagnostic decision)](deep-findings-minimal-corrections.md) · implemented in `1058d99` · main `fa2ff5d` (#316) · [Results](../evidence/deep-findings-minimal-corrections/results.md) · [Installer helper CI follow-up](../evidence/deep-findings-ci-follow-up/acceptance.md)
- [Chat findings, recovery and contracts](chat-findings-recovery-and-minimal-corrections.md) · main `403eb27` (#314)
- [Passage navigation and preference reflow](passage-navigation-minimal-corrections.md) · main `693b0fc` (#313)
- [Five-pass audit and corrections](five-pass-audit-revalidation-and-corrections.md) · main `a8a61df` (#312) · [Execution ledger](../evidence/five-pass-audit/execution-ledger.md)
- [Reader position and image lifecycle minimal corrections](reader-position-and-image-lifecycle.md) · main `4baeddb` (#311)
- [Deep chat audit and evidence reuse (DCR-02 withdrawn)](deep-chat-audit-minimal-corrections.md) · main `2e464da` (#310) · [Execution ledger](../evidence/deep-chat-audit/execution-ledger.md)
- [EPUB text budget, opening cancellation and reflow investigation](epub-budget-cancellation-and-reflow-follow-up.md) · main `75deb2c` (#307) · [Execution ledger](../evidence/epub-budget-cancellation-reflow/execution-ledger.md)
- [Minimal corrections for confirmed chat findings](confirmed-chat-findings-minimal-corrections.md) · main `426ec7df2aa5d67d0aacfd2654035547985cdccd` (#306) · [Residual C05 criterion](../../development/tts-service-organization.md#pending-runtime-maintenance)
- [Minimal follow-up to the eight chat audit rounds](chat-audit-minimal-follow-up.md) · main `78db4f8` (#305) · [CI follow-up](../evidence/chat-audit-minimal-follow-up/ci-follow-up.md)
- [Revalidated chat findings (RCF)](revalidated-chat-findings-minimal-corrections.md) · main `7820db6` (#304)
- [Residual audit corrections](residual-audit-corrections.md) · main `5e4c44b` (#303)
- [Narration settings lifecycle corrections](narration-settings-lifecycle-corrections.md) · main `59cc2e0` (#302)
- [Settings and packaging minimal corrections](settings-packaging-minimal-corrections.md) · main `d1c3d18` (#297)
- [Narration boundaries and navigation (BNC)](narration-boundary-navigation-corrections.md) · main `85dd916` (#296)
- [Reader placement, JPEG density and audible-start corrections](reader-image-audibility-minimal-corrections.md) · main `c5617ad` (#295) · [CI follow-up](../evidence/reader-image-audibility-corrections/ci-follow-up.md)
- [Visible locators and Unicode numeric compounds (VUC)](visible-locator-unicode-compound-corrections.md) · main `f2870ff` (#294)
- [Eight revalidated findings (R8)](eight-revalidated-findings-minimal-corrections.md) · main `f533090` (#293)
- [Four verified findings (F4)](four-finding-minimal-corrections.md) · main `bc3cc9f` (#292)
- [Minimal playback state corrections](minimal-playback-state-corrections.md) · main `d4622a1` (#291) · [CI follow-up](../evidence/minimal-playback-state-corrections/ci-follow-up.md) · [Native restart follow-up](../evidence/minimal-playback-state-corrections/ci-restart-follow-up.md)
- [Minimal playback audit corrections](minimal-playback-audit-corrections.md) · main `602157f` (#290) · [CI follow-up](../evidence/minimal-playback-audit-corrections/ci-follow-up.md)
- [Seven-finding minimal corrections](seven-finding-minimal-corrections.md) · main `33284dd` (#289) · [CI follow-up](../evidence/seven-finding-minimal-corrections/ci-follow-up.md) · [Cancellation fixture](../evidence/seven-finding-minimal-corrections/ci-cancellation-fixture-follow-up.md)
- [Eight corrections (EFC)](eight-finding-minimal-corrections.md) · main `499338f` (#288)
- [Six verified audit corrections](six-finding-audit-corrections.md) · PR #287 · [Windows CI follow-up](../evidence/six-finding-audit-corrections/ci-follow-up.md)
- [Minimal audit findings corrections](minimal-audit-findings-corrections.md) · [PR #286 CI follow-up](../evidence/minimal-audit-findings-corrections/ci-follow-up.md)
- [Static audit follow-up](static-audit-follow-up.md) · main `cdeb363` (#285)
- [Revalidated audit corrections](revalidated-audit-corrections.md) · main `65b19fb` (#284)
- [Verified chat audit corrections](verified-chat-audit-corrections.md) · main `f38164d` (#283)
- [Validated audit follow-up](validated-audit-follow-up.md) · main `ab6a609` (#282)
- [Static-audit corrections](static-audit-corrections.md) · main `cd4d160` (#281)
- [Validated chat findings corrections](validated-chat-findings-corrections.md) · main `4942ac7` (#280)
- [Narration and Chatterbox correctness](narration-chatterbox-correctness.md) · main `bd2cbb9` (#278)
- [Minimal lifecycle correctness follow-up](lifecycle-correctness-follow-up.md) · main `fd333f6` (#277)
- [Narration logic corrections](narration-logic-corrections.md) · main `2f0ff21` (#276)
- [Confirmed logic and lifecycle corrections](confirmed-logic-bugfixes.md) · PR #272 · [CI/privacy](../evidence/confirmed-logic-bugfixes/ci-nsis-follow-up.md) · [dependency-audit follow-up](../evidence/confirmed-logic-bugfixes/dependency-audit-follow-up.md)
- [Reader, narration and acquisition fixes](reader-narration-acquisition-bugfixes.md) · PR #266
- [Narration state and optional package](narration-state-and-optional-package-corrections.md)
- [Reader and narration fixes](reader-narration-bugfixes.md)

### Code organization and maintenance

- [Desktop responsibility refactors](desktop-responsibility-refactors.md) · [package ledger](../evidence/desktop-responsibility-refactors/package-01.md)
- [Python quality validation](python-quality-validation-readability.md)
- [Rust functions](rust-function-readability.md)
- [TypeScript functions](typescript-function-readability.md) · implemented in `ed5227d`
- [Services readability CI repair](services-function-readability-ci-repair.md) · PR #253
- [Services functions](services-function-readability.md)
- [Native Rust functions](native-rust-function-readability.md)
- [Desktop UI logic](desktop-ui-logic-readability.md)
- [App restoration derivations](app-restoration-derivations.md)
- [Application structure follow-up](apps-organization-follow-up.md)
- [Desktop state subscription hooks](desktop-state-subscription-hooks.md)
- [Conditional app presentation](app-conditional-presentation.md)
- [App preference effects](app-preference-effects-readability.md) · [Windows child-reaping test repair](../evidence/native-child-reaping-test-repair/README.md)
- [App hardware effects](app-hardware-effects-readability.md)
- [App readability](app-readability.md)
- [TTS adapter layout](tts-adapter-layout.md)
- [TTS service organization](tts-service-organization.md)
- [Desktop source organization](desktop-source-organization.md)
- [Linux Rust test comparison](linux-rust-test-comparison.md) · source `5401f899e3ffabfc8f3e79873bc0b5fa45b11155`
- [Native Rust tests](native-rust-test-layout.md)
- [Native Rust modules](native-rust-module-organization.md)
- [Residual code cleanup](residual-code-cleanup.md)
- [Bootstrap tests](bootstrap-test-cleanup.md)
- [Bounded settings and Chatterbox modules](bounded-settings-and-chatterbox-modularization.md)
- [TypeScript maintainability batch (2026-08-03)](typescript-maintainability-batch-20260803.md)

## Archived documentation reviews

Older administrative reports are available in the original Git snapshot.
A plan link to this section has its exact command in the link title. Hover
over it or view the Markdown source. Run the command from the repository root.

If your reader hides titles, replace `<plan>` with the original plan name.
List the collection or search it for an ID, digest or phrase in place of
`<text>`. To read a report, replace `<entry>` with its path relative to
`docs/plans/evidence/`. These commands leave your checkout unchanged.

```powershell
git show b3b20ab7fd9d4ec5b5a8a45bfcec792604213627:docs/plans/completed/<plan>.md
git ls-tree -r --name-only b3b20ab7fd9d4ec5b5a8a45bfcec792604213627 -- docs/plans/evidence/
git grep -n -F -e '<text>' b3b20ab7fd9d4ec5b5a8a45bfcec792604213627 -- docs/plans/evidence/
git show b3b20ab7fd9d4ec5b5a8a45bfcec792604213627:docs/plans/evidence/<entry>
```

Use a clone containing this commit. For an entire review chain, read the
plan and its reports at the same revision. Later decisions stay in their
respective plans. The table below also locates approvals described only in prose.

| Plan or task | Entries in review order |
| --- | --- |
| [App restoration](app-restoration-derivations.md) | `app-restoration-derivations/documentation-01.md`, `app-restoration-derivations/documentation-02.md` |
| [Contributor diagram](codex-model-rollout.md) | `codex-model-rollout/workflow-diagram-review.md`, `codex-model-rollout/workflow-diagram-closeout.md` |
| [Subscription hooks](desktop-state-subscription-hooks.md) | `desktop-state-subscription-hooks/doc-close-01.md` |
| [Reader UI corrections](desktop-ui-logic-readability.md) | `desktop-ui-logic-readability/documentation-review.md`, `desktop-ui-logic-readability/documentation-final-03.md` |
| Documentation status update | `documentation-status-sync/review-r01.md`, `documentation-status-sync/review-r02.md`, `documentation-status-sync/closeout-r02.md` |
| [Findings registry](findings-registry-and-audit-workflow.md) | `findings-registry/review-closeout-r2.md`, `findings-registry/review-fit-r4.md` |
| [November 17 findings](november-17-findings-corrections.md) | `november-17-findings/plan-closeout-r02.md` |
| [TTS service organization](tts-service-organization.md) | `tts-service-organization/DOC-CLOSE-01.md` |

## Superseded historical plans

- [`synchronized-reader-and-startup-buffer.md`](synchronized-reader-and-startup-buffer.md): original broad proposal, archived byte-for-byte. Focused M004, M008, M009 and M009.1 plans own the implemented reader, restoration, buffering and synchronization evidence. Its old pending statuses are historical, not unfinished work. Incoming links point directly to this archived copy.
