# Compact system diagram

Follow a local EPUB from the reader to the speakers. The dashed arrow
shows where an optional voice download would enter the app. See the
[full diagram](system-diagram.md) for process boundaries and verification.

```mermaid
flowchart LR
    classDef local fill:#d9f2e6,stroke:#247a52,color:#102a20
    classDef external fill:#dcecff,stroke:#356aa0,color:#13253a
    classDef optional fill:#fff0c7,stroke:#9a6b00,color:#332400

    BOOK["User-selected local EPUB"]:::external
    AUDIO["Speakers or headphones"]:::external
    MODEL_SOURCE["Chatterbox v9 files<br/>public downloads blocked"]:::external

    subgraph DEVICE["User's Windows PC"]
        subgraph APP["VoxLeaf desktop application"]
            EPUB["EPUB engine<br/>validate, extract, locate"]:::local
            READER["Visual reader<br/>reflow, navigation, highlighting"]:::local
            PREP["Narration preparation<br/>normalize and segment"]:::local
            TTS["Local text to speech<br/>bundled Piper or optional Chatterbox"]:::local
            PLAYER["Bounded in-memory audio<br/>buffer, play, synchronize"]:::local
            STATE["Local reading state<br/>stable position and preferences"]:::local
            OPTIONAL["Optional package manager<br/>gate, verify, install, remove"]:::optional
        end
    end

    BOOK -->|"bytes stay on device"| EPUB
    EPUB -->|"safe semantic content"| READER
    EPUB -->|"locator-linked text"| PREP
    PREP -->|"ephemeral prepared segments"| TTS
    TTS -->|"local PCM units"| PLAYER
    PLAYER -->|"audible passage"| READER
    PLAYER -->|"playback"| AUDIO
    READER -->|"save"| STATE
    STATE -->|"restore"| READER
    MODEL_SOURCE -.->|"requires consent and compatibility"| OPTIONAL
    OPTIONAL -->|"verified installed profile"| TTS
```

## Key points

- EPUB content, prepared narration text, and TTS inference stay on the user's
  device.
- VoxLeaf keeps generated audio in bounded memory and discards it after use.
- The reader, audible highlight and saved progress share stable EPUB
  locations that survive changes in layout.
- The Windows package includes Piper. A verified Chatterbox installation
  can run offline on a compatible computer. [New v9 downloads are blocked](../user/windows-release.md#optional-chatterbox-download).
