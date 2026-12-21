# Try VoxLeaf

Choose the route you want to try. The same bilingual book works in both readers.

| Goal | What you need |
| --- | --- |
| [Watch the demo (1:32)](https://www.youtube.com/watch?v=4PdvfbRYiBI) | A browser. Watch a change of theme and text size, then hear the highlighted passages in English and Spanish. |
| [Run the reader locally](#run-the-reader-locally-and-generate-the-sample) | The repository, Node.js and pnpm. Try reading, navigation and restoring your place. |
| [Generate just the sample EPUB](#generate-only-the-sample-epub) | The repository, Node.js and pnpm. Use the book in the Windows app without starting a browser server. |
| [Listen on Windows](#desktop-narration-walkthrough) | The [installed app](../user/windows-release.md#install) on a compatible Windows x64 PC and a supported EPUB. |

There is no hosted interactive demo or trusted public installer. You can
[build the installer](../development/setup.md#build-the-windows-package)
for local evaluation. **The browser preview has no audio.** To select a
voice or check device compatibility, use the Windows app.

## Run the reader locally and generate the sample

You need a repository checkout, Node.js `24.18.0` and pnpm `11.15.1`.
[Check your versions](../development/setup.md#select-the-pinned-tools) before
installing dependencies. The first installation needs network access.
You can skip Rust, Python, a dedicated GPU and speech model downloads.

Open PowerShell in the folder containing `pnpm-workspace.yaml`. Run the
following commands in order.

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd demo
```

The demo builds the reader packages, creates or replaces
`tmp/portfolio/voxleaf-sample.epub` and starts the local server.
The [original English and Spanish text](sample/) is covered by the MIT
license. Regenerating from unchanged inputs produces the same file. The
two-chapter edition has a new book identity, so a place saved in the
earlier single-chapter edition stays with that edition.

Leave PowerShell open. If port 5173 is busy, try `pnpm.cmd demo --port 5183`
and open the address printed by Vite. Use the same address when checking
your saved place.

## A short reader walkthrough

1. Visit the address Vite prints (`http://127.0.0.1:5173` by default).
   You can choose **Interface language** on the welcome screen.
   Choose **Open a book**, then select
   `tmp/portfolio/voxleaf-sample.epub`. The title should be **A Quiet Morning**.
2. Use **Next chapter** for Spanish and **Previous chapter** for English.
   Choose **Contents** and select **Una mañana tranquila**
   to return to the Spanish chapter.
3. In **Settings → Reading**, [choose a book font](../product/reader-settings-and-playback-controls.md#book-font)
   or change the text size. Try **Interface language** under **Appearance**.
   The text of the book keeps its original language.
   Close Settings and choose **Focus mode**. Scroll to a passage you can
   recognize, check the percentage and press Escape.
4. Reload the page, choose **Open a book** and select the same file.
   Check that your appearance settings and passage return. A layout change
   can move the passage on screen. VoxLeaf saves your place without keeping
   the path to the book.
5. Press Ctrl+C in PowerShell to stop the preview.

If the reader opens at a saved passage instead of the beginning, that is
expected. To test restoration, keep the same browser profile, address and
site data. [See the browser preview](#browser-preview).

## Generate only the sample EPUB

If you already ran `pnpm.cmd demo`, you have the sample. Otherwise,
[check Node.js and pnpm](../development/setup.md#select-the-pinned-tools)
and run these commands in PowerShell from the repository root. Skip the
first command if the workspace dependencies are already installed.

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd demo:sample
```

Open `tmp/portfolio/voxleaf-sample.epub` in the Windows app and follow
the [narration walkthrough](#desktop-narration-walkthrough).

## Desktop narration walkthrough

Use your own reflowable EPUB without DRM or [generate the sample](#generate-only-the-sample-epub).
The [Windows installer](../user/windows-release.md#install) includes both
Piper voices. If you [run from source](../development/setup.md#run-the-reader-from-source),
try the passages for the [voices you prepared](../development/setup.md#piper-on-cpu).

1. Choose **Open a book**, select your EPUB and navigate to a passage. In the
   sample, choose **A Quiet Morning** in the table of contents.
2. Open **Settings → Narration**. Select **English · Joe** for the first
   passage.
3. Close Settings. When the player says **Ready**, press **Play**. Follow the
   highlighted passage as you listen. Press **Pause**, scroll away and
   select **Return to narration**. The voice stays paused until you
   press **Resume**. To start at a new location, scroll and select **Read from view**.
4. Press **Stop**. For the sample, choose **Contents** →
   **Una mañana tranquila**. Select Spanish in the bottom player and
   press **Play** to listen to the Spanish passage.
5. Press **Stop**, close VoxLeaf and reopen the same EPUB. Check that you
   return to your saved passage. Press **Play** to listen again.

If Play stays disabled, look for a warning in **Settings → Narration**.
Address the cause and select **Retry** if offered.
See [voice troubleshooting](../development/troubleshooting.md#narration-controls-are-unavailable).
When switching chapters, change the narration language yourself if needed.

Playback starts with 3 seconds of *playable audio* or a complete shorter
ending. The time you wait depends on the device and whether the model is
already loaded. Below 15 seconds of speech remaining, VoxLeaf requests
the next complete passage.

## Which downloads are the application?

The Windows installer ends in `-setup.exe`. Keep the matching `.sha256` file
and [verify the installer](../user/windows-release.md#verify-a-release-artifact).
The [Chatterbox v9 files on GitHub](../archive/multi-engine-narration.md#choose-a-snapshot)
belong to earlier clients. You can skip them when building or using VoxLeaf.

## Browser preview

![A Quiet Morning in the Light theme with a Windows listening note below the text](assets/reader.jpg)

This is the browser preview of the synthetic sample at 960 × 720.
Try the appearance and interface language options in Settings.
The note beneath the book explains where to listen. Use the
[Windows walkthrough](#desktop-narration-walkthrough) to hear the voices
and follow the highlighted text.
