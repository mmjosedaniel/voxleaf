# Building a private EPUB reader with local speech

[Desktop demo (1:32)](https://www.youtube.com/watch?v=4PdvfbRYiBI) · [Try the sample](try-voxleaf.md) · [System diagram](../architecture/system-diagram-compact.md)

When you scroll back to reread a paragraph, the voice should keep going.
When you choose a new chapter, the old voice should stop. VoxLeaf
connects a React reader, a Rust desktop host and a local Python speech service.
The device owns the original publication and the generated audio.

## Product decisions and authorship

The maintainer proposed the product, selected some of its tools and chose
agent-assisted development. Coding agents implemented the software. The
maintainer directed the work and [selected Piper for the first stable release](../architecture/decisions/ADR-0087-prioritize-piper-for-the-first-stable-release.md).
The project integrates existing speech models. It makes no claim of manual
implementation, model training or independent human certification.

## Three design choices

**Keep speech local.** Sending a chapter to a hosted API would expose reading
material. The Windows core packages two CPU voices. The native host
[checks resources](../architecture/tts-support-matrix-v2.md) and verifies the packaged files before use.

**Start from playable audio.** The service generates short segments ahead of
playback. The [automatic buffer](../architecture/decisions/ADR-0089-automatic-piper-buffering.md)
allows playback with 3 seconds of audio or a complete shorter ending.
Below 15 seconds of unplayed audio, the reader requests the next whole
unit. This limits work discarded when the listener moves to another passage.

**Keep listening position independent of layout.** Reflow changes page
boundaries. A stable text location lets the [reader and audio](../architecture/decisions/ADR-0017-segment-level-reader-narration-synchronization.md)
agree on the passage being heard. Scrolling away to inspect a previous
paragraph should leave playback alone. An explicit seek must invalidate old
generation before the next passage can play.

## How to evaluate the engineering

1. [Generate the sample EPUB](try-voxleaf.md#run-the-reader-locally-and-generate-the-sample).
   Change the text size in the browser and check that the same passage
   stays in view as the lines wrap differently.
2. Inspect the [EPUB code](../../packages/epub/src/), the [desktop host](../../apps/desktop/src-tauri/src/)
   and the [speech service](../../services/tts/src/voxleaf_tts/). Trace how a
   chapter change invalidates stale work.
3. Use the [test guide](../development/testing.md) to distinguish what a unit
   test, a browser check and a listening session on Windows can establish.
4. [Listen to both passages on Windows](try-voxleaf.md#desktop-narration-walkthrough).
   Scroll back while listening and check that the voice keeps its place.

## What the Windows Alpha demonstrated

In the [installed app](../plans/completed/EXP-0024-piper-only-narration.md#local-installation-follow-up),
a listener heard both languages. After Stop, reopening a synthetic EPUB
restored the saved passage. These checks ran with network connectivity available.
Separately, [Piper generated audio in both languages](../plans/completed/EXP-0024-piper-only-narration.md#evidence-for-offline-use)
with Python socket access blocked. The unsigned installer is for
[controlled evaluation](../development/release-security-and-distribution.md#current-assessment).
