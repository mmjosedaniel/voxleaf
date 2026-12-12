# ADR-0008: Render the visual reader from semantic values in the application DOM

## Status

Accepted.

## Context

The reader needs accessible reflow and a stable reading position across
layout changes. [ADR-0007](ADR-0007-secure-epub-ingestion-boundary.md) limits what reaches the renderer to immutable
semantic values. Publisher markup, scripts, styles, paths and activatable
external URLs stay outside the application DOM. [ADR-0003](ADR-0003-stable-reading-locators.md) defines
the structural position that survives reflow.

## Decision

### Render closed semantic values directly in the application DOM

React renders the closed `@voxleaf/epub` model as application-owned HTML
directly in the reader. The semantic projection is the trust boundary.
The renderer must follow these constraints.

- exhaustively map the closed block and inline unions to application-owned elements;
- preserve supported heading levels, paragraphs, block quotes, ordered/unordered lists, emphasis, strong text, code, line breaks, language, direction, and source order;
- use React text nodes for publication text;
- apply only application-owned classes, attributes, CSS, and bounded preference values;
- treat external-link descendants as inert content because no activatable external URL crosses ingestion; and
- treat publisher fragments only as inputs to package-owned target matching.

The reader must not use `dangerouslySetInnerHTML`, iframe `srcdoc`, `DOMParser`, reconstructed publisher HTML, publisher-controlled styles or event attributes, source fragments as DOM IDs, or publisher data as browser URLs. It must not spread untrusted semantic objects onto DOM elements.

Raster nodes use placeholders until the desktop can safely decode a
bounded static image under [ADR-0010](ADR-0010-bounded-raster-image-decode.md).

### Keep framework and lifecycle ownership in the desktop application

`@voxleaf/epub` owns archive validation, semantic documents, resource
reads, locator and target resolution, and the opened publication's lifetime.
Its [`OpenedPublication.prepareNarration`](../../../packages/epub/src/resource/opened-publication.ts)
traverses, normalizes and segments that same model in bounded batches,
preserving source ranges under [ADR-0012](ADR-0012-bounded-narration-preparation.md). The package has no dependency
on React, the DOM, storage, routing, Tauri, speech engines or audio playback.

The desktop [publication session](../../../apps/desktop/src/publication/publication-session.ts)
owns one abortable open attempt and one publication. It detaches and
closes prior state before replacement, closes stale results and maps
unexpected open or close failures to the shared internal error.

The reader coordinator owns navigation, the active document, visual
position, reflow restoration and persistence scheduling. Components render
public semantic values. They delegate navigation to the reader coordinator
and cannot open or close publications, resolve targets or write storage
directly. The
[narration coordinator](../../../apps/desktop/src/tts/product-narration-coordinator.ts)
requests prepared batches and manages synthesis and playback separately.

### Use continuous vertical scrolling as the sole initial reading mode

The reader displays one active spine document in a continuous vertical
scroll. Zoom, resizing and typography or width changes reflow it. A page
is only the visible portion of the viewport. The reader persists a logical
locator and uses bounded batches to render large chapters.

### Resolve semantic document targets inside `@voxleaf/epub`

The desktop must not match publisher fragments against DOM structure or infer target locators from document/block arrays. `@voxleaf/epub` provides a public, synchronous `resolveTarget(input, options?)` operation on `OpenedPublication`, implemented from the package-private document/source-ID/locator indexes.

The operation accepts an untrusted target-shaped input and optional `AbortSignal`, checks the publication lifecycle and cancellation at deterministic boundaries, and returns one frozen member of a closed `PublicationTargetResolution` union:

- `status: "exact"`, `reason: "fragment"` when a unique fragment identifies an addressable block in a spine document;
- `status: "exact"`, `reason: "document-start"` when a fragmentless spine-document target resolves to its first addressable block;
- `status: "recovered"`, `reason: "fragment-unresolved"` when a missing, duplicate, or non-addressable fragment falls back to the same spine document's first addressable block; or
- `status: "unavailable"` with `reason: "invalid-target"`, `"unknown-document"`, `"non-spine-document"`, or `"empty-document"` when no valid shared locator can represent the target.

Exact and recovered results carry the canonical `ReadingLocatorV1` and `PublicationLocatedBlock`. Unavailable results carry no publisher fragment, path, URL, prose, or fabricated locator. Target recovery never searches publication text and never jumps to another spine document. The target's document must remain the recovery boundary.

