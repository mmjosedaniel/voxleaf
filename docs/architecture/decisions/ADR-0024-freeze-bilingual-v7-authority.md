# ADR-0024: Freeze bilingual product and v7 evaluation authority

## Status

Accepted for explicit bilingual selection and persistence. Spanish and
English are implemented. See the [current matrix](../tts-support-matrix-v2.md#current-matrix)
for engines and voices. [ADR-0025](ADR-0025-supersede-v7-with-local-qwen-bilingual-v8-authority.md) replaced the v7 evaluation design and
[ADR-0026](ADR-0026-correct-bilingual-candidate-decision-authority.md) corrected candidate selection. Preserve v7 as evaluation history.

[ADR-0089](ADR-0089-automatic-piper-buffering.md) retires the startup preference for
Piper. Reset now restores narration language and playback speed.

## Context

When this decision was made, the reader supported Piper/davefx in Spanish
and kept Qwen/Serena for development. Adding English required a separate
normalization profile and a listening comparison with criteria fixed
before evaluation.

Candidate families change rapidly and may contain ambiguous default voices,
automatic downloads, upstream text rewriting, reference-audio workflows, and
large dependency graphs. Family names and upstream demos are insufficient
authority for a local privacy-first product.

## Decision

The original decision combined product behavior and a v7 experiment.

- [`bilingual-narration-authority-v1`](../bilingual-narration-authority-v1.md)
  for explicit `es`/`en` selection, bounded persistence, identity-first
  invalidation, compatibility rejection, explicit restart, and accessibility;
- [`narration-bilingual-v2`](../narration-normalization-v2.md) as a new
  locator-preserving profile that reuses Spanish v1 unchanged and adds only a
  closed English corpus;
- [`tts-bilingual-profile-v7`](../tts-feasibility-profile-v7.md) with exact
  candidates, locks, revisions, artifacts, settings, schemas, corpus hashes,
  evaluator rules, gates, stop conditions, and result ancestry; and
- one fluent evaluator per evaluated language for the MVP.

The original v7 design used Piper `en_US-joe-medium` as the English
baseline. It considered Chatterbox Multilingual V3 and MOSS-TTS-Nano
100M ONNX in that order. Fun-CosyVoice3 lacked a fixed non-personal
default voice. Reference audio was outside the approved scope.

V7 allowed at most one new engine to advance and permitted selecting none.
The later evaluation decisions above supersede those selection rules.
Language detection, translation, automatic engine fallback, concurrent
model processes and voice cloning remain outside this decision.

## Consequences

- Language selection is explicit. The reader preserves source locations
  across both languages.
- Candidate dependencies stay in isolated locks and do not enter the base
  service environment.
- Distribution notices, source obligations, model provenance and signing
  remain separate from language support.
- An upstream update requires a new authority version; it cannot silently
  change a frozen candidate.

## Alternatives considered

### Add English directly to narration-v1

Rejected because it would rewrite historical normalization authority and make
past Spanish evidence ambiguous.

### Evaluate all candidates before freezing thresholds

Rejected because listening or performance results could influence selection
rules.

### Keep CosyVoice by asking the maintainer for reference audio

Rejected because personal reference audio and voice enrollment are explicit
non-goals.
