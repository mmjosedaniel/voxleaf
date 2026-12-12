# ADR-0040: Select repository WSOLA for boundary-deferred playback

## Status

Accepted on 2026-07-31.

## Context

[ADR-0038](ADR-0038-reopen-boundary-deferred-playback-evaluation.md) separated the boundary-deferred speed evaluation from the
failed v1 and v2 comparisons. [ADR-0039](ADR-0039-freeze-boundary-deferred-playback-authority-v3.md) fixed the v3 candidates,
rate transitions, timing and resource limits, listening rubric, privacy
rules and evidence requirements before measurement.

Both candidates passed the synthetic Chromium, packaged Windows WebView2,
Piper contention, lifecycle, cleanup, privacy and bilingual listening checks.
The [archived results](../../../benchmarks/playback/boundary-deferred-v3-result.json)
identify the original revisions. [ADR-0080](ADR-0080-standalone-source-provenance.md) explains which historical
relationships this checkout can verify.

## Decision

VoxLeaf uses `repository-incremental-audio-worklet-wsola-boundary-v3` as
its sole time-stretch backend. It used less memory and scored higher in
listening tests than the media-element candidate.

- Under exact Piper contention, first activation was `605.4 ms` p95,
  recurring complete-unit handoff was `10.1 ms` p95, additional process RAM
  was `24.715 MiB`, and CPU increase was `3.077` percentage points.
- Maximum additional work memory was `806,528` bytes, maximum pitch deviation
  was `0.243` cents, rendered-duration error and source-frame drift were zero,
  and pause/stop teardown remained below `1 ms` p95.
- The fluent Spanish/English evaluation recorded minimum scores of `5/5`
  intelligibility, `4/5` naturalness, and `5/5` artifacts across the frozen
  `1.00x`, `0.85x`, and `0.75x` matrix, with no omitted or repeated words.
- The selected implementation is repository-owned, adds no package or
  production dependency, requires no CSP expansion, makes zero external
  requests, and persists zero generated-audio bytes.

## Consequences

The [buffer scheduler](../../../apps/desktop/src/tts/adaptive-buffer-scheduler.ts)
tracks the selected, pending and active rates. At each complete-unit
boundary the [PCM player](../../../apps/desktop/src/tts/pcm-playback.ts)
asks the scheduler to activate the latest valid selection. The
[Web Audio backend](../../../apps/desktop/src/tts/playback-backends/web-audio-pcm-playback.ts)
plays the unit at that rate until it ends. A speed change preserves queued
PCM and leaves synthesis requests unchanged.

The narration bar offers `1.00x`, `0.95x`, `0.90x`, `0.85x`, `0.80x` and
`0.75x` across engines. The playback preference stores only the schema
version and rate. At `1.00x` playback bypasses time stretching and releases the
[WSOLA worklet](../../../apps/desktop/src/tts/playback-backends/incremental-wsola-v3-worklet.ts)
after any preceding slowed unit settles. Startup and refill use effective
listening duration. Source frames track progress. The original frame and
byte limits still bound retained audio.

The original automated checks covered all six rates with both Piper languages
under the activation and handoff limits. A listening check caught a separate
clock mismatch. The host rendered 24,000 Hz PCM at 48,000 Hz, doubling the
speed. The player now requests a 24,000 Hz `AudioContext` without an extra
PCM copy or queue. The maintainer confirmed the corrected slowdown across
all six rates.

## Alternatives considered

- **Select the media-element candidate.** It passed every frozen gate, but
  used `189.367 MiB` additional process RAM under contention, scored lower in
  every listening aggregate, required object-URL ownership, and would retain a
  CSP expansion.
- **Select neither candidate.** Rejected because repository WSOLA passed every
  frozen gate and has the smaller security, memory, and distribution surface.
- **Keep both candidates as runtime options.** Rejected because v3 requires
  exactly one selection and the product needs one bounded playback authority,
  not a second engine-choice matrix.
