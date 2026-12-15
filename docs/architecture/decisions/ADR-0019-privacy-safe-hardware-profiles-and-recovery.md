# ADR-0019: Freeze privacy-safe hardware profiles and explicit recovery

## Status

Accepted. Hardware reports, matching and explicit recovery are implemented.
See the [Piper requirements](../tts-support-matrix-v2.md#piper-on-cpu)
and [session continuation rules](ADR-0065-validated-runtime-and-narration-boundaries.md#host-report-and-device-admission).
The [Qwen reserve](ADR-0022-qwen-development-vram-admission.md),
[CUDA probe](ADR-0063-default-cuda-and-celsius-boundaries.md#default-cuda-device)
and [Chatterbox RAM threshold](ADR-0068-align-chatterbox-effective-ram-admission.md)
apply to [archived clients](../../archive/multi-engine-narration.md#requirements-for-archived-clients).

## Context

The constrained Qwen/Serena path is exact-host and development-only. ADR-0013
selects no standard profile, ADR-0015 rejects CPU and dual-worker product
paths, and ADR-0016 keeps one Rust-owned service tree with zero automatic
restart or synthesis retry.

Hardware inventory can expose private device identity. A successful load
alone cannot establish compatibility. Retrying before invalidating old
work can replay stale audio or skip heard progress.

## Decision

The detailed authority is
[`../hardware-profile-recovery-authority-v1.md`](../hardware-profile-recovery-authority-v1.md).
Its executable desktop constants and tables are in
`apps/desktop/src/tts/hardware-profile-authority.ts`.

VoxLeaf uses a separate canonical
`HostProfileCompatibilityReportV1`. It carries only bounded normalized
platform, processor, memory, storage, provider, device-class, and precision
facts. It contains no identity, raw platform output, path, timestamp, profile,
recommendation, content, or audio and is never persisted.
`CapabilityReportV1` and TTS protocol v1 remain unchanged.

Native collection keeps the renderer capability-free. Windows probing uses
reviewed platform APIs behind an injected port and fails closed. PowerShell, WMI query text, vendor commands, a general shell,
registry inventory, telemetry, and remote probing are rejected.

Profiles bind exact engine/model/voice/runtime/generation identity, measured
resource requirements, immutable evidence provenance, all mandatory gates,
one support state, and fixed result-blind memory margins. Only a compatible
`supported` entry may be recommended. Development-only activation stays
behind the explicit native gate; unsupported or unknown profiles cannot be
selected. Ties produce no recommendation.

Persist only the bounded profile preference. Recheck compatibility before
use and keep raw host facts out of storage. Piper is an explicit CPU choice.
The application never switches engines automatically.

Recovery invalidates identity before playback, preparation, queued-unit, and
service cleanup. It preserves the latest valid heard checkpoint and permits at
most one explicit action for a classified recoverable failure after cleanup.
Automatic segment retries and service restarts remain zero. Protocol,
cancellation-timeout, cleanup, and repeated-recovery failures are contained
without immediate restart.

## Consequences

- Host detection has one strict privacy-safe output contract.
- Unknown or incomplete facts cannot silently become compatibility.
- Historical rejected profiles remain rejected and Qwen/Serena remains
  development-only.
- Recommendation, user selection, fallback, and recovery have deterministic
  closed behavior before new measurements exist.
- Recovery cannot start a second worker, replay stale audio, or advance beyond
  unheard content.
- A user may see fallback unavailable or no recommendation; that is an
  accepted truthful result.
- Persist only the bounded profile ID. Raw host facts remain transient
  and recovery diagnostics stay in memory.

## Alternatives considered

### Expand `CapabilityReportV1`

Rejected. It is a model-independent service report embedded in protocol v1.
Adding host inventory or recommendation would silently change the accepted
process contract.

### Return raw Windows or vendor inventory

Rejected. Names, IDs, driver data, paths, command output, and arbitrary errors
are unnecessary for matching and create privacy and diagnostic surfaces.

### Use PowerShell, WMI, or `nvidia-smi`

Rejected. They require process execution or arbitrary text parsing, widen the
permission and packaging boundary, and make malformed or localized output part
of product authority.

### Recommend the first loadable profile

Rejected. Load success does not prove startup, throughput, memory, quality,
offline, cleanup, licensing, packaging, or host safety margins.

### Automatically retry failed synthesis or restart the service

Rejected. It can hide reliability and buffering evidence, duplicate workers,
replay stale output, and complicate non-skipping progress. The initial policy
allows only bounded explicit recovery after verified cleanup.