Malformed input, unknown documents, non-spine documents, and empty documents are normal closed unavailable outcomes. Caller cancellation and post-close/invariant failures continue through the package's existing fixed content-free failure boundary; raw exceptions and rejected values are not exposed. The operation adds no shared schema field or serialized contract version because semantic targets and target resolution remain in-memory `@voxleaf/epub` concepts.

The source-ID index stays private. The only runtime export of the
[package root](../../../packages/epub/src/index.ts) is `openEpubPublication`.

### Represent the active visible passage with a structural locator and code-point offset

`ReadingLocatorV1` remains the sole position authority. The active visual locator uses the existing exact-byte book identity, spine ID/index, deterministic block anchor, and Unicode-code-point offset. It never persists a page number, `scrollTop`, pixel coordinate, viewport percentage, chapter percentage, DOM path, or text quotation as authority.

The reading line sits at the start edge of the content viewport after
persistent reader controls. Once scrolling or layout settles, the tracker
uses the following steps.

1. select the first visible addressable leaf block crossing the reading line;
2. use an approved browser caret/range API to map the point on that line to the semantic Unicode-code-point convention when the result belongs to that block;
3. fall back to the block's deterministic start locator when caret geometry is unavailable or ambiguous;
4. use the nearest visible addressable block in source order when no block crosses the line; and
5. normalize the candidate through `OpenedPublication.resolveLocator` before publishing it as active state.

Text, nested emphasis/strong/code, line breaks, and raster placeholders must follow the same code-point accounting already defined by ADR-0007. Structural block quotes/lists use offset zero while their addressable descendants own text offsets.

The exact layout inset, browser geometry adapter, observer scheduling, and real-browser test harness are implementation/evidence details, not persisted architecture. They must preserve the accepted reading-line and fallback semantics.

Before application-controlled typography/content-width changes, viewport reflow, or direct navigation, the coordinator captures and normalizes the active locator. After the target layout is committed, it reconstructs that locator's DOM range and aligns it to the reading line without smooth animation. Observer updates are suspended during programmatic restoration so transient geometry cannot replace the logical position.

### Keep navigation, focus, and history application-owned

Table-of-contents links, internal links, previous/next chapter controls, and direct locator restoration all use one reader-coordinator navigation operation. They resolve a canonical spine locator before changing the active document.

Navigation groups are labels rather than controls. A non-spine or unavailable target remains readable but inert/disabled with an accessible explanation. The reader does not fabricate a nearest spine target for it.

After an explicit user navigation, focus moves to the destination heading when one exists, otherwise to an application-owned focusable reader region. Passive scrolling, viewport reflow, and initial saved-position restoration do not move keyboard focus or an assistive-technology virtual cursor. Completion and recovery may be announced through a polite application status region without announcing publication prose.

Native Tab/Shift+Tab, Enter/Space control activation, scrolling keys, Page Up/Down, Home/End, and zoom behavior remain available. Global reader shortcuts are deferred until they have an explicit accessible interaction design and tests.

Reader navigation is internal application state. It does not call `history.pushState`, encode book identity or locators in routes/query/hash values, or use browser back/forward as chapter navigation. No router exists today. A future router integration requires a separate decision that preserves content-free URLs, publication lifecycle, focus behavior, and persistence.

### Visual position and narration

