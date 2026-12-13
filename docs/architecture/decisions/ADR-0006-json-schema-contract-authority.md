# ADR-0006: Use versioned JSON Schema as the shared contract authority

## Status

Accepted.

## Context

VoxLeaf exchanges JSON-compatible data across TypeScript packages, the Python TTS process and the Rust native shell. The same contract families also need deterministic fixtures and runtime rejection of malformed or unsupported input. If each language owns a handwritten data-transfer model, those models can accept different data without a visible repository change.

The contract strategy must remain independent of React, Tauri, EPUB parsing, a persistence engine, the process transport, the TTS model, and the production audio format. It must also preserve the privacy rule that structural contracts and validation errors do not copy book prose, narration text, generated audio, or private paths.

JSON Schema Draft 2020-12 is a language-neutral standard for describing and validating JSON data. The dialect is declared explicitly with `$schema`, and closed object shapes can reject undeclared properties. These behaviors fit VoxLeaf's need for deterministic cross-language validation without choosing a process transport.

## Decision

### Canonical source and ownership

Checked-in [JSON Schema Draft 2020-12](https://json-schema.org/draft/2020-12) documents are the only authority for serialized VoxLeaf contract shapes.

- Canonical schemas live under `packages/shared/schemas/<family>/vN.schema.json`.
- Every schema declares `"$schema": "https://json-schema.org/draft/2020-12/schema"` and a stable offline-resolvable `$id` in the form `urn:voxleaf:schema:<family>:vN`.
- References resolve only through the checked-in schema set. Normal validation and generation must not fetch schemas or metadata from the network.
- Canonical schema files are edited directly and reviewed. Generated language bindings, validators, fixtures, and documentation never become an alternate source of truth.
- Schemas use JSON-compatible values only. They do not depend on classes, `Date`, `BigInt`, platform paths, or language-specific object identity.
- Object schemas are closed with `additionalProperties: false` or, when composition requires it, `unevaluatedProperties: false`. Unknown fields therefore fail validation instead of being silently retained or copied into persistence or diagnostics.

The schema-authoring subset must be supported consistently by the selected TypeScript generator and each runtime validator. A schema feature that cannot be represented accurately in a consumer must be replaced by a portable equivalent or isolated behind an explicit semantic check; it must not be approximated silently.

### Generated TypeScript wire types

TypeScript wire DTOs are generated from the canonical schemas with the exactly pinned, development-only `json-schema-to-typescript` tool. Generated DTOs describe serialized structure only. Handwritten domain types may add opaque branding and behavior after successful decoding, but they may not redefine the wire shape.

The [generator](../../../packages/shared/scripts/generate-contracts.mjs)
processes schemas in sorted order. The [shared package](../../../packages/shared/package.json)
regenerates bindings with `generate`. Checked-in output uses deterministic
LF line endings and contains no timestamps or host paths. Before tests,
`generate:check` detects missing, unexpected or stale output without
writing files.

### Standalone TypeScript validator implementation

The shared package checks in `packages/shared/src/generated/validators/`.
Its pinned development dependency Ajv compiles registered Draft 2020-12
root schemas offline during `generate` and `generate:check`. Production
decoders import typed predicates with deterministic deep-equality and
Unicode-code-point-length helpers. The desktop bundle contains no Ajv,
runtime schema compilation, dynamic `Function`, `eval` or network lookup.

The generated validator bytes remain disposable derived output with the same banner and drift policy as wire DTOs. Shared conformance tests compare every serialized fixture against both a freshly compiled canonical-schema validator and the generated predicate, while the desktop production build rejects any Ajv module or runtime code-generation expression. This implementation changes neither schema semantics nor the handwritten cross-field checks that follow structural validation.

### Runtime-validation boundary

All values entering from an untyped or durable boundary are treated as `unknown` and decoded before they can become domain values:

- Locally persisted reading state.
- Desktop-to-TTS process payloads.
- Native IPC payloads that consume shared contracts.
- Canonical serialized fixtures used for conformance tests.

Structural validation uses the canonical Draft 2020-12 schema. A second, small semantic-validation step enforces invariants that JSON Schema cannot express clearly, such as matching book identities across a locator range or validating relationships between sample counts and buffer bounds. Validation must not coerce types, insert defaults, partially apply input, or log the raw payload.

Reject invalid persisted input as a whole and return a recoverable,
content-free error. The persistence adapter may use its documented fallback.
Reject invalid process input before changing session, generation, queue,
buffer or playback state. See [ADR-0016](ADR-0016-rust-owned-stdio-tts-protocol.md) for the transport boundary.

Trusted in-memory domain values are not repeatedly schema-validated. Raw EPUB archive and XHTML validation belongs to secure ingestion, not this contract boundary.

Runtime schema validators must support Draft 2020-12 and offline reference registration.

### Contract-family versioning and compatibility

VoxLeaf versions serialized contract families independently rather than using one global contract version.

- Every serialized root contains a required positive integer `schemaVersion` constrained to the literal version described by that schema.
- The schema `$id` and file path carry the same family version. JSON Schema's `$schema` dialect identifier is separate from VoxLeaf's `schemaVersion`.
- Published schema versions are immutable. Renaming, removing, retyping, or adding a field—including an optional field—creates a new family version.
- Decoders explicitly list the family versions they support. An unknown version is never interpreted as the newest known version.
- Supporting an older version requires an explicit decoder or pure migration into a newer validated version. Migration cannot recover data by copying unknown fields.
- Malformed and unsupported-version results are distinct, stable, content-free failures.
- Strict closed objects mean additive fields are not backward compatible for an already published version. Compatibility is achieved by retaining explicit support for the old version, not by silently weakening validation.

Persisted state, payload schemas and transport framing have independent versions.

The published boundary includes a serialized shape that must interoperate
with an independently deployed consumer or previously stored data.
[ADR-0065](ADR-0065-validated-runtime-and-narration-boundaries.md#host-report-and-device-admission) records a specific exception
for the transient host report shared by the paired native and desktop
components. They added optional `cudaComputeCapability` in v1 together.
A report without that field decodes but cannot admit Chatterbox. This
exception does not extend to persisted data or other closed contracts.

### Identifier, numeric, identity, and locator conventions

- Serialized identifiers are bounded, non-empty strings with no control characters. They are opaque and are never accepted as another identifier family merely because both are strings.
- TypeScript domain APIs expose separately branded book, spine-item, session, generation, segment, and frame identifiers after validation. Test fixtures use deterministic values. Each production owner generates its own identifiers.
- Book identity is a versioned opaque value with slots for an identity scheme, scheme version, and value. It cannot contain title, author, book prose, or an absolute path. See [ADR-0007](ADR-0007-secure-epub-ingestion-boundary.md) for the byte fingerprint.
- Counts, schema versions, sample counts, sample rates, byte counts, indexes, and millisecond durations are non-negative JSON safe integers unless a stricter positive bound is required. Field names encode units with suffixes such as `Ms`, `Samples`, `Hz`, and `Bytes`.
- Locator progression is a finite JSON number in the inclusive range `0` through `1`. `NaN`, infinities, numeric strings, and implicit unit conversion are rejected.
- Exact playable frame duration is derived from validated sample count and sample rate. Serialized millisecond summaries are measurements, not wall-clock startup timers.
- Locator anchors are a closed discriminated union carrying an anchor `kind` and anchor-format version. Adding an anchor kind or changing its representation requires a new locator-family schema version. This decision does not claim EPUB CFI parsing or resolution support.

### Test-support publication

[`@voxleaf/shared/testing`](../../../packages/shared/src/testing/index.ts)
exports `FIXED_TEST_IDENTIFIERS`, synthetic document fixtures,
`findSyntheticDocumentBlock` and a manual clock.
The production root excludes them and production code cannot import that
subpath. TypeScript and Python tests consume the same synthetic fixtures
under `packages/shared/fixtures/contracts/<family>/vN/`.

The testing subpath is not a serialized production contract and may evolve with tests. Canonical schemas and serialized fixtures remain the conformance authority for data shared across languages.

### Dependency impact

The [root manifest](../../../package.json) pins `json-schema-to-typescript`
for development and CI generation checks. It does not ship with the desktop.

## Consequences

- TypeScript, Python and Rust consumers have one language-neutral definition of accepted serialized data.
- The shared package pretest checks generated types for drift from their schemas.
- Strict per-family versions make compatibility explicit and fail safely, at the cost of new schema files and migration code when shapes evolve.
- Runtime validation occurs at trust boundaries rather than throughout domain logic.
- Cross-field semantic checks remain handwritten and tested, because JSON Schema alone is not the domain model.
- The development dependency graph grows by one pinned generator and its locked transitive packages; production runtime output is unchanged.
- Supporting Draft 2020-12 consistently becomes a requirement for future validators and generators. Validator changes require conformance tests against the same valid and invalid fixtures.

## Alternatives considered

### TypeScript-first runtime schemas

Libraries such as Zod or TypeBox could infer TypeScript types directly and emit JSON Schema for Python or Rust. This is convenient for the first TypeScript consumer, but it makes a language-specific executable representation authoritative and makes cross-language behavior depend on the fidelity of a second conversion step. Rejected in favor of directly reviewed, language-neutral JSON Schema.

### Generate TypeScript-first schemas from handwritten interfaces

Generating JSON Schema from TypeScript interfaces would keep TypeScript authoring familiar. TypeScript types cannot express several runtime constraints, such as numeric bounds and string patterns, without custom metadata. The generated schema could therefore be weaker than the intended validation contract. Rejected.

### Independently handwritten DTOs with shared fixtures

TypeScript and Python DTOs could be maintained manually and tested against the same examples. Fixtures sample behavior but cannot prove that two independent validators accept the same complete input space. A field or constraint could drift silently between languages. Rejected as an authoritative strategy; shared fixtures remain an additional conformance check.

### Protocol Buffers, TypeSpec, or an IDL-first transport schema

An interface-definition language could generate cross-language bindings. The original choice prioritized human-readable persistence and a schema independent of transport. Any alternate transport needs an explicit mapping to the payload schemas or a successor decision.

### Generate Python and Rust models immediately

At the original decision point neither language had a transport consumer.
Generating unused models would have added tooling and public APIs.
The current Python service and Rust host share the protocol schemas and
fixtures described in [ADR-0016](ADR-0016-rust-owned-stdio-tts-protocol.md).

## 2026-11-04: Explicit current identifier whitespace semantics

Current mutable primitive schemas spell out the intended ECMAScript edge-
whitespace set instead of relying on each regex engine's `\s`, dot or final-
newline behavior. C0 and DEL remain forbidden anywhere. Leading/trailing space,
U+00A0, U+1680, U+2000-U+200A, U+2028/U+2029, U+202F, U+205F, U+3000 and U+FEFF
are rejected; the corresponding interior characters remain valid. U+0085 and
non-whitespace C1 characters remain valid. Empty identifiers and identifiers
beyond 128 code points remain invalid; Unicode scalar identifiers therefore fit
the existing 512-byte UTF-8 ceiling. The schema requires actual end of input.

The common synthetic CCF identifier vectors exercise canonical and generated TS
validators, TS constructors, current Python decoding and Rust control decoding.
This corrects inconsistent acceptance without changing the serialized shape or
protocol version. It does not redefine parser behavior for escaped unpaired
surrogates. Current generated bindings remain generator-owned.

Chatterbox v7 packaged historical Python and schema bytes. Those results
do not establish universal Unicode parity. [ADR-0080](ADR-0080-standalone-source-provenance.md) identifies the frozen
inputs and the generated schema correction for v9.
