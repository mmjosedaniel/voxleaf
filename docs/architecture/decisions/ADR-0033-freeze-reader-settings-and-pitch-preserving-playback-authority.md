# ADR-0033: Freeze reader settings and pitch-preserving playback authority

## Status

Accepted on 2026-07-30 for layout and preferences. [ADR-0041](ADR-0041-simplify-empty-and-ready-reader-chrome.md) refines
the shell. The v1 rates and mid-unit switching below are historical.
[ADR-0040](ADR-0040-select-repository-wsola-for-boundary-deferred-playback.md) selects WSOLA with six rates from 1.00x through 0.75x.
The newest selection applies at the next complete unit.
[ADR-0084](ADR-0084-close-experimental-records.md) retired the comparison code.
See [current controls](../../product/reader-settings-and-playback-controls.md).

[ADR-0089](ADR-0089-automatic-piper-buffering.md) retires the startup preference for
Piper. Reset now restores narration language and playback speed.

## Context

Before the Settings redesign, controls were distributed around the
reading surface and speed was fixed at 1.00x. Readers needed a single
place to configure narration, an English fallback that preserved existing
Spanish choices and slower playback across engines. The original comparison
fixed measurement criteria in advance to avoid tuning them to the results.

## Decision

The [initial evaluation](../reader-settings-playback-authority-v1.md)
used these requirements and candidate settings.

- fixed shell regions, one publication scroll owner, responsive drawer/sheet
  dimensions, Settings ordering, and lifecycle-neutral dialog semantics;
- compact narration-bar contents and text-only loaded-duration meaning;
- English fallback/migration behavior and exact language/profile visibility;
- bounded versioned language, startup, and playback preference families;
- eleven integer-percent playback rates from 100% through 50%;
- source-frame/effective-duration arithmetic and mid-unit rate-change order;
- unchanged wall-clock transition pauses and existing PCM resource ceilings;
  and
- backend candidates, synthetic/listening inputs, hosts, resource limits,
  privacy rules, and pass/fail gates before experimentation.

Playback speed belongs after synthesis at the in-memory player. All engines
receive unchanged prepared text and produce unchanged source PCM. Pitch
preservation is required. Direct `AudioBufferSourceNode.playbackRate` is only a
negative control.

The first comparison admitted repository AudioWorklet WSOLA and
HTMLMediaElement `preservesPitch` with an in-memory WAV copy.
Neither passed all v1 gates. [ADR-0039](ADR-0039-freeze-boundary-deferred-playback-authority-v3.md) defines the later comparison
that led to [ADR-0040](ADR-0040-select-repository-wsola-for-boundary-deferred-playback.md).

## Consequences

One playback-rate implementation can serve Piper, Chatterbox, Qwen, and later
engines without regeneration or work-identity replacement. Source frames
remain the single progress and resource authority while effective listening
duration can truthfully govern startup and underrun promises.

Retain the original bilingual and playback evaluations with their tested
settings. Current startup, language and speed preferences are separately
versioned.

## Alternatives considered

- Asking each TTS model to speak more slowly was rejected because behavior is
  engine-specific, changes generation, requires regeneration after a rate
  change, and may alter model quality or RTF.
- Direct Web Audio playback-rate changes were rejected as the product
  implementation because they change pitch.
- Reusing a historical generic reading-state playback-rate field was rejected
  because global narration speed requires explicit bounded ownership and
  migration, not implicit per-book persistence.
- Scaling semantic transition pauses with speed was rejected because those
  pauses are independent interruptible wall-clock policy.
- Leaving controls distributed across the reader was rejected because it
  weakens the book-first hierarchy and can create duplicate state ownership.
- Adding a production time-stretch dependency before measurement was rejected
  because licensing, distribution, memory, cancellation, and platform
  obligations are not yet established.