The renderer reports the visible locator. [ADR-0017](ADR-0017-segment-level-reader-narration-synchronization.md) and [ADR-0018](ADR-0018-reader-experience-stabilization.md) define
highlighting and following. Ordinary scrolling leaves narration alone.
[The checkpoint policy](ADR-0071-reader-checkpoint-and-image-lifetime.md#saved-checkpoints) defines when visual position
can replace heard progress. For related boundaries see [file selection](ADR-0009-capability-free-local-file-ingress.md),
[image decoding](ADR-0010-bounded-raster-image-decode.md) and [persistence](ADR-0011-bounded-web-storage-reader-state.md).

### Bound rendering for large chapters

Measurements on the Windows reference host support incremental rendering
with these limits.

- render one active spine document incrementally in batches of at most 250 semantic blocks and yield to the browser between batches;
- preflight both semantic-block count and projected DOM-node count;
- admit at most 10,000 semantic blocks and 80,000 projected live DOM nodes;
- return the fixed recoverable `chapter-too-large` presentation before partial rendering at 10,001 blocks or 80,001 projected nodes, preserving the last valid locator;
- retain ADR-0010's one-concurrent-decode, eight-live-source, and 16,777,216-live-pixel raster limits; and
- defer general virtualization because the bounded incremental profile met the accepted reference gates without introducing accessibility, focus, find-in-page, or locator-restoration discontinuities.

At the exact block limit, the synthetic incremental profile produced first useful content in 9.7 ms, rendered a deep target in 587.8 ms, completed in 654.3 ms, used at most 12.8 ms of script work per batch, reflowed in 132.5 ms, retained 78,123 DOM nodes, and increased Chromium working set by 111.8 MiB. The combined exact block/eight-image profile increased working set by 174.8 MiB. The accepted reference ceilings are respectively 50 ms, 1,000 ms, 1,000 ms, 16 ms, 250 ms, 80,000 nodes, 144 MiB DOM-only working-set growth, and 208 MiB combined growth. Complete synchronous rendering is rejected because the same 10,000-block fixture occupied 124.3 ms in one script operation. The detailed host, stress cases, image results, command, limitations, and future revalidation ownership are recorded in [`performance-budget.md`](../performance-budget.md#visual-reader-reference-limits).

These measurements describe a synthetic Chromium workload on the reference
host. They do not measure the full file-open path or native WebView2 latency.

## Consequences

- The renderer has a narrow auditable input: closed semantic values rather than publisher markup.
- Semantic HTML, keyboard focus, screen-reader landmarks, reflow, and application styling stay in one DOM instead of crossing an iframe boundary.
- Direct DOM rendering is safe only while the EPUB semantic model remains closed and the renderer remains exhaustive; adding a new semantic node requires renderer and security review.
- Publisher styling fidelity remains intentionally limited. The application cannot reproduce CSS-derived layout/visibility that ADR-0007 discards.
- The initial reader has one interaction model and does not need pagination algorithms or mode migration.
- Only `@voxleaf/epub` matches source fragments to semantic targets.
- Non-spine documents and unresolved/ambiguous fragments may remain unavailable or recover only to the target spine document's beginning. This is safer than fabricating cross-document navigation but may make some publication notes inaccessible in the MVP.
- Code-point position reconstruction requires a tested semantic-to-DOM mapping and real-browser geometry adapter. Block-start fallback keeps restoration deterministic when caret APIs differ.
- Passive scrolling and reflow cannot steal focus; explicit navigation has one predictable focus destination.
- Browser URLs and history contain no book identity, locator, fragment, or content.

## Alternatives considered

### Render application-owned markup in a sandboxed iframe

Rejected for the initial reader. The semantic model contains no executable publisher markup, so an iframe would not isolate an additional publisher-code boundary. It would add cross-document focus, sizing, accessibility, selection, observation, target-navigation, and CSP complexity.

### Sanitize and render publisher HTML

Rejected because ADR-0007 deliberately prevents publisher markup from becoming trusted output. Reintroducing it would create a second sanitizer/configuration boundary, broaden attributes/styles/URL handling, and make security depend on browser HTML behavior that the semantic model currently avoids.

### Support pagination or both scrolling and pagination initially

Pagination adds viewport measurement, keyboard behavior, restoration timing
and preference migration. Page numbers also change as content reflows.

### Persist only a block start, chapter percentage, pixel position, or page number

Rejected as the primary active position. Block-start-only loses passage precision, while percentages/pixels/pages change under reflow. The accepted locator plus code-point offset preserves structural identity and uses a deterministic block-start fallback when browser geometry cannot provide precision.

### Resolve source fragments in the desktop renderer

Rejected because publisher fragments are package-owned matching data, not DOM IDs. The desktop lacks the private source-ID sidecar and would duplicate parsing/ambiguity rules or infer from unsafe renderer details.

### Replace every semantic target with a locator during ingestion

Rejected because detailed navigation/internal links naturally identify documents/fragments, including non-spine or unavailable targets that `ReadingLocatorV1` cannot represent. A resolver preserves the model and makes availability explicit without changing shared schemas.

### Integrate reader navigation with browser routes/history

Rejected for the initial reader because no application router exists and publication/locator data must not leak into URLs. Internal coordinator state provides the required navigation without defining a premature routing contract.
