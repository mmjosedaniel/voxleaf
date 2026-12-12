# ADR-0016: Use Rust-owned standard streams and bounded binary responses for local TTS

## Status

Accepted and implemented for ADR-0015's constrained development service.
Deterministic, packaged WebView2, exact-adapter, and exact-host handoff
evidence passes. This does not approve production distribution, sustainable
playback, native model streaming, or general hardware support.

## Context

The original Qwen/Serena development candidate in [ADR-0015](ADR-0015-bounded-adaptive-qwen-demo-buffering.md) required
a local, typed, bounded and cancellable process boundary. The Qwen API
returns a complete waveform without native audio streaming or cooperative
cancellation.

The transport must keep narration and audio on the device, create no remote or
discoverable service, reject malicious lengths before allocation, preserve
session/generation/segment identity, contain crashes and late completions,
apply backpressure without an unbounded queue, and work in the packaged
WebView. The renderer must not gain a general process or shell capability.

A model-free release prototype established the topology.
[Protocol v1](../tts-service-protocol-v1.md) defines its framing and limits.

## Decision

### Rust owns the child and all private runtime configuration

The native Tauri process starts exactly one reviewed child executable/module
with redirected standard input and output and discarded standard error. It
resolves development runtime/model paths natively and never returns or logs
them. The renderer receives only narrow application-owned Tauri commands. No
shell plugin, general process command, socket, WebSocket, HTTP endpoint, port,
or listener is added.

### Standard streams use closed length-prefixed records

Child control JSON and raw audio use distinct record kinds behind one fixed
12-byte header. The native reader validates magic, protocol version, kind,
flags, and kind-specific length before allocating the payload. Protocol v1
allows one active synthesis and zero queued synthesis requests.

The service publishes only one complete, finite, identity-valid 24-kHz mono
float32-le waveform. The hard service-unit ceiling is 20 seconds, 480,000
samples, and 1,920,000 payload bytes, matching the later frozen `v5`
reservation. A cancelled, failed, timed-out, malformed, stale, or partial unit
publishes zero audio.

### Tauri returns one optimized binary response per complete unit

