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

### Visible paragraph actions (EXP-0034)

Show a margin leaf beside each registered narratable paragraph or heading
in and near the viewport. Mount a bounded set and preserve one Tab stop.
Up and Down select blocks in reading order. Adjacent first lines closer
than the 44 px hit target share a contextual leaf. Keep each member
reachable by pointer, keyboard and touch. Focus mode keeps just the selected
or active leaf. Preserve the target across the gutter and through activation.

Only an explicit leaf activation starts at the canonical block start in
the current spine occurrence. Clicking text never starts speech. Each
action has visible focus and a precise accessible name without book text.
Show short help outside the text, controls and progress. Available leaves
can coexist. Only the matching block gets the preparing, audible or saved
treatment. The current marker requires confirmed playback.

Passive viewport movement preserves narration identity and the exact
highlight. Inspecting or focusing a different leaf leaves the heard
checkpoint intact. Explicit leaf, passage or chapter actions invalidate old work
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

Rejected because long chapters would create an unbounded number of controls
and keyboard stops. The original single moving control avoided that cost but
hid other starting points. The bounded viewport design keeps those targets
discoverable and falls back to one leaf only where space is tight or the
reader has chosen focus mode.

### Use paragraph clicks as narration seeks

Rejected because selection and ordinary reading clicks could accidentally
replace active narration.

### Keep the outer application page as the reader scroll owner

Rejected because it allows branding and controls to displace the primary
reading surface and complicates focus-safe following.
