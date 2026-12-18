# ADR-0089 · Automatic Piper startup and rolling audio reserve

## Status

Accepted for both Piper voices in the development reader. This replaces
the startup duration in [ADR-0004](ADR-0004-start-after-audio-lead.md)
and the mode, warning, refill and recovery targets in
[ADR-0015](ADR-0015-bounded-adaptive-qwen-demo-buffering.md) for Piper.
The [frozen demo](../adaptive-buffer-authority-v1.md) and its measurements
still describe the earlier implementation.

## Context

Long initial queues postpone Play and discard more generated speech when
the reader changes passage. The old refill target also held up recovery
after the queue ran dry. Piper can produce the next unit while the reader
listens. The reserve must remain bounded on slower machines too.

## Decision

Measure contiguous unplayed audio for the current session and generation
in [effective listening time](../../product/glossary.md#speech-and-audio).
Use the active rate for a committed unit and the selected rate for the
following units. Keep source frame and byte accounting independent.

- Permit playback at 3 seconds on a fresh start and after a real underrun.
  Start immediately with a complete, shorter nonempty remainder. An empty
  batch is insufficient evidence of completion. Retain the
  [capacity escape](ADR-0057-reader-acquisition-correctness.md#capacity-escape).
- Ask for the next complete unit whenever less than 15 seconds remain and
  production is eligible. Reassess after results and as audio plays. At
  1× a 20-second unit needs a successor just after 5 seconds have played.
  A complete unit may take the reserve above 15 seconds.
- Warn at 2 seconds or less during playback if more audio is needed.
  Neither the warning nor the reserve adds a wait. Keep intentional
  [transition pauses](ADR-0021-boundary-aware-audio-transitions.md) separate.
- Voluntary Pause allows the same bounded production. Resume can use
  retained audio immediately. Keep one synthesis in flight, enforce
  simultaneous resource limits and release consumed or invalidated units.
  Invalidate stale work before cancelling. Only confirmed output advances
  heard progress.

Retire the startup choice in Settings, the player and persistence. Leave
the former preference untouched. Confirmed reset stops narration, restores
English and 1× speed and checks the voice. Report partial failures.

## Consequences

Initial lead can exceed 3 seconds. Model loading, synthesis and output
latency still affect the time to first rendered audio. Record that elapsed
time separately from lead, ordinary replenishment and involuntary buffering.
A smaller reserve can expose slow production sooner. The
[MVP allowance](../../product/mvp.md#performance) remains five seconds of
involuntary buffering per minute of playback.
