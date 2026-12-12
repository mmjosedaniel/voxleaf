# Completed plans

- [Reduce routine contributor records](contributor-records.md) covers audit reporting, temporary output and recovery of retired material.

- [Production dependency correction for PR 353](pr-353-production-dependencies.md) records the Rust refresh, Chatterbox runtime v9 distribution, native admission and production audit.

- [Contributor workflow and Astra 6.3](agent-workflow-astra-63.md) covers role routing, regression controls and independent acceptance.

- [CI reliability, dependency updates and build efficiency](ci-reliability-and-dependency-updates.md) closes VF-0174 through VF-0185 and records the four required checks, dependency proposal results and measured runner times.

- [Desktop responsibility refactors](desktop-responsibility-refactors.md) records the five changes to host scenarios, appearance saves, viewport input, native cancellation and playback metrics. The [package ledger](../evidence/desktop-responsibility-refactors/package-01.md) records the combined Chromium, WebView2, Piper and foundation evidence.

- [Hidden navigation label titles](hidden-navigation-label-titles.md) implements the approved follow-up policy for VF-0145 and verifies chapter selection through Contents.

- [November 23 findings corrections](november-23-findings-corrections.md) accounts for 41 corrections and the deferred navigation-label policy in VF-0145. [Implementation review](../evidence/november-23-findings/implementation-review-r03.md)

- [Windows build privacy](windows-build-privacy.md) records the source handoff, the two rebuilt executables and the inspected installer.
- [November 17 findings corrections](november-17-findings-corrections.md) closed VF-0093 through VF-0132. The final two cases passed on a disposable Windows profile and the locally admitted Chatterbox v8 successor. [Implementation approval](../evidence/november-17-findings/implementation-review-r05.md)

Move finished ExecPlans here after their validation results and final decisions are recorded.

Completed plans are historical evidence. Do not edit them to describe a later implementation; create a new plan or ADR instead.

