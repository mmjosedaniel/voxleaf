# ADR-0018: Stabilize the reader-first narration experience

## Status

Accepted and implemented. This amends [ADR-0017](ADR-0017-segment-level-reader-narration-synchronization.md) for passive navigation.
The original desktop and packaged WebView2 checks were supplemented by
manual testing on the reference host.
[ADR-0090](ADR-0090-simplified-reader-interface.md) supersedes the detail panel and
loaded-duration display below. The highlight, leaf and viewport rules still apply.

## Context

A manual reading session produced audible narration without a visible
highlight even though synthetic Chromium and packaged WebView2 checks
had passed.

Inspection showed that the old feasibility checks created and removed their
highlight synchronously. They proved registry and range acceptance but never
allowed a rendering frame, so they could not prove that the decoration became
perceivable. The same manual run also confirmed that application controls can
push the reader below the visible window, while narration detail and a growing
preparation bar occupy the primary surface.

## Decision

The [reader experience policy](../reader-experience-authority-v1.md)
and [desktop state table](../../../apps/desktop/src/reader/reader-experience-authority.ts)
define the controls and their states.

VoxLeaf distinguishes accepted highlight registration from visibly perceivable
highlight evidence. Perceivability additionally requires two rendering frames,
visible nonzero geometry, explicit foreground/background with at least `4.5:1`
contrast, and an underline. The proof must preserve focus, selection,
publication DOM, and URL and remain content-safe and offline.

A ready publication has one dedicated EPUB scroll viewport. Compact
application and narration controls remain outside it; nested reader scroll
owners are prohibited.

Narration detail defaults closed but may be expanded in every phase. Collapsing
is presentation-only. The compact surface retains applicable playback,
loaded-duration, warning, error, recovery, and expansion actions.

Loaded playable audio is presented as exact text with its active target. A
growing preparation `<progress>` element is prohibited because it can be
mistaken for playback or book progress.

Paragraph narration uses one retargeted contextual leaf control. It targets a
canonical block-start locator and keeps at most one preview, preparing,
audible, and checkpoint state. Ordinary paragraph clicks remain inert. Every
state has a non-colour cue, visible focus, and keyboard/touch parity.
The projected control defaults to the block at the active visual line.
Pointer hover over an eligible registered heading or paragraph temporarily
projects the same control beside that exact block and preserves it while the
pointer crosses the reader gutter onto the leaf. Non-block space inside the
reader cannot replace that preview; leaving the reader restores the
visual-line default. It uses a retained preparing, audible, or checkpoint
treatment only when that state belongs to the projected block; otherwise it
presents the inspected block as an explicit selectable preview.

Passive viewport movement preserves narration identity and the exact
highlight. The contextual leaf can preview the visual line or a hovered
paragraph. Explicit leaf, passage or chapter actions invalidate old work
before replacing the target. Segmentation, protocol, buffer limits,
shared contracts, storage, native capabilities, CSP and dependencies
remain unchanged.

## Consequences

- Registration alone cannot establish that users can see a highlight.
  The old checks left the cause of the manual observation unproven.
- Compact UI cannot hide failure, buffering, low-water, or required recovery.
- The paragraph leaf remains a location/action marker; it cannot imply word or
  whole-paragraph audible timing.
- A user may inspect another part of the chapter without cancelling or
  retargeting active narration.

## Alternatives considered

### Treat the old registry check as visible evidence

Rejected because registration can be removed before any rendering opportunity
and says nothing about visible geometry or contrast.

### Commit the private EPUB as a regression fixture

Rejected because it would expose copyrighted/private content. Repository-
authored synthetic structure is sufficient for the bounded proof.

### Make every paragraph a permanent leaf button

Rejected because long chapters would create visual clutter and an unbounded
number of keyboard tab stops.

### Use paragraph clicks as narration seeks

Rejected because selection and ordinary reading clicks could accidentally
replace active narration.

### Keep the outer application page as the reader scroll owner

Rejected because it allows branding and controls to displace the primary
reading surface and complicates focus-safe following.
