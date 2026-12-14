# VoxLeaf

**Read EPUBs on Windows and listen in English or Spanish.** VoxLeaf
generates speech on your PC. Your books stay on your device, and the
audio stays in memory.

[**Watch the demo (1:32)**][demo] ·
[**Try VoxLeaf**](#try-voxleaf) ·
[**Build the Windows installer**](#build-the-windows-installer) ·
[**Documentation**](docs/README.md)

[![Watch the VoxLeaf demo on YouTube. Read and listen on your device.](docs/portfolio/assets/voxleaf-cover.png)][demo]

[demo]: https://www.youtube.com/watch?v=4PdvfbRYiBI

> **Alpha · Windows x64**
>
> The installer is unsigned and intended for controlled local evaluation.
> There is no public installer yet.

## Features

- Adjust the text size and theme. Reopen the same EPUB to pick up where
  you left off.
- Listen offline with the included English and Spanish Piper voices.
- Follow the highlighted passage, scroll back without interrupting playback
  or choose a paragraph to hear again.

## Requirements

- **Windows app** — Windows x64 and WebView2. Both [Piper voices](docs/architecture/tts-support-matrix-v2.md#piper-on-cpu)
  run on the CPU without a separate graphics card.
- **Browser preview** — Node.js `24.18.0` and pnpm `11.15.1` to run the reader
  locally. You can try reading and navigation. Speech requires the Windows app.

## Try VoxLeaf

### Read in your browser

Download or clone this repository. [Check Node.js and pnpm](docs/development/setup.md#select-the-pinned-tools),
then open PowerShell in the folder containing `pnpm-workspace.yaml`.

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd build:packages
pnpm.cmd demo:sample
pnpm.cmd --filter @voxleaf/desktop dev
```

Leave PowerShell open. Visit `http://127.0.0.1:5173`, choose **Open a book** and select
`tmp/portfolio/voxleaf-sample.epub`. In **A Quiet Morning**, choose **Show table
of contents** and select **Una mañana tranquila** for Spanish. Both passages
share a chapter, so the chapter buttons stay disabled. Press Ctrl+C in
PowerShell to stop the server.

### Listen on Windows

1. Use an evaluation package or [build the installer](#build-the-windows-installer).
   [Verify and install VoxLeaf](docs/user/windows-release.md#install).
2. Choose **Open a book** and select your own EPUB or the sample above.
3. In **Settings → Narration**, choose the passage language and its Piper
   voice (**joe** for English or **davefx** for Spanish).
4. Close Settings and press **Play**. The highlight follows the voice.
   When switching languages, change both the language and voice in Settings.

## Build the Windows installer

Start with the [Windows build guide](docs/development/setup.md#build-the-windows-package).
Prepare the workspace and [download both Piper voices](docs/development/setup.md#download-the-piper-voices).
The guide shows where to put all six files. Its final build commands run
in PowerShell from the repository root.

```powershell
pnpm.cmd package:windows
pnpm.cmd package:windows:check
```

The build saves the installer and its matching `.sha256` file in
`apps/desktop/src-tauri/target/release/bundle/nsis/`.
[Verify the installer](docs/user/windows-release.md#verify-a-release-artifact)
before running it.

## Current limitations

- Use a reflowable EPUB without DRM. Fixed layouts, scripts and remote
  content are unsupported. See [supported EPUB formats](docs/product/mvp.md#implementation-status).
- [Chatterbox v9](docs/user/windows-release.md#optional-chatterbox-download)
  is the only optional runtime offered for download. On a compatible NVIDIA
  GPU, use Settings to download the runtime and voice files (about 8.24 GB).
  Verified v9 installations work offline without a new download. Both
  Piper voices work independently of Chatterbox.

## Documentation

[Reader walkthrough](docs/portfolio/try-voxleaf.md) ·
[Windows guide](docs/user/windows-release.md) ·
[Architecture and development](docs/README.md#task-reading-routes) ·
[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

## About this project

The maintainer conceived and directed VoxLeaf. Coding agents implemented
the software. The [case study](docs/portfolio/case-study.md) covers the
development process and design decisions.

## License

VoxLeaf and the original sample text are available under the [MIT License](LICENSE).
Bundled and optional speech components have their own licenses, notices and
source distribution requirements.
