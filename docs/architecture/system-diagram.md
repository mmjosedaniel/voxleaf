# Canonical system diagram

Use the [component map](#component-and-trust-boundary-map) for process
ownership, the [WebView map](#inside-the-desktop-webview) for reader state,
the [playback flow](#epub-to-audio-flow) for timing and the
[installation map](#installation-and-optional-download) for network access.
The [compact view](system-diagram-compact.md) is suitable for an introduction.
The [architecture overview](overview.md#component-boundaries) links each
responsibility to its implementation.

## Component and trust-boundary map

Green nodes run inside the desktop WebView. Purple nodes run in native
code or a supervised child process. Blue nodes are data sources, devices
or external prerequisites. A dashed edge marks a development-only path or
a prerequisite still pending for public release.

```mermaid
flowchart TB
    classDef local fill:#d9f2e6,stroke:#247a52,color:#102a20
    classDef native fill:#e8e0f7,stroke:#6f4aa8,color:#241735
    classDef external fill:#dcecff,stroke:#356aa0,color:#13253a

    BOOK["User-selected EPUB"]:::external
    HOST["Windows device facts<br/>CPU, RAM and GPU"]:::external
    AUDIO["OS audio device"]:::external
    GPU["Default CUDA device"]:::external

    subgraph WEB["Desktop WebView"]
        EPUB["Reader and EPUB engine<br/>Validation and preparation"]:::local
        COORD["Narration coordinator<br/>Scheduling and recovery"]:::local
        CLIENT["Typed Tauri clients"]:::local
        PLAYER["Web Audio player<br/>In-memory FIFO and WSOLA"]:::local
    end

    subgraph NATIVE["Tauri host"]
        DETECT["Device checks"]:::native
        CHECK["Profile checks<br/>One ticket per check"]:::native
        RUST["Rust supervisor<br/>One active service"]:::native
    end

    subgraph SERVICE["Local Python service"]
        PROTOCOL["Framed control and audio<br/>One selected adapter"]:::native
        PIPER["Piper CPU<br/>joe and davefx"]:::native
        CHAT["Chatterbox Multilingual<br/>Optional GPU profile"]:::native
        QWEN["Qwen Serena and Aiden<br/>Development only"]:::native
    end

    BOOK -->|"bounded byte read"| EPUB
    EPUB -->|"text and locators"| COORD
    COORD -->|"admitted audio"| PLAYER
    PLAYER --> AUDIO
    COORD <-->|"requests and results"| CLIENT
    CLIENT <-->|"commands and audio"| RUST
    CLIENT <-->|"checks and cancellation"| CHECK
    CLIENT <-->|"query and device report"| DETECT
    HOST --> DETECT
    RUST <-->|"framed stdin and stdout"| PROTOCOL
    PROTOCOL --> PIPER
    PROTOCOL --> CHAT
    PROTOCOL -.-> QWEN
    CHAT --> GPU
    QWEN -.-> GPU
```

The arrows show logical transfers. The [shared schemas](../../packages/shared/schemas/)
define data exchanged by the owners. The [service protocol](tts-service-protocol-v1.md)
uses framed standard streams. No speech server listens on a network port.
Native code supplies the executable, environment and model paths. The
renderer receives typed results and bounded binary audio.

The [profile check](overview.md#profile-and-process-ownership) uses a
one-use ticket. The client can cancel an obsolete check and wait for
confirmation that the host has released its resources.

Only one adapter runs at a time. The Windows release accepts bundled Piper
or a verified Chatterbox v9 installation. Both use protocol v1. The
[local v8 experiment](decisions/ADR-0078-version-chatterbox-provider-loss.md)
uses a separate v2 handshake. The host checks BF16 capability independently
of the precision used during inference. See the
[support matrix](tts-support-matrix-v2.md#chatterbox-admission) for limits
and the distinction between hardware checks and measured execution.

## Inside the desktop WebView

[App connects the reader and narration](overview.md#opening-and-replacing-a-book)
for each opening. The reader restores the saved location. During playback,
the coordinator supplies the audible range for highlighting. The controls
display the current state and send user actions to the coordinator.

```mermaid
flowchart TB
    classDef local fill:#d9f2e6,stroke:#247a52,color:#102a20

    APP["App.tsx<br/>Book and resource lifetimes"]:::local
    READER["React reader<br/>Reflow and navigation"]:::local
    CONTROLS["Narration controls"]:::local
    SETTINGS["Settings<br/>Profile selection"]:::local
    COORD["Narration coordinator"]:::local
    CLIENT["Typed process client"]:::local
    PLAYER["Web Audio player"]:::local
    BRIDGE["Audible progress bridge"]:::local
    SAVE["Position saver"]:::local
    STORE["Local storage"]:::local

    APP --> READER
    APP --> CONTROLS
    APP --> SETTINGS
    READER -->|"explicit navigation"| COORD
    CONTROLS <-->|"actions and status"| COORD
    SETTINGS -->|"eligible voice"| COORD
    COORD <-->|"requests and audio"| CLIENT
    COORD <-->|"audio and progress"| PLAYER
    COORD -->|"audible events"| BRIDGE
    BRIDGE -->|"segment boundaries"| SAVE
    READER -->|"visible position"| SAVE
    SAVE -->|"checkpoint"| STORE
    SETTINGS -->|"preferences"| STORE
```

The [position saver](overview.md#reading-state-persistence-boundary) receives
both the visible location and heard segment boundaries. While narration is
active, the heard position takes precedence. Scrolling to another passage
leaves that checkpoint intact.

## EPUB-to-audio flow

The reader can display a different passage while narration continues.
The active generation connects each queued audio unit to its source range.
Only an audible unit can move the heard checkpoint.

```mermaid
flowchart TD
    FILE["Read and validate the selected EPUB"]
    SAFE["Immutable content and logical locators"]
    VISUAL["Restore or display the visible passage"]
    START["Select a start, language and compatible profile"]
    PREP["Prepare source-mapped text"]
    BUFFER["Reserve capacity and schedule one request"]
    INFER["Synthesize a complete unit locally"]
    QUEUE["Validate identity and append to the FIFO"]
    PLAYER["Apply the selected speed at a unit boundary"]
    DEVICE["Play through the audio device"]
    AUDIBLE["Track audible source frames"]
    FOLLOW["Highlight the segment and follow without stealing focus"]
    HEARD["Save the heard segment boundary"]
    SEEK["Invalidate old work, cancel and settle placement"]

    FILE --> SAFE --> VISUAL
    VISUAL -->|"Play"| START
    SAFE --> PREP
    START --> PREP --> BUFFER --> INFER --> QUEUE
    QUEUE -->|"capacity available and more text needed"| BUFFER
    QUEUE -->|"playable target, complete tail or explicit capacity escape"| PLAYER
    PLAYER --> DEVICE
    PLAYER --> AUDIBLE
    AUDIBLE --> FOLLOW
    AUDIBLE --> HEARD
    FOLLOW --> VISUAL
    VISUAL -->|"passive inspection only"| VISUAL
    VISUAL -->|"explicit navigation during narration"| SEEK
    SEEK -->|"paragraph leaf or start at visible passage"| START
    SEEK -->|"Previous, Next or chapter change while playing"| START
    SEEK -->|"Previous, Next or chapter change while paused"| PAUSED["Wait for Resume"]
    SEEK -->|"Stop before playback resumes"| STOPPED["Cancel the pending restart"]
    PAUSED -->|"Resume"| START
    STOPPED -->|"Once cleanup and any placement finish"| VISUAL
```

- The [scheduler](../../apps/desktop/src/tts/adaptive-buffer-scheduler.ts)
  counts effective listening time for startup and refill. It reserves space
  in source frames and bytes. [Play available audio](decisions/ADR-0057-reader-acquisition-correctness.md#capacity-escape)
  is available only when capacity blocks progress below target.
- [Speed changes](decisions/ADR-0040-select-repository-wsola-for-boundary-deferred-playback.md)
  preserve queued source audio. [Semantic pauses](playback-transition-pause-policy-v1.md)
  between ready units contribute zero playable frames.
- [Heard progress](overview.md#reading-state-persistence-boundary) advances
  at matching segment start and completion. Reflow and passive scrolling
  cannot seek, restart or cancel speech.
- [Stop during navigation](overview.md#cancellation-and-recovery) cancels
  the restart even if the reader finishes displaying the new passage.

## Installation and optional download

The core installer includes Piper and the metadata required to verify
optional downloads. Only a compatible host with explicit user consent can
start a Chatterbox transfer. The [release assessment](../development/release-security-and-distribution.md#current-assessment)
records the installed download checks separately from installer signing.

```mermaid
flowchart TB
    classDef local fill:#d9f2e6,stroke:#247a52,color:#102a20
    classDef native fill:#e8e0f7,stroke:#6f4aa8,color:#241735
    classDef external fill:#dcecff,stroke:#356aa0,color:#13253a

    SIGN["Trusted signing for public distribution"]:::external
    CORE["Windows x64 installer<br/>Piper core, voices and notices"]:::native
    WEBVIEW["Microsoft WebView2 bootstrapper"]:::external
    SETTINGS["Settings<br/>Compatibility review and consent"]:::local
    CHECK["Native confirmation and fresh host check"]:::native
    FETCH["Bounded native download and staging"]:::native
    RUNTIME["GitHub prerelease<br/>Three runtime parts"]:::external
    MODEL["Resemble AI on Hugging Face<br/>Six voice model files"]:::external
    VERIFY["Verify size, SHA-256, paths and installed tree"]:::native
    OPTIONAL["Installed optional package<br/>Explicit activation or removal"]:::native

    SIGN -.-> CORE
    CORE -->|"only if the prerequisite is missing"| WEBVIEW
    CORE -->|"installed application"| SETTINGS
    SETTINGS -->|"confirmed request"| CHECK
    CHECK -->|"eligible host and matching confirmation"| FETCH
    RUNTIME -->|"pinned v9 assets"| FETCH
    MODEL -->|"pinned revision"| FETCH
    FETCH --> VERIFY --> OPTIONAL
    OPTIONAL -->|"package status"| SETTINGS
```

The [v9 distribution](decisions/ADR-0079-chatterbox-v9-distribution.md)
includes the PerTh watermark model and two tokenizer samples in the runtime.
The six voice model files are separate. Check the [acquisition manifest](../../services/tts/release/optional/chatterbox/optional-package-manifest-v9.json)
for exact sizes and identities. A failed optional operation leaves Piper
available. Installation never starts speech.

## Privacy, persistence, cancellation, and bounds

| Boundary | What must hold |
| --- | --- |
| Device | EPUB bytes, narration text and inference stay local. The WebView2 prerequisite and consented Chatterbox acquisition are the only end-user network flows. Neither carries book data or generated audio. |
| Storage | Keep validated logical positions and bounded preferences. Installed speech assets have a separate lifetime. Keep generated narration in memory and book content out of logs. |
| Process | The supervisor owns startup, cancellation, deadlines and child cleanup. The child retains ordinary user privileges. Process supervision provides no OS sandbox. |
| Profile checks | Before startup, cancel the obsolete [profile check](decisions/ADR-0083-cancellable-profile-checks.md) by its ticket. A stopped service alone cannot confirm release of the installation lock. |
| Work identity | Invalidate obsolete work before cancellation. After dispatch, use the start request or service identity. Reject late audio. Once playback and the service are contained, a new book can open while a cancelled check finishes. |
| Playback | Pause can continue bounded work for the same identity. Resume respects the [queue and timing limits](performance-budget.md#adaptive-buffering-policy). |
| Downloads | Verify the current request before transfer. Cancellation and promotion share a [commit point](decisions/ADR-0057-reader-acquisition-correctness.md#acquisition-cancellation). Keep recoverable backups and isolate old versions from execution. |

## Evidence and decision authority

Use the [MVP](../product/mvp.md#implementation-status) and
[decision index](decisions/README.md#current-decisions) for current behavior.
The [release assessment](../development/release-security-and-distribution.md#current-assessment)
separates the unsigned installer, published runtime parts, live delivery
and installation checks.

| Evidence | Scope |
| --- | --- |
| [TTS experiments](../../benchmarks/tts/README.md#find-an-experiment) and [playback comparison](../../benchmarks/playback/boundary-deferred-v3-result.json) | Historical workloads and measured builds |
| [Component inventory](../../services/tts/release/component-inventory-v1.json) and [Piper evidence](../../services/tts/release/core/core-package-evidence-v1.json) | Dependencies and the recorded core build |
| [Chatterbox runtime](../../services/tts/release/optional/chatterbox/runtime-package-evidence-v9.json) | Original build and current delivery of the three runtime parts |
| [Windows installer](../../apps/desktop/src-tauri/release/windows-package-evidence-v3.json) | Installer, compiled and installed binaries, and results for this build |
| [Source provenance](decisions/ADR-0080-standalone-source-provenance.md) | Frozen inputs and limits on historical re-derivation |
