# Canonical system diagram

Start with the [compact view](system-diagram-compact.md) for the reader's
experience. The [architecture overview](overview.md#component-boundaries)
links each responsibility to its implementation.

[Processes](#component-and-trust-boundary-map) · [Reader state](#inside-the-desktop-webview) ·
[Playback](#epub-to-audio-flow) · [Navigation](#navigation-during-narration) ·
[Installation](#installation) · [Evidence](#evidence-and-decision-authority)

## Component and trust-boundary map

Tauri uses WebView2 to display the reader on Windows. The reader opens
the EPUB and sends prepared passages to the local speech service through
Rust. Rust checks the device and manages the Python process. Audio
returns to WebView2 for playback.

```mermaid
flowchart TB
    classDef local fill:#d9f2e6,stroke:#247a52,color:#102a20
    classDef native fill:#e8e0f7,stroke:#6f4aa8,color:#241735
    classDef external fill:#dcecff,stroke:#356aa0,color:#13253a
    classDef service fill:#ffedcd,stroke:#96611d,color:#402600

    BOOK(["Local EPUB"]):::external --> PICK["Windows picker or saved reference<br/>Bounded local read"]:::native
    PICK --> READER["WebView2 reader<br/>Validate and prepare text"]:::local
    READER -->|"Text and locations"| COORD["Narration coordinator"]:::local
    COORD <-->|"Audio and progress"| PLAYER["Web Audio player"]:::local
    PLAYER --> AUDIO(["Audio device"]):::external
    COORD <-->|"Requests and results"| CLIENT["Typed Tauri clients"]:::local
    CLIENT <-->|"Tauri IPC"| HOST["Rust command handlers"]:::native
    HOST <-->|"Device report"| DETECT["Check CPU, RAM<br/>and free space"]:::native
    HOST <-->|"Check or cancel"| CHECK["Verify the selected<br/>voice and runtime"]:::native
    HOST <-->|"Service commands"| RUST["Rust supervisor<br/>One active service"]:::native
    RUST <-->|"Framed stdin and stdout"| SERVICE["Python service<br/>Protocol v1"]:::service
    SERVICE <-->|"Text and PCM audio"| PIPER["Piper on CPU<br/>joe or davefx"]:::service
```

| Process | Responsibility |
| --- | --- |
| WebView2 | Validate the book, prepare text, schedule work and play bounded audio. [Shared schemas](../../packages/shared/schemas/) define the speech data exchanged with Rust. |
| [Rust host](../../apps/desktop/src-tauri/src/main.rs) | Select and read one [local EPUB](decisions/ADR-0093-windows-library-file-access.md), report [device resources](tts-support-matrix-v2.md#piper-on-cpu) and control the executable, environment and model paths. A single-use [ticket](overview.md#profile-and-process-ownership) lets the client cancel an obsolete profile check and await cleanup. |
| [Python service](../development/tts-service-organization.md#runtime-and-maintainer-tooling) | Synthesize one unit at a time. The supervisor exchanges control messages and audio over [standard streams](tts-service-protocol-v1.md). No speech server listens on a network port. |

## Inside the desktop WebView

When you open a book, [App.tsx](overview.md#opening-and-replacing-a-book)
connects the reader to a new narration session. The reader restores the
saved location. During playback, the coordinator supplies the text range
to highlight. The controls display the current state and send user actions
to the coordinator.

```mermaid
flowchart TB
    classDef local fill:#d9f2e6,stroke:#247a52,color:#102a20
    classDef storage fill:#dcecff,stroke:#356aa0,color:#13253a

    APP["App.tsx<br/>Book session"]:::local
    READER["React reader"]:::local
    CONTROLS["Bottom player"]:::local
    VOICE["Shared voice selection"]:::local
    SETTINGS["Settings"]:::local
    COORD["Narration coordinator"]:::local
    CLIENT["Tauri client"]:::local
    PLAYER["Web Audio player"]:::local
    BRIDGE["Progress bridge"]:::local
    SAVE["Position saver"]:::local
    STORE[("Local storage")]:::storage

    APP --> READER
    APP --> CONTROLS
    APP --> SETTINGS
    READER <-->|"Navigation and highlight"| COORD
    CONTROLS <-->|"Actions and status"| COORD
    SETTINGS -->|"Confirmed reset"| COORD
    SETTINGS --> VOICE
    CONTROLS --> VOICE
    VOICE -->|"Stop, check, refresh"| COORD
    READER -->|"Settled visual locator"| PERCENT["Book position"]:::local
    COORD <-->|"Requests and audio"| CLIENT
    COORD <-->|"Audio and progress"| PLAYER
    COORD -->|"Heard events"| BRIDGE
    BRIDGE -->|"Segment boundaries"| SAVE
    READER -->|"Visible passage"| SAVE
    SAVE -->|"Position"| STORE
    READER -->|"Library identity, title and authors"| STORE
    SETTINGS -->|"Appearance and interface language"| STORE
    VOICE -->|"Narration language"| STORE
    COORD -->|"Playback speed"| STORE
```

The [position saver](overview.md#reading-state-persistence-boundary) receives
both the visible location and heard segment boundaries. While narration is
active, the heard position takes precedence. Scrolling to another passage
leaves that checkpoint intact.

## EPUB-to-audio flow

After the reader restores a passage, **Play** checks the Piper voice for
the selected language. An unavailable voice leaves the book open for
reading. Preparation and playback may overlap once speech starts.

```mermaid
flowchart TB
    classDef reader fill:#d9f2e6,stroke:#247a52,color:#102a20
    classDef speech fill:#e8e0f7,stroke:#6f4aa8,color:#241735
    classDef device fill:#dcecff,stroke:#356aa0,color:#13253a

    START(["Play from a passage"]):::reader --> PREP["Prepare text with locations<br/>Reserve buffer space"]:::reader
    PREP --> SYNTH["Piper synthesizes one unit"]:::speech
    SYNTH --> QUEUE["Check the active request<br/>Queue matching audio"]:::reader
    QUEUE -->|"Below 15 s, more text and capacity"| PREP
    QUEUE -->|"Start or recover at 3 s or complete tail"| PLAYER["Web Audio player<br/>Apply speed at unit boundaries"]:::reader
    PLAYER -->|"Report rendered frames"| QUEUE
    PLAYER --> DEVICE(["Audio output"]):::device
    PLAYER -->|"Audible frames"| PROGRESS["Locate the heard segment"]:::reader
    PROGRESS --> FOLLOW["Highlight and follow"]:::reader
    PROGRESS --> SAVE[("Save listening position")]:::device
```

- [Piper](decisions/ADR-0089-automatic-piper-buffering.md) starts or recovers with 3 seconds
  ready or a complete shorter remainder. Warn at 2 seconds or less when
  more audio is needed. When capacity alone
  blocks the target, the listener can choose [Play available audio](decisions/ADR-0057-reader-acquisition-correctness.md#capacity-escape).
- The [scheduler](../../apps/desktop/src/tts/adaptive-buffer-scheduler.ts)
  reserves space in source frames and bytes and counts effective
  listening time for startup and refill. It subtracts the frames already
  played and releases each unit when playback finishes it.
- [Speed changes](decisions/ADR-0040-select-repository-wsola-for-boundary-deferred-playback.md)
  preserve queued source audio. [Semantic pauses](playback-transition-pause-policy-v1.md)
  between ready units contribute zero playable frames.
- [Heard progress](overview.md#reading-state-persistence-boundary) advances
  at matching segment start and completion. Reflow and passive scrolling
  cannot seek, restart or cancel speech.

### Navigation during narration

An explicit move invalidates obsolete work before cancellation. The
[coordinator](overview.md#cancellation-and-recovery) checks the new location
before restarting. See the [reader controls](../product/reader-settings-and-playback-controls.md#navigation-and-recovery)
for recovery after a failed move.

| Action | While playing | While paused |
| --- | --- | --- |
| Scroll or resize | Continue the current passage. | Keep the Resume target. |
| Previous or next passage, or change chapter | Restart at the new passage once ready. | Move the target and wait for Resume. |
| **Return to narration** | Show the confirmed highlight while playback continues. | Show the highlight and keep the paused target. |
| Select a leaf or **Read from view** | Start at the chosen block or the visible passage, respectively. | Start there once ready, without pressing Resume. |
| **Stop** during a move | Cancel the pending restart. The reader may finish moving. | Clear the Resume target and remain silent. |

## Installation

The standalone NSIS installer includes both Piper voices, four [book font families](decisions/ADR-0091-offline-reader-fonts.md)
and a small Microsoft setup program for WebView2. Georgia uses the system
fonts. If the PC already has the WebView2 Runtime, Tauri uses that copy.
Otherwise, setup downloads the runtime from Microsoft.
The separate [local MSIX](decisions/ADR-0094-windows-version-and-test-package.md)
uses a separate Tauri identifier and requires WebView2 to be present
before launch. The diagram below describes NSIS.

```mermaid
flowchart TB
    classDef bundle fill:#d9f2e6,stroke:#247a52,color:#102a20
    classDef host fill:#e8e0f7,stroke:#6f4aa8,color:#241735
    classDef system fill:#dcecff,stroke:#356aa0,color:#13253a

    SETUP["Windows x64 installer<br/>Per-user NSIS package"]:::host
    SETUP --> BOOT["WebView2 bootstrapper"]:::bundle
    SETUP --> APP["VoxLeaf app and book fonts<br/>Guide and notices"]:::bundle
    SETUP --> CORE["Python, Piper, both voices<br/>and source materials"]:::bundle
    BOOT -.->|"Download only if missing"| WEB["WebView2 Runtime<br/>on this PC"]:::system
    APP -->|"Uses"| WEB
    APP --> VERIFY["Verify the Piper manifest,<br/>paths and file hashes"]:::host
    CORE --> VERIFY
    VERIFY -->|"Eligible voice"| CHILD["Start the local Piper service"]:::host
```

The [Windows build](../development/setup.md#build-the-windows-package)
uses [Tauri's `embedBootstrapper` mode](https://v2.tauri.app/distribute/windows-installer/#webview2-installation-options)
in the [release configuration](../../apps/desktop/src-tauri/tauri.release.conf.json).
At playback, the [narration language](../product/reader-settings-and-playback-controls.md#language-and-profile-selection)
selects the bundled voice. See the Windows guide for
[repair](../user/windows-release.md#repair-or-replace-a-version) and
[uninstall options](../user/windows-release.md#uninstall).

## Privacy, persistence, cancellation, and bounds

| Boundary | What must hold |
| --- | --- |
| Device | EPUB bytes, narration text and inference stay local. WebView2 setup may need the network. |
| Storage | Keep validated positions and bounded preferences. The separate [library](decisions/ADR-0092-local-book-library.md) holds book identifiers, titles, authors and optional [Windows file references](decisions/ADR-0093-windows-library-file-access.md). Installed speech assets have a separate lifetime. Keep generated narration in memory and book content out of logs. |
| Process | The supervisor owns startup, cancellation, deadlines and child cleanup. The child retains ordinary user privileges. Process supervision provides no OS sandbox. |
| Profile checks | Before startup, cancel the obsolete [profile check](decisions/ADR-0083-cancellable-profile-checks.md) by its ticket. A stopped service alone cannot confirm release of the installation lock. |
| Work identity | Invalidate obsolete work before cancellation. After dispatch, use the start request or service identity. Reject late audio. Once playback and the service are contained, a new book can open while a cancelled check finishes. |
| Playback | Pause can continue bounded work for the same identity. Resume respects the [queue and timing limits](performance-budget.md#adaptive-buffering-policy). |

## Evidence and decision authority

Use the [MVP](../product/mvp.md#implementation-status) and
[decision index](decisions/README.md#current-decisions) for current behavior.
The [release assessment](../development/release-security-and-distribution.md#current-assessment)
distinguishes local package checks from installed behavior and publication.

| Evidence | Scope |
| --- | --- |
| [TTS experiments](../../benchmarks/tts/README.md#find-an-experiment) and [playback comparison](../../benchmarks/playback/boundary-deferred-v3-result.json) | Historical workloads and measured builds |
| [Component inventory](../../services/tts/release/component-inventory-v1.json) and [Piper evidence](../../services/tts/release/core/core-package-evidence-v1.json) | Dependencies and the recorded core build |
| [Windows installer record v4](../../apps/desktop/src-tauri/release/windows-package-evidence-v4.json) and [Alpha listening checks](../plans/completed/EXP-0024-piper-only-narration.md#local-installation-follow-up) | Installation, repair, uninstall and playback with connectivity available |
| [Packaged book fonts](../plans/completed/EXP-0032-offline-reader-fonts.md#packaged-fonts) | Font rendering in the extracted Windows app, local files and license notices |
| [Earlier Windows builds](../archive/multi-engine-narration.md) | Historical installation and optional delivery evidence |
| [Source provenance](decisions/ADR-0080-standalone-source-provenance.md) | Frozen inputs and limits on historical re-derivation |
