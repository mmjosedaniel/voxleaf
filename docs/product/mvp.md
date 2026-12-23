# Minimum viable product

VoxLeaf lets a reader open a local EPUB, read or listen in English or Spanish,
and return to the same passage. The Windows x64 app processes the book and
generates speech on the device.

- [Try reading and navigation in a browser](../portfolio/try-voxleaf.md#a-short-reader-walkthrough)
  with the bilingual sample.
- [Listen on Windows](../user/windows-release.md#listen-with-piper) with a
  bundled voice. The browser preview has no speech.
- [Review the acceptance criteria](#target-acceptance-criteria) when changing
  the product.

## Implementation status

VoxLeaf is in **Alpha** for Windows x64.

| Area | Available today | Limits |
| --- | --- | --- |
| Reading | Reflowable EPUB 3 with XHTML navigation and a [bounded EPUB 2 profile](../architecture/decisions/ADR-0048-admit-bounded-epub2-and-ncx-compatibility.md) with OPF 2.0 and NCX | No general EPUB conformance, DRM or fixed-layout support |
| Windows narration | Bundled Piper CPU voices, joe for English and davefx for Spanish | [Piper only](../architecture/decisions/ADR-0087-prioritize-piper-for-the-first-stable-release.md) in development and packaged builds |
| Distribution | Unsigned NSIS installer for controlled local evaluation. Updates are manual. | [Microsoft Store delivery](../development/release-security-and-distribution.md#planned-microsoft-store-distribution) is planned. Public distribution requires signing and approval. |

The [release assessment](../development/release-security-and-distribution.md#current-assessment)
describes what has been verified for specific artifacts. The acceptance
criteria below describe required behavior.

The current reader accepts two [EPUB 2 navigation variations](../architecture/decisions/ADR-0048-admit-bounded-epub2-and-ncx-compatibility.md#ncx-compatibility-amendment-exp-0035).
The first contents entry can start at zero, and page statistics can be
empty when there is no page list. Both EPUB versions still require a
usable table of contents. See [opening help](../user/windows-release.md#if-a-book-will-not-open).

## Reading and listening

1. Choose **Open a book**. A new book opens at its first addressable primary
   passage. Selecting the same EPUB bytes again restores saved progress.
2. Read, navigate the table of contents or change appearance. **Settings**
   appears once the publication is ready. Opening a different book replaces
   the current one. Choose **Library** to close the book and return to
   the alphabetical list. Use **Settings → Reading** for text preferences
   or **Focus mode** for a quieter view of the chapter and book position.
   The interface language can change independently of the narration language.
3. In the Windows app, use the bottom player to select a voice. Open
   **Settings → Narration** to check voice availability. Close Settings.
   Press **Play** for the visible
   passage or select the leaf next to a specific paragraph.
4. Follow the highlighted segment or scroll away to inspect another passage.
   **Return to narration** brings the highlight back into view.
   **Read from view** starts at the visible passage.
   **Pause** keeps the listening target for **Resume**. After **Stop**, the
   next **Play** uses the visible passage. The last heard checkpoint remains
   saved until valid new progress replaces it.

See [reader settings and playback controls](reader-settings-and-playback-controls.md)
for interaction and recovery details, the [glossary](glossary.md) for terms
and the [system diagram](../architecture/system-diagram.md) for ownership.

## Target acceptance criteria

### Reading and restoration

- Validate local files before use. Malformed, unsupported or unreadable
  publications produce a recoverable explanation. Supported EPUB 2 and EPUB 3
  books share the same safe content, navigation, locator and narration
  contracts. Each file retains its exact-byte identity.
- Preserve document order, title, author, headings, paragraphs, table of
  contents, supported inline formatting and local raster images. Resolve
  internal links within the book. External links retain only their labels.
  Adjacent table cells and definition entries remain separate paragraphs
  even in minified XHTML. Table layout is outside scope.
- Use the [primary publication start](../architecture/decisions/ADR-0060-primary-publication-start.md)
  for new books. Allow explicit links and valid saved positions in auxiliary
  content. A book without an addressable primary block is unreadable.
- Restore the exact logical passage or the nearest valid location when the
  saved locator no longer resolves. Explain recovery without quoting the book.
  Temporary visual placement, reflow, late images and automatic following
  must preserve a more precise saved checkpoint.
- Keep one continuous reading viewport. Release offscreen image sources,
  retry visible images when capacity returns and show safe placeholders
  on failure. Apply the [checkpoint and image policy](../architecture/decisions/ADR-0071-reader-checkpoint-and-image-lifetime.md)
  throughout long chapters.

### Privacy

- Keep EPUB processing, narration preparation and inference local. Ordinary
  reading and speech require no network access. Never upload the book or
  persist generated audio.
- Save bounded reading state and preferences. The [local library](../architecture/decisions/ADR-0092-local-book-library.md)
  remembers a content identifier, title and authors per book. Anyone
  using the same profile can see the list. The Windows app can keep a
  [protected reference](../architecture/decisions/ADR-0093-windows-library-file-access.md)
  to the selected local EPUB for one-click reopening. The browser asks
  for the file again. Keep plain paths, EPUB bytes, publication prose,
  generated speech and raw device reports out of persistent reader data.
- Keep book text, derived narration text and audio out of logs, diagnostics,
  analytics, snapshots and benchmark reports.
- Make the [English and Spanish policy](../store/privacy/index.html)
  available offline before opening a book, in Library and in Settings.
  Removing a saved entry forgets its reference and keeps the original EPUB,
  preferences and bounded position history. Distinguish local app behavior
  from [platform diagnostics and Store retention](../store/README.md#what-the-windows-reader-does).

### Playback

- Prepare deterministic, bounded segments linked to source locations without
  changing the displayed text. Preserve unannotated numeric tokens adjoining
  Unicode letters. Use the selected language without automatic translation
  or voice switching. Playback can begin before the chapter is fully synthesized.
- [Piper](../architecture/decisions/ADR-0089-automatic-piper-buffering.md) starts at 3 seconds
  of contiguous playable speech or as soon as the complete shorter
  remainder is ready. When capacity alone prevents
  further progress, offer [Play available audio](../architecture/decisions/ADR-0057-reader-acquisition-correctness.md#capacity-escape)
  for contiguous buffered speech.
- Highlight and follow the segment that is actually audible, including across
  chapters. Keep keyboard focus and the publication DOM intact. Save the
  segment start on audible output and its end only on matching completion.
  Flush the latest checkpoint on interruption or closure. Mid-segment
  recovery replays from that segment's start.
- Passive scrolling never seeks, restarts or cancels narration. A playback
  pause may continue bounded generation for the same identity. Stop, explicit
  seeks, chapter changes and replacement of the book, language, voice or
  session invalidate obsolete work before cancellation. No stale audio may
  play or change progress.
- Offer pitch-preserving playback at 1.00×, 0.95×, 0.90×, 0.85×, 0.80× and
  0.75×. Apply the latest selection at the next complete unit. Preserve the
  current unit, model, generation, queued source audio and synthesis rate.
  [Playback speed](reader-settings-and-playback-controls.md#playback-speed)
  defines timing, memory and fallback requirements.

### Performance

- Measure startup time separately from playable audio depth. Report synthesis
  real-time factor, buffer depth, underruns and cancellation latency.
  **Involuntary buffering may total at most five seconds per minute.**
- Request another complete unit below 15 seconds of effective listening
  time. A unit may take the reserve above that mark. Warn at 2 seconds
  or less while playing if more audio is needed. After an underrun,
  resume at 3 seconds or with a complete shorter tail. Voluntary Resume
  can play retained audio immediately.
- Apply [semantic transition pauses](../architecture/decisions/ADR-0021-boundary-aware-audio-transitions.md)
  only between already buffered units. Begin without an extra delay, add
  none after completion and let actual buffering replace a transition.
  Count these intentional pauses separately. A low-audio warning must
  leave playback running.
- Bound text preparation, synthesis, queues and memory. The
  [audio budget](../architecture/adaptive-buffer-authority-v1.md#simultaneous-resource-limits)
  limits retained or reserved 24 kHz mono float32 audio to 43,200,000 source
  frames, 172,800,000 payload bytes, 256 complete units and 256 metadata
  entries. These limits apply together. The 30 minutes of source audio
  represent maximum capacity. Release each played or invalidated unit once.

### Accessibility

- Support keyboard operation of reading, navigation, Settings and playback.
  Provide meaningful accessible names, visible focus and understandable
  status for loading, playback, buffering, errors and recovery.
- Keep the text readable while speech is preparing or unavailable. Provide
  the [focus and layout behavior](reader-settings-and-playback-controls.md#accessibility-and-layout)
  on narrow and wide windows.

### Reliability

- Check device compatibility locally on startup and again before starting
  the selected service. Only one model process may run at a time. Distinguish
  continuing a healthy session from starting a new one. Explain why the voice
  is unavailable and allow a fresh check without interrupting reading.
- A failed load preserves progress. On a recoverable failure, stop obsolete
  work and verify that the service and player have released it before offering
  at most one explicit restart. Use the latest heard checkpoint, or the
  original start location if no audio has played. Scrolling does not change
  the retry location. Retain at most eight content-free recovery entries.
  Terminal failures direct the user to recheck compatibility or restart the app.
- Close or replace a book without leaking images, audio, preparation work
  or service processes. Late callbacks cannot change the next session.
  Cleanup failures must remain visible and block unsafe replacement.

### Distribution and release security

- Include Piper, its two voices and required notices and source materials
  in the Windows core. Exclude Chatterbox, Qwen, development tools, benchmark
  assets, model caches, private files and generated audio. The installed
  app must work independently of a developer environment.
- Verify both voices offline. Preserve older voice data without loading it.
  Verify normal-user installation,
  repair, manual replacement and [uninstall choices](../user/windows-release.md#uninstall)
  without deleting books or unrelated data.
- Inventory exact shipped components, sources, licences and hashes. Fulfil
  Piper and phonemizer source obligations and include voice provenance,
  model cards and applicable CC0 and MIT notices. Disclose advisory coverage
  gaps and time-limited exceptions. Never silently ship known reachable high
  or critical vulnerabilities.
- Apply the [release requirements](../development/release-security-and-distribution.md)
  to the exact artifact. General public distribution requires approval,
  protected signing credentials, verified signatures and published checksums.

## Non-goals for the first version

- Complete audiobook generation or export, cloud sync and online TTS.
- DRM circumvention, fixed layouts, universal ebook support and mobile apps.
- Automatic voice casting, personal voice cloning, automatic engine failover
  and guaranteed real-time playback on constrained hardware.
- Plugins, automatic updates in the standalone Alpha, non-Windows installers, enterprise process
  sandboxing, external penetration certification and formal reproducible-build
  guarantees.
