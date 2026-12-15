# Reader settings and playback controls

Open an EPUB to see **Settings** and the narration bar. You can try the
[visual reader in a browser](../portfolio/try-voxleaf.md#run-the-reader-locally-and-generate-the-sample).
To hear a book, use the [Windows app](../user/windows-release.md#listen-with-piper).

| I want to… | Where to go |
| --- | --- |
| Change the text size, width or theme | [Settings → Reading or Appearance](#settings) |
| Hear a passage in English or Spanish | [Settings → Narration](#language-and-profile-selection) |
| Replay a paragraph | [Leaf beside the paragraph](#reading-position-and-paragraph-actions) |
| Pause, move or resume | [Playback actions](#playback-actions) |
| Change how much audio is ready before Play | [Startup and buffering](#startup-and-buffering) |
| Slow down the voice | [Playback speed](#playback-speed) in the narration bar |
| Check an installed Chatterbox voice | [Optional Chatterbox](#optional-chatterbox) |

The [MVP](mvp.md#target-acceptance-criteria) defines the requirements.
The sections below also describe how to check progress, recovery and
accessibility when changing the reader.

## Reader workspace

Choose **Open a book** to open or replace an EPUB. To close the current
book, exit VoxLeaf. There are no separate Replace or Close buttons.
An unreadable replacement releases the previous book. You can choose
another file. If VoxLeaf cannot finish closing the previous EPUB, it
disables **Open a book**. Restart VoxLeaf before opening another book.
If an import is interrupted, use the retry action when offered.

Once the book is ready, the [application bar](../architecture/decisions/ADR-0041-simplify-empty-and-ready-reader-chrome.md)
shows **Settings**. Book information and narration controls stay above
the scrolling text. **Show table of contents** opens a panel over the
book. Opening it leaves playback alone. Choosing an entry navigates.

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

Press Escape or select **Close Settings** to return to the reader.
Settings opens as a right-hand drawer on wide screens and a full-width sheet
below 800 CSS pixels at the default text size. Keep one reading column on
narrow screens and let playback actions wrap without horizontal scrolling.

- Use a titled dialog with a visible **Close Settings** action. Contain focus,
  include disclosure summaries even when their actions are disabled and
  support Escape. Release containment before returning focus to **Settings**.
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
| Appearance | System, light or dark theme |
| Narration | Language, local voice profile, Chatterbox management, startup mode, Prepared target and reset |
| Device compatibility | Selected profile status, reasons and **Check compatibility again** |
| About | Application name, installed version, local processing, privacy and uninstall information |

Keep the structure, current values and relevant package controls visible
while a choice is being applied. Disable only conflicting actions. Announce
the actual phase, such as stopping narration, checking installed files or
applying a profile. Show a percentage only for measurable byte transfers.

### Language and profile selection

Select **Narration language**, wait for the compatibility check, then choose
a **Local narration profile**. Match the language to the passage. Switching
to another chapter or opening another book keeps your choice. Changing
language or voice can stop narration. Press **Play** when you are ready.

VoxLeaf defaults to English on first use, after reset or if the saved
language cannot be used. Valid language preferences survive upgrades.

| Language | Bundled Piper voice | Optional voice | Development only |
| --- | --- | --- | --- |
| English | joe | Chatterbox | Qwen Aiden |
| Spanish | davefx | Chatterbox | Qwen Serena |

Apply the [current support and device requirements](../architecture/tts-support-matrix-v2.md#current-matrix)
before making a profile selectable. Development profiles need explicit
developer configuration and a visible development label. Keep internal IDs,
paths, arguments, raw device reports, model errors and book text out of status
messages. Raw diagnostics and synthetic image probes are outside product UI.

- Wait for the initial compatibility result before declaring narration
  unavailable. If language or profile changes during a check, apply the
  newest accepted preference to the fresh device facts.
- Reject known invalid or unwritable selections before stopping healthy
  playback. A change of language or profile invalidates old work and verifies
  cleanup before applying the replacement. Keep the change tied to the
  requesting book even if its narrator appears during the change.
- After a language change or reset, finish checking the language and eligible
  saved profile before enabling Play. Show a fixed retry message on rejection.
  A pending profile change has no Cancel action because prior playback and
  preferences cannot be restored atomically.
- Reselecting a healthy loaded Chatterbox voice in the same language may
  continue under the [loaded-session rules](../architecture/decisions/ADR-0065-validated-runtime-and-narration-boundaries.md#host-report-and-device-admission).
  Distinguish this active voice from eligibility for a new start. After Stop,
  a new Play requires fresh checks.
- Explicit compatibility checks and checks after returning to the app
  reconcile the current session. Preserve unchanged eligibility. Stop obsolete
  narration if the choice changes or becomes unavailable. A recheck never
  downloads, activates or starts anything. An automatic check cannot renew
  a recovery attempt.
- If another device check is in progress, keep healthy playback running.
  Use **Check compatibility again** after it finishes. A new start or
  download requires a fresh check. Retry **Download Chatterbox** only
  with the same valid confirmation or review a new one.

### Preferences and reset

**Reset narration settings** stops narration. Wait for Settings to show
the updated choices before trying to play again. If only some settings
can be restored, check the displayed values and the error message.

Save appearance, language, profile ID, startup mode with its Prepared target,
and playback speed in their bounded, versioned stores. Load each preference
before enabling edits. Keep paths, book identity, prose, audio, device reports
and failure details out of preferences.

- Apply appearance changes in memory even if saving fails. Report the failure
  across book changes until a later save succeeds, including when a write
  finishes after replacement.
- Preserve newer and oversized narration preferences. Check size before
  parsing or allocating an unbounded copy, including during reset. Disable
  affected choices independently. A rejected profile edit leaves a valid
  language choice available and vice versa.
- If language or profile storage is unavailable, use **Check compatibility
  again** under **Device compatibility** to reread the affected preference.
  An unavailable language preference leaves profile selection and partial
  reset available. A temporary speed save failure still allows a session
  speed change. A protected speed preference preserves the current and
  pending playback speeds.
- **Reset narration settings** blocks book replacement, Play and conflicting
  startup or speed edits until cleanup, preference writes, compatibility
  checks and narrator refresh settle. Closing Settings leaves this in effect.
- Reset uses the same safe stop as a profile change. After verified cleanup
  it can restore Quick start even if recovery still needs explicit attention.
  Keep successfully reset fields, explain partial failures and show the
  actual values. A successful speed reset clears obsolete fallback feedback.
  Reset never starts playback.

## Narration controls

Use the narration bar for playback, speed and volume. It also shows the
current startup mode, playable duration and playback state. Select **Show
narration details** for passage navigation. The **Local narration** and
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
- **Stop** cancels pending narration checks and any automatic restart.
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
of playable audio or **Prepared playback** for 1, 2, 5 or 10 minutes.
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
- Show loaded and target duration as text, separate from the estimated wait.
  Use whole seconds without rounding up. For example, 61 seconds reads
  **1 minute 1 second**. A growing progress bar could be mistaken for progress
  through the book.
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

## Optional Chatterbox

Download v9 once on a compatible computer. Keep an existing verified
installation to continue using it offline.
To use an installed voice, open **Settings → Narration → Chatterbox quality
voice** and select **Activate Chatterbox** when offered. Press **Play**
separately.

On first opening Settings, wait for the package check to finish. Later
checks keep the last result visible until a new one arrives. If the
installed voice is incompatible, review **Measured profile reasons** under
**Device compatibility** and select **Check compatibility again** after
conditions change. A recheck never activates the voice. You can still
remove the package when removal is supported.

Keep status, installed size, activation and removal accessible independently
of profile selection. The [Windows guide](../user/windows-release.md#optional-chatterbox-download)
covers setup. The [v9 manifest](../../services/tts/release/optional/chatterbox/optional-package-manifest-v9.json)
supplies exact package sizes. Use the current snapshot for the display.

### Consent and installation

1. Explain the potential voice quality benefit, hardware and licence
   requirements, offline use, cancellation and removal. Show transfer,
   installed, peak temporary and minimum free space in bytes with readable
   equivalents. Explain that loading may exceed one minute and temporarily
   consume CPU, GPU and memory. Keep visual reading usable.
2. Check storage on the volume for managed application data, using its
   nearest existing ancestor if necessary. Treat unknown capacity or
   unavailable hardware as ineligible. Explain why and offer a recheck.
   Piper remains available independently.
3. **Review Chatterbox download** opens confirmation on an eligible device.
   Declining leaves the profile and network untouched. Only **Download
   Chatterbox** authorizes this transfer, after a fresh native check. A
   failed check remains visible even when a status poll finishes concurrently.
4. Keep progress visible on reopening Settings. Reselecting the profile
   must preserve the same operation, result and cancellation request.
   Allow cancellation during preflight, transfer and verification without
   duplicate actions. Remove only incomplete files from this attempt.
   Partial downloads cannot resume. Never delete a verified installation.
5. After verification, update the current book's profile status once.
   **Activate Chatterbox** is separate from download and from Play.
   Installation never starts narration or resets terminal recovery.

### Failure and removal

- Offer **Review Chatterbox download again** after a transfer, space or
  acquisition verification failure. Require fresh confirmation. Keep
  [download error export](../user/windows-release.md#exporting-a-download-error)
  independent of retry and cleanup.
- If cancellation races with a committed installation, wait for both results
  and refresh status once. Preserve committed files. Block duplicate Cancel,
  Download, Activate and Remove actions until cleanup settles. A newer action
  takes precedence over a late observation.
- Reject removal during acquisition or its cleanup before stopping narration.
  Once removal starts, block competing configuration and service starts until
  it settles. Keep that protection when Settings closes or another book opens.
  The replacement remains readable and requires explicit Play afterward.
- Stop the owned service and revoke its verified runtime before deleting
  files. A failed stop prevents deletion. **Remove Chatterbox** affects only
  managed package versions, model files, removable caches, staging and
  [promotion backups](../architecture/decisions/ADR-0061-owned-promotion-backup.md).
  Preserve Piper, books, preferences, progress and unrelated files.
- Expose removable leftovers even after restarting. Show an actionable
  failure and allow retry without restarting the app. Keep
  [cleanup of abandoned staging](../architecture/decisions/ADR-0075-optional-staging-reconciliation.md)
  separate from verification of an installed package. Ordinary status polling
  makes no changes.
- During [uninstall](../user/windows-release.md#uninstall), offer optional
  package removal and preference removal independently. Interactive defaults
  remove Chatterbox and keep reader state. Silent uninstall keeps both unless
  explicitly requested. Retained packages require the same product to be
  reinstalled for management.

## Outside the current controls

Native application menus, customizable shortcuts, persisted default volume,
additional fonts and themes, resizable panels, settings import or export,
personal voice enrollment and automatic language or engine switching remain
outside the current scope.
