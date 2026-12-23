# VoxLeaf for Windows

VoxLeaf reads local EPUB books aloud on 64-bit Windows. **Both
Piper voices are included.** Once installed, VoxLeaf reads the book
and generates speech on your PC. You can use it offline without a
separate graphics card.

[Verify the installer](#verify-a-release-artifact) · [Install](#install) ·
[Listen with Piper](#listen-with-piper) ·
[Book will not open](#if-a-book-will-not-open) · [Fix a problem](#troubleshooting) ·
[Repair](#repair-or-replace-a-version) ·
[Uninstall](#uninstall)

VoxLeaf is in Alpha. The standalone installer (NSIS) is for controlled
local evaluation. The separate [MSIX test package](#msix-test-package)
is restricted to disposable Windows profiles. There is no trusted public
installer or automatic updater. The setup, repair and uninstall instructions
below apply to the standalone installer.

## MSIX test package

Use **VoxLeaf Alpha Test** only on the authorized test machine with the
WebView2 Evergreen Runtime already installed. If it is missing, have the
test administrator provision Microsoft's x64 Evergreen Standalone Installer
before the offline test. This package has no WebView2 bootstrapper.

Keep the original EPUBs. The test build requests a separate profile and
offers no migration from the standalone installer. Profile isolation and
data retention across updates still need verification.

Stop narration and close the app before replacement. If an update fails,
reopen the previous version and check the library, settings and saved
positions before retrying. If Windows offers **Repair**, try it before
**Reset**. Reset and uninstall can erase package data without the
standalone installer's retention prompt.

## Verify a release artifact

Keep one installer and its checksum from the same build in a folder.
Substitute the version from the filename for `<version>`. Different Alpha
builds can share a version number.

- `VoxLeaf_<version>_x64-setup.exe`
- `VoxLeaf_<version>_x64-setup.exe.sha256`

Open PowerShell in that folder and run the following block.

```powershell
& {
    $files = @(Get-ChildItem -File -Filter 'VoxLeaf_*_x64-setup.exe')
    if ($files.Count -ne 1) { throw "Expected exactly one installer." }
    $installer = $files[0].FullName
    $checksum = Get-Content -LiteralPath "$installer.sha256" -Raw -ErrorAction Stop
    $expected = ($checksum.Trim() -split "\s+")[0]
    $actual = (Get-FileHash -LiteralPath $installer -Algorithm SHA256 -ErrorAction Stop).Hash
    if ($actual -ne $expected) { throw "VoxLeaf installer checksum mismatch." }
    "Installer checksum matches."
}
```

Continue to [installation](#install) only if you see **Installer checksum matches.**
Stop on any error, missing file or mismatch. This check detects changes to
the file. It cannot identify the publisher.
For a public installer, also run
`Get-AuthenticodeSignature .\VoxLeaf_*_x64-setup.exe` in the same
folder. Require `Valid` and verify the expected publisher.

## Install

**Do I need Internet access?** VoxLeaf displays books using Microsoft
Edge WebView2. If Windows already has the WebView2 Runtime, you can
install VoxLeaf offline. Otherwise, stay online so the small Microsoft
installer included with VoxLeaf can download the runtime.

If you already use an earlier Alpha, [check the replacement notes](#repair-or-replace-a-version)
before running setup.

1. [Verify your installer](#verify-a-release-artifact) and keep Windows
   security warnings enabled.
2. Run the verified `VoxLeaf_<version>_x64-setup.exe` and follow the prompts. VoxLeaf installs
   for your Windows account under Local App Data. You can leave your firewall
   and `PATH` unchanged. You need neither administrator access nor developer tools.
3. Launch VoxLeaf. Choose **Open a book** and select a local, reflowable EPUB
   without DRM. **Settings** appears once the book is ready. Expand
   **About** in Settings to check the installed version.

### Find your way around the book

In builds with **Library**, use it to stop narration, close the book and
return to the alphabetical list. Click a linked book to resume. VoxLeaf
remembers titles, authors and protected file locations in this Windows
profile. For older entries choose **Locate EPUB** once. Use a regular
local `.epub` file on a fixed or removable drive. If your book is on a
network share or behind a link, select a local copy instead.

If you moved or renamed the file, choose **Locate file** and select it
again. If the contents differ, choose **Try again**, **Open as another
book** or **Cancel**. Removing an entry forgets the location and keeps
the EPUB and saved position. If the drive is disconnected, reconnect it
before trying again.

In the redesigned reader, choose **Interface language** on the welcome
screen before opening your first book. **Contents** opens the chapter list.
The folder opens a different book. Use **Settings → Reading** for font, text size,
spacing and width. Under **Settings → Appearance**, select **System**, **Light** or
**Dark**, or switch the interface between English and Spanish. The book and
voice keep their own languages. Earlier Alpha packages may have the controls
above the text and a separate **Device compatibility** section. Those
packages may reset narration as soon as you select the reset button.

**Focus mode** keeps the chapter, book position and playback actions in
view. Choose **Exit focus mode** or press Escape. If a panel is open,
Escape dismisses a pending reset confirmation or closes the open panel
first. The percentage follows the text in view. The bottom player tells you
when narration starts, pauses, needs more audio or finishes.

### Choose a book font

Open **Settings → Reading → Font**. Georgia is the default and uses your
system fonts. VoxLeaf includes Literata, EB Garamond, Source Sans 3 and
Atkinson Hyperlegible Next for offline reading. Older Alpha builds may
lack this control.

VoxLeaf remembers your choice across books and restarts in the same profile.
Changing the book font keeps your place and leaves the menus unchanged.
If the font cannot load or takes too long, a note under **Font** explains
that the reader is using the default font. You can keep reading with your
choice saved or select another font.

In the installation folder, open `resources/notices/fonts/` for the source
record (`provenance.json`) and each family's license (`OFL.txt`).

## Listen with Piper

1. Under **Settings → Narration**, select **English · Joe** or **Spanish · Davefx**.
   The player also lets you change the language. English is the default.
   Select the matching language when you reach a passage in another language.
2. Close Settings, scroll to the passage you want to hear and let the page settle.
3. Press **Play**. Follow the highlight as you listen. If Play is
   unavailable, check the [requirements for that voice](#piper-requirements).

| To… | Do this |
| --- | --- |
| Look back while listening | Scroll through the book. Playback continues at the original passage. |
| Find the voice after scrolling away | Select **Return to narration**. Playback continues or stays paused. |
| Start at a paragraph | Select the leaf beside it. Narration starts there even if you paused. Clicking the text leaves playback unchanged. |
| Take a break | Press **Pause**, then **Resume** to continue listening where you paused. |
| Cancel before the voice starts | Press **Cancel start** while VoxLeaf prepares audio. |
| Start where you scrolled during playback or pause | Select **Read from view**. This replaces your listening target. |
| Move while paused | Change chapters or use the passage buttons beside **Resume**. Press **Resume** to hear the new passage. |
| Stop and choose another passage | **Stop** cancels a pending restart even if the page is still moving. Scroll to the passage you want and press **Play**. |
| Slow the voice down | Change **Playback speed** in the narration bar. The new speed applies from the next audio segment. |
| Return after closing VoxLeaf | Click the book in Library. If prompted, select the same EPUB again. |

**How soon will I hear the voice?** VoxLeaf starts when it has 3 seconds
of speech ready. Loading the voice and preparing the first passage can
take longer. A shorter ending plays as soon as it is ready.

**What if audio runs low?** VoxLeaf prepares the next passage automatically
when fewer than 15 seconds remain.

If 2 seconds or less remain and the next passage is still needed, a warning
appears. Playback continues. If the audio runs out, VoxLeaf resumes with
3 seconds ready or the complete shorter ending. If the buffer fills before
reaching the target, choose **Play available audio** when offered.

At the end of Narration, **Reset narration settings** shows what will
change. Select **Cancel** to keep listening. **Confirm reset** stops playback
and restores English narration and 1× speed. Check the displayed values
if VoxLeaf reports a partial reset.

### Piper requirements

Choose a voice in **Settings → Narration**. The player shows **Ready**
when you can start. If a check fails, follow the message below the voices.
After fixing the problem, select **Retry** if it appears.
The table lists the minimum resources needed for narration. Keep the listed space
free after installation on the drive that holds your Windows **Local App
Data** folder (`%LOCALAPPDATA%`).

| Voice | Logical processors | Total RAM | Available RAM | Free space |
| --- | ---: | ---: | ---: | ---: |
| English (joe) | 4 | 8,192 MiB | 2,460 MiB | 2,215 MiB |
| Spanish (davefx) | 1 | 6,537 MiB | 2,441 MiB | 2,214 MiB |

## If a book will not open

1. Check that the file is a local `.epub` of at most 100 MiB. If a Library
   entry points to the wrong place, [locate the original file](#find-your-way-around-the-book).
2. Try another book. VoxLeaf supports reflowable EPUB 2 and EPUB 3 books
   without DRM. The text in these books adjusts to the window. Fixed
   layouts and books that depend on scripts or online content are unsupported.
3. If only one book fails, try a fresh copy from its source. VoxLeaf needs
   a table of contents with links to chapters inside the book. Older Alpha
   builds may reject some EPUB 2 books whose contents numbering starts at
   zero or whose page statistics are empty even though they have no page list.
4. Keep the original file if you try another edition. VoxLeaf treats
   changed file contents as a new book with its own reading position.

## Troubleshooting

| Symptom | Next step |
| --- | --- |
| Setup cannot install WebView2 | Check your Internet connection and run setup again. If the PC must stay offline, run Microsoft's WebView2 Evergreen Standalone Installer for x64 first. |
| An EPUB will not open | [Check the file, its location and the edition](#if-a-book-will-not-open). |
| **Settings** is missing | Open a supported EPUB and wait for the book to appear. |
| **Play** is unavailable | Wait for the passage to appear. If the section cannot be displayed, choose another chapter. Check **Settings → Narration** for a warning. Compare your PC with the [voice requirements](#piper-requirements). After freeing memory or disk space, select **Retry** if offered. |
| Voice not configured | Select another voice. If the problem persists in the installed app, [repair or replace the installation](#repair-or-replace-a-version). |
| “Your reading position could not be saved” | You can keep reading or listening. If you reopen the book, you may return to an earlier passage. The notice clears when VoxLeaf saves a position successfully. |
| A narration check failed, timed out or was cancelled | Wait for any running check to finish. Select **Retry** in **Settings → Narration**, then press **Play** when available. |
| A previous narration check did not confirm cleanup in time | You can keep reading or open another book. The warning clears when the old check finishes. Starting the same voice again may take longer while VoxLeaf finishes reading its files. |
| “Narration could not be stopped” | Restart VoxLeaf before playing another book. |
| The highlight moves but I hear nothing | Check **Volume** in the narration bar and your Windows audio output. At 0% the voice is silent. Each newly opened book starts at 100%. |
| Narration failed | **Restart local narration**, when offered, retries once from your last listening position. If audio never started, it uses your original starting point, even if you scrolled away. |
| The voice reads the wrong language | Stop playback and [choose the language](#listen-with-piper) for the current passage. |

## Repair or replace a version

- **Repair.** Close VoxLeaf and run the same installer again. Choose
  **Add/Reinstall components**. Repair keeps the library list, preferences,
  reading positions and recovery state.
- **Replace an older build.** Updates are manual. Only repair with the
  same build has been verified for this Alpha. An installer with the
  same version number can contain a different build. Downgrades are blocked.
- **Older voice files.** If you want to reclaim space, use **Remove
  Chatterbox** in the older app's Settings before switching. This Alpha
  leaves those files on disk and uses Piper for your selected language.

## Uninstall

1. Close VoxLeaf. In Windows **Settings → Apps → Installed apps**, find
   **VoxLeaf** and choose **Uninstall**.
2. Leave the removal checkbox clear to keep your preferences, reading
   positions, recovery data and library list. In builds with **Library**,
   select **Remove library list, settings, reading progress and recovery
   data** to delete those records from the Windows app profile. If you see
   the confirmation page, the final checkbox selection takes precedence
   over a removal switch.

The library list includes saved file locations. Uninstalling removes
the bundled Piper voices. It leaves your EPUBs and
any voice packages downloaded separately by older versions on disk.
The browser preview has its own storage.

If removal is incomplete, some records may already be gone. Close VoxLeaf,
check for locked files, access restrictions or unexpected links, then
reinstall the same build and choose data removal again. Avoid deleting
the whole WebView2 profile.

### Silent uninstall

Silent removal preserves your data by default. Only
`/REMOVE_PREFERENCES_AND_RECOVERY=1` requests removal of the library list,
preferences, reading positions and recovery data. The old
`/REMOVE_APP_DATA=1` and `/REMOVE_CHATTERBOX_DATA=1` switches are ignored.
An update preserves this data even if the removal switch is present.

The process performing the uninstall sets exit code 1 for incomplete
cleanup. The NSIS launcher can return 0 before that process finishes.
For automated removal, wait for the uninstaller itself to finish. Before
reopening VoxLeaf, verify that both `Local Storage` and
`IndexedDB\http_tauri.localhost_0.indexeddb.leveldb` are absent under
the app's `EBWebView\Default` profile. If cleanup failed, follow the
[retry steps](#uninstall).
