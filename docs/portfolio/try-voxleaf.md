# Try VoxLeaf

Choose the route you want to try. The same bilingual book works in both readers.

| Goal | What you need |
| --- | --- |
| [Watch the demo (1:32)](https://www.youtube.com/watch?v=4PdvfbRYiBI) | A browser. Watch a change of theme and text size, then hear the highlighted passages in English and Spanish. |
| [Run the reader locally](#run-the-reader-locally-and-generate-the-sample) | The repository, Node.js and pnpm. Try reading, navigation and restoring your place. |
| [Listen on Windows](#desktop-narration-walkthrough) | The [installed app](../user/windows-release.md#install) on a compatible Windows x64 PC and a supported EPUB. |

There is no hosted interactive demo or trusted public installer. You can
[build the installer](../development/setup.md#build-the-windows-package)
for local evaluation. **The browser preview has no audio.** Its Settings
can show unavailable version, device or download information. Check those
in the Windows app.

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
   Choose **Open a book**, then select
   `tmp/portfolio/voxleaf-sample.epub`. The title should be **A Quiet Morning**.
2. Use **Next chapter** for Spanish and **Previous chapter** for English.
   Choose **Show table of contents** and select **Una mañana tranquila**
   to return to the Spanish chapter.
3. In **Settings**, change the text size or theme. Close Settings and
   scroll to a passage you can recognize. Stop scrolling briefly.
4. Reload the page, choose **Open a book** and select the same file.
   Check that your appearance settings and passage return. A layout change
   can move the passage on screen. VoxLeaf saves your place without keeping
   the path to the book.
5. Press Ctrl+C in PowerShell to stop the preview.

If the reader opens at a saved passage instead of the beginning, that is
expected. To test restoration, keep the same browser profile, address and
site data. [See the browser preview](#browser-preview).

## Desktop narration walkthrough

With the [Windows app installed](../user/windows-release.md#install), use
a reflowable EPUB without DRM. If you have your own book, skip all the
browser setup. You can listen with Piper without downloading Chatterbox.

To generate just the book, [install the dependencies](#run-the-reader-locally-and-generate-the-sample)
and run `pnpm.cmd demo:sample` from the repository root. Open
`tmp/portfolio/voxleaf-sample.epub` in VoxLeaf.

1. Choose **Open a book**, select your EPUB and navigate to a passage. In the
   sample, choose **A Quiet Morning** in the table of contents.
2. Open **Settings** → **Narration**. Set **Narration language** to match
   the passage and choose the corresponding **Local narration profile**.
   - **English** — **Piper and joe English fast CPU profile**
   - **Spanish** — **Piper and davefx Spanish fast CPU profile**
3. Choose **Quick start**, close Settings and press **Play**. Follow the
   highlighted passage as you listen. Try **Pause**, then **Resume**.
4. Press **Stop**. For the sample, choose **Show table of contents** →
   **Una mañana tranquila**. In Settings, select Spanish and the davefx
   profile. Close Settings, press **Play** and listen for the Spanish passage.

If a profile is unavailable or Play stays disabled, check **Device
compatibility** in Settings and **Show narration details** in the reader.
When switching chapters, select the narration language and voice yourself.

Quick start targets about 15 seconds of *playable audio*. The time you wait
depends on the device and whether the model is already loaded. Piper is enough
for this walkthrough.

## Which downloads are the application?

The Windows installer ends in `-setup.exe`. GitHub releases named
`chatterbox-runtime-vN` contain only optional voice components.
Use [Settings in the Windows app](../user/windows-release.md#optional-chatterbox-download)
to download Chatterbox v9 on a compatible device.
The walkthrough above works with the bundled Piper voices.

## Browser preview

![A Quiet Morning in the browser reader with the Light theme and Play disabled](assets/reader.jpg)

The outline marks keyboard focus after navigation. Play is disabled in the
browser. Use the [Windows walkthrough](#desktop-narration-walkthrough) to
hear the voices and follow the highlighted text.
