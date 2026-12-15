# ADR-0087. Use Piper for the first stable Windows release

## Status

Direction accepted on 2026-12-15. Implemented in the Alpha source. Installed validation remains separate. The
[support matrix](../tts-support-matrix-v2.md) describes today's Alpha.
The [recovery guide](../../archive/multi-engine-narration.md) identifies
both archived source versions and the separate Chatterbox v9 download.

## Context

The Windows installer already includes two CPU voices. A reader can
listen in Spanish or English without a GPU or a model download.
Chatterbox adds a hardware check, downloads, activation, recovery and
removal. Those paths also affect startup and installer verification.
Qwen3 remains a development integration with an unresolved Spanish
playback failure. Supporting all three paths would spread the first
release effort across several hardware and installation configurations.

## Decision

Make Piper the only active engine in the development app and the Windows
package. Keep davefx for Spanish and joe for English. Preserve explicit
language selection, CPU admission, the packaged interpreter and both
voices. Keep the existing boundaries between EPUB preparation, playback,
the native service supervisor and local synthesis.

Retire Chatterbox acquisition and execution and the Qwen3 development
path together with their exclusive tooling. Check each consumer before
removing shared code. Retain frozen inputs, historical results, attribution
and the published v9 parts at their current identities. An upgrade must
preserve reading progress and leave previously installed voice data alone.
Ignore a retired profile when choosing an eligible voice for the saved
language. Keep reading available if that voice cannot start.

This changes the active profiles in
[ADR-0031](ADR-0031-admit-chatterbox-bilingual-and-qwen-language-profiles.md),
the optional package scope of
[ADR-0042](ADR-0042-freeze-mvp-release-authority.md), ordinary acquisition
in [ADR-0050](ADR-0050-promote-ordinary-chatterbox-acquisition-and-retire-validation-overlay.md)
and the priorities in [ADR-0051](ADR-0051-defer-qwen3-and-prioritize-piper-and-chatterbox.md).
The [v9 delivery record](ADR-0085-chatterbox-v9-delivery-provenance.md)
continues to apply to archived clients.

## Alternatives and consequences

Hiding controls leaves native commands and packaging work in place.
Build flags still require maintaining multiple configurations. A plugin
system would introduce an interface before a second engine is needed.
Source tags preserve the work at the cost of a deliberate reintegration.

The first release will lose the optional GPU voice. Validate both Piper
languages in the installed app and measure playback on representative
hardware before claiming readiness. Reconsider another engine when a
specific reader need justifies the quality, hardware, download and
maintenance costs. A new decision should cover licensing, privacy,
resource limits and fresh end-to-end evidence for the proposed version.
