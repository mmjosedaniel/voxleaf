# Compact system diagram

Follow a local EPUB from the reader to the speakers. See the
[full diagram](system-diagram.md) for process boundaries and verification.

```mermaid
flowchart LR
    classDef local fill:#d9f2e6,stroke:#247a52,color:#102a20
    classDef external fill:#dcecff,stroke:#356aa0,color:#13253a

    BOOK["User-selected local EPUB"]:::external
    AUDIO["Speakers or headphones"]:::external

    subgraph DEVICE["User's Windows PC"]
        subgraph APP["VoxLeaf desktop application"]
            EPUB["EPUB engine<br/>validate, extract, locate"]:::local
            READER["Visual reader<br/>reflow, navigation, highlighting"]:::local
            PREP["Narration preparation<br/>normalize and segment"]:::local
            TTS["Local speech on CPU<br/>Piper · joe or davefx"]:::local
            PLAYER["Bounded in-memory audio<br/>buffer, play, synchronize"]:::local
            STATE["Local reading state<br/>stable position and preferences"]:::local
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
```

## Key points

- EPUB content, prepared narration text, and TTS inference stay on the user's
  device.
- VoxLeaf keeps generated audio in bounded memory and discards it after use.
- The reader, audible highlight and saved progress share stable EPUB
  locations that survive changes in layout.
- The [Windows package](../user/windows-release.md) includes both voices for offline use.