Use the [evidence retention policy](../../development/evidence-retention.md) for
supporting summaries, identities and archived raw captures. The
[PR #229 cleanup](pr-evidence-retention.md) is integrated in main.

This index maintains delivery summaries. Plans and receipts preserve the Git,
CI and test status at their original closeout. A main-branch commit establishes
incorporation. CI and runtime results belong to the recorded artifact, source and
environment. Link subsequent results here and retain the original records.
Superseded proposals are listed separately and must not be scheduled for execution.

## Completed plans

- [Codex contributor model rollout](codex-model-rollout.md) records the role migration and fresh-session checks. The [historical source comparison](../evidence/codex-model-rollout/historical-comparison.md) covers two VoxLeaf cases. See the [archived diagram review](#archived-documentation-reviews).

- Commit `cafb59e` closes VF-0074 with a mounted Stop, late-image and reopen
  regression, and VF-0082 with overlap rejection for sequential quality
  operations. R02 approved both and accepted the alternative evidence for the
  two unavailable native Windows symlink cases. [Follow-up ExecPlan](reader-stop-quality-follow-up.md)
  · [R02 approval and closeout](../evidence/reader-stop-quality-follow-up/closeout-r02.md)
  · [PR #325 test-call and fixture-path corrections](../evidence/reader-stop-quality-follow-up/ci-follow-up.md)
  · [PR #325 browser manual-gesture correction](../evidence/reader-stop-quality-follow-up/ci-browser-follow-up.md)
  · [PR #325 native link assertion correction](../evidence/reader-stop-quality-follow-up/ci-symlink-follow-up.md)
  · [PR #325 unsafe lock preflight correction](../evidence/reader-stop-quality-follow-up/ci-lock-preflight-follow-up.md)

- Commit `c407cfa` delivers 17 corrections and the successor benchmark evidence
  under R04 approval. The original closeout retained VF-0074 as inconclusive and
  VF-0082 as excluded. Their resolution is recorded in the follow-up above.
  [Five-search ExecPlan](five-search-findings-minimal-corrections.md)
  · [R04 approval and closeout](../evidence/five-search-findings/execution-closeout-r04.md)

- [Four-pass findings corrections](four-pass-findings-corrections.md) records six approved correction units, focused Windows validation and the scoped benchmark and release limits.

- [Agent guidance simplification](agent-guidance-simplification.md): reduced procedural duplication and corrected current guidance; acceptance is established by the review and closeout linked from the plan.

- [Documentation consolidation and review closeout](documentation-consolidation-and-review-closeout.md): implementation approved under DCRC-CR-R2-20261115; final archival assessment linked from the plan; runtime, historical evidence and acceptance safeguards preserved.

- [Portfolio readiness and presentation](portfolio-readiness-and-presentation.md): accepted test-harness correction, concise product presentation, original sample, truthful agentic-development case study and attributed host checks; closing review is linked in the plan.
- [Portfolio maintainability review](portfolio-maintainability-review.md): three desktop owners audited; current code retained, with two optional extractions documented for future responsibility changes.

- [Development guidance and Chatterbox command clarity](development-guidance-and-command-clarity.md): accepted contributor guidance, explicit v2 aliases and separate version diagnostics; host checks and independent implementation approval recorded. C05 remains deferred to the next runtime; archival assessment is linked separately.

- [Minimal corrections for the deeply revalidated findings](deep-findings-minimal-corrections.md)
  records 21 corrected or validated cases and the VF-0050 Stop diagnostic
  precision disposition in VF-0034 through VF-0055. The results preserve
  selective host validation, restoration and independent approval for
  implementation commit `1058d99`. Main incorporates the work and its portable
  installer helper correction in `fa2ff5d`.
  [Results](../evidence/deep-findings-minimal-corrections/results.md)
  · PR #316
  · [Installer helper CI follow-up](../evidence/deep-findings-ci-follow-up/acceptance.md)

- [Findings registry and cumulative logic-audit workflow](findings-registry-and-audit-workflow.md)
  adds 33 historical case records, explicit current-assessment limits, bounded
  audit coverage and regression-proof guidance. Project instructions and skills
  share the workflow. Six independent scenarios and host document/skill checks
  passed; FREG-CR-R1-20261113 approved the implementation. Final archival evidence
  is recorded separately in the plan's evidence directory.

- [Chat findings: minimal recovery and contract corrections](chat-findings-recovery-and-minimal-corrections.md)
  records 24 dispositions, including 23 corrections and intentional recovery in
  case 1. The plan preserves the pilot-preflight exit decision, selective host
  validation, restoration and independent approval. Incorporated in main as
  `403eb27` (#314).

- [Passage navigation: minimal corrections and selective validation](passage-navigation-minimal-corrections.md)
  records PN-01–04 and the independent preference-reflow correction, covering
  symmetric proven continuity, attributable placement and measured visual
  following. The plan records desktop, EPUB, Chromium, WebView2 and Piper EN
  host evidence, restoration, accepted reuse and final review PN-20261112-R3.
  Incorporated in main as `693b0fc` (#313).

- [Five-pass audit: revalidation and minimal corrections](five-pass-audit-revalidation-and-corrections.md)
  records 24 corrections, case 4.4 already correct, and four excluded or
  conditional dispositions. FPA-INTEGRATED-CR-R1-20261111 approved the integrated
  patch and selected host gates, including native Piper, exact optional admission
  and unsigned Windows installer lifecycle and restoration. Incorporated in main
  as `a8a61df` (#312). [Execution ledger](../evidence/five-pass-audit/execution-ledger.md)

- [Reader position and image lifecycle minimal corrections](reader-position-and-image-lifecycle.md)
  protects canonical checkpoints through presentation changes and recycles image
  capacity by viewport visibility. RPI-CR-R1-20261110 approved the implementation;
  current-task desktop, Chromium/WebView2, static and resource gates passed.
  Incorporated in main as `4baeddb` (#311). The plan links the final documentary assessment.

- [Deep chat audit: minimal corrections and evidence reuse](deep-chat-audit-minimal-corrections.md)
  records 25 dispositions accepted by DCR-G12-R2-ASTRA-20261110-01. DCR-02
  remains withdrawn and DCR-16 is limited to mutable-adapter hardening.
  Incorporated in main as `2e464da` (#310). The ledger records host checks,
  preserved failures and verified restoration.
  [Execution ledger](../evidence/deep-chat-audit/execution-ledger.md)

- [EPUB text budget, opening cancellation and reflow investigation](epub-budget-cancellation-and-reflow-follow-up.md): C13/C17 corrected and host validated; C15 reproduced only in modeled ordering, without production correction; C05 deferred to the next Chatterbox update. Main incorporates the two corrections in `75deb2c` (#307). The ledger records R1 corrections, focused and combined host checks and the final independent assessment. [Execution ledger](../evidence/epub-budget-cancellation-reflow/execution-ledger.md)

- [Minimal corrections for confirmed chat findings](confirmed-chat-findings-minimal-corrections.md): all 18 supported cases accepted by CCF-R2-20261104 after the C08 mounted-geometry coverage correction; five deliberate, deferred or unconfirmed dispositions remain. Current deterministic/static, seven Chromium journeys, six-rate Piper plus reader corrections and exact optional local admission pass with original resources restored. C05 covers current consumers/current Piper without claiming frozen Chatterbox Unicode parity. Input-equivalent results and verified artifacts are reused explicitly; the cleanup failure and successful bounded retry remain recorded. The plan names its separate final archival assessment. Incorporated in main as `426ec7df2aa5d67d0aacfd2654035547985cdccd` (#306). [Residual C05 criterion](../../development/tts-service-organization.md#pending-runtime-maintenance)

- [Minimal follow-up to the eight chat audit rounds](chat-audit-minimal-follow-up.md): 27 bounded corrections accepted by CAF-R2-20261103, including R7.3 reproduced before its production edit. Five deliberate policies and two original risks plus N1 remain preserved/deferred. The R1 mounted appearance-write coverage gap is resolved. Current shared/EPUB/desktop/Python/Node/Rust, Chromium, offline ES/EN core smokes, Piper EN 1x, F08 and exact optional local admission pass with resource restoration. The plan links its separate archival review. Incorporated in main as `78db4f8` (#305). The CI follow-up records the empty-range block-alignment regression and correction. [CI follow-up](../evidence/chat-audit-minimal-follow-up/ci-follow-up.md)

- [Revalidated chat findings: minimal corrections](revalidated-chat-findings-minimal-corrections.md): all RCF-01–22 and registered variants implemented and accepted by RCF-R3-20261103 after resolving shared/retired speed-preparation findings F1/F2. Current EPUB, desktop, Python, native, Chromium and six-rate Piper checks pass; exact local Chatterbox admission and cleanup are verified. The plan links its separate final archival assessment. Verified artifacts and unchanged gate closures are reused explicitly. Incorporated in main as `7820db6` (#304).

- [Residual audit corrections](residual-audit-corrections.md): all RAF-01–18 are implemented and accepted, including four bounded capacity/traversal reproductions. Current 522 EPUB, 604 desktop, 96 packaging tests, both native configurations, static checks, seven Chromium journeys and renewed Piper EN/F08 pass. Resources restored and owned cleanup verified. Independent RAF-R2-20261103 approves the correction from R1; the plan links its separate final archival assessment. Incorporated in main as `5e4c44b` (#303).

- [Narration settings lifecycle corrections](narration-settings-lifecycle-corrections.md): NSL-01–04 add activation rejection feedback, invalidate absent-owner selection when a narrator appears, wait for Stop containment before startup writes and preserve pending Reset ownership across Settings closure, including the compact speed control. Directed red cases, 407 desktop tests, six Chromium journeys, static checks and one current build/Piper EN native arm pass, with original resources restored and owned cleanup verified. Independent NSL-R1-20261102 approves without findings; the plan records its separate final archival assessment. Incorporated in main as `59cc2e0` (#302).

- [Settings and packaging minimal corrections](settings-packaging-minimal-corrections.md): coherent startup persistence and contained reset, stable Settings failure/partial-reset feedback, complete staged Piper/Chatterbox output promotion and early exact Piper tuple validation. Final desktop (355), Python (136), Chromium (6), static and current Piper EN native checks pass with verified restoration. Independent SPM-R2-20261102 approves after F1's fallback feedback correction; the plan links its final archival assessment. The renderer correction required a second build/native arm. Incorporated in main as `d1c3d18` (#297).

- [Narration boundaries and navigation: minimal corrections](narration-boundary-navigation-corrections.md): BNC-01 settles rejected navigation without autoplay and releases manual saves while preserving failed cleanup; BNC-02–05 protect logical numeric adjacency, operators/nonbreaking spacing, Celsius continuations and ordinary-punctuation segmentation. All five findings and two independent-review follow-ups were reproduced. Final host groups pass 265 EPUB, 194 desktop and three Chromium cases; static/build/Piper EN checks and complete native restoration pass. Two unchanged gates are reused with complete proof, accepted by BNC-R2-20261101. The plan links the final archival assessment. Incorporated in main as `85dd916` (#296).

- [Reader placement, JPEG density and audible-start corrections](reader-image-audibility-minimal-corrections.md): RIA-01 replays current reader availability on narrator attachment; RIA-02 reconciles supported JPEG density while preserving physical limits; RIA-03 makes confirmed rendering authoritative for heard state and metrics. The reproduced RIA-C1 clock drift is corrected within the existing backend. Selected host checks pass: 439 desktop, 11 Chromium and 50 native-harness tests, static checks, one native build and both image/Piper EN routes. Resources restored and cleanup verified. Independent RIA-R1-20261101 approves without findings; the plan links the final archival assessment. Incorporated in main as `c5617ad`. The CI follow-up records the subsequent Chromium Stop-observation correction. PR #295 · [CI follow-up](../evidence/reader-image-audibility-corrections/ci-follow-up.md)

- [Visible locator and Unicode numeric compounds: minimal corrections](visible-locator-unicode-compound-corrections.md): VUC-01 synchronizes the visible start after Resume follow while preserving heard persistence; VUC-02 protects Unicode numeric context through existing separators without widening accepted grammar. Discriminating red cases, 232 EPUB and 50 reader/persistence tests, exactly four Chromium cases, static checks and one current Piper EN native arm pass. Resources restored and cleanup verified. Independent VUC-R1-20261101 approves without findings; the plan links the final archival assessment. Incorporated in main as `f2870ff` (#294).

- [Eight revalidated findings: minimal corrections](eight-revalidated-findings-minimal-corrections.md): R8-01 through R8-08 correct verified PNG orientation, quality cleanup and zero-RAM observation, reader focus, replacement admission, fallback links and recovery eligibility. Selected host groups (205 EPUB, 399 desktop, 66 Python, 50 runner and 10 Chromium cases), static checks and both current WebView2 arms pass; original resources restored. Independent R8-R1-20261101 approves without findings. The plan links final archival assessment R8-R2-20261101. Incorporated in main as `f533090` (#293).

- [Four verified findings: minimal corrections](four-finding-minimal-corrections.md): F4-01–04 protect Unicode numeric/date boundaries, interrupt pending startup during failure containment and reject native PCM when cancellation wins. Deterministic red regressions, 213 EPUB and 213 desktop cases, Rust 35/34 cases, static checks and one current Piper EN native arm pass. Independent F4-R2-20261031 approves after correcting the recovery test's clock and requiring actual recovered playback. Resources restored and cleanup verified; final archival assessment is linked from the plan. Incorporated in main as `bc3cc9f` (#292).

- [Minimal playback state corrections](minimal-playback-state-corrections.md): PSC-01–04 correct early/rejected Resume, primary Play targeting after Stop and speed preference writes during cleanup. Six intended red regressions, 210 selected unit tests, four selected Chromium cases, final static checks and one current Piper EN WebView2 six-rate arm pass. Independent PSC-R2-20261031 approves after renewing the evidence blocked by R1; the plan links the separate final archival assessment. The host record verifies original resource restoration and cleanup. Incorporated in main as `d4622a1` (#291). The follow-ups record App test updates, content-free startup diagnostics and verified process exit before profile reuse. [CI follow-up](../evidence/minimal-playback-state-corrections/ci-follow-up.md) · [Native restart follow-up](../evidence/minimal-playback-state-corrections/ci-restart-follow-up.md)

- [Minimal playback audit corrections](minimal-playback-audit-corrections.md): MPA-01–MPA-03 accepted with terminal worklet disposal, native processor-error containment and paused-navigation speed labels. Directed reproduction, 214 selected tests, four selected Chromium cases and one fresh Piper EN WebView2 speed arm pass. Independent MPA-R1-20261030 approves implementation and scoped evidence retention without findings; the plan links the separate final archive assessment. The host record verifies original resource restoration. Incorporated in main as `602157f` (#290), including the separately validated paused-navigation highlight correction. [CI follow-up](../evidence/minimal-playback-audit-corrections/ci-follow-up.md)

- [Seven-finding minimal corrections](seven-finding-minimal-corrections.md): R7-01–R7-07 accepted with selected host checks and independent R7-R2-20261030 approval after its quotation-policy finding was resolved. Includes failed-cleanup ownership, abortable acquisition, benchmark teardown, audible reflow, bounded quotation continuation, save completion and atomic native start. R7-07 remains conditioned on native concurrency. Verified assets and unchanged current-task evidence are distinguished from historical results; original Piper resources were preserved. Separate final archival assessment: R7-R3-20261030. Incorporated in main as `33284dd` (#289). Separate follow-ups preserve the historical v6 fixture correction and stale Windows cancellation observation repair. [CI follow-up](../evidence/seven-finding-minimal-corrections/ci-follow-up.md) · [Cancellation fixture](../evidence/seven-finding-minimal-corrections/ci-cancellation-fixture-follow-up.md)

- [Eight revalidated findings: minimal corrections](eight-finding-minimal-corrections.md): EFC-01–EFC-08 accepted with selected host checks, one Piper regeneration, Chromium/WebView2 and owned cleanup. Independent EFC-R2-20261030 approves the corrected implementation and scoped current-task evidence retention; the plan records the distinct final archive review. ADR-0068 preserves effective 7,042-MiB admission, frozen optional bytes and loaded continuation. Incorporated in main as `499338f` (#288). The acceptance scope preserves earlier model-support decisions.

- [Six verified audit corrections](six-finding-audit-corrections.md): SFA-01–SFA-06 corrected within seven production owners. Selected EPUB/desktop/PCM, Chromium, rebuilt WebView2 smoke and documentation checks pass. SFA-R1-20261029 independently approves implementation without findings; the plan links the distinct final archival assessment. Historical results are not reused; verified core/driver artifacts and unchanged current-task gate results are distinguished. Implementation is committed in PR #287; the separate [Windows CI follow-up](../evidence/six-finding-audit-corrections/ci-follow-up.md) records subsequent failures and the bounded test correction without rewriting original acceptance evidence.

- [Minimal audit findings corrections](minimal-audit-findings-corrections.md): all eleven findings reproduced and corrected, including the conditional RAM-observation and removal/spawn cases. Combined host validation, one Piper generation with both voices, Chromium/WebView2 and owned cleanup pass. `MAF-R1-20261029` approves implementation and scoped evidence retention without findings; the plan links the distinct final archive review. v9/v11, optional v7, public contracts and dependencies remain unchanged; no historical PASS or new performance/support claim is reused.
  The [PR #286 CI follow-up](../evidence/minimal-audit-findings-corrections/ci-follow-up.md) records subsequent fixture-settlement failures and their separately reviewed correction.

- [Static audit follow-up](static-audit-follow-up.md): all sixteen bounded reader, EPUB, Piper, optional-lifecycle and maintainer-tool corrections accepted. Directed red/green evidence, combined host checks, bilingual core smokes, Chromium/WebView2 and owned cleanup pass. `SAF-R2-20261029` approves the corrected implementation and scoped current-task evidence reuse after resolving the process-ownership finding. The plan links its separate archive review. Historical PASS reuse, broader model/download/install campaigns and new support claims remain excluded. Incorporated in main as `cdeb363` (#285).

- [Revalidated audit corrections](revalidated-audit-corrections.md): all nine reader, EPUB and maintainer-tool findings corrected and regression-tested. Shared/EPUB/desktop/Python/Node, browser, Rust, native smoke and cleanup gates pass. `RAC-R1-20261029` independently approves implementation and unchanged current-task evidence; the plan links the separate final archive assessment. No historical PASS, real-model measurement, GPU/download/listening campaign or personal installer journey is claimed. Incorporated in main as `65b19fb` (#284).

- [Verified chat audit corrections](verified-chat-audit-corrections.md): nine desktop, optional-removal and benchmark corrections accepted with intended-red regressions, combined host checks and Chromium/WebView2 proof. `VCA-R2-20261029` approves the exact implementation and two unchanged current-task Python receipts; R1's preference-overlap finding is resolved. The plan links the separate archive review. VCA-10, model/GPU/download/installer/quality campaigns and historical-result reuse remain excluded. Incorporated in main as `f38164d` (#283).

- [Validated audit follow-up](validated-audit-follow-up.md): twelve retained reader, narration, benchmark and lifecycle findings corrected. Combined host checks, browser/native evidence, authorized Windows lifecycle and measured personal-state restoration pass. `VAF-R4-20261028` approves implementation and scoped reuse; the plan identifies the separate archive review. H5, real-model occurrence of H8 and new release/quality claims remain excluded. Incorporated in main as `ab6a609` (#282).

- [Static-audit corrections](static-audit-corrections.md): all fifteen reader, narration, preference, native and validation-tool findings corrected with focused regressions. Package/browser/native checks, Piper EN, Chatterbox ES/EN, Windows lifecycle/preflight and verified data restoration passed. `SAC-R3-20261028-01` approves implementation and scoped reuse; the plan links the separate final archive review. Runtime/model versions and frozen authorities are preserved. Incorporated in main as `cd4d160` (#281).

- [Validated chat findings corrections](validated-chat-findings-corrections.md): all fourteen findings corrected, including two confirmed native/worklet ownership races, plus R01/R02. Current 867 desktop and 132/131 Rust suites, four browser cases, frozen-byte native loader/Piper EN/Chatterbox ES/EN, integrity and cleanup pass. R3 accepts implementation and scoped reuse; the plan identifies the separate exact archive/link review. Original v7/models/arithmetic are preserved. Incorporated in main as `4942ac7` (#280).

- [Chatterbox V7 msgpack security refresh](chatterbox-msgpack-security-refresh.md): published and admitted the msgpack 1.2.3 successor with the other 78 pins and six models preserved. Exact local acquisition/runtime/removal, scoped regression gates and all four hosted checks pass on integration commit `5695f4ed4a52885e6d6aa03976d23b5c34defde8`; Astra R2 approves local acceptance. Original failed attempts and the two resolved review evidence gaps remain recorded. Full live HTTP delivery and broad GPU/voice matrices are not claimed; the plan references the separate documentary closeout review.

- [Narration and Chatterbox correctness](narration-chatterbox-correctness.md): exact heard-end persistence, automatic compatibility containment without recovery reset, explicit acquisition retry, real destination-volume checks and recoverable maintainer package replacement. Focused regressions, browser/native checks and integrated continuation pass; the failed aggregate and corrected stages remain recorded. NCC-R02-20261027 approves implementation and scoped evidence reuse; the plan references the separate final archive review. Incorporated in main as `bd2cbb9` (#278). The plan limits acceptance to its scoped checks.

- [Minimal lifecycle correctness follow-up](lifecycle-correctness-follow-up.md): completed-run restart, atomic staging cleanup/admission, residual optional-data uninstall reporting and checked termination before package removal. Focused host gates, final-byte browser coverage and integrated stages pass; the plan preserves the initial aggregate format failure and independently approved continuation. LCF-R01-20261027 approves the implementation; the plan points to the exact archive review. Model and dependency boundaries and allowed deletion roots were preserved. Incorporated in main as `fd333f6` (#277).

- [Narration logic corrections](narration-logic-corrections.md): five bounded fixes for WSOLA silence progression, manual persistence after completion, contained compatibility changes, default CUDA admission and Celsius numeric boundaries. Focused regressions, browser/integrated checks, Piper host/listening and Chatterbox H2 pass with documented scoped reuse. Independent implementation approval is recorded; the exact archive/link review is retained in the linked evidence record. Main incorporates the work in `2f0ff21`. Physical multi-GPU behavior and HTTP acquisition remain unverified. PR #276

- [Chatterbox v6 filelock/setuptools refresh](chatterbox-filelock-setuptools-security-refresh.md): published successor accepted under the user's revised, independently reviewed scope. Exact local admission, current installed/native runtime, recovery regressions, lifecycle, audit and implementation-head CI pass with scoped evidence reuse. No repeated full download was needed; two failed live transfers and their unknown cause remain explicitly unresolved.

- [Confirmed logic and lifecycle corrections](confirmed-logic-bugfixes.md): five regression-tested fixes for NSIS detection, Pause/completion, operational TTS recovery, primary EPUB start and owned promotion-backup cleanup. Ordinary interactive choices, restored-user-data integrity, Piper/Chatterbox ES/EN and independent Astra implementation approval passed; final closeout review is linked in the plan. Published in PR #272; [CI/privacy](../evidence/confirmed-logic-bugfixes/ci-nsis-follow-up.md) and [dependency-audit follow-up](../evidence/confirmed-logic-bugfixes/dependency-audit-follow-up.md) record later results and blockers.

- [Test integrity and lifecycle harness safety](test-integrity-and-harness-safety.md): all eleven corrections accepted, including atomic lifecycle data ownership, long-path/reparse protection and twelve Windows fault/preservation cases; G1-G8, real installer policies, verified user-data restoration/reinstallation and independent Astra review pass. Incorporated in main as `26ecd6c` (#271).

- [Documentation consistency and historical tooling](documentation-consistency-and-historical-tooling.md): current Piper/v5 guidance separated from stable IDs, historical v2/v3 authority and local v4 tooling; maintained navigation and summaries reconciled. Documentation checks pass against planning commit 5b93ced with protected bytes preserved; no runtime or CI change.

- [`chatterbox-certifi-pillow-security-refresh.md`](chatterbox-certifi-pillow-security-refresh.md): published v5 with certifi 2026.10.19 and Pillow 13.0.0, exact native admission and cleanup-only older packages. Complete B06/B07, four installed reader/speed arms, integrity, six installer policies, repository/browser/native gates passed with independent approval. PR #266 CI passed for integration commit `194846a` on 2026-10-21. The host record verifies original user state and firewall restoration. The plan records the diagnostic addition and two regression-tested harness corrections.

- [`optional-download-diagnostics.md`](optional-download-diagnostics.md): one bounded error in process memory, explicit Settings JSON export and a real installed transfer/cancellation/restart probe; host checks and independent review pass, with user state restored. The subsequent [v5 refresh](chatterbox-certifi-pillow-security-refresh.md) also passed complete acquisition and B06/B07.

- [`reader-narration-acquisition-bugfixes.md`](reader-narration-acquisition-bugfixes.md): eight corrections covering capacity escape, bounded continuation, context-scoped navigation, unavailable chapters, repeat raster reads, acquisition cancellation/cleanup and asynchronous Pause. Repository/browser/native gates, four real-model arms and the installed B06/B07 journey pass. User data and host configuration are restored; independent Astra approval. Committed on PR #266; the subsequent v5 security refresh has separate acceptance evidence.

- [`narration-state-and-optional-package-corrections.md`](narration-state-and-optional-package-corrections.md): seven corrections for optional-package ownership/retry, initial availability, concurrent preferences, session volume, preparation diagnostics and compatibility status. The 169 focused cases and full repository, Chromium and WebView2 checks passed with independent Astra approval after one recovery-copy correction. The final documentary receipt covers the frozen closeout.

- [`reader-narration-bugfixes.md`](reader-narration-bugfixes.md): four fixes for startup cancellation, playback disposal, lazy image deadlines and navigation beyond 64 prepared segments. Permanent regressions, repository/browser/native checks and all six real-model arms pass; independent Astra approval. Host-context recovery preserved the installed Chatterbox package.

- [`python-quality-validation-readability.md`](python-quality-validation-readability.md): one private scorecard-validation helper, 15 additive public submission cases and four service docstring corrections. Independent unit and combined Python/source gates pass, with 586 model-free tests and unchanged behavior. Three source/test files, 162 changed lines; closing-document acceptance is recorded separately after the content freeze.

- [`rust-function-readability.md`](rust-function-readability.md): CUDA precision derivation with eight complete-report cases and nine diagnostic exit wrappers extracted; error-tuple naming remains an audited SKIP. Independent unit, live admission and combined portable/full/native source gates pass; user state preserved. Three source/test files, 156 changed lines; independent documentary/campaign outcomes are recorded separately after the content freeze.

- [`typescript-function-readability.md`](typescript-function-readability.md): private service-identity/navigation helpers and reused profile admission; three implemented units, two independently accepted SKIPs and seven added characterization cases. Independent unit, combined TypeScript/Python/Rust, browser/native and affected Piper/Chatterbox ES/EN gates passed; temporary firewall rule removed and prior rules preserved. Five source/test files, 260 changed lines; implementation committed as `ed5227d`. The dated TFR-04 reevaluation retains SKIP for the complete async phase split and records a distinct, unimplemented/unvalidated synchronous alternative.

- [`piper-onnxruntime-pr-249.md`](piper-onnxruntime-pr-249.md): ONNX 1.31 exact runtime, pre-import 1DS suppression and pre-model Windows telemetry disable; focused checks, rebuilt package, ES/EN service/playback and firewall restoration pass with independent local approval. Published-head CI belongs to the subsequent PR handoff.

- [`refactor-validation-efficiency.md`](refactor-validation-efficiency.md): contributor policy and skills now distinguish unit/batch acceptance, select risk-based gates, require fast checks before packaging, and allow independently proven immutable evidence reuse. Policy scenarios and configuration/link checks passed; runtime behavior and CI requirements are unchanged.
- [`services-function-readability-ci-repair.md`](services-function-readability-ci-repair.md): ZIP 9.0.4, compatible archive verification and builder-regenerated inventory; focused Rust, dependency audit and rebuilt native smoke pass with independent implementation approval. Hosted CI was pending at local closeout; subsequent status is recorded in PR #253.
- [`services-function-readability.md`](services-function-readability.md): four Python helper refactors and a separately reviewed process-identity repair in the test runner. Original artifact, combined, bilingual runtime and firewall-restoration acceptance is preserved; later CI repair is recorded separately above.

- [`native-rust-function-readability.md`](native-rust-function-readability.md): four private helper extractions and seven additive tests, independently accepted in three units. Combined Rust/default/release, native diagnostics, Piper/Chatterbox ES/EN, isolated packaging and installed journey pass; original host state restored and verified. Five source/test paths, 441 changed lines.

- [`desktop-ui-logic-readability.md`](desktop-ui-logic-readability.md): extracted pure narration messages, shared the local settings-handler sequence and semantic comparator, and named the exact Settings disabled condition. Independent baselines/post-change gates, reader benchmarks, Piper/Chatterbox ES/EN and combined portable/full/native acceptance pass. Inherited host AppData redirection was diagnosed without weakening package containment. Four units, 937 changed source/test lines.

- [`app-restoration-derivations.md`](app-restoration-derivations.md): extracted the shared publication-reference/sequence predicate, pending settlement transition and presentation mapper; 14 pure cases and two App characterization cases added. Independent baseline, post-change, browser/native, portable and full host acceptance pass; one fixture typing correction is separately recorded. Four source/test paths, 490 changed lines; App retains effects and resource ownership.

- [`apps-organization-follow-up.md`](apps-organization-follow-up.md): native resource/TTS/reader helper extraction, intact publication lifecycle move and byte-identical image/test grouping; separately reproduced and reviewed seek-observation repair. Fresh baselines, unit acceptance, combined portable/full, browser/native, benchmark and Piper/Chatterbox Spanish/English gates pass. Qwen remains deferred.
- [`desktop-state-subscription-hooks.md`](desktop-state-subscription-hooks.md): two typed snapshot observation hooks, all four controls/Settings migrations and twelve added lifecycle/characterization cases; independent baseline, checkpoint, post-change, browser, native, portable and full host gates pass. Same coordinator ownership and behavior; source/test scope is eight paths and 592 changed lines under the audited 600-line ceiling.
- [`app-conditional-presentation.md`](app-conditional-presentation.md): extracted ApplicationBar, ShellWelcome, EmptyPublicationNotice and ReadyPublicationSection, with typed reader props and three App characterization tests; independent baseline/post-change/browser/native/portable/full acceptance passed after correcting a local EdgeDriver mismatch. Public behavior and resource ownership are preserved.
- [`app-preference-effects-readability.md`](app-preference-effects-readability.md): extracted startup preference hydration and the narrator presentation binding after 28 App characterization cases; 16 module cases and independent browser/native/aggregate validation passed. The later [Windows child-reaping test repair](../evidence/native-child-reaping-test-repair/README.md) records its separate correction and evidence.
- [`piper-runtime-pr-218.md`](piper-runtime-pr-218.md): upgraded the current Piper runtime to 1.8.0 with ONNX Runtime 1.30.0, preserving both voice artifacts and recording independent bounded ES/EN host acceptance.
- [`piper-onnxruntime-pr-219.md`](piper-onnxruntime-pr-219.md): upgraded ONNX Runtime to 1.30.0 with independent Piper ES/EN validation; Piper 1.4.2 in this historical record precedes PR #218.

- [`app-hardware-effects-readability.md`](app-hardware-effects-readability.md): hardware visibility binding, five added unit/App cases, private preference types and named UI conditions; independent baseline/post-change and both aggregate gates PASS. Same coordinator ownership and behavior.

- [`app-readability.md`](app-readability.md): three stateless shell-presentation components and private messages, narrow readonly props, nine added integration cases and independent baseline/post-change/aggregate PASS. Preserved input identity, distinct preference handlers and publication lifecycle.

- [`tts-adapter-layout.md`](tts-adapter-layout.md): selective four-engine adapter layout, refreshed Piper and isolated local Chatterbox v4; preserved v2/v3 authorities and v3 admission. Independent three-baseline/22-gate PASS, bilingual candidate/desktop matrices, verified firewall cleanup and documentary closeout. The v3 admission was the campaign checkpoint. ADR-0058 later admitted v5. Local v4 remains unpublished and unadmitted.

- [`tts-service-organization.md`](tts-service-organization.md): four independently accepted Python packaging-integrity, versioned release-authority, corpus and quality extractions; unchanged runtime/frozen authority, 457 Python tests and passing portable/native aggregate checks. Production runtime and frozen evaluation authority remain unchanged.

- [`desktop-source-organization.md`](desktop-source-organization.md): extracted semantic render planning and Web Audio contracts/backend, split the stylesheet with exact cascade reconstruction, and passed independent unit/model/portable/native validation. Publication and narration lifecycle ownership remain unchanged.

- [`pr-evidence-retention.md`](pr-evidence-retention.md): archived 276 original evidence files, retired 224 raw captures, retained immutable summaries/identities, added the tested retention guard and passed independent host acceptance; integrated in main with the native test-layout work.

- [`linux-rust-test-comparison.md`](linux-rust-test-comparison.md): repaired the pre-existing Linux compilation/lint blockers, passed independent paired 85/86 Rust suites and both Unix symlink cases, retained Windows 87/88 and native-startup success, and added the reviewed Ubuntu Rust CI job; remote execution was pending at original closeout; the later Ubuntu Rust foundation run passed on source HEAD `5401f899e3ffabfc8f3e79873bc0b5fa45b11155`.

- [`native-rust-test-layout.md`](native-rust-test-layout.md): completed six stages and ten private test-file moves, extracted the existing Windows probe, preserved assertions/fixtures/frozen authority and passed independent per-unit, portable, full and native-startup validation; production behavior and test assertions preserved.

- [`native-rust-module-organization.md`](native-rust-module-organization.md): completed all six stages with two diagnostic-only Rust extractions, ten independently audited SKIPs, unchanged runtime/contracts and passing Rust, WebView2, portable and full repository checks.
- [`development-toolchain-pr-222.md`](development-toolchain-pr-222.md): prepared 16 development dependency upgrades, deferred unsupported TypeScript 7, aligned Node requirements, and restored the benchmark's current UI interactions; local checks, browser/native benchmarks and independent review passed, with remote CI tracked in PR #222.
- [`legacy-runtime-cleanup.md`](legacy-runtime-cleanup.md): removed inactive Chatterbox v2 migration/repair and unused V1 preference metadata, preserved v3 cache-cleanup coverage and historical authority, and passed independent host validation.
- [`residual-code-cleanup.md`](residual-code-cleanup.md): removed unused reader styles and language options, retired the temporary narration bridge, and migrated its lifecycle tests to the public API; independent browser, package, portable, and native repository gates passed.
- [`bootstrap-test-cleanup.md`](bootstrap-test-cleanup.md): retired unused EPUB dependency probes and a shared-only test, transferred incremental XML coverage to the production reader, and strengthened isolated Python import verification; independent host validation passed.
- [`chatterbox-security-dependency-refresh.md`](chatterbox-security-dependency-refresh.md): retains the v2 advisory failure and the repair that admitted the historical v3 runtime, repaired validated cancellation containment, passed Piper/Chatterbox ES/EN installed journeys and independent review, and resolved all three integration CI gates.
- [`bounded-settings-and-chatterbox-modularization.md`](bounded-settings-and-chatterbox-modularization.md): extracted narration settings actions with independent acceptance, repaired bounded host-test profile synchronization, validated Piper/Chatterbox in Spanish and English, and closed the native Chatterbox audit as SKIP. Qwen3 work is deferred under ADR-0051.
- [`M001-engineering-foundation.md`](M001-engineering-foundation.md): established and validated roadmap Milestone 1.
- [`M002-shared-contracts-and-test-harness.md`](M002-shared-contracts-and-test-harness.md): established and validated the shared contract language and deterministic test harness for roadmap Milestone 2.
- [`M003-secure-epub-ingestion-and-document-model.md`](M003-secure-epub-ingestion-and-document-model.md): established and validated secure EPUB ingestion, immutable semantic documents, bounded local resources, and deterministic locator resolution for roadmap Milestone 3.
- [`M003-001-bounded-epub2-and-ncx-compatibility.md`](M003-001-bounded-epub2-and-ncx-compatibility.md): additively implemented and validated the bounded reflowable OPF 2.0/NCX profile, format-neutral reader/restoration/narration behavior, and affected browser/native package journeys for roadmap Milestone 3.1.
- [`M004-reflowable-visual-reader-and-position-restoration.md`](M004-reflowable-visual-reader-and-position-restoration.md): established and validated the reflowable visual reader, logical position tracking, bounded persistence, and restoration for roadmap Milestone 4.
- [`M004-001-native-webdriver-startup-smoke.md`](M004-001-native-webdriver-startup-smoke.md): replaced the native smoke transport with the supported Tauri WebDriver bridge and validated the packaged WebView2 harness.
- [`M005-narration-text-preparation.md`](M005-narration-text-preparation.md): established and validated deterministic, bounded, locator-linked narration normalization, segmentation, and the public preparation boundary for roadmap Milestone 5.
- [`M006-local-tts-feasibility-and-engine-profiles.md`](M006-local-tts-feasibility-and-engine-profiles.md): established and validated the privacy-safe local TTS feasibility protocol, rejected both exact profiles through the frozen matrix, and closed deterministic, hardware, privacy, artifact, and repository validation for roadmap Milestone 6.
- [`M006-001-local-tts-profile-blocker-resolution.md`](M006-001-local-tts-profile-blocker-resolution.md): evaluated the exact Qwen/Serena development candidate, retained the failed standard profile blocker, and closed Milestone 6.1 validation.
- [`M006-002-qwen-short-segment-batch-feasibility.md`](M006-002-qwen-short-segment-batch-feasibility.md): rejected shared batching, targeted placement, CPU-only generation, and dual-worker scheduling; retained one exact GPU worker only for the constrained demo; and closed Milestone 6.2 validation.
- [`M007-local-tts-service-and-process-protocol.md`](M007-local-tts-service-and-process-protocol.md): implemented and validated protocol v1, the bounded local Python service, native supervision, typed one-unit handoff, exact development-only Qwen/Serena integration, measured exact-host behavior, and repository/CI closeout for roadmap Milestone 7.
- [`M008-bounded-adaptive-prebuffering.md`](M008-bounded-adaptive-prebuffering.md): implemented and validated bounded adaptive preparation, sole-owner in-memory buffering, Web Audio playback, accessible controls, the exact-development coordinator, measured demo policy, and repository/CI closeout for roadmap Milestone 8.
- [`M008-001-boundary-aware-audio-transitions.md`](M008-001-boundary-aware-audio-transitions.md): implemented and validated bounded, interruptible semantic pauses between already-buffered generated units, stabilized the packaged synchronization proof, and passed replacement Ubuntu/Windows CI.
- [`M009-synchronized-reading-and-narration.md`](M009-synchronized-reading-and-narration.md): implemented and validated segment-level audible progress, reader highlighting and focus-safe following, identity-first synchronized navigation, non-skipping heard-position persistence, exact-host synchronization, and repository/CI closeout for roadmap Milestone 9.
- [`M009-001-reader-experience-stabilization.md`](M009-001-reader-experience-stabilization.md): repaired visible highlighting, implemented the fixed reader shell and locator-backed paragraph leaf, isolated passive scrolling, and closed exact-host and repository validation.
- [`M010-hardware-profiles-fallback-and-operational-resilience.md`](M010-hardware-profiles-fallback-and-operational-resilience.md): implemented privacy-safe host detection, measured profile matching, compatibility UI, identity-safe recovery, exact Piper CPU fallback integration, final support decisions, and passing repository/CI closeout for roadmap Milestone 10.
- [`M010-001-bilingual-narration-and-candidate-screening.md`](M010-001-bilingual-narration-and-candidate-screening.md): implemented explicit Spanish/English narration, admitted and integrated exact Piper, Chatterbox, and development-only Qwen language profiles, validated six packaged portfolio journeys, and passed repository/CI closeout for roadmap Milestone 10.1.
- [`M010-002-reader-settings-and-playback-controls.md`](M010-002-reader-settings-and-playback-controls.md): implemented bounded English-default narration preferences, the reader-first Settings shell, and six boundary-deferred repository-WSOLA playback rates; validated the six-arm packaged portfolio and maintainer all-rate journey; and passed required Ubuntu/Windows closeout for roadmap Milestone 10.2.
- [`M011-package-validate-and-release-mvp.md`](M011-package-validate-and-release-mvp.md): completed Windows/Piper local-portfolio release validation and optional Chatterbox acquisition; records the accepted unsigned candidate and renewed Milestone 7 evidence. Public signing remains a separate external authorization.
- [`typescript-maintainability-batch-20260803.md`](typescript-maintainability-batch-20260803.md): recovered durable scope and validation traceability for the small cross-package TypeScript/TSX maintainability batch, documented the independently found M011 cleanup correction, and closed repository plus installed-package validation.

## Archived documentation reviews

Some historical plans describe a separate approval without naming the file.
From the repository root, replace `<entry>` with one table entry and run
`git show b3b20ab7fd9d4ec5b5a8a45bfcec792604213627:docs/plans/evidence/<entry>`.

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
