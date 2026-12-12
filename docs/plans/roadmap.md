# VoxLeaf development roadmap

## Status and purpose

VoxLeaf is pre-alpha. The unsigned Windows x64 local/portfolio MVP is complete.
Piper Spanish and English run on CPU. Optional Chatterbox Spanish and English
require compatible hardware and live admission. Qwen remains development-only.
Its unresolved post-seek failure and deferred production work remain open under
[ADR-0051](../architecture/decisions/ADR-0051-defer-qwen3-and-prioritize-piper-and-chatterbox.md). No future model evaluation is scheduled here.

Start with the [current support matrix](../architecture/tts-support-matrix-v2.md)
and [Windows artifact assessment](../development/release-security-and-distribution.md#current-assessment). The historical M011 installer passed
its own journeys. For the later v9 runtime see the [admission record](evidence/pr-353-production-dependencies/admission.md).
Live v9 HTTP delivery and the v9 installer lifecycle remain unverified.
Trusted public signing requires separate authorization.

Use the [active plans](active/README.md) for work awaiting acceptance and the
[completed index](completed/README.md#completed-plans) for later corrections, including the five-search
and Stop/quality follow-ups. Create a detailed plan when a milestone is ready.
Keep implementation focused on one milestone or independently safe task.
Update the sequence when evidence changes it. Mark a result complete only
after its acceptance checks pass.

## Guiding constraints

Every milestone must preserve the product's defining constraints:

- EPUB contents and reading data remain local by default.
- TTS inference runs on the user's device.
- Generated narration is bounded in memory and is not persisted by default.
- Long-running generation is cancellable, and stale-session audio can never reach playback.
- Untrusted EPUB content is validated, sanitized, and isolated before rendering.
- Visual reading, narration, highlighting, and saved progress share one logical reading position.
- Performance is measured without recording book text or generated audio.
- Claims about hardware support, latency, quality, or packaging require validation.

## Milestone sequence

```text
1. Engineering foundation
    -> 2. Shared contracts and deterministic test harness
    -> 3. Secure EPUB ingestion and document model
    -> 4. Reflowable visual reader and position restoration
    -> 5. Narration text preparation
    -> 6. Local TTS feasibility and engine selection
    -> 6.1. Local TTS profile blocker resolution
    -> 6.2. Qwen short-segment batch and dual-worker feasibility
    -> 7. Local TTS service and process protocol
    -> 8. Bounded audio playback and scheduling
    -> 8.1. Boundary-aware audio transitions
    -> 9. Synchronized reading and narration
    -> 9.1. Reader experience stabilization
    -> 10. Hardware profiles, fallback, and resilience
    -> 10.1. Bilingual narration and candidate screening
    -> 10.2. Reader settings and playback controls
    -> 11. Packaging and MVP validation through the remaining Milestone 6 matrix
    -> 3.1. Bounded EPUB 2 and NCX compatibility (approved pre-release extension)
    -> 11.7. MVP release decision and closeout
```

The sequence shows dependencies. Prototype work may start earlier. All
milestones below through M011 are complete. Each linked plan owns the test
matrix, failures, amendments and limits for its revision.

## Milestone 1: Establish the engineering foundation

[M001](completed/M001-engineering-foundation.md) established the desktop, shared contracts, EPUB package
and local service workspace. See [development setup](../development/setup.md)
for the pinned tools, Windows and WSL boundaries and reproducible checks.

## Milestone 2: Define shared contracts and a deterministic test harness

[M002](completed/M002-shared-contracts-and-test-harness.md) defined process contracts and deterministic fixtures.
Synthetic checks make integration repeatable. Real engines, hardware and
installed applications require their own evidence.

## Milestone 3: Build secure EPUB ingestion and the document model

[M003](completed/M003-secure-epub-ingestion-and-document-model.md) introduced bounded EPUB 3 archive ingestion, a safe
document model and stable locators. Preserve validation limits and rendering
isolation when extending format support.

## Milestone 3.1: Add bounded EPUB 2 and NCX compatibility

[M003.1](completed/M003-001-bounded-epub2-and-ncx-compatibility.md) extended the same limits to reflowable OPF 2.0,
NCX, doctype and guide handling under [ADR-0048](../architecture/decisions/ADR-0048-admit-bounded-epub2-and-ncx-compatibility.md). Reader,
restoration, narration and package checks cover this subset. Full EPUB 2
conformance remains outside the claim.

## Milestone 4: Deliver the reflowable visual reader and position restoration

[M004](completed/M004-reflowable-visual-reader-and-position-restoration.md) implemented reflow, reading controls and bounded local
position restoration under [ADR-0008](../architecture/decisions/ADR-0008-visual-reader-architecture.md). The
[native startup smoke](completed/M004-001-native-webdriver-startup-smoke.md) checks the actual Windows shell.

## Milestone 5: Prepare text for natural narration

[M005](completed/M005-narration-text-preparation.md) maps safe source spans through normalization, language
selection, segmentation and bounded narration units. Use its terminology
with the canonical diagram. Its deterministic corpus establishes text
preparation only. Inference, playback and synchronization have later gates.

## Milestone 6: Prove local TTS feasibility and select engine profiles

[M006](completed/M006-local-tts-feasibility-and-engine-profiles.md) measured candidates with a frozen harness, offline
constraints and licensing review. Neither candidate cleared all standard
gates. [ADR-0013](../architecture/decisions/ADR-0013-no-viable-local-tts-engine-profile.md) records that decision and its limits.

## Milestone 6.1: Resolve the local TTS profile blocker

[M006.1](completed/M006-001-local-tts-profile-blocker-resolution.md) followed the exact Serena profile through the
[v3 selection](../../benchmarks/tts/selection-v3.md). Startup, throughput, zero-failure and three
mid-generation cancellation gates failed. One maintainer accepted demo
quality. The standard profile stayed blocked.

## Milestone 6.2: Prove Qwen short-segment and dual-worker feasibility

[M006.2](completed/M006-002-qwen-short-segment-batch-feasibility.md) rejected the tested batch and dual-worker routes.
Milestones 5 and 9 were not admitted. ADR-0015 allowed an exact single-GPU
development demonstration only. New official runs require the
[benchmark safety workflow](../development/benchmark-safety-v1.md).

## Milestone 7: Implement the local TTS service and process protocol

[M007](completed/M007-local-tts-service-and-process-protocol.md) established the local service, supervision, versioned
framing, cancellation and containment. Protocol v1 and the constrained
development adapter established the service boundary. Production admission
and playback have their own requirements.

## Milestone 8: Build bounded audio playback and scheduling

[M008](completed/M008-bounded-adaptive-prebuffering.md) implemented the scheduler, bounded audio queue, Web
Audio player and controls. Preserve stale-session rejection, truthful
buffering and the [adaptive buffer policy](../architecture/adaptive-buffer-authority-v1.md).
For current timing, pause, prepared targets and rate behavior, consult
[playback requirements](../product/mvp.md#playback).

## Milestone 8.1: Add boundary-aware audio transitions

[M008.1](completed/M008-001-boundary-aware-audio-transitions.md) applies wall-clock pauses at generated-unit boundaries
under the [transition policy](../architecture/playback-transition-pause-policy-v1.md) and [ADR-0021](../architecture/decisions/ADR-0021-boundary-aware-audio-transitions.md).
The pauses preserve the narration text, protocol and audio payload.

## Milestone 9: Integrate synchronized reading and narration

[M009](completed/M009-synchronized-reading-and-narration.md) binds highlighting, follow behavior and heard progress
to the audible segment. Explicit navigation preserves intent and uses stable
source identity. Passive inspection must never seek or cancel narration.

## Milestone 9.1: Stabilize the synchronized reader experience

[M009.1](completed/M009-001-reader-experience-stabilization.md) stabilized the reader viewport, paragraph layout,
highlight recovery and compact narration controls. See the
[reader experience criteria](../architecture/reader-experience-authority-v1.md) and [ADR-0018](../architecture/decisions/ADR-0018-reader-experience-stabilization.md).

### Sequencing decision for the discussed refinements

M009.1 preceded the recovery UI. M010 binds each admitted profile to an
exact configuration, with no free-form temperature control. M010.2 added
Settings before packaging.

- **Still deferred:** a natural-versus-stable generation profile, changed
  quick-start target, rate-scaled transition pauses, clearer reopen/resume
  choices, and approximate book/chapter progress require separate authority.
- **After the MVP:** consider a full native application menu bar, expanded
  table-of-contents shell, voice-cloning controls, advanced pause rules, and
  automatic retry. They are useful refinements but do not block the current
  reader, resilience, or packaging sequence.

## Milestone 10: Add hardware profiles, fallback, and operational resilience

[M010](completed/M010-hardware-profiles-fallback-and-operational-resilience.md) added privacy-safe host detection, exact profile matching,
Piper fallback and identity-safe recovery. The original support decision
covered Piper/davefx. M010.1 extended it. The historical Qwen development
criteria remain separate from product admission.

[Hardware and recovery](../architecture/hardware-profile-recovery-authority-v1.md) · [Development VRAM admission](../architecture/qwen-development-vram-admission-v1.md) · [ADR-0022](../architecture/decisions/ADR-0022-qwen-development-vram-admission.md)
· [Original support matrix](../architecture/tts-support-matrix-v1.md) · [ADR-0023](../architecture/decisions/ADR-0023-final-m010-support-and-recovery.md)

## Milestone 10.1: Add bilingual narration and screen naturalness candidates

[M010.1](completed/M010-001-bilingual-narration-and-candidate-screening.md) integrated Piper and compatible Chatterbox in Spanish
and English through one service tree. Qwen Serena and Aiden retained
development-only bindings. The bilingual and normalization decisions preserve
stable source mapping. The local v8 evaluation superseded the v7 intake.

[Bilingual criteria](../architecture/bilingual-narration-authority-v1.md) · [Normalization v2](../architecture/narration-normalization-v2.md)
· [Profile v7](../architecture/tts-feasibility-profile-v7.md) · [ADR-0024](../architecture/decisions/ADR-0024-freeze-bilingual-v7-authority.md) · [Profile v8](../architecture/tts-feasibility-profile-v8.md) · [ADR-0025](../architecture/decisions/ADR-0025-supersede-v7-with-local-qwen-bilingual-v8-authority.md)

## Milestone 10.2: Add reader settings and pitch-preserving playback controls

[M010.2](completed/M010-002-reader-settings-and-playback-controls.md) introduced the reader-first shell, accessible Settings,
English fallback and bounded preferences. The first two pitch-preserving
comparisons selected no backend. Boundary-deferred v3 selected repository
WSOLA under ADR-0040. The plan retains the automated and maintainer all-rate
journeys and the limits on first and recurring activation.

[Product controls](../product/reader-settings-and-playback-controls.md) · [Comparison v1](../architecture/reader-settings-playback-authority-v1.md) · [ADR-0033](../architecture/decisions/ADR-0033-freeze-reader-settings-and-pitch-preserving-playback-authority.md)
· [Comparison v2](../architecture/reader-settings-playback-authority-v2.md) · [ADR-0036](../architecture/decisions/ADR-0036-freeze-reduced-range-fee-free-playback-authority-v2.md)

## Milestone 11: Package, validate, and release the MVP

[M011](completed/M011-package-validate-and-release-mvp.md) closed on the renewed local/portfolio decision. Its
recorded ordinary package superseded the preliminary result and the
validation-only installer. The [release guide](../development/release-security-and-distribution.md) owns the exact
artifact identities, security and licence reviews, dependencies, distribution
limits and installer evidence.

- **Piper.** The CPU core ships in the installer. Representative independent
  use establishes compatible-host functionality within the recorded limits.
  It cannot certify every computer or a later installer.
- **Chatterbox.** Both renderer and native checks must allow Download. Retain
  live host admission, explicit consent and resource disclosure. Verify the
  split runtime and six revision-pinned model files separately. Keep release
  builds isolated from development fallbacks. Preserve cancellation cleanup,
  offline bilingual use, removal, reacquisition and rollback checks.
- **Local data.** The installer, optional data and user settings have distinct
  cleanup rules. [ADR-0047](../architecture/decisions/ADR-0047-separate-chatterbox-uninstall-retention.md) limits interactive and silent uninstall.
  Broader deletion or profile-transition cancellation requires a separate
  decision and evidence for ownership and rollback.
- **Release.** Keep exact component inventories, GPL and voice obligations,
  hostile EPUB, accessibility, sustained playback, privacy, security, install,
  repair and cleanup checks. Public signing is still pending.

[Original release criteria](../architecture/mvp-release-authority-v1.md) · [ADR-0042](../architecture/decisions/ADR-0042-freeze-mvp-release-authority.md)
· [Representative-host criteria](../architecture/mvp-release-authority-v2.md) · [ADR-0049](../architecture/decisions/ADR-0049-use-representative-compatible-host-evidence.md)

Automatic updates, AppContainer, external penetration testing, formal
reproducible-build guarantees, cross-platform packaging, and bundling every
engine are deliberately deferred unless new evidence makes one essential to
the first MVP.

## Post-MVP local TTS candidate backlog

These candidates remain deferred and unscheduled. M010.1 brought the
English baseline, exact local Qwen Serena/Spanish and Aiden/English controls,
plus bounded Chatterbox Multilingual V3 and MOSS-TTS-Nano ONNX screens into
pre-M011 work. Its v7/v8 intake rejected CosyVoice before execution.
Reconsideration requires new authority. All other candidates remain
post-MVP and require separate newly frozen authority.

Retain Piper/davefx and Piper/joe as the language-matched CPU profiles.
M010.1 implemented Chatterbox Spanish/English as a supported exact GPU
profile and Qwen/Serena Spanish plus Qwen/Aiden English as optional
GPU-dependent development profiles. MOSS returns to targeted future
investigation unless a new authority schedules it. After release, screen the
remaining candidates in this order:

1. Pocket TTS Spanish as a balanced streaming CPU challenger, conditional on
   exact model/voice license and redistribution review.
2. Chatterbox Latin American Spanish as a separate regional quality candidate,
   conditional on a redistributable preset voice and measured hardware fit.
3. Kokoro as a separate English quality/efficiency candidate only after its
   earlier immutable-bundle and bundled-phonemizer license blockers are
   resolved.
4. Additional Piper Spanish or English voices as independently licensed and
   measured voice profiles; the passing davefx result cannot be inherited.

Supertonic remains rejected by existing VoxLeaf evidence. MeloTTS and
KittenTTS remain unprioritized, and Sherpa-ONNX is only a possible runtime
study rather than a model candidate. Follow the complete
[post-MVP TTS candidate backlog](../product/post-mvp-tts-candidate-backlog.md)
for intake boundaries, sources, and the future engine-specific text-adaptation
decision gate. Canonical locator-preserving normalization remains shared; do
not add a common adapter-preprocessor abstraction until multiple admitted
engines demonstrate distinct requirements.

## Cross-milestone decision gates

Use the corresponding plan and ADR for the original gate and its measured
result. Recheck a claim when its inputs change.

1. **Desktop stack gate:** validate and adopt the desktop framework, workspace, package manager, and supported development environments during Milestone 1.
2. **EPUB gate:** completed Milestone 3 validates archive limits,
   sanitization, rendering isolation, locator round-tripping, and dependency
   licensing for EPUB 3. Completed Milestone 3.1 separately proves exact OPF
   2.0/NCX/doctype/guide compatibility under the same bounds, preserves EPUB
   3, and passes the affected reader/narration/package journeys. M011
   Milestone 7 may consume that bounded support result.
3. **Persistence gate:** ADR-0011 selects bounded WebView `localStorage`, separate versioned position/preference envelopes, save lifecycle, and desktop-owned migration; implement and validate that boundary before completing Milestone 4.
4. **TTS gate:** the completed Milestone 6 cycle and failed Milestone 6.1 `v3` matrix select no standard passing profile. Milestone 6.2 rejects CPU-only and dual-worker scheduling. ADR-0015 permits only one exact GPU worker for a bounded adaptive development demo. A production role must still pass every applicable gate or receive a separate explicit acceptance decision before production graduation.
5. **Protocol gate.** M007 and ADR-0016 record transport, framing, backpressure and local exposure.
6. **Audio gate:** satisfied by completed M008 and ADR-0015. The internal format,
   Web Audio mechanism, `1.0x` policy, quick/default and explicit prepared
   rules, low/target/maximum bounds, playback-only pause behavior, truthful
   frontier buffering, and zero default adaptive low-buffer wait are recorded,
   and the
   required Ubuntu and Windows pull-request checks passed.
   Completed M008.1 separately records and validates the semantic
   generated-unit transition policy.
7. **Interaction gate:** satisfied by completed M009 and M009.1 through the
   frozen 500 ms
   passive settlement, identity-first chapter/visible-passage/stable-boundary
   path, paused-intent preservation, accessible controls, and exact
   segment-boundary non-skipping persistence plus exact-host synchronized
   highlight/follow/navigation evidence plus passing repository, privacy, and
   required pull-request validation, plus the fixed reader viewport, compact
   narration surface, bounded paragraph leaf, and passive-scroll isolation.
8. **Reader/settings/playback-control gate:** M010.2 Milestone 1 freezes the
   new shell, Settings, English fallback, preference ownership, original
   pitch-preserving rate set, source/effective-duration arithmetic, and v1
   backend comparison before results. Milestone 2 selects no backend and
   retains M008's accepted `1.0x` policy. ADR-0035 authorizes a distinct v2 for
   six exact rates ending at `0.75x`, fee-free permissive candidates, and a
   narrowly bounded media CSP review. Milestone 2A froze that authority in
   ADR-0036 before Milestone 2B measured candidates. ADR-0037 selects none
   after inference contention and closes v2. ADR-0038 authorizes a new
   boundary-deferred v3 with 1,000 ms first-activation and 200 MiB additional
   RAM limits. Milestone 2C froze its exact architecture/executable authority
   and 250 ms recurring handoff before Milestone 2D measured candidates.
   ADR-0040 selects repository WSOLA after every v3 gate passed. Milestone 5
   integrates that exact backend, and Milestone 6 closes automated, human,
   privacy, repository, and pull-request validation.
9. **Release gate.** Base supported hardware and wall-clock startup
   expectations on measured results for the release in question.

Durable decisions belong in architecture decision records. Temporary implementation detail belongs in the active ExecPlan. Benchmark results and discovered constraints should update later milestones rather than forcing the project to follow an obsolete roadmap.

## Relationship to existing plans

Use the [completed plans](completed/) for implementation details and
[active index](active/README.md) for open work. The [original synchronized reader proposal](completed/synchronized-reader-and-startup-buffer.md)
is historical. M004, M008, M009 and M009.1 own the implemented boundaries.
For the earlier full roadmap, including intermediate artifact decisions, run
`git show b3b20ab7fd9d4ec5b5a8a45bfcec792604213627:docs/plans/roadmap.md`.

## MVP completion boundary

Milestone 3.1 passed the bounded EPUB 2 acceptance matrix. M011 established
local/portfolio MVP acceptance for its recorded installer. Later builds have
their own lifecycle and optional acquisition evidence. Trusted signed public
distribution remains pending external authorization and release checks.
[M011 closeout](completed/M011-package-validate-and-release-mvp.md)
· [Current Windows artifact assessment](../development/release-security-and-distribution.md#current-assessment)
