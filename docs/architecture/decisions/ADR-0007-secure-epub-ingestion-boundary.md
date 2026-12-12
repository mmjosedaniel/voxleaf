# ADR-0007: Bound secure EPUB ingestion and its document model

## Status

Accepted for the bounded EPUB 3 profile, including the 2026-07-22
legacy metadata and inert HTML doctype amendment. [ADR-0048](ADR-0048-admit-bounded-epub2-and-ncx-compatibility.md) adds the
OPF 2.0/NCX subset. [EPUB projection](ADR-0070-explicit-placement-and-recovery-boundaries.md#epub-projection) covers rendition
fallback, ordered lists and hidden content.

## Context

An EPUB is an untrusted ZIP container. A path can point outside the archive.
Parser input and fallback graphs can exhaust CPU and memory.
The reader and narrator need deterministic content without disk extraction,
publisher code execution, remote fetches or sensitive errors and logs.

VoxLeaf supports a local, reflowable subset of
[EPUB 3.3](https://www.w3.org/TR/epub-33/). It makes no claim of full
[reading system conformance](https://www.w3.org/TR/epub-rs-33/).

## Decision

### Support profile

The EPUB 3 profile requires a supported default reading path.

- The selected package document declares EPUB `version="3.0"` and uses EPUB 3 metadata, manifest, spine, and an EPUB navigation document.
- An EPUB 3 package may additionally contain legacy EPUB 2 `meta` elements with nonempty `name` and `content` attributes. VoxLeaf validates and ignores these compatibility values; it does not expose them or treat their presence as EPUB 2 package/NCX support. Mixed EPUB 2/EPUB 3 `meta` forms and malformed legacy elements remain invalid.
- `META-INF/container.xml` is processed in document order. VoxLeaf selects the first rootfile with media type `application/oebps-package+xml` whose well-formed package satisfies this profile. A valid but unsupported rendition may be skipped; malformed, unsafe, cancelled, or over-budget rootfile processing fails instead of falling through. A publication with no supported rootfile is unsupported.
- [ADR-0048](ADR-0048-admit-bounded-epub2-and-ncx-compatibility.md) defines the separate OPF 2.0/NCX path, its exact inert
  doctypes and the guide data it validates and ignores. Both profiles
  share the same public publication model.
- The default rendition is reflowable. A missing global `rendition:layout` is treated as reflowable. A fixed-layout-only publication is unsupported.
- A spine item is accepted only when it is supported reflowable XHTML or reaches supported reflowable XHTML through a finite manifest fallback chain. A required foreign, SVG, scripted, remotely hosted, protected, or pre-paginated spine item without that fallback makes the publication unsupported.
- Non-linear spine items may be represented when supported, but they do not replace the ordered linear reading path. At least one supported linear spine item is required.
- The reader selects the first supported rendition without a manual selector.
- DRM circumvention, password handling, encrypted-resource decryption, obfuscated-font decoding, media overlays, audio/video playback, interactive content, and fixed-layout rendering are unsupported.

This is a documented VoxLeaf support profile, not a statement that rejected features are invalid EPUB.

### Input, archive, and processing boundary

`@voxleaf/epub` accepts one `Uint8Array` containing the complete candidate EPUB. It never accepts or returns a host path, extracts to disk, opens nested archives, creates network requests, or follows operating-system links.

The archive is inventoried before package or content interpretation. Implementations must:

- require valid ZIP/OCF signatures and the first, stored, unencrypted `mimetype` entry containing exactly `application/epub+zip` in US-ASCII;
- reject split/spanned archives, ZIP encryption, unsupported compression, ambiguous or inconsistent headers, overlaps, invalid signatures or CRCs, unsafe integers, prepended data, and unapproved appended data;
- allow ZIP64 only when every size and offset is a safe integer and all budgets pass;
- retain case-sensitive virtual paths and reject duplicate paths plus Unicode-normalized or case-folded collisions;
- reject absolute, drive-letter, UNC, backslash, empty-component, control/NUL, dot-segment, encoded traversal/separator, invalid UTF-8, over-budget, or special-file entry names;
- permit only regular files and directory entries, and reject symbolic links, hard links, devices, FIFOs, sockets, and other special entries; and
- preflight declared sizes, count observed decompressed bytes, stop at the first exceeded budget, and discard partial output.

Archive entry paths and document references are separate types. A reference is parsed as a scheme-less in-container URL relative to its validated base document. Query components, credentials, hosts, ports, backslashes, and non-local schemes are rejected. Fragment identifiers may identify structure but are never part of an archive lookup key. Resolution cannot produce a host path or network URL.

XML processing uses bounded, namespace-aware, non-validating events.
Container and package documents reject every `DOCTYPE`. EPUB 3 XHTML
content and navigation allow only `<!DOCTYPE html>` with XML-permitted
whitespace. The parser counts and discards that declaration. Other names,
public or system identifiers, internal subsets, custom entities and
XInclude are invalid in this profile. The parser never installs a resolver, fetches
external resources or processes a DTD. Ingestion does not rely on browser
`DOMParser` or expose parser exceptions or source text.

### 2026-07-22 compatibility amendment

Common EPUB 3 authoring tools emitted legacy metadata and the inert HTML
doctype together. Rejecting them prevented otherwise supported books from
opening. Both forms are validated and discarded before semantic projection.

### Authoritative security budgets

These ingestion maxima apply to declared values before processing and to
observed values during processing. The exact maximum passes and the next
count or byte fails. One MiB equals 1,048,576 bytes.

| Budget | Maximum |
| --- | ---: |
| Compressed EPUB input | 100 MiB |
| Archive entries, including directories | 4,096 |
| Total declared or observed uncompressed bytes | 512 MiB |
| One uncompressed archive entry | 64 MiB |
| `container.xml` or selected OPF document | 2 MiB |
| One navigation or XHTML document | 8 MiB |
| One raster image resource | 32 MiB |
| Archive path | 2,048 UTF-8 bytes |
| One path component | 255 UTF-8 bytes |
| Path components | 32 |
| Manifest items | 4,096 |
| Manifest fallback chain | 32 items |
| XML element depth | 128 |
| Attributes on one XML element | 256 |
| XML nodes in one XML document | 250,000 |
| Detailed navigation depth | 32 |
| Detailed navigation nodes | 10,000 |
| Spine items | 4,096 |
| Semantic blocks in one publication | 200,000 |
| Decoded publication text | 64 MiB UTF-8 equivalent |
| Processing time from ingestion start | 30,000 ms |

A compression ratio maximum of `100:1` applies independently to each file entry and to aggregate decompression after the first 1 MiB of observed uncompressed output in that scope. A zero compressed size with nonzero output fails. Absolute and ratio budgets both apply.

All archive, XML, graph, semantic, and resource work shares one immutable default policy. Callers and tests may supply only values equal to or stricter than these maxima; they cannot increase support. Declared values are never trusted as proof of observed use. The implementation must not materialize the full uncompressed archive or all image bytes together.

An `AbortSignal` and an injectable monotonic clock are checked at deterministic processing boundaries. Counters are the primary defense; elapsed time is secondary. Processing through exactly 30,000 ms is permitted, and the first observed value above it fails. Cancellation and budget failure return no partial publication.

### Content handling matrix

XHTML is projected into a new immutable semantic model through a closed allowlist. Publisher HTML, live DOM nodes, executable SVG, CSS, and trusted markup are never returned.

| Content | Policy |
| --- | --- |
| XHTML headings, paragraphs, block quotes, lists, emphasis, strong text, code, and line breaks | Project supported structure and text in source order |
| Unknown inert XHTML containers | Traverse safe descendants; do not preserve the element itself |
| Scripts and event handlers | Remove; never execute |
| Forms, `iframe`, `object`, `embed`, and `canvas` | Remove; retain only safe fallback text or an inert placeholder when meaningful |
| Remote publication resources and images | Never fetch; omit when nonessential, otherwise return unsupported input |
| External links | Preserve only an inert label; do not expose an activatable URL from ingestion |
| Internal links | Resolve only through the validated case-sensitive in-container map |
| `data:`, `file:`, `javascript:`, `blob:`, and custom schemes | Reject for resource loading |
| Style elements/attributes, stylesheets, and fonts | Drop |
| Explicit `hidden` or `aria-hidden="true"` content | Omit |
| CSS-derived visibility | Unavailable because ingestion discards publisher styles |
| SVG markup or SVG spine documents | Never return executable markup; use safe alternative text/placeholder or return unsupported input when essential |
| MathML or other unsupported embedded vocabularies | Use safe alternative text when present; otherwise omit or return unsupported input when essential |
| Audio, video, and media overlays | Ignore when nonessential; otherwise return unsupported input |
| Raster images | Accept local `image/gif`, `image/jpeg`, `image/png`, and `image/webp` only when declared type, signature, locality, and byte budgets agree |
| Document types, DTDs, custom entities, external entities and XInclude | Discard only the inert XHTML declaration above or the exact EPUB 2 compatibility forms in [ADR-0048](ADR-0048-admit-bounded-epub2-and-ncx-compatibility.md). Reject all other doctypes, DTD processing, custom or external entities and XInclude |
| ZIP or EPUB encryption/protection | Reject; never decrypt |
| Obfuscated fonts | Ignore because fonts are not loaded |

The publication derives raster descriptors from validated manifest order
and keeps archive paths private. It preflights the uncompressed size and
allows one read at a time. After a bounded CRC-checked read it validates
the leading signature and returns a fresh caller-owned allocation.
The handle neither caches bytes nor creates object URLs. The desktop
checks pixel and animation safety before decoding under [ADR-0010](ADR-0010-bounded-raster-image-decode.md).

A read abort affects only that operation. Closing marks the handle closed
immediately, cancels and awaits active work, releases the archive once
and makes later reads fail with a fixed content-free error.

The semantic projector reads one bounded XHTML document through the namespace-aware event stream and publishes a document only after the complete XML input succeeds. The XHTML `html`/`body` grammar and semantic block nesting must be valid. Direct safe inline runs inside inert block containers become paragraphs; empty semantic blocks are omitted. Each emitted heading, paragraph, block quote, or list consumes the publication-wide semantic-block budget.

`xml:lang` and XHTML `lang` are inherited as opaque language context and must agree when both occur on one element. `dir` is inherited from the closed `auto`, `ltr`, or `rtl` set. Ordinary ASCII XML whitespace is collapsed to one separator across inline boundaries and trimmed at block edges. Code text retains its exact XML character data; adjacent ordinary whitespace is not duplicated when that code text already supplies boundary whitespace. CSS `white-space`, generated content, and CSS-derived visibility are not evaluated because publisher CSS never crosses the ingestion boundary.

Local content and raster references become deterministic opaque IDs derived from validated manifest order. Internal link fragments remain branded publisher-controlled matching data, not renderer DOM IDs. External or unsafe links retain only projected descendants, remote images are omitted, and neither publisher paths nor URLs appear in semantic output.

### Identity, document-model ownership, and privacy

Book identity is SHA-256 over the exact input bytes before decompression:

- `scheme` is `sha256`;
- `schemeVersion` is `1`; and
- `value` is the 64-character lowercase hexadecimal digest.

OPF identifiers, title, author, filename, and host path are metadata and never define identity.

`@voxleaf/shared` remains the authority for serialized `BookV1`, `ReadingLocatorV1`, `LocatorRangeV1`, and `OperationalErrorV1` contracts. This ADR does not change a published shared schema.

`@voxleaf/epub` owns the framework-independent, immutable semantic document, detailed navigation, package relationships, resource descriptors and handles, locator indexes, EPUB detail errors, and explicit close/release lifecycle. These types do not depend on React, Tauri, the DOM, Python, TTS, audio, persistence, or filesystem APIs.

Metadata, alternative text, markup, prose, URLs, and bytes are sensitive in-memory content. They are not automatically serialized or persisted and must never enter logs, metrics, error values, stack text returned to callers, or debug snapshots. The EPUB package performs no logging.

### Locator policy

Every final semantic block is addressable. A block quote or list precedes
its descendants in source-start order. The private index assigns each
block a zero-based `anchorIndex` and validates every locator through the
shared v1 decoder. Index construction runs within the ingestion budget
and never publishes a partial index.

- An `id` or `xml:id` must identify exactly one element and one resulting
  block and fit the shared v1 anchor grammar and length. Missing, conflicting
  or ineligible IDs use `voxleaf-s<spine-index>-a<anchor-index>` with
  deterministic numeric collision suffixes.
- Offsets start at zero. Headings and paragraphs count Unicode code points
  across inline descendants. A line break or raster placeholder contributes
  one position regardless of alternative text. Quotes and lists expose
  only zero because their children own the text offsets. Progression is
  optional display or recovery metadata and is absent from canonical results.

The [resolver](../../../packages/epub/src/locator/locator-resolver.ts)
validates input before lookup. It uses structural values only, never
publication text, layout, metadata, paths or URLs.

1. An exact match requires the same book, spine ID and index, anchor ID
   and index, and a legal offset (`exact`).
2. In a matching nonempty spine, prefer the unique anchor value, otherwise
   clamp anchor order. Clamp the offset to the chosen block's range
   (`nearest-anchor` or `nearest-offset`).
3. For a matching empty spine, start at the closest nonempty spine by
   absolute distance, preferring the earlier one on ties (`nearest-spine`).
4. An inconsistent spine ID/index pair uses the first addressable block in
   linear reading order (`book-start`). Both spine and book fallback start
   at offset zero. A wrong book or missing required fallback fails with
   `locator-unresolved`.

[ADR-0060](ADR-0060-primary-publication-start.md) defines the same primary start for fresh opens. If no linear
item has addressable content, `defaultStartLocator` is undefined. Exact
saved auxiliary positions and explicit auxiliary links remain valid.

### Error boundary

Expected ingestion failures use a discriminated result containing a closed EPUB detail code and the existing `OperationalErrorV1` value:

| Failure family | `OperationalErrorV1` code |
| --- | --- |
| Invalid ZIP, OCF, mimetype, XML, package, navigation, XHTML, relationship, path, signature, or locator input | `invalid-input` |
| Unsupported EPUB version, rendition, spine content, protection, media, or fallback | `unsupported-input` |
| Caller abort | `operation-cancelled` |
| Processing deadline exceeded | `operation-cancelled` |
| Any byte, count, ratio, depth, graph, node, or text budget exceeded | `resource-exhausted` |
| Unexpected invariant or dependency failure | `internal-failure` |

The initial closed EPUB detail codes are `invalid-container`, `unsafe-entry`, `malformed-xml`, `malformed-package`, `broken-reference`, `unsupported-version`, `unsupported-layout`, `unsupported-resource`, `unsupported-protection`, `locator-unresolved`, `resource-limit-exceeded`, `cancelled`, and `internal-failure`.

No error includes a filename, path, metadata value, URL, markup, prose, bytes, dependency message, parser message, stack, or raw rejected value. Presentation layers map fixed codes to safe user-facing text.

[`openEpubPublication(bytes, { signal? })`](../../../packages/epub/src/public/open-epub-publication.ts)
returns `{ ok: true, publication }` or `{ ok: false, detail, error }`.
On failure it closes any opened archive before returning. Unknown
exceptions become `internal-failure` and no partial handle escapes.

The [opened publication](../../../packages/epub/src/resource/opened-publication.ts)
exposes immutable documents in manifest order, navigation, lazy raster
descriptors, start locators and explicit close. Synchronous locator
resolution uses a fresh operation budget independent of the open deadline.

`resolveTarget(input, { signal? })` uses the private source-ID index.
Fragmentless spine targets and unique addressable fragments resolve
exactly. Missing, duplicate or non-addressable fragments recover only
to the same document's start. Invalid, unknown, non-spine and empty
targets produce frozen, content-free unavailable results. Fragments
stay out of results and DOM IDs. Cancellation, post-close access and
invariant failures retain the fixed EPUB errors described in [ADR-0008](ADR-0008-visual-reader-architecture.md).

### Dependency decision boundary

The [package manifest](../../../packages/epub/package.json) pins
`@zip.js/zip.js` for bounded ZIP reads and `saxes` for XML events.
Their private adapters enforce strict archive and entity checks,
cancellation and content-free errors without filesystem, network or
worker access. The [dependency inventory](../../development/dependencies.md)
records the selection evidence and replacement criteria. Renderer-oriented
EPUB frameworks remain outside the ingestion core.

## Consequences

### 2026-11-06: Retained alternative text and opening cancellation

The existing 64 MiB decoded-publication-text budget includes each admitted
image occurrence's normalized retained alternative text, measured in UTF-8
equivalent bytes in addition to XML text/CDATA. Missing and present-empty
descriptions remain distinct and consume zero additional bytes. Discarded
images add no retained-description charge. Descriptions are never truncated;
the exact combined maximum succeeds and the next byte fails without publishing
partial content. This counter is not an exact process-memory measurement.
Images still occupy one semantic source position and their descriptions are
not added to narration.

`openEpubPublication`'s caller signal controls only the unfinished open. A
private forwarding controller remains connected through the final cancellation
check and is detached on every exit. Aborting the caller signal after successful
handoff has no effect on that publication's later operations. Request-scoped
cancellation and publication-owned close retain their existing responsibilities;
low-level archive lifetime cancellation and resource deadlines are unchanged.
For subsequent image reads see [per-read budgets](ADR-0057-reader-acquisition-correctness.md#lazy-epub-resources).

### 2026-11-09: Retained EPUB 3 TOC label attributes

The shared decoded-publication-text budget includes normalized UTF-8 bytes
retained from visible XHTML image alternative text and a label's title fallback
when used. A collapsed separator counts once if it comes entirely from
attributes. When XML text also contributes whitespace, the XML reader has
already charged it. Discarded whitespace, unused title, hidden image and
non-image attributes do not add a label charge. NCX still uses the XML text
charge. When a navigation document is also projected into semantic content,
each retained representation is charged through its existing owner.

When an EPUB 3 Contents label has the HTML `hidden` attribute on the link or
group label itself, VoxLeaf prefers its `title` if it normalizes to a nonempty
label within the 1,024-code-point limit. A missing or unusable title leaves
the existing bounded text and image-alternative rules in effect. Visible
labels keep their text-first precedence. The parser charges a selected title
once and still validates the markup and counts decoded XML text inside the
hidden label. The choice of label does not change the navigation target.

- The same budgets and local-only semantic model apply to both profiles.
  Unsupported EPUB 2 inputs remain recoverable invalid or unsupported
  outcomes. Both profiles exclude fixed-layout, active or protected
  reading paths and paths that require remote resources, SVG or media.
- Strict limits may reject unusually large but valid EPUBs. Increasing a limit requires benchmark and security evidence plus an ADR amendment; callers cannot opt out.
- Dropping CSS can expose text hidden only by the publisher's stylesheet.
  Honoring publisher styles would need a separately reviewed safety policy.
- A valid raster signature alone cannot authorize decode. The renderer
  applies [image limits](ADR-0010-bounded-raster-image-decode.md) before creating a source.
- Deterministic byte identity changes whenever any EPUB byte changes, even if visible content does not. This is intentional because a changed container must not inherit trust or exact locator assumptions silently.
- Narrow low-level dependency adapters remain replaceable and do not become public APIs.

## Alternatives considered

- **General EPUB 2 compatibility.** Only the bounded OPF 2.0/NCX profile
  in [ADR-0048](ADR-0048-admit-bounded-epub2-and-ncx-compatibility.md) is supported within the semantic and resource limits.
- **Reject every `DOCTYPE`.** This excluded otherwise supported books.
  The inert declarations above require no DTD loading or entity expansion.
- **Use a renderer-oriented EPUB framework for ingestion.** URL creation,
  DOM ownership and resource loading would broaden the trust boundary.
- **Sanitize and return publisher HTML:** rejected because a sanitizer configuration would become a broad executable-content boundary and could leak active or remotely coupled behavior. Constructing closed semantic values is easier to audit and test.
- **Extract the archive to a temporary directory:** rejected because host filesystem paths, cleanup, symlinks, races, permissions, and persistent book data would enlarge the attack and privacy surface.
- **Allow remote resources with HTTPS:** rejected because normal reading must not disclose book access or require network connectivity.
- **Use OPF publication identifiers for book identity:** rejected because they are publisher-controlled, optional in quality, and not guaranteed unique or content-free.
- **Make budgets caller-configurable in both directions:** rejected because a permissive caller could bypass the security boundary. Only equal or stricter policies are allowed.
- **Use only a wall-clock timeout:** rejected because it is nondeterministic and does not bound memory. Explicit counters remain primary.
