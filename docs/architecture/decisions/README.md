# Architecture decision records

Start with the topic below. For present behavior see the [MVP](../../product/mvp.md),
[system diagram](../system-diagram-compact.md), [speech profiles](../tts-support-matrix-v2.md)
and [release assessment](../../development/release-security-and-distribution.md#current-assessment).
An accepted decision can outlive its original implementation. Measurements,
release approvals and experiments apply to the versions they describe.

## Current decisions

### Desktop and contracts

- [0001 · Local desktop and native boundary](ADR-0001-local-first-desktop.md)
- [0005 · Workspace tools and lock ownership](ADR-0005-engineering-workspace-and-quality-tooling.md)
- [0081 · Independent Windows CI jobs](ADR-0081-independent-windows-ci-jobs.md)
- [0006 · Shared JSON Schema versions](ADR-0006-json-schema-contract-authority.md) — [Host report exception](ADR-0065-validated-runtime-and-narration-boundaries.md#host-report-and-device-admission)
- [0016 · Rust child process and protocol v1](ADR-0016-rust-owned-stdio-tts-protocol.md)
- [0080 · Frozen inputs and source provenance](ADR-0080-standalone-source-provenance.md)
- [0082 · Retired standalone TTS evaluations](ADR-0082-retire-standalone-tts-evaluations.md)
- [0084 · Verification of closed experimental records](ADR-0084-close-experimental-records.md)

### EPUB and visual reading

- [0007 · EPUB ingestion limits and semantic model](ADR-0007-secure-epub-ingestion-boundary.md)
- [0048 · EPUB 2 and NCX compatibility](ADR-0048-admit-bounded-epub2-and-ncx-compatibility.md)
- [0009 · Local file selection](ADR-0009-capability-free-local-file-ingress.md)
- [0008 · Semantic DOM and continuous scrolling](ADR-0008-visual-reader-architecture.md)
- [0041 · Open a book and reader controls](ADR-0041-simplify-empty-and-ready-reader-chrome.md)
- [0088 · Reader layout, visual position and voice controls](ADR-0088-reader-and-narration-controls.md)
- [0090 · Reader controls and accessible narration status](ADR-0090-simplified-reader-interface.md)
- [0091 · Offline book fonts and appearance v2](ADR-0091-offline-reader-fonts.md)
- [0092 · Local book library](ADR-0092-local-book-library.md)
- [0093 · Windows library file access](ADR-0093-windows-library-file-access.md)
- [0010 · Raster decoding and memory limits](ADR-0010-bounded-raster-image-decode.md) — [JPEG orientation](ADR-0066-bounded-orientation-and-silent-tail-corrections.md#jpeg-orientation) · [Source lifetime](ADR-0071-reader-checkpoint-and-image-lifetime.md#viewport-image-capacity)
- [0069 · PNG orientation](ADR-0069-bounded-png-orientation.md)
- [0003 · Stable reading locators](ADR-0003-stable-reading-locators.md)
- [0060 · First addressable primary passage](ADR-0060-primary-publication-start.md)
- [0011 · Local reading state and preferences](ADR-0011-bounded-web-storage-reader-state.md)
- [0071 · Saved checkpoints and viewport image capacity](ADR-0071-reader-checkpoint-and-image-lifetime.md)
- [0070 · Placement and recovery](ADR-0070-explicit-placement-and-recovery-boundaries.md) — [EPUB projection](ADR-0070-explicit-placement-and-recovery-boundaries.md#epub-projection) · [Playback](ADR-0070-explicit-placement-and-recovery-boundaries.md#placement-and-playback) · [Package recovery](ADR-0070-explicit-placement-and-recovery-boundaries.md#package-recovery)
- [0073 · Previous and Next passage continuity](ADR-0073-passage-continuity-and-placement-outcomes.md)

### Narration and playback

- [0012 · Publication-owned preparation](ADR-0012-bounded-narration-preparation.md) — [Traversal limits](ADR-0057-reader-acquisition-correctness.md#narration-traversal-v2)
- [0024 · Explicit Spanish and English selection](ADR-0024-freeze-bilingual-v7-authority.md)
- [0067 · English titles and Unicode marks](ADR-0067-conservative-english-titles-and-unicode-marks.md) — [Celsius ranges](ADR-0063-default-cuda-and-celsius-boundaries.md#celsius-normalization) · [Numeric context](ADR-0065-validated-runtime-and-narration-boundaries.md#epub-projection-and-numeric-context)
- [0066 · Silent narration tails and JPEG orientation](ADR-0066-bounded-orientation-and-silent-tail-corrections.md)
- [0002 · Audio in bounded memory](ADR-0002-in-memory-audio.md)
- [0004 · Playable lead and shorter complete tails](ADR-0004-start-after-audio-lead.md)
- [0089 · Automatic Piper startup and rolling reserve](ADR-0089-automatic-piper-buffering.md)
- [0015 · Bounded demo buffering and pause behavior](ADR-0015-bounded-adaptive-qwen-demo-buffering.md)
- [0057 · Capacity, traversal and read budgets](ADR-0057-reader-acquisition-correctness.md) — [Play available audio](ADR-0057-reader-acquisition-correctness.md#capacity-escape) · [Lazy images](ADR-0057-reader-acquisition-correctness.md#lazy-epub-resources)
- [0021 · Semantic transition pauses](ADR-0021-boundary-aware-audio-transitions.md)
- [0033 · Settings layout and preferences](ADR-0033-freeze-reader-settings-and-pitch-preserving-playback-authority.md)
- [0040 · Pitch-preserving speed at unit boundaries](ADR-0040-select-repository-wsola-for-boundary-deferred-playback.md)
- [0017 · Audible segments and saved progress](ADR-0017-segment-level-reader-narration-synchronization.md)
- [0018 · Passive scrolling, highlighting and explicit seeks](ADR-0018-reader-experience-stabilization.md)
- [0056 · Stop, cleanup and navigation history](ADR-0056-bound-reader-narration-lifecycle-operations.md) — [Lazy images](ADR-0056-bound-reader-narration-lifecycle-operations.md#lazy-image-deadlines)
- [0083 · Profile checks before supervised narration](ADR-0083-cancellable-profile-checks.md)

### Speech profiles and hardware

- [0087 · Piper only for the first stable release](ADR-0087-prioritize-piper-for-the-first-stable-release.md) · [Recover the multi-engine source](../../archive/multi-engine-narration.md)
- [0019 · Private hardware reports and explicit recovery](ADR-0019-privacy-safe-hardware-profiles-and-recovery.md)
- [0065 · Admission and runtime ownership](ADR-0065-validated-runtime-and-narration-boundaries.md) — [Session lifecycle](ADR-0065-validated-runtime-and-narration-boundaries.md#session-and-playback-ownership) · [Native loading](ADR-0065-validated-runtime-and-narration-boundaries.md#native-loading-and-package-retry)

### Packaging and distribution

- [0094 · Windows versions and local MSIX identity](ADR-0094-windows-version-and-test-package.md)
- [0042 · Piper core packaging](ADR-0042-freeze-mvp-release-authority.md) — [0087 retired the optional package](ADR-0087-prioritize-piper-for-the-first-stable-release.md#decision)
- [0049 · Representative host evidence and release claims](ADR-0049-use-representative-compatible-host-evidence.md)
- [0054 · Piper engine and phonemizer](ADR-0054-refresh-piper-engine-and-phonemizer.md)
- [0055 · ONNX Runtime and telemetry controls](ADR-0055-onnx-131-offline-runtime.md)

## Specialized decisions

These records describe earlier evaluations and development builds.
Use the [TTS archive](../../../benchmarks/tts/README.md) for their results
and the [Piper support matrix](../tts-support-matrix-v2.md) for current requirements.

- [0022 · Qwen development VRAM policy](ADR-0022-qwen-development-vram-admission.md)
- [0039 · Playback v3 comparison criteria](ADR-0039-freeze-boundary-deferred-playback-authority-v3.md)
- [0078 · Local Chatterbox v8 candidate and protocol v2](ADR-0078-version-chatterbox-provider-loss.md)

## Historical decisions

These records explain earlier choices. Follow the current topic above before
applying an old threshold, command or release decision. Preserve the paths and
bytes of 0013, 0014 and 0020 referenced by the [profile registry tests](../../../apps/desktop/src/tts/hardware-profile-registry.test.ts).
Earlier plans and commit IDs may predate this checkout.

### Speech evaluations

- [0013 · No viable profile in the v2 evaluation](ADR-0013-no-viable-local-tts-engine-profile.md)
- [0014 · Original Qwen demo exception](ADR-0014-constrained-qwen-development-demo.md)
- [0020 · Initial Piper CPU admission](ADR-0020-admit-piper-cpu-fallback.md)
- [0023 · First support matrix](ADR-0023-final-m010-support-and-recovery.md)
- [0025 · Bilingual v8 evaluation](ADR-0025-supersede-v7-with-local-qwen-bilingual-v8-authority.md)
- [0026 · Candidate selection correction](ADR-0026-correct-bilingual-candidate-decision-authority.md)
- [0027 · Chatterbox CUDA wheel experiment](ADR-0027-freeze-chatterbox-cuda-v10-correction.md)
- [0028 · RTX 50 compatibility screen](ADR-0028-freeze-chatterbox-rtx50-compatibility-v11.md)
- [0029 · Candidate shortlist and deferred MOSS](ADR-0029-advance-chatterbox-retain-qwen-defer-moss.md)
- [0030 · Full v12 evaluation design](ADR-0030-freeze-corrective-full-evaluation-v12.md)
- [0072 · Batch v14 cancellation proof](ADR-0072-versioned-batch-cancellation-proof-and-safety.md)
- [0074 · Opt-in CustomVoice v3 comparison](ADR-0074-customvoice-exact-screen-comparisons.md)
- [0076 · Benchmark restoration and cancellation evidence](ADR-0076-prospective-benchmark-safety-evidence.md)
- [0077 · Exclusive quality session operations](ADR-0077-exclusive-ready-quality-operations.md)

### Playback experiments

- [0034 · Fixed speed after v1](ADR-0034-retain-fixed-speed-after-playback-backend-evaluation.md)
- [0035 · Reduced range proposal](ADR-0035-reopen-reduced-range-fee-free-playback-evaluation.md)
- [0036 · Reduced range v2 evaluation](ADR-0036-freeze-reduced-range-fee-free-playback-authority-v2.md)
- [0037 · Fixed speed after v2](ADR-0037-retain-fixed-speed-after-reduced-range-evaluation.md)
- [0038 · Reopening at unit boundaries](ADR-0038-reopen-boundary-deferred-playback-evaluation.md)

### Earlier packages

- [0045 · Isolated acquisition build](ADR-0045-enable-local-chatterbox-acquisition-validation-build.md)
- [0046 · Legacy v2 path and runtime repair](ADR-0046-repair-chatterbox-runtime-closure-and-windows-path.md)
- [0052 · Chatterbox v3](ADR-0052-admit-security-refreshed-chatterbox-v3.md)
- [0053 · Piper with ONNX Runtime 1.30](ADR-0053-refresh-piper-onnxruntime.md)
- [0058 · Chatterbox v5](ADR-0058-admit-certifi-pillow-chatterbox-v5.md)
- [0062 · Chatterbox v6](ADR-0062-admit-filelock-setuptools-chatterbox-v6.md)
- [0064 · Chatterbox v7](ADR-0064-admit-msgpack-chatterbox-v7.md)

### Archived voice integrations

Use the [recovery guide](../../archive/multi-engine-narration.md#choose-a-snapshot)
to match these decisions to the source and downloads for an earlier client.

- [0031 · Bilingual profile selection](ADR-0031-admit-chatterbox-bilingual-and-qwen-language-profiles.md)
- [0032 · Chatterbox packing limits](ADR-0032-bound-chatterbox-complete-waveform-units.md)
- [0051 · Piper and Chatterbox priority, deferred Qwen](ADR-0051-defer-qwen3-and-prioritize-piper-and-chatterbox.md)
- [0044 · Chatterbox VRAM requirements](ADR-0044-use-measured-capacity-for-chatterbox-vram-admission.md)
- [0063 · Default CUDA device for archived engines](ADR-0063-default-cuda-and-celsius-boundaries.md#default-cuda-device)
- [0068 · Effective available RAM](ADR-0068-align-chatterbox-effective-ram-admission.md)
- [0043 · Verified model and runtime acquisition](ADR-0043-freeze-verified-official-chatterbox-acquisition.md)
- [0050 · Ordinary download channel](ADR-0050-promote-ordinary-chatterbox-acquisition-and-retire-validation-overlay.md)
- [0079 · Chatterbox v9 distribution and rollback](ADR-0079-chatterbox-v9-distribution.md)
- [0085 · Chatterbox v9 build and delivery provenance](ADR-0085-chatterbox-v9-delivery-provenance.md)
- [0086 · Retired Chatterbox maintenance interfaces](ADR-0086-retire-chatterbox-maintenance-interfaces.md)
- [0059 · Optional download diagnostics](ADR-0059-optional-download-diagnostics.md)
- [0047 · Uninstall choices](ADR-0047-separate-chatterbox-uninstall-retention.md)
- [0061 · Promotion backup ownership](ADR-0061-owned-promotion-backup.md)
- [0075 · Abandoned staging cleanup](ADR-0075-optional-staging-reconciliation.md) — [Cancellation and promotion](ADR-0057-reader-acquisition-correctness.md#acquisition-cancellation)

## Writing a decision

Use the next `ADR-NNNN-short-description.md` for a durable architectural
choice. Explain the trade-off and link the relevant topic here. Keep routine
fixes, dependency updates and execution results in their existing guides,
manifests or test records. When a decision changes, identify the affected
scope and link its successor. Leave frozen evidence intact.

```markdown
# ADR-NNNN. Decision title

## Status

Proposed | Accepted | Superseded

## Context

## Decision

## Consequences

## Related decisions
```