The native/frontend boundary uses Tauri's optimized binary `Response`, which
arrives as one `ArrayBuffer`. It does not serialize audio as JSON or base64.
One in-flight command acts as the native/frontend backpressure boundary.
[Tauri's command documentation](https://v2.tauri.app/develop/calling-rust/#returning-array-buffers)
identifies `Response` as its optimized array-buffer return path.

A Tauri `Channel` is not selected for protocol v1. Channels are designed for
streamed data, while this exact model exposes only a complete bounded waveform.
Framing a complete waveform into channel messages would add a second queue and
copy surface without improving model startup or cancellation.

The packaged CSP permits Tauri's internal `ipc:` and
`http://ipc.localhost` connect sources. The initial packaged result showed why
this is required: with those sources absent, WebView2 blocked the optimized
custom-protocol request, Tauri fell back to a serialized byte array, and the
typed client rejected it. With the narrow internal sources present, the binary
response passes while the native smoke continues to report zero external
requests. No HTTP server or network listener is created.
[Tauri's CSP guidance](https://v2.tauri.app/security/csp/) documents these
sources for its application-internal IPC custom protocol.

### Cancellation is containment, not a model capability

The native owner invalidates the active session/generation/request identity
before asking the service to cancel. If the model call remains active, the
complete worker process tree is terminated within the frozen two-second
bound. Any late completion is stale and ineligible.

`streamingGeneration` and cooperative `generationCancellation` remain
unsupported. The protocol separately reports
`identity-invalidation-then-worker-termination` containment. A terminated
worker must be loaded and warmed again; no automatic synthesis retry or
automatic process restart is allowed.

### Canonical schemas remain the message authority

Protocol version and record framing are separate from payload schema versions.
Closed protocol schemas and cross-language fixtures live under
`packages/shared`. Rust, TypeScript and Python must consume
that authority and cannot maintain permissive independent message models.

The ordinary [v9 distribution](ADR-0079-chatterbox-v9-distribution.md) uses protocol v1.
[ADR-0078](ADR-0078-version-chatterbox-provider-loss.md) describes a separate local v8 candidate with protocol v2.

## Consequences

- Normal TTS operation creates no listening endpoint and gives the renderer no
  executable or shell capability.
- One complete unit is bounded to 1,920,000 bytes and can use an optimized
  binary WebView response without base64 inflation.
- Backpressure and ownership remain simple: one service request, one native
  response, and one frontend unit.
- Standard streams require careful continuous draining and strict framing.
  Standard error cannot be retained or forwarded.
- Worker termination can release GPU state and contain stale output, but it
  makes the next request pay another load/warm cost.
- The decision does not create native model streaming, cooperative
  cancellation, audible playback, a production profile, CPU fallback,
  distribution, or general hardware support.
- The [desktop manifest](../../../apps/desktop/package.json) pins
  `@tauri-apps/api` for typed invocation. The
  [native host](../../../apps/desktop/src-tauri/Cargo.toml) depends directly on
  `serde` and `serde_json` and uses `windows-sys` for Job Object termination.
  The transport adds no Tauri plugin, capability, model package or listener.

## Original development validation

- Rust and frontend tests exercised framing at and beyond the bounds,
  pre-allocation rejection, malformed records, stale identities, non-finite
  audio, binary lengths, one active request, no queue and fixed safe errors.
- The model-free release host and packaged WebView2 tests exercised a
  persistent child, bounded stdout draining, binary delivery outside React
  state, cancellation and cleanup. The host also covered crash, explicit
  restart, shutdown and Windows descendant termination.
- The development adapter required three native configuration keys and
  verified the runtime, lock, model revision, artifacts, CUDA bfloat16/SDPA
  provider, Serena settings, generation parameters and complete waveform.
- The nine-case Qwen matrix covered cold neutral and warm Spanish delivery,
  backpressure, invalidation before dispatch and after completion, accepted
  and mid-generation cancellation, child crash and application exit.
  The host rejected busy requests, suppressed stale returns and required
  explicit reload after termination.
- The exact adapter exposes complete units only. First validated metadata and
  complete-unit p95 are both about 21.38 seconds; native handoff p95 is about
  0.234 ms. Termination p95 is about 5.70 ms, while explicit restart plus
  prepare p95 is about 16.61 seconds.
- Peak descendants use about 4.71 GB RAM, 5.14 GB dedicated GPU memory, and
  81.8 MB shared GPU memory with one GPU allocator. Every intermediate and
  final cleanup observation returns those measures to zero. The runner
  observes no listener or external connection and persists no generated
  audio.
- These measurements support ordered complete units under protocol v1,
  with one active request and no service queue. New messages, fields,
  framing, streaming primitives or bounds require a separately reviewed
  protocol version.
- A post-completion adapter correction aligns Qwen's generation allowance with
  the already accepted service-unit bound. Historical benchmark evidence keeps
  `maxNewTokens: 2048`; the product call uses at most 250 codec tokens because
  the pinned tokenizer decodes 1,920 samples per token and protocol v1 admits
  at most 480,000 samples. This narrows implementation beneath the existing
  bound and therefore does not change framing or require protocol version 2.

## Alternatives considered

### Local domain or named socket

A socket could decouple process lifetime and support independent clients, but
it creates an endpoint, authentication/ACL, discovery, cleanup, stale-endpoint,
and packaging surface that a single parent-owned worker does not need.
Rejected for v1.

### Loopback WebSocket

A WebSocket offers browser-friendly framing but creates a network listener and
requires origin/authentication, port selection, endpoint discovery, and
listener lifecycle. It also encourages JSON/base64 payloads or another binary
framing layer. Rejected.

### Renderer-accessible shell/sidecar plugin

Tauri's shell facilities can start sidecars, but granting the renderer a
general process surface would unnecessarily expose executable and argument
authority. The application-owned Rust supervisor is narrower. Rejected.

### Tauri channel for audio

Channels are appropriate for genuine streamed output. This candidate returns a
complete waveform, and the service unit is already bounded. A channel would
not make Qwen stream or cancel cooperatively and could obscure queued sends.
Rejected for protocol v1; reconsider only with a separately evaluated native
streaming engine.

### JSON or base64 audio

Rejected because it expands payload size, adds copies and parsing, and risks
placing sensitive generated audio in general application state or diagnostics.
