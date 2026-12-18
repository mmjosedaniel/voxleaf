# Glossary

Use these terms to trace a passage from the EPUB to the speakers. The
[MVP](mvp.md#target-acceptance-criteria) defines product requirements and
the [support matrix](../architecture/tts-support-matrix-v2.md) lists voices
and hardware requirements.

## Reading and position

Suppose you pause in paragraph three and scroll to paragraph six. Your
**visual position** changes, but your **heard checkpoint** stays in
paragraph three. Press **Resume** to continue there. To hear paragraph
six instead, select the leaf beside it. That action starts narration on
its own. See [playback actions](reader-settings-and-playback-controls.md#playback-actions).

- **EPUB spine** orders the documents in a book for reading.
- **Displayed text** is the safe, structured publication text shown in the
  reader. Preparing speech leaves it unchanged.
- **Narratable leaf block** is an addressable heading or paragraph. Lists
  and block quotes contain leaves that are read in source order.
- **Reading locator** identifies a position by book identity, spine item,
  structural anchor and Unicode code-point offset. The
  [locator contract](../../packages/shared/src/contracts/locator.ts) stores
  no quotation, pixel offset or DOM path.
- **Rendered page** is the portion visible at a particular window size and
  typography. Reflow can change it while the logical position stays fixed.
- **Visual position** is the measured passage at the reading line. Scrolling
  during narration changes the view without moving playback.
- **Heard checkpoint** is the last confirmed audible position. It moves to
  the segment start when audio begins and to the end on matching completion.
  An interruption partway through a segment preserves its start for replay.
- **Reading session** ties an open book to its reader and narrator. A
  generation identifies the current narration work within the session.
  **Stale audio** belongs to superseded work and must never play.

## Narration terminology

**Narration preparation** is the [EPUB package's bounded transformation](../architecture/decisions/ADR-0012-bounded-narration-preparation.md)
from publication content to text and locations for speech. It produces no
audio. Both source and normalized narration text are sensitive and temporary.
Keep them out of storage, logs, diagnostics, metrics, snapshots and URLs.

| Term | Meaning |
| --- | --- |
| Narration source text | Text selected from the structured publication independently of the visual DOM. |
| Normalized narration text | The words prepared for speech after deterministic changes to spacing, punctuation and supported expressions. |
| Narration profile | The EPUB package rules for normalization, segmentation and size limits. The selected language determines the Piper voice. |
| Language rules | Neutral rules handle common forms. The [bilingual rules](../architecture/narration-normalization-v2.md) use explicitly selected English or Spanish, without language detection or translation. |
| Source position and span | A position is a locator at a legal offset in one leaf. A span covers source offsets `[start, end)` and preserves the mapping when normalization changes length. |
| Locator range | A pair of locators including the first consumed position and excluding the first position after it. Adjacent segments can share an endpoint without repeating text. |
| Semantic segmentation | Splitting text at boundaries such as headings, scenes, paragraphs, dialogue and sentences, with finer splits when a size limit requires them. |
| Prepared narration segment | Immutable normalized text, its locator range, the boundary reason and size measurements. It has no playback identity yet. |
| Continuation locator | A position from which the next bounded preparation request can continue without retaining previous text. |

## Speech and audio

- **TTS request** asks the local text-to-speech process to synthesize a
  prepared segment with session, generation and segment identifiers.
- **Generation queue** describes pending synthesis work. The desktop holds
  a bounded batch. The service runs one synthesis at a time with no backlog.
- **Audio frame** carries ordered metadata and an audio payload for a
  segment. A **sample frame** measures one instant of the audio signal.
  VoxLeaf uses 24,000 mono sample frames per second of source audio.
- **Audio buffer** holds complete generated units in memory in playback
  order. Played or invalidated units are released. The **maximum audio
  buffer** caps source frames, bytes and unit counts simultaneously.
- **Effective listening duration** is how long the remaining source audio
  lasts at the applicable playback speeds. For example, 12 seconds of source
  audio at 0.75× lasts 16 seconds.
- **Real-time factor** is synthesis time divided by generated source duration.
  Below 1.0, synthesis is faster than normal-speed playback. Changing playback
  speed leaves the factor unchanged.

## Startup and pauses

**Initial audio lead** is the playable duration ready when listening starts.
The [automatic Piper policy](../architecture/decisions/ADR-0089-automatic-piper-buffering.md)
starts or recovers from an underrun with 3 seconds of effective listening
time or a complete shorter remainder. The **rolling reserve** includes the
unplayed portion of the current unit and all contiguous queued audio.
Request another whole unit below 15 seconds. Warn at 2 seconds or less
if playback still needs more audio. Measure elapsed time to first output
separately.

| Event | What happens |
| --- | --- |
| Playback-only pause | The user pauses listening. Bounded generation may continue for the same session and generation. |
| Playback transition pause | A short intentional gap separates buffered units at a semantic boundary. It uses a timer and adds no silent audio. |
| Buffer underrun | Playback needs audio before it is ready. The resulting involuntary wait counts against the buffering allowance and replaces any transition delay. |
| Adaptive boundary wait | A separate proposal to delay playback at low buffer levels. It remains disabled. |
