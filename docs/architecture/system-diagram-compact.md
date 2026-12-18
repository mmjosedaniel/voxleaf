# Compact system diagram

Open a local EPUB to read it. Choose **Play** in the Windows app to
hear the current passage. Reading stays available if speech cannot start.

```mermaid
flowchart TB
    classDef reader fill:#d9f2e6,stroke:#247a52,color:#102a20
    classDef speech fill:#e8e0f7,stroke:#6f4aa8,color:#241735
    classDef device fill:#dcecff,stroke:#356aa0,color:#13253a

    READER["Open a local EPUB<br/>and restore your place"]:::reader
    READER --> READ["Read and navigate"]:::reader
    READER -->|"Play in the bottom bar"| PREP["Prepare short passages<br/>in the selected language"]:::speech
    PREP --> PIPER["Piper on your CPU<br/>English · joe<br/>Spanish · davefx"]:::speech
    PIPER --> PLAYER["Buffer and play audio<br/>in memory"]:::speech
    PLAYER -->|"Less than 15 s left"| PREP
    PLAYER --> OUTPUT(["Speakers or headphones"]):::device
    PLAYER --> FOLLOW["Highlight the passage<br/>you hear"]:::reader
    READ -->|"Visible passage"| SAVE[("Saved position<br/>on this device")]:::device
    PLAYER -->|"Heard passage"| SAVE
```

## Key points

- **Reading.** The [browser preview](../portfolio/try-voxleaf.md#a-short-reader-walkthrough)
  and the Windows app open local books. Reopen the same file in the same
  reader to restore your place, even after changing the text size. The
  chapter and percentage follow the visible passage.
- **Listening.** The [Windows installer](../user/windows-release.md#listen-with-piper)
  includes both voices. Choose the voice separately from the interface
  language. Piper starts with 3 seconds of playable audio or a complete
  shorter ending. It prepares more below 15 seconds and discards played
  audio. All speech generation stays on the PC.
- **Saving your place.** While listening, you can scroll away without
  changing the [saved listening position](../product/reader-settings-and-playback-controls.md#navigation-and-recovery).

See the [process map](system-diagram.md#component-and-trust-boundary-map),
[playback flow](system-diagram.md#epub-to-audio-flow) and
[installer contents](system-diagram.md#installation).
