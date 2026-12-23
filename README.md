# VoxLeaf

**Read EPUBs on Windows and listen in English or Spanish.** VoxLeaf
generates speech on your PC. Your books stay on your device, and the
audio stays in memory.

[**Watch the demo (1:32)**][demo] ·
[**Try VoxLeaf**](#try-voxleaf) ·
[**Build the Windows installer**](#build-the-windows-installer) ·
[**System diagram**](docs/architecture/system-diagram-compact.md) ·
[**Documentation**](docs/README.md)

[![Watch the VoxLeaf demo on YouTube. Read and listen on your device.](docs/portfolio/assets/voxleaf-cover.png)][demo]

[demo]: https://www.youtube.com/watch?v=4PdvfbRYiBI

> **Alpha · Windows x64**
>
> The installer is unsigned and intended for controlled local evaluation.
> There is no public installer yet. [See what was verified on Windows](docs/development/release-security-and-distribution.md#current-assessment).

## Features

- Return to your [library](docs/product/reader-settings-and-playback-controls.md#library)
  to find books by title. On Windows, click a linked book to resume.
  In the browser preview, select the original EPUB again.
- [Choose a book font](docs/product/reader-settings-and-playback-controls.md#book-font),
  adjust the text size and switch themes. Reopen the same EPUB to pick up
  where you left off.
- Listen offline with the included English and Spanish Piper voices.
- Follow the highlighted passage, scroll back without interrupting playback
  or choose a paragraph to hear again.

## Requirements

- **Windows app** — Windows x64. [Setup](docs/architecture/system-diagram.md#installation)
  uses the WebView2 Runtime already on your PC or downloads it from Microsoft
  if missing. Both [Piper voices](docs/architecture/tts-support-matrix-v2.md#piper-on-cpu)
  are included and run on the CPU without a separate graphics card.
- **Browser preview** — Node.js `24.18.0` and pnpm `11.15.1` to run the reader
  locally. You can try reading and navigation. Speech requires the Windows app.

## Try VoxLeaf

### Read in your browser

Download or clone this repository. [Check Node.js and pnpm](docs/development/setup.md#select-the-pinned-tools),
then open PowerShell in the folder containing `pnpm-workspace.yaml`.

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd demo
```

Open the URL printed by Vite (usually `http://127.0.0.1:5173`). Choose
**Open a book** and select `tmp/portfolio/voxleaf-sample.epub`.
Use **Next chapter** to read
**Una mañana tranquila** in Spanish and **Previous chapter** to return to
English. Choose a font under **Settings → Reading**, reload and open the same
file to check your font and saved place. Press Ctrl+C in PowerShell to stop
the server.
[See the walkthrough](docs/portfolio/try-voxleaf.md#run-the-reader-locally-and-generate-the-sample)
if the port is busy.

### Run the Windows app from source

Follow the [Windows development setup](docs/development/setup.md#run-the-reader-from-source)
to try the app without building an installer. For speech, [prepare Piper
and either or both voices](docs/development/setup.md#piper-on-cpu) once.
The desktop command detects each local voice on startup. Stop the browser
preview, then run this command from the repository root.

```powershell
pnpm.cmd dev:desktop
```

### Listen on Windows

1. Use an evaluation package or [build the installer](#build-the-windows-installer).
   [Verify and install VoxLeaf](docs/user/windows-release.md#install).
2. Choose **Open a book** and select your own EPUB or the
   [bilingual sample](docs/portfolio/try-voxleaf.md#generate-only-the-sample-epub).
3. Choose the passage language in the bottom player or **Settings → Narration**.
   Piper uses **joe** for English and **davefx** for Spanish.
4. Press **Play**. The underlined highlight follows the voice. If you scroll
   away, choose **Return to narration** to find it again or **Read from view**
   to start at the passage in view. Changing the voice stops playback.
   Press **Play** when ready.

Use **Settings → Reading** to adjust the text or **Focus mode** for more room.
Choose English or Spanish on the welcome screen, or use **Settings →
Appearance → Interface language** while reading. This choice is independent
of the book and voice. See the
[reader guide](docs/product/reader-settings-and-playback-controls.md#reader-workspace).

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

For the separate, unsigned x64 test package, see
[Build the local MSIX](docs/development/setup.md#build-the-local-msix).
Installation and automatic updates through Microsoft Store are
[planned for a private beta](docs/development/release-security-and-distribution.md#planned-microsoft-store-distribution).

## Current limitations

- VoxLeaf opens a [subset of reflowable EPUB 2 and EPUB 3 books](docs/product/mvp.md#implementation-status)
  without DRM. Fixed layouts, scripts and remote content are unsupported.
  See [what to try if a book will not open](docs/user/windows-release.md#if-a-book-will-not-open).
- Piper is the only speech engine. See [earlier integrations](docs/archive/multi-engine-narration.md) for archived work.

## Repository map

The [system diagram](docs/architecture/system-diagram-compact.md) follows a
book from the reader to the speakers.

| Directory | Responsibility |
| --- | --- |
| [apps/desktop](apps/desktop/) | React reader and native Windows host (Tauri and Rust) |
| [packages/epub](packages/epub/) | EPUB processing, navigation and narration preparation |
| [packages/shared](packages/shared/) | Versioned schemas and shared types |
| [services/tts](services/tts/) | Local Python speech service and voice adapters |
| [scripts](scripts/) | Workspace checks, demo generation and release tools |
| [benchmarks/tts](benchmarks/tts/) | Speech experiment records and verification |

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
Bundled speech components have their own licenses, notices and
source distribution requirements.
