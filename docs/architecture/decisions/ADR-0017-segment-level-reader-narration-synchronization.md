# ADR-0017: Use segment-level reader and narration synchronization

## Status

Accepted and implemented. [ADR-0018](ADR-0018-reader-experience-stabilization.md) limits retargeting to explicit user
actions. [ADR-0071](ADR-0071-reader-checkpoint-and-image-lifetime.md) refines how visual and heard checkpoints interact.

## Context

The reader maps canonical EPUB locators to DOM ranges. Each prepared
segment carries a `LocatorRangeV1`. The original Qwen adapter supplied
complete waveforms without word timestamps or streaming. Highlighting,
following and saved progress therefore need a shared position that the
player can confirm without inventing timing or moving keyboard focus.

## Decision

The [synchronization policy](../synchronization-authority-v1.md) and
[transition table](../synchronization-authority-v1.md#frozen-transition-table)
define the segment transitions.

VoxLeaf synchronizes at the prepared-segment source-range level. Exact
segment-start and segment-complete transitions determine audible progress.
Word-level progress is unsupported. Starting or seeking within a segment
replays the full containing segment, and previous/next moves between stable
prepared segments.

The reader uses the CSS Custom Highlight API with the fixed
`voxleaf-narration-active` registry name. It creates no publication wrapper
nodes. Model-free Chromium and packaged WebView2 proofs accept the range and
style rule, preserve focus and an independent selection, leave publication
content and URL unchanged, and retain the packaged zero-error/zero-external-
request boundary.

Automatic following uses [the same measured inset](../synchronization-authority-v1.md#highlighting-and-following)
for instant placement and correction. The inset is capped at 24 pixels.
The reader follows only when the audible range is outside the comfort
region. It preserves focus and suspends passive visual sampling while it
settles. Missing geometry produces highlight-only behavior.

Explicit leaf, visible-passage, previous/next, and chapter actions invalidate
active work before replacing the narration target. Ordinary wheel, touch,
keyboard, and scrollbar movement may inspect another visual passage without
clearing the highlight, changing play intent, or replacing narration. All
authorized invalidation still revokes eligibility before playback stop,
preparation cleanup, queue release, and synthesis containment.

The implementation retains at most 64 recent stable prepared source ranges for
previous/next movement and keeps that structural history outside React state.
Chapter and narration-boundary placement wait for containment before using the
reader's existing canonical navigation and focus policy. The original
Qwen/Serena session fixed its voice and model. Quick or prepared mode stays
fixed for the active session. A voice or model change requires closing the
previous coordinator first.

Persistence saves segment start at audible start, segment end after audible
completion, and the latest heard checkpoint on interruption. Mid-segment
restore replays from segment start. Periodic progress writes are prohibited.

The implemented persistence bridge uses the existing
`PersistedReadingStateV1` and bounded Web Storage repository without adding a
schema or migration. Narration start cancels a pending visual save; exact
audible boundaries become temporary persistence authority; pause, buffering,
stop, failure, hidden-document, `pagehide`, replacement, close, and cleanup
flush the latest heard checkpoint. Reflow and programmatic following cannot
regress that checkpoint, while later genuine user navigation returns
authority to the existing visual save policy.

Synchronization leaves shared schemas, segmentation, process framing and
production dependencies unchanged.

## Consequences

- Synchronization is honest about the timing available from the exact
  development adapter.
- Highlighting survives semantic markup and reflow without changing
  publication text or user selection.
- Coarse segments can produce coarse visual movement and partial replay.
- Passive scrolling may temporarily separate the inspected viewport from the
  active narration. The exact highlight and active narration locator retain
  narration authority while the reader inspects other
  [paragraph actions](ADR-0018-reader-experience-stabilization.md#visible-paragraph-actions-exp-0034).
- Progress observations and metadata can remain desktop-local and bounded to
  existing work identities.
- A later timestamp-capable engine requires a new authority before word-level
  highlighting or inside-segment clipping can be implemented.
- These reader changes do not change the original Qwen throughput
  measurements or its [development-only status](ADR-0051-defer-qwen3-and-prioritize-piper-and-chatterbox.md).

## Alternatives considered

### Application-owned DOM wrappers

Rejected because wrapping text changes the semantic publication DOM, can
disturb selection and incremental rendering, and adds cleanup complexity
across reflow.

### Overlay geometry

Rejected because rendered rectangles are ephemeral, require more retained
state and relayout work, and are harder to keep correct across zoom, reflow,
and incremental rendering.

### Elapsed-time word approximation

Rejected because samples and text length do not establish spoken-word timing.
It would present false precision.

### Clip text or PCM for an inside-segment seek

Rejected because normalized text and waveform offsets have no authoritative
alignment. Replaying the stable containing segment is deterministic and
non-skipping.

### Treat every passive scroll as an automatic seek

Originally selected, then superseded by the M009.1 exact-host finding. It made
ordinary viewport inspection cancel active generation and unexpectedly restart
from the visible passage.

### Require an explicit action to replace narration

Selected by the amendment. Explicit paragraph actions avoid accidental
text activation, while the existing visible-passage, previous/next, and chapter
controls keep intentional navigation available.
