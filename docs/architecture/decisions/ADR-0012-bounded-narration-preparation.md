# ADR-0012: Keep narration preparation bounded and publication-owned

## Status

Accepted. The EPUB package owns stable segmentation, source mapping,
bounded preparation and publication cancellation. The original v1 profile
below defines the neutral and Spanish baseline. For current requests see
[the implementation](../../../packages/epub/src/narration/narration-preparation.ts),
[bilingual normalization](../narration-normalization-v2.md) and
[Chatterbox packing](ADR-0032-bound-chatterbox-complete-waveform-units.md). [Traversal v2](ADR-0057-reader-acquisition-correctness.md#narration-traversal-v2)
replaces the whole-request inspection limit. The batch and retention
limits remain separate.

The [v1 corpus](../narration-normalization-v1.md) and [resource profile](../narration-preparation-limits-v1.md)
preserve the original test cases. Current corrections include
[Celsius ranges](ADR-0063-default-cuda-and-celsius-boundaries.md#celsius-normalization), [titles and combining marks](ADR-0067-conservative-english-titles-and-unicode-marks.md)
and [silent tails](ADR-0066-bounded-orientation-and-silent-tail-corrections.md#silent-narration-tails).

## Context

Speech needs normalized text while the reader displays the original
semantic content. Seeking, highlighting and progress must refer to the
same source positions under [ADR-0003](ADR-0003-stable-reading-locators.md). Preparation has the publication's
locator index but no playback session or generation identity.

## Decision

### Keep preparation inside `@voxleaf/epub`

`@voxleaf/epub` traverses headings and paragraphs in source order. Its
locator index already accounts for nested structures, raster placeholders,
line breaks and Unicode code points. The package validates and recovers
start locators without text search, constructs block-local `LocatorRangeV1`
values and ties cancellation and cleanup to `OpenedPublication.close()`.

Preparation reads only the immutable in-memory semantic model and locator
index. It must not read the EPUB archive or raster resources and must not access
the DOM, renderer state, browser storage, filesystem, clipboard, network,
workers, processes, Tauri APIs, TTS, or audio APIs.

Displayed `SensitivePublicationText` remains unchanged. Narration text is a
separate sensitive, ephemeral value and must not flow back into the visual
reader.

### Bounded operation on `OpenedPublication`

The [public operation](../../../packages/epub/src/resource/opened-publication.ts)
returns a package-local result.

```ts
prepareNarration(
  request: NarrationPreparationRequest,
): Promise<NarrationPreparationResult>;
```

The original `narration-v1` request had this shape.

```ts
type NarrationPreparationProfileId = "narration-v1";
type NarrationPreparationLanguage = "und" | "es";

interface NarrationPreparationRequest {
  readonly startLocator: unknown;
  readonly profile: NarrationPreparationProfileId;
  readonly defaultLanguage: NarrationPreparationLanguage;
  readonly maximumSegments: number;
  readonly signal?: AbortSignal;
}
```

`startLocator` is deliberately untrusted. The package validates and resolves it
through the same package-owned structural locator boundary used by the reader.
`maximumSegments` must be a positive safe integer no greater than the
`narration-v1` per-batch hard maximum of 16. It controls only how many
already-stable segments are returned; it does not change segmentation.

`narration-v1` identifies one closed package-local normalization, segmentation,
and resource policy. Its accepted model-independent target and hard numeric
limits are recorded in
[`narration-preparation-limits-v1.md`](../narration-preparation-limits-v1.md).
Callers cannot supply custom rules, regular expressions, model token limits, or
more-permissive resource overrides.

Targets guide natural-boundary packing and work cadence; exceeding a target is
allowed up to the corresponding hard maximum. Every exact hard maximum is
allowed. A max-plus-one observation returns `resource-limit-exceeded` with no
partial result. Admission independently counts source/narration Unicode code
points, UTF-8 bytes, segments, sentences, protected-token length, parser
lookahead, traversal depth, normalization expansion, work, and retained
intermediate collections. JavaScript UTF-16 `String.length`, wall-clock time,
model tokens, and estimated audio duration are not admission authorities.

The source inspection ceiling is 16,384 code points per window. The
[whole-request allowance](ADR-0057-reader-acquisition-correctness.md#narration-traversal-v2)
also accounts for the admitted source positions. The v1 profile allows
16 returned segments, 768 source code points and 640 narration code
points or 2,048 UTF-8 bytes per segment, 8,192 narration code points or 24,576
UTF-8 bytes per batch, 256 protected-token code points, 128 parser-lookahead
code points, 128 traversal levels, 1,024 work units between cancellation
checkpoints, and 8,192 work units between deterministic yields. Retained
sensitive/intermediate state is bounded separately and includes capacity for
only one additional lookahead segment.

Unknown profile or language values, non-safe or non-positive batch values, and
batch values above the profile maximum produce the fixed `invalid-request`
outcome. They are not coerced or clamped.

### Return package-local prepared segments

The [package types](../../../packages/epub/src/document/narration-model.ts)
describe an in-memory segment. The original profile used this shape.

```ts
type NarrationBoundaryReason =
  | "heading"
  | "paragraph"
  | "dialogue-turn"
  | "scene-break"
  | "sentence"
  | "clause"
  | "token"
  | "hard-limit";

interface PreparedNarrationMeasurements {
  readonly sourceCodePoints: Index;
  readonly narrationCodePoints: Index;
  readonly narrationUtf8Bytes: Index;
  readonly sentenceCount: Index;
}

interface PreparedNarrationSegment {
  readonly text: SensitiveNarrationTextV1;
  readonly sourceRange: LocatorRangeV1;
  readonly boundaryReason: NarrationBoundaryReason;
  readonly measurements: PreparedNarrationMeasurements;
}
```

Every segment and nested value is immutable and frozen. Segment text is
nonempty. The array position supplies batch order; a prepared segment has no
`segmentId`, session ID, generation ID, generation-global sequence, model
profile, voice, timing, or audio identity.

The [desktop coordinator](../../../apps/desktop/src/tts/product-narration-coordinator.ts)
adds book, session, generation and segment identities and a sequence number.
It validates the resulting `NarrationSegmentV1` through `@voxleaf/shared`.

### Use one closed result union

`prepareNarration` resolves to one deeply frozen result and maps expected and
unexpected implementation failures to a fixed content-free branch:

```ts
type NarrationPreparationStartRelation =
  | "at-segment-start"
  | "inside-segment"
  | "before-next-segment"
  | "publication-end";

interface NarrationPreparationStart {
  readonly canonicalLocator: ReadingLocatorV1;
  readonly resolutionStatus: "exact" | "recovered";
  readonly resolutionReason:
    | "exact"
    | "book-start"
    | "nearest-anchor"
    | "nearest-offset"
    | "nearest-spine";
  readonly segmentRelation: NarrationPreparationStartRelation;
}

interface NarrationPreparationBatchMeasurements {
  readonly sourceCodePointsInspected: Index;
  readonly narrationCodePoints: Index;
  readonly narrationUtf8Bytes: Index;
  readonly segmentCount: Index;
  readonly sentenceCount: Index;
  readonly checkpointCount: Index;
}

interface NarrationPreparationBatch {
  readonly status: "batch";
  readonly start: NarrationPreparationStart;
  readonly segments: readonly PreparedNarrationSegment[];
  readonly continuation: ReadingLocatorV1;
  readonly measurements: NarrationPreparationBatchMeasurements;
}

interface NarrationPreparationComplete {
  readonly status: "complete";
  readonly start: NarrationPreparationStart;
  readonly segments: readonly PreparedNarrationSegment[];
  readonly measurements: NarrationPreparationBatchMeasurements;
}

type NarrationPreparationFailureDetail =
  | "cancelled"
  | "invalid-request"
  | "invalid-start"
  | "operation-active"
  | "resource-limit-exceeded"
  | "internal-failure";

interface NarrationPreparationFailure {
  readonly status: NarrationPreparationFailureDetail;
  readonly error: OperationalErrorV1;
}

type NarrationPreparationResult =
  | NarrationPreparationBatch
  | NarrationPreparationComplete
  | NarrationPreparationFailure;
```

A `batch` is a successful nonterminal result. It contains at least one segment
and a canonical continuation locator. A `complete` result is successful and
terminal; it may contain the final nonempty segment batch or an empty array when
no narratable segment exists at or after the canonical start. It has no
continuation.

The continuation is the end locator of the final returned segment. A subsequent
request at that locator cannot return that segment again. Reaching the
caller-requested segment count is normal batching, not a limit failure. A
successful result either advances beyond the canonical request position or is
`complete`.

Failure results contain no segment, narration text, partial measurements,
canonical locator, rejected value, exception, stack, or dependency message.
Their operational-error mappings are:

| Detail                                        | `OperationalErrorV1` code |
| --------------------------------------------- | ------------------------- |
| `cancelled`                                   | `operation-cancelled`     |
| `invalid-request`, `invalid-start`            | `invalid-input`           |
| `operation-active`, `resource-limit-exceeded` | `resource-exhausted`      |
| `internal-failure`                            | `internal-failure`        |

A malformed locator, wrong-book locator, or publication without an addressable
source position is `invalid-start`. Structurally recoverable spine, anchor, or
offset input succeeds and exposes its canonical locator and fixed recovery
reason. A call made after the publication is closed is `internal-failure`,
matching the existing opened-handle lifecycle boundary.

### Keep stable segmentation independent of requests

Prepared ranges are ordered half-open `[start, end)` ranges:

- `start` is the first consumed source position and `end` is the first source
  position after the segment;
- each segment remains within one addressable heading or paragraph, so both
  endpoints share book, spine, and anchor identity;
- `end.textOffsetCodePoints` may equal the block's legal code-point length;
- ranges are source-ordered, non-overlapping, and independent of viewport,
  DOM, preferences, platform locale, wall-clock time, and request batching;
- skipped source positions may create gaps but cannot reverse ranges;
- expansion may map several narration code points to one source span;
- deletion remains part of internal source consumption without producing text;
  and
- raster placeholders may lie inside an enclosing range but are never spoken.

The first profile recognizes a scene break without adding a semantic-model
variant only for a top-level paragraph outside a list or block quote whose
normalized non-whitespace content is exactly `***` or U+2042 (`⁂`) and which
contains no raster placeholder. That source block is consumed without a spoken
segment. Other ornamental, nested, raster-bearing, or ambiguous paragraphs are
packed as ordinary content.

The profile segments a bounded source window deterministically before the
public batch is sliced to `maximumSegments`. Changing request batch size cannot
split, merge, or otherwise change a stable segment.

### Expose a containing segment without choosing playback policy

The package first resolves the requested locator structurally, then relates the
canonical locator to stable prepared segments without searching text:

- `at-segment-start`: the first returned segment starts at the canonical
  locator;
- `inside-segment`: the first returned segment is the complete stable segment
  that contains the canonical locator, even though its range starts earlier;
- `before-next-segment`: the canonical locator is in an unspoken source region
  and the first returned segment is the earliest later stable segment; and
- `publication-end`: no stable segment exists at or after the canonical
  locator, so the result is `complete`.

Returning the full containing segment keeps segmentation stable.
[ADR-0017](ADR-0017-segment-level-reader-narration-synchronization.md) defines playback and seek behavior for an interior target.

### Bind cancellation and concurrency to publication lifetime

At most one narration-preparation operation may be active for an opened
publication.

- A second concurrent call resolves immediately as `operation-active`; it does
  not cancel or join the active call.
- Narration preparation has its own active-operation slot. One bounded raster
  resource read and one narration preparation may overlap because preparation
  performs no archive or image read.
- Caller abort and publication close are linked. Cancellation is checked before
  work, at the 512-work-unit checkpoint target and never later than 1,024 work
  units, around deterministic yields targeted at 4,096 and required by 8,192
  work units, and immediately before result publication.
- Pre-abort or abort during work returns `cancelled`.
- Cancellation, close, hard-limit failure, and internal failure publish no
  partial batch or sensitive text.
- After a cancelled or failed operation settles, another request may retry if
  the publication remains open.
- `OpenedPublication.close()` remains idempotent. It marks the handle closed,
  aborts the active narration operation and active resource read, awaits both,
  then releases the archive exactly once.

The implementation clears retained operation-local source tokens, normalized
text, and segments when the operation settles. A completed result is
caller-owned immutable data; later session owners remain responsible for
dropping it when superseded.

### Original v1 language input

The caller supplies `defaultLanguage: "und" | "es"`:

- `und` selects deterministic language-neutral behavior;
- `es` selects the first deterministic Spanish policy;
- an absent semantic language context uses the caller default;
- an inherited semantic language whose ASCII case-insensitive primary subtag
  is `es` selects Spanish for that span; and
- another, malformed, or unsupported explicit semantic language selects
  neutral behavior for that span.

The profile performs no statistical or model-based detection. Inline
language changes preserve source order and separate incompatible policies.
In v1, language guides preparation without adding a language field to
`PreparedNarrationSegment` or `NarrationSegmentV1`.

### Production dependencies

The first profile uses repository-owned deterministic scanners, existing
Unicode-aware JavaScript primitives, the immutable semantic model and shared
locator contracts. It requires no new production dependency.

`Intl.Segmenter` is not a production segmentation authority because its runtime
data can vary and it does not preserve the required source-transform mapping.
It may be used only in a non-authoritative test-only investigation that cannot
change production output.

Adding a segmentation, language-detection, tokenizer, pronunciation, Unicode,
or model-preprocessing dependency requires an amendment or superseding ADR
that documents the unmet requirement, deterministic Node/WebView behavior,
source-range support, Spanish evidence, exact version and release pinning,
license, package size, transitive graph, install scripts, runtime capabilities,
maintenance, alternatives, manifest/lock changes, and dependency-inventory
update.

### Responsibilities outside preparation

The desktop coordinates sessions, synthesis requests, buffering, playback
and seeking. [ADR-0016](ADR-0016-rust-owned-stdio-tts-protocol.md) describes Rust process supervision and the Python
synthesis boundary. [ADR-0017](ADR-0017-segment-level-reader-narration-synchronization.md) and [ADR-0018](ADR-0018-reader-experience-stabilization.md) cover spoken highlighting,
following and explicit navigation. Preparation neither chooses a voice
nor persists or transmits narration.

## Consequences

- One publication-owned source map keeps normalization and range construction
  independent of rendering. Returning a full containing segment leaves
  play and seek policy with the desktop.
- One active operation simplifies cancellation, retained-memory bounds, close,
  and deterministic tests, at the cost of requiring callers to serialize
  preparation requests.
- A separate raster-read slot lets visual images continue loading while
  in-memory narration preparation runs without granting preparation archive
  access.
- Closed content-free outcomes make cancellation, misuse, limits, and internal
  failure observable without leaking publication or narration text.
- Prepared data stays in memory within the package and its caller. The
  original retention budget covers 16 output segments plus one lookahead.
  Internal packing also respects the remaining aggregate capacity.

## Alternatives considered

### Put narration preparation in the desktop application

Rejected. The desktop owns rendering and interaction, not semantic source
accounting. It would need to duplicate EPUB traversal, locator indexing, and
range construction or derive positions from the DOM, weakening ADR-0003,
ADR-0007, and ADR-0008.

### Put normalization and segmentation in the Python TTS service

Model adapters can perform model-specific preprocessing. General preparation
there would lose the source mapping or require sending the semantic model
and locator index across the process boundary.

### Add prepared segments to the shared serialized schema

Rejected. Prepared segments are package-local in-memory values. The existing
`NarrationSegmentV1` already represents the process-facing text/range
pair with required session and generation identity. Adding optional preparation
fields or another schema without a consumer would violate ADR-0006.

### Prepare a whole chapter or publication

Rejected. Whole-document preparation increases startup work, retained sensitive
text, cancellation latency, and memory use. A bounded batch plus canonical
continuation satisfies progressive local narration.

### Allow concurrent preparation calls

Rejected for the first profile. Immutable source data makes concurrency
possible in principle, but it adds duplicate retained text, scheduling,
cancellation, and close complexity without an established throughput or
latency benefit.

### Clip the first segment to an interior requested locator

Rejected. Clipping would create a request-specific segment and make
segmentation, text, and source ranges depend on seek position. Returning the
complete containing stable segment plus an explicit relation preserves both
stable preparation and later interaction choice.

### Skip the containing segment automatically

Skipping would prevent the coordinator from playing the containing segment
without an earlier request.

### Throw exceptions from the public preparation operation

Rejected. A frozen closed result union makes expected cancellation, invalid
input, concurrency, and limits explicit and maps unexpected errors to a
content-free branch. Raw exceptions must not cross with sensitive parser or
source context.

### Use `Intl.Segmenter` or add a segmentation library

Rejected as the initial production authority. Neither option currently proves
the required deterministic runtime behavior, conservative Spanish policy,
bounded lookahead, or source-transform mapping. Repository-owned scanners can
meet the accepted first-profile requirements without a new dependency.
