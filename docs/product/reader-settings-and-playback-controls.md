# Reader settings and playback controls

Open an EPUB to see **Settings**. In the
[browser preview](../portfolio/try-voxleaf.md#run-the-reader-locally-and-generate-the-sample)
you can read and navigate. The narration bar appears in the
[Windows app](../user/windows-release.md#listen-with-piper).

| I want to… | Where to go |
| --- | --- |
| Find a book I have already opened | [Open a book from the library](#library) |
| Change the book font, text size, width or theme | [Settings → Reading or Appearance](#settings) |
| Hear a passage in English or Spanish | [Settings → Narration](#language-and-profile-selection) |
| Replay a paragraph | [Leaf beside the paragraph](#reading-position-and-paragraph-actions) |
| Pause, move or resume | [Playback actions](#playback-actions) |
| Understand startup and low audio warnings | [Startup and buffering](#startup-and-buffering) |
| Slow down the voice | [Playback speed](#playback-speed) in the narration bar |

The [MVP](mvp.md#target-acceptance-criteria) defines the requirements.
The sections below also describe how to check progress, recovery and
accessibility when changing the reader.

## Reader workspace

Choose **Interface language** on the welcome screen to use English or
Spanish before opening a book. Settings shows the same saved choice.

Choose **Open a book** to open or replace an EPUB. Choose **Library** in
the reader to close the current book and return to the list.
An unreadable replacement releases the previous book. You can choose
another file. If VoxLeaf cannot finish closing the previous EPUB, it
disables **Open a book**. Restart VoxLeaf before opening another book.
If an import is interrupted, use the retry action when offered.

Once the book is ready, the [application bar](../architecture/decisions/ADR-0041-simplify-empty-and-ready-reader-chrome.md)
shows the title, author, **Contents**, **Library**, a folder for **Open a book**,
**Focus mode** and **Settings**. The bottom player reserves its own space.
**Contents** opens a panel over the book. Choosing an entry navigates.
On large displays the chapter arrows sit beside the reading column.
On narrow screens they move into the chapter bar. When **Return to narration**
appears there, the position shortens to a format like **6/35 · 42%**.
The chapter stays visible while VoxLeaf checks the percentage. Screen readers
keep the full description, including in focus mode.
Use the **Settings** gear to change the [book font](#book-font), text size,
spacing, width or theme.

**Focus mode** keeps the chapter, book position, contents, playback,
warnings and recovery available. Use **Exit focus mode** or Escape to restore
the full controls. Escape dismisses a reset confirmation, Settings or
Contents before leaving focus mode.

When checking book replacement, verify that the previous narrator and
service finish shutting down. Old diagnostics, saves, compatibility results
and profile changes must stay with the session that requested them.
Keep the file picker mounted to preserve keyboard focus, hide the native
filename placeholder and show local processing and opening status even
when the reader is empty.

### Library

After you open a readable EPUB, VoxLeaf remembers its title and authors
in the current profile. Next time you start VoxLeaf, the library shows
these books in alphabetical order. Use the page arrows when there are
more than eight books. A new profile starts with the original welcome
screen. Open books from earlier versions once to add them.

Choose **Library** (**Biblioteca**) to stop narration and return to the
list. In focus mode, first exit focus mode. On Windows, click a linked
book or press Enter to open it at your last saved place. If the row
says **Locate EPUB**, choose the original file once to link it. The
browser preview asks for the file each time.

If the book cannot open, choose **Locate file** (**Localizar archivo**)
and select the same EPUB in its new location. VoxLeaf checks the contents
before updating the link. Moving or renaming a book keeps one entry.
If the file is missing or inaccessible, cancel to keep the entry and
try again later. VoxLeaf does not scan your disk or assume deletion.

If you choose a different EPUB, or the file at the saved location has
changed, compare the titles and authors in the dialog. **Try again**
(**Buscar de nuevo**) lets you select another file. **Open as another
book** opens the displayed edition with its own progress and reuses
its entry if you already opened it. **Cancel** returns to the library.
All three choices keep the original book and its saved place.

**Remove from library** asks for confirmation and keeps your file and
saved position. Entries can remain after their saved positions expire.
If the library reaches 4,096 entries, remove a title and reopen the new
book to add it. If the library is unavailable, you can still read a book
and use the list during the session. If a removal applies only to the
current session, VoxLeaf tells you the book could reappear after restart.
After a storage problem, reopen a temporary book to save it. VoxLeaf
checks the list again after a successful save or removal. The storage
warning can remain while other books are still temporary.

Anyone using this profile can see the list. On Windows the
[local catalog](../architecture/decisions/ADR-0092-local-book-library.md)
also remembers each selected file's location, protected for your Windows
user. Removing a saved entry forgets its location. VoxLeaf keeps no EPUB
copies. The browser preview has a separate library without locations.
See [Windows uninstall options](../user/windows-release.md#uninstall)
to remove the Windows list and links along with your reader settings.

### Reading position and paragraph actions

**Scrolling lets you look around while the voice keeps reading.** The
[visible passage and last heard position](glossary.md#reading-and-position)
can differ. Scrolling during narration leaves the highlight on the spoken
passage and keeps your listening progress intact.

Choose **Return to narration** when the confirmed highlight has
scrolled out of view. This moves the view and keeps the current audio,
selection, pause state and listening checkpoint. The percentage follows
the settled visual position. It counts Unicode code points before that
location across indexed reading blocks, rounded down. A reading line on
the last page can still precede the final character. See the
[position definition](../architecture/decisions/ADR-0088-reader-and-narration-controls.md#book-position).

With narration available, choose **Read from view** in the player to listen
from the passage in view after scrolling. To start at the beginning of a
specific paragraph or heading, select its margin leaf. Selecting the current
leaf restarts its block. Both actions work while paused. Clicking or selecting
text leaves playback unchanged.

- **Pointer and touch.** Closely spaced lines share a leaf. Point to the
  paragraph or tap its text to choose it, then activate the leaf. You can
  still scroll, follow links and copy text. In focus mode only the selected
  or active leaf remains.
- **Keyboard.** Tab enters the leaves once. Up and Down move the selection.
  Enter or Space starts the chosen passage. Tab moves on to the next control.
- **Help.** Hover briefly or focus a leaf to see **Start narration here**.
  At a saved position the outlined leaf offers **Restart heading** or
  **Restart paragraph**. A dashed ring indicates preparation and a filled
  leaf marks the current spoken block. Press Escape to dismiss the help.
  Only the confirmed range gets the [synchronized highlight](../architecture/decisions/ADR-0017-segment-level-reader-narration-synchronization.md).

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
  include **Privacy policy** and **About** in keyboard navigation and support Escape. Return focus
  to the **Settings** gear.
  A delayed chapter change cannot pull focus out of the dialog.
- Avoid nested focus traps. **Back to table of contents** focuses the panel
  even when it is already open. Closing the panel or selecting a destination
  returns focus to the trigger while navigation is pending. Successful
  navigation then focuses its destination. Pointer opening moves focus into
  Contents without outlining the panel. Keyboard focus stays visible even
  with forced colors. When a player action disappears, keep keyboard focus
  on an available control unless the reader has already moved elsewhere.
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
| Reading | Font, text size, line spacing and content width |
| Appearance | Interface language and the System, Light or Dark theme |
| Narration | Voice, reset and help with voice problems |
| Privacy policy | Expand the offline policy in the current interface language |
| About | Expand for the application version, local processing, privacy and Windows uninstall information |

Before opening a book or from Library, **Privacy policy** (**Política de
privacidad**) opens the [same text](../store/privacy/index.html) in a
dialog. Tab to the reading area to scroll it with the keyboard. Close or
Escape returns focus to the policy button. In Settings, expand it inline
so the existing dialog keeps control of keyboard focus.

In the [browser preview](../portfolio/try-voxleaf.md#browser-preview),
a brief note below the book explains where to listen. The preview leaves
narration preferences untouched. Reading, appearance and interface language
remain available. About explains that the book stays on the device.

Keep current values visible during a change. Disable conflicting actions
and announce progress during Stop and compatibility checks.

### Book font

Open **Settings → Reading → Font** (**Ajustes → Lectura → Fuente**).
Georgia is the default and uses the fonts on your device. VoxLeaf includes
**Literata**, **EB Garamond**, **Source Sans 3** and **Atkinson Hyperlegible Next**
for offline reading. Changing the font preserves your place and keeps
narration playing or paused. Controls and code samples keep their own fonts.
Book headings scale with **Text size**. Even the smallest heading is at
least as large as the body text.

If a font fails to load or takes too long, the book uses Georgia or a
system fallback. A note under **Font** explains why. Your choice stays
selected. You can keep reading or choose another font.

The [font preference](../architecture/decisions/ADR-0091-offline-reader-fonts.md)
applies to all books opened in the same app profile and origin. A browser
preview and Windows can remember different choices. Older settings retain
their size, spacing, width and theme with Georgia. The next appearance change
saves the new format. Resetting narration leaves these choices in place.

### Reading width

Under **Settings → Reading → Content width**, **Standard** and **Wide** give the text more
room as the window grows beyond 1024 CSS pixels at the default font size.
Both have a maximum line width. Choose **Narrow** to keep a shorter column
even when the window is maximized.

### Language and profile selection

Choose **Interface language** in Appearance to translate the controls.
VoxLeaf saves it locally and defaults to English if the value is missing
or unreadable. Resetting narration leaves this choice intact.

Choose **English · Joe** or **Spanish · Davefx** under **Narration**.
The bottom player uses the same choice and shows the language.
English is the first-use default. The language stays selected across chapters.
The reader never detects or translates the passage language.

Opening Settings runs no additional checks. You may see **Checking voice…**
while a selection settles. Once the device and voice checks pass, the radio
button shows your choice and the idle player says **Ready**.

If a check fails, follow the guidance below the voices. **Retry** appears
when another check can help, for example after freeing memory or restoring
missing files. A compatible PC can still lack a voice. Choose the other
voice or see [voice setup](../development/troubleshooting.md#narration-controls-are-unavailable).
After a successful keyboard retry, focus returns to the selected voice
unless you have already moved to another control.

A language change invalidates previous work and waits for safe cleanup.
A late check cannot overwrite the new choice. Earlier voice IDs are ignored.
After checking CPU, memory and storage, check runtime availability once
for an eligible voice on each completed language change or full reset.
Each new **Play** checks the voice again and the native service verifies
the package at launch. A healthy loaded voice may continue
during an inconclusive recheck. Starting a new session needs a successful
check and an explicit playback action.

### Preferences and reset

Select **Reset narration settings** at the end of Narration to review
the change. **Cancel**, Escape or closing the panel before confirmation
leaves playback and preferences intact. **Confirm reset** stops playback
and restores English narration and 1× speed. Appearance,
interface language and reading positions stay intact. Wait for Settings
to show the updated values. If a step fails, the message remains available
when you reopen the panel. Review the actual values before retrying.

Save appearance, narration language and playback speed in their bounded,
versioned stores. [Automatic startup](../architecture/decisions/ADR-0089-automatic-piper-buffering.md)
leaves any legacy startup preference unread and untouched. Load each active
preference before enabling edits. Keep paths, book identity, prose, audio,
device reports and failure details out of preferences.

- Apply appearance changes in memory even if saving fails. Report the failure
  across book changes until a later save succeeds, including when a write
  finishes after replacement.
- Preserve newer and oversized narration preferences. Check size before
  parsing or allocating an unbounded copy, including during reset. Disable
  affected choices independently. If reading the saved language fails
  temporarily, **Retry** checks it again even on an incompatible device.
  A temporary speed save failure still allows a session
  speed change. A protected speed preference preserves the current and
  pending playback speeds.
- A confirmed reset blocks book replacement, Play and conflicting
  language or speed edits until cleanup, preference writes, compatibility
  checks and narrator refresh settle. Closing Settings leaves this in effect.
- Reset uses the same safe stop as a language change.
  Keep successfully reset fields, explain partial failures and show the
  actual values. If only part of the reset succeeds, refresh a restored
  language without granting another recovery attempt. A successful speed
  reset clears obsolete fallback feedback.
  Reset never starts playback.

## Narration controls

Use the narration bar for the voice language, playback, speed and volume.
It announces state changes and keeps warnings, failures and recovery actions
in reach. The buttons beside Pause or Resume move between prepared passages.
When browsing, choose whether to return to the voice or start at the passage
you see. The [reader interface decision](../architecture/decisions/ADR-0090-simplified-reader-interface.md)
explains which controls stay available in focus mode.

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
| **Read from view** | Starts at the settled visible passage, replacing the playing or paused target. For a particular paragraph or heading, select the leaf beside it. |
| **Return to narration** | Brings the confirmed highlight back into view. Playback continues or stays paused. |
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
  Use **Retry** when offered after a failed check. Keep an admitted
  loaded voice and its passage control in place during an inconclusive
  recheck. A new start still requires successful verification.
- Disable restart during an unresolved or failed compatibility check or
  unavailable placement without consuming the [recovery attempt](mvp.md#reliability).
  If a voice problem blocks restart, **Retry** in Settings can check the
  voice again. Only **Restart local narration** uses the attempt.
  Cancelling an explicit recovery start never grants another attempt.

### Startup and buffering

Press **Play**. Piper starts as soon as it has 3 seconds of playable audio
or the complete shorter ending. The wait depends on the device, voice,
passage and whether the model is already loaded.

Keep the bar present from Play through actual output. Show the most specific
known phase, including package verification, service and model startup,
text preparation, audio generation and buffering. Combine phases when they
cannot be distinguished. Avoid fixed startup times and simulated progress.

Retain startup feedback until output is confirmed, even if the player has
already scheduled audio. A valid first-render measurement can be zero
milliseconds. Confirmation arriving after Pause may establish the first
audible segment without advancing the paused clock or restarting playback.
Switch **Cancel start** to **Stop** on confirmed playback.

- Below 15 seconds of [effective listening time](glossary.md#speech-and-audio),
  request the next complete unit. At 1×, if 20 seconds are ready, the
  next request is due just after 5 seconds of listening.
- Warn at 2 seconds or less when more audio is needed and keep playing.
  If the reserve runs out, resume at 3 seconds or a complete shorter ending.
  Voluntary Pause allows bounded preparation. Resume can use retained audio
  immediately.
- Show the playback state and any action needed. Keep reserve measurements
  internal. Measure [time to first confirmed output](../architecture/performance-budget.md#startup-latency)
  separately from the amount of playable audio at startup. The book
  percentage tracks the visual position.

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
custom font imports, system font browsing, additional themes, resizable
panels, settings import or export,
personal voice enrollment and automatic language or engine switching remain
outside the current scope.
