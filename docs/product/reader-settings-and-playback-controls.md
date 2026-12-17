# Reader settings and playback controls

Open an EPUB to see **Settings**. In the
[browser preview](../portfolio/try-voxleaf.md#run-the-reader-locally-and-generate-the-sample)
you can read and navigate. The narration bar appears in the
[Windows app](../user/windows-release.md#listen-with-piper).

| I want to… | Where to go |
| --- | --- |
| Change the text size, width or theme | [Settings → Reading or Appearance](#settings) |
| Hear a passage in English or Spanish | [Settings → Narration](#language-and-profile-selection) |
| Replay a paragraph | [Leaf beside the paragraph](#reading-position-and-paragraph-actions) |
| Pause, move or resume | [Playback actions](#playback-actions) |
| Change how much audio is ready before Play | [Startup and buffering](#startup-and-buffering) |
| Slow down the voice | [Playback speed](#playback-speed) in the narration bar |

The [MVP](mvp.md#target-acceptance-criteria) defines the requirements.
The sections below also describe how to check progress, recovery and
accessibility when changing the reader.

## Reader workspace

Choose **Interface language** on the welcome screen to use English or
Spanish before opening a book. Settings shows the same saved choice.

Choose **Open a book** to open or replace an EPUB. To close the current
book, exit VoxLeaf. There are no separate Replace or Close buttons.
An unreadable replacement releases the previous book. You can choose
another file. If VoxLeaf cannot finish closing the previous EPUB, it
disables **Open a book**. Restart VoxLeaf before opening another book.
If an import is interrupted, use the retry action when offered.

Once the book is ready, the [application bar](../architecture/decisions/ADR-0041-simplify-empty-and-ready-reader-chrome.md)
shows the title, author, **Contents**, a folder for **Open a book**, **Aa**,
**Focus mode** and **Settings**. The bottom player reserves its own space.
**Contents** opens a panel over the book. Choosing an entry navigates.
On large displays the chapter arrows sit beside the reading column.
On narrow screens they move into the chapter bar.
**Aa** opens the same Settings dialog with focus on text size.

**Focus mode** keeps the chapter, book position, contents, playback,
warnings and recovery available. Use **Exit focus mode** or Escape to restore
the full controls. Escape dismisses Settings, contents and narration details
in that order before leaving focus mode.

When checking book replacement, verify that the previous narrator and
service finish shutting down. Old diagnostics, saves, compatibility results
and profile changes must stay with the session that requested them.
Keep the file picker mounted to preserve keyboard focus, hide the native
filename placeholder and show local processing and opening status even
when the reader is empty.

### Reading position and paragraph actions

**Scrolling lets you look around while the voice keeps reading.** The
[visible passage and last heard position](glossary.md#reading-and-position)
can differ. Scrolling during narration leaves the highlight on the spoken
passage and keeps your listening progress intact.

Choose **Return to spoken passage** when the confirmed highlight has
scrolled out of view. This moves the view and keeps the current audio,
selection, pause state and listening checkpoint. The percentage follows
the settled visual position. It counts Unicode code points before that
location across indexed reading blocks, rounded down. A reading line on
the last page can still precede the final character. See the
[position definition](../architecture/decisions/ADR-0088-reader-and-narration-controls.md#book-position).

Hover over the leaf or focus it with the keyboard to see its action.
Select the leaf beside a paragraph or heading to start narration from its
beginning. This works even while paused. Once VoxLeaf reaches the target,
playback starts without pressing **Resume**. Clicking ordinary text leaves
narration unchanged.

- With the keyboard or touch, use the control beside the block at the
  reading line. With a pointer, hover over another paragraph to preview
  it, then move to the leaf. Leaving the reader restores the default target.
- Keep one accessible control clear of the text. Its name identifies the
  action and whether the target is being prepared, audible or saved. Show a
  preview for other targets. Only the confirmed audible segment receives
  the [synchronized highlight](../architecture/decisions/ADR-0017-segment-level-reader-narration-synchronization.md).

### Placement and restoration

- Wait for a measured reading position before enabling Play. If an interior
  offset cannot be placed, use the block actually displayed for initial Play,
  including when the narrator becomes available later. Avoid scrolling an
  already aligned block twice. Preserve the more precise saved position.
- On first open, the initial passage becomes eligible for saving after display.
  An unavailable chapter preserves previous progress and blocks Play until
  readable placement returns. Restoring availability never starts narration.
- When a section uses automatic text direction, wait for the requested block
  to appear. Later blocks can still be loading. If preparation fails, finish
  the pending move or restoration and let the reader choose another chapter.
- A failed position write shows a notice for this opening of the book.
  Reading and narration remain available. The notice clears on the next
  successful position write, independently of appearance and recovery notices.
- Real manual scrolling takes precedence over pending passive resize
  alignment. A gesture alone cannot establish a location. Explicit restoration
  and appearance changes still wait for placement to settle.
- Preserve the [saved checkpoint](../architecture/decisions/ADR-0071-reader-checkpoint-and-image-lifetime.md#saved-checkpoints)
  through reflow, late image loads and delayed scroll events from automatic
  following, including after Stop. Deliberate navigation or measured manual
  movement can establish new visual progress once narration releases it.
- After natural completion the final highlight may remain visible. It no
  longer moves the viewport. Manual reading and typography changes keep the
  reader's current place until another narration action.

## Accessibility and layout

Press Escape or select **Close Settings** to return to the reader. When a
reset confirmation is open, the first Escape cancels it and returns focus
to **Reset narration settings**.
Settings opens as a right-hand drawer on wide screens and a full-width sheet
below 800 CSS pixels at the default text size. Keep one reading column on
narrow screens and let playback actions wrap without horizontal scrolling.

- Use a titled dialog with a visible **Close Settings** action. Contain focus,
  include disclosure summaries even when their actions are disabled and
  support Escape. Return focus to the button that opened it, **Settings** or **Aa**.
  A delayed chapter change cannot pull focus out of the dialog.
- Avoid nested focus traps. **Back to table of contents** focuses the panel
  even when it is already open. Closing the panel or selecting a destination
  returns focus to the trigger while navigation is pending. Successful
  navigation then focuses its destination.
- Moving keyboard focus into the reading viewport, including through Skip,
  closes the contents overlay. Preparing text direction preserves article
  focus. Automatic following and highlighting preserve keyboard focus and
  selection.
- Match reading order to visual order. Provide visible focus, primary pointer
  targets of at least 44 × 44 CSS pixels, non-color state cues, forced colors
  and reduced motion support. Announce meaningful changes politely without
  reading out every buffer update.

## Settings

Open **Settings** after the book loads. You can close the panel while a
voice loads or a check runs. Closing it leaves that work running and keeps
conflicting controls disabled. Opening and closing the panel does not
change playback, preferences or reading position.

| Section | Controls and information |
| --- | --- |
| Reading | Text size, line spacing and content width |
| Appearance | Interface language and the System, Light or Dark theme |
| Narration | Voice and status, startup mode, Prepared duration, expandable **Narration diagnostics** and reset |
| About | Expand for the application version, local processing, privacy and Windows uninstall information |

In the [browser preview](../portfolio/try-voxleaf.md#browser-preview),
a brief note below the book explains where to listen. The preview leaves
narration preferences untouched. Reading, appearance and interface language
remain available. About explains that the book stays on the device.

Under **Aa → Content width**, **Standard** and **Wide** give the text more
room as the window grows beyond 1024 CSS pixels at the default font size.
Both have a maximum line width. Choose **Narrow** to keep a shorter column
even when the window is maximized.

Keep current values visible during a change. Disable conflicting actions
and announce progress during Stop and compatibility checks.

### Language and profile selection

Choose **Interface language** in Appearance to translate the controls.
VoxLeaf saves it locally and defaults to English if the value is missing
or unreadable. Resetting narration leaves this choice intact.

Choose **English · Joe** or **Spanish · Davefx** under **Narration**.
The bottom player uses the same choice and shows the language.
English is the first-use default. The language stays selected across chapters.
The reader never detects or translates the passage language.

Settings shows **Voice available** when both the device check and native
configuration match the selected voice. The idle player says **Ready**.
**Checking voice…** can appear while a new selection settles. If the voice
is missing, choose the other voice or retry in **Narration diagnostics**.
See [voice setup](../development/troubleshooting.md#narration-controls-are-unavailable)
if it stays unavailable.
If a check fails, expand **Narration diagnostics** and select **Check
compatibility again**. The list compares each voice's device requirements.
A compatible device can still lack the voice files. Opening Settings or
expanding a section runs no additional checks.

A language change invalidates previous work and waits for safe cleanup.
A late check cannot overwrite the new choice. Earlier voice IDs are ignored.
After checking CPU, memory and storage, check runtime availability once
for an eligible voice on each completed language change or full reset.
**Check compatibility again** requests its own check. A new **Play** checks
the voice again and the native service verifies the package at launch.
If the voice is unavailable, continue reading and use **Check compatibility
again** after correcting the cause. A healthy loaded voice may continue
during an inconclusive recheck. Starting a new session needs a successful
check and an explicit playback action.

### Preferences and reset

Select **Reset narration settings** at the end of Narration to review
the change. **Cancel**, Escape or closing the panel before confirmation
leaves playback and preferences intact. **Confirm reset** stops playback
and restores English narration, Quick start and 1× speed. Appearance,
interface language and reading positions stay intact. Wait for Settings
to show the updated values. If a step fails, the message remains available
when you reopen the panel. Review the actual values before retrying.

Save appearance, language, startup mode with its Prepared target,
and playback speed in their bounded, versioned stores. Load each preference
before enabling edits. Keep paths, book identity, prose, audio, device reports
and failure details out of preferences.

- Apply appearance changes in memory even if saving fails. Report the failure
  across book changes until a later save succeeds, including when a write
  finishes after replacement.
- Preserve newer and oversized narration preferences. Check size before
  parsing or allocating an unbounded copy, including during reset. Disable
  affected choices independently. Retry reading the language preference with
  **Check compatibility again**. A temporary speed save failure still allows a session
  speed change. A protected speed preference preserves the current and
  pending playback speeds.
- A confirmed reset blocks book replacement, Play and conflicting
  startup or speed edits until cleanup, preference writes, compatibility
  checks and narrator refresh settle. Closing Settings leaves this in effect.
- Reset uses the same safe stop as a language change. After verified cleanup
  it can restore Quick start even if recovery still needs explicit attention.
  Keep successfully reset fields, explain partial failures and show the
  actual values. If only part of the reset succeeds, refresh a restored
  language without granting another recovery attempt. A successful speed
  reset clears obsolete fallback feedback.
  Reset never starts playback.

## Narration controls

Use the narration bar for playback, speed and volume. Before Play it
shows the startup mode. During narration it shows the playback state and
ready audio. Use the buttons beside Pause or Resume for adjacent prepared
passages. Select the ellipsis (**Show narration details**) for the startup
mode, preparation details and **Start narration at visible passage**.
On small screens, Tab into the panel to scroll it. Select the X or press
Escape to close it and return to the toggle. The **Local narration** and
**Narration details** regions have distinct names for landmark navigation.
Closing the details must keep warnings, errors and recovery actions
visible without moving the main controls unexpectedly.

### Playback actions

| Action | What happens |
| --- | --- |
| **Play** | Starts where the visible passage has settled. If the voice is unavailable, check the reason shown. |
| **Pause** | Keeps your place while you look elsewhere. Audio preparation can continue within the buffer limits for the same session. |
| **Resume** | Continues where you paused, or at the passage reached with the previous, next or chapter controls. Scrolling and resizing leave that target unchanged. |
| **Cancel start** | Cancels preparation before audio output begins, including during recovery or startup at a slower speed. |
| **Stop** | Keeps your last heard position and clears the Resume target. A pending passage change cannot restart speech. The next **Play** starts at the visible passage. |
| **Play available audio** | Starts with the audio already prepared when the buffer is full and the target cannot be reached. |
| **Restart local narration** | When offered after a recoverable failure, retries once from the last heard checkpoint. If audio never started, it uses the original starting point even if you scrolled away. |
| **Start narration at visible passage** | Starts at the visible passage, even while paused. To start at a specific paragraph, select the leaf beside it. |
| **Previous narration passage** and **Next narration passage** | Move one passage within the prepared sequence. An unavailable neighbor does not necessarily mean the book has ended. |

Set **Volume** to 0% to silence playback. The level stays the same for
the open book across navigation, Stop, Play, changes to settings and
player replacement. Apply it before replacement playback begins. Each
newly opened book starts at 100%.

### Navigation and recovery

- Explicit moves invalidate obsolete work before replacement. Follow the
  [passage continuity rules](../architecture/decisions/ADR-0073-passage-continuity-and-placement-outcomes.md).
  An exact target already visible despite scroll limits succeeds. Approximate
  or failed relative placement stops the move and explains the failure without
  autoplay or checkpoint replacement. A measured fallback allows a later Play.
- While paused, **Previous narration passage**, **Next narration passage**
  and chapter navigation move the target without starting playback. Wait
  for **Resume** before preparing new audio. Keep Resume disabled during
  cleanup or placement. A pending availability check preserves the pause.
- If chapter navigation cannot restart under the current compatibility rules,
  release playback intent so manual reading can save progress. Preserve any
  cleanup failure. A later check must not start playback.
- **Stop** stays available while a passage or chapter change is waiting to
  restart narration. It cancels pending narration checks and any automatic restart.
  If the reader has already started moving, it can finish displaying the
  passage without playing it. Wait for the view to settle, then press
  **Play** to listen there.
- Work already sent to the service still needs [verified cleanup](../architecture/overview.md#cancellation-and-recovery).
  A preparation error stays visible after successful cleanup until Stop,
  reset or a new explicit action. Cleanup failures take priority.
- If a local profile check is still retiring after five seconds, show a
  notice until that check finishes. Once playback and the service are
  contained, a different book can open while the notice is visible. A
  check of the same installation may wait for the old read to return.
  Use **Check compatibility again** after a failed check. Keep an admitted
  loaded voice and its passage control in place during an inconclusive
  recheck. A new start still requires successful verification.
- Disable restart during an unresolved or failed compatibility check or
  unavailable placement without consuming the [recovery attempt](mvp.md#reliability).
  Cancelling an explicit recovery start never grants another attempt.

### Startup and buffering

In **Settings → Narration**, choose **Quick start** for about 15 seconds
of playable audio or **Prepared playback** to reveal a choice of 1, 2, 5
or 10 minutes.
These durations measure audio ready to play. The time you spend waiting
depends on the voice, device and whether the model is already loaded.

Keep the bar present from Play through actual output. Show the most specific
known phase, including package verification, service and model startup,
text preparation, audio generation and buffering. Combine phases when they
cannot be distinguished. Avoid fixed startup times and simulated progress.

Retain startup feedback until output is confirmed, even if the player has
already scheduled audio. A valid first-render measurement can be zero
milliseconds. Confirmation arriving after Pause may establish the first
audible segment without advancing the paused clock or restarting playback.
Switch **Cancel start** to **Stop** on confirmed playback.

- Use the [startup targets](mvp.md#playback). A complete shorter remainder
  can start in either mode. Estimate the wait using the current
  [refill target](mvp.md#performance) even after a longer Prepared start.
- Show playable audio in whole seconds rounded down. For example, 61 seconds
  appears as **1 min 1 s** in the player. The goal is how much audio to have
  ready ahead of the voice. A completed passage can take it over the goal.
  During startup or buffering, show the amount needed to start or resume.
  When the whole remainder is ready, say so instead of asking the reader
  to wait for a longer target. These durations are separate from the wait
  estimate and the percentage of the book in view.
- Changing startup mode during Stop waits for cleanup before saving. On
  failure retain the previous mode. After natural completion allow a change
  without an extra Stop, release the previous player and scheduler and
  preserve the final checkpoint. The new selection never triggers Play.

## Playback speed

Choose **Playback speed** in the narration bar. The [six speeds](mvp.md#playback)
are 1.00×, 0.95×, 0.90×, 0.85×, 0.80× and 0.75×. The current audio segment
finishes at its original speed. The latest selection applies to the next
segment, even if it is already in the queue.

**Implementation checks**

- Use the [pitch-preserving WSOLA backend](../architecture/decisions/ADR-0040-select-repository-wsola-for-boundary-deferred-playback.md)
  after synthesis on the 24 kHz source clock. A speed change preserves
  prepared text, the speech process, generation identity and queued source
  audio. Maintain one bounded source queue and at most one time stretcher.
- Apply the [speed requirements](../architecture/reader-settings-playback-authority-v3.md)
  for licensing, listening quality, CPU, memory and timing. The backend must
  be fee-free and permissively distributable. Under local inference, first
  activation is limited to 1,000 ms p95, subsequent handoffs to 250 ms p95
  and additional process memory to 200 MiB.
- At 1.00× bypass time stretching and release its resources once the last
  slowed unit settles. An ordinary unit ending can reuse a healthy processor.
  Dispose of retired processors. If preparing a future rate fails, keep
  healthy current audio and report the fallback to normal speed. Active
  playback faults follow the explicit recovery path.
- Source frames govern memory and audible progress. For startup, refill and
  low-buffer decisions, sum remaining audio at the active and future speeds
  before rounding down once. Label a mixed-rate total as available listening
  time without assigning the whole buffer a single speed.
- Keep [transition pauses](../architecture/decisions/ADR-0021-boundary-aware-audio-transitions.md)
  independent of speed. Hard splits stay gapless. A terminal ellipsis,
  including one followed by `›`, retains its override. Silent scene ornaments
  can separate buffered units without producing spoken text or extra startup
  or ending delays.
- During ordinary Stop cleanup, allow speed selection for the next run without
  changing the retired player. After paused navigation, update the selector
  and zero-audio label together. Keep an applied rate if saving fails, report
  the failure and clear it on a later successful save.

## Outside the current controls

Native application menus, customizable shortcuts, persisted default volume,
additional fonts and themes, resizable panels, settings import or export,
personal voice enrollment and automatic language or engine switching remain
outside the current scope.
