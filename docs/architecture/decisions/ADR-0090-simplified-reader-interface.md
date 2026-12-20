# ADR-0090 · Reader controls and accessible narration status

## Status

Accepted for the development reader. This revises the player presentation in
[ADR-0018](ADR-0018-reader-experience-stabilization.md) and the controls in
[ADR-0088](ADR-0088-reader-and-narration-controls.md). The original
[reader experience record](../reader-experience-authority-v1.md) describes the earlier UI.

## Context

A moving audio reserve can look like reading progress. Its target and wait
estimate also distract from the actions a listener needs. Placing navigation
and voice recovery inside separate disclosures makes both harder to find.

## Decision

Use one player outside the single reading viewport. Announce meaningful state
changes. Keep warnings, failures, cancellation and recovery actionable even in
focus mode. Keep the book percentage separate. Retain internal audio measurements
for [automatic buffering](ADR-0089-automatic-piper-buffering.md) and verification.
Omit reserve figures, wait estimates and the details disclosure.

Play uses the settled visible passage. While browsing during playback or pause,
**Read from view** explicitly replaces the target with the visible passage.
**Return to narration** only reveals the confirmed spoken range. It revalidates
that range independently of start eligibility. Passive scrolling leaves playback
and the Resume target alone. Keep explicit navigation, paragraph leaf activation
and the heard checkpoint rules.

Use the Settings gear for appearance, language and voice preferences.
The selected radio identifies the voice. Keep readiness in the player.
Show guidance beside the voices when needed and offer **Retry** only for
recoverable problems. When that action disappears, return keyboard focus
to the selected voice if the reader still had focus on **Retry**. Opening
Settings does not run another probe. Keep save failures visible and explain
privacy in About.

Give dark prose and quotations the same foreground. Retain the quote border,
italics and indentation and the underlined speech highlight. Preserve keyboard
focus indicators, including forced colors. Opening Contents with the pointer
moves focus inside without outlining the whole panel. Return keyboard focus
to a usable control when an action disappears.

## Consequences

The [reader state table](../../../apps/desktop/src/reader/reader-experience-authority.ts)
retains the leaf, viewport and highlight requirements. Tests inspect playback
measurements separately from accessible status. The reading-only preview
continues to direct listeners to Windows. Storage, speech contracts, resource
limits and timing rules remain unchanged.
