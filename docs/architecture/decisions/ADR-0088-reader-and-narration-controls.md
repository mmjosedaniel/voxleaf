# ADR-0088 · Reader layout, visual position and voice controls

## Status

Accepted for the development reader. Earlier Alpha packages retain their original UI.
[ADR-0090](ADR-0090-simplified-reader-interface.md) supersedes the details panel
and duration display. It names the visual return action **Return to narration**.

## Context

At 960 × 720 the previous Windows layout left about 332 CSS pixels for
the book during playback of the bilingual sample. A reader could also
lose sight of the highlighted passage while browsing. Choosing an explicit
start point in that situation would replace the active playback session.

## Decision

Keep the mounted file picker and opening states from
[ADR-0041](ADR-0041-simplify-empty-and-ready-reader-chrome.md).
The header holds book information and reading tools. The bottom player
reserves its own space outside the single EPUB viewport. Keep playback,
cancellation, warnings and recovery accessible in focus mode. The contents
overlay and the single Settings dialog retain their focus contracts.
Reserve enough top padding for the visual reading line and keep the
transport row stable between Stop and Play to avoid an unintended reflow.

A confirmed source range drives the underlined highlight. Return to spoken
passage revalidates the current session, generation and segment key and
moves the viewport to that range. It cannot start synthesis, seek or
resume playback. Leaf activation remains an explicit new start under
[ADR-0018](ADR-0018-reader-experience-stabilization.md).

### Book position

Build a prefix sum once per publication from indexed block lengths in
Unicode code points. Include indexed lengths even for sections that exceed
the display budget. Structural containers of length zero add nothing.
Lookup uses the spine item and its chapter-local anchor index. Validate
identity, anchor and offset before dividing preceding length plus offset
by the total length. Round the percentage down. The first position is 0%
and the end of the final text is 100%. The first character on the last
visible line can precede that endpoint.

Show the chapter alone while placement is pending, the section is
unavailable, the total is zero or the position cannot be verified. Resizing
and typography changes use the same semantic location. Automatic follow
updates the visual position. Only the existing heard-boundary path can
advance listening persistence while narration owns it. No additional
publication text is loaded or saved for the percentage.

### Language and voice

The interface preference uses the independent local key
`voxleaf.interface-language.v1` with `en` and `es` values. A missing,
unsupported or unreadable value falls back to English. Failed writes
leave the session choice active and visible. Preserve publication strings
and language metadata. Neither changing the interface nor opening a panel
changes the voice. The player and Settings share one voice operation,
including its pending state, cleanup, compatibility check and narrator
refresh. Manual rechecks and validation at Play remain distinct.

## Consequences

The visible percentage, the saved listening checkpoint and the prepared
audio duration can all differ. The player announces meaningful state
transitions and leaves frequently changing durations outside live regions.
The details panel may cover part of the book while open. At minimum size
or high text scale its contents and the player can scroll independently.
Technical profile evaluation and the frozen timing and buffering rules
remain unchanged. See the [reader guide](../../product/reader-settings-and-playback-controls.md).
