# Architecture overview

VoxLeaf opens an EPUB on the user's device. The reader and speech service
consume two projections of the same publication. A logical EPUB locator
connects the visible passage, prepared speech, audible highlight and saved
progress even when layout or playback speed changes.

Start with the [component owners](#component-boundaries) or follow the
[reading and listening flow](#core-data-flow). The [system diagram](system-diagram.md#component-and-trust-boundary-map)
shows what crosses each process boundary. See [current decisions](decisions/README.md#current-decisions)
for the reasons behind these choices.

## Component boundaries

| Responsibility | Start in | Owned decisions |
| --- | --- | --- |
| Desktop composition | [Opening and replacing a book](#opening-and-replacing-a-book) | Connect the reader, Settings and narration to the current book and manage resource lifetimes |
| Local file and book lifetime | [File ingress](../../apps/desktop/src/file-ingress/local-epub-file.ts) and [publication session](../../apps/desktop/src/publication/publication-session.ts) | Selection, byte read, replacement, cancellation and close |
| EPUB semantics | [EPUB package](../../packages/epub/src/) | Archive validation, safe content, navigation targets, resource access and logical locators |
| Reader | [Reader](../../apps/desktop/src/reader/) and [image loader](../../apps/desktop/src/reader/images/) | DOM rendering, viewport, reflow, image lifetime, highlighting and focus |
| Reading state | [Persistence](../../apps/desktop/src/persistence/) | Validated preferences, restoration and checkpoint writes |
| Speech preparation | [Narration](../../packages/epub/src/narration/) | Source ranges, normalization, segmentation and bounded continuation |
| Narration controls | [Controls and status](../../apps/desktop/src/tts/controls/) and [Settings](../../apps/desktop/src/settings/) | Present coordinator snapshots, announce changes and dispatch user actions |
| Playback | [Coordinator](../../apps/desktop/src/tts/product-narration-coordinator.ts), [scheduler](../../apps/desktop/src/tts/adaptive-buffer-scheduler.ts) and [player](../../apps/desktop/src/tts/pcm-playback.ts) | Active identity, work admission, audio ownership, timing and audible progress |
| Profile selection | [Registry](../../apps/desktop/src/tts/hardware-profile-registry.ts), [matcher](../../apps/desktop/src/tts/hardware-profile-matcher.ts) and [native detection](../../apps/desktop/src-tauri/src/host_profile_detection.rs) | Language, device compatibility and resource checks |
| Local inference | [Native clients and probes](../../apps/desktop/src/tts/transport/), [Rust supervisor](../../apps/desktop/src-tauri/src/tts_service_supervisor.rs) and [Python service](../../services/tts/src/voxleaf_tts/) | Typed commands, verified startup, process lifetime, synthesis and one complete audio unit per request |
| Package management | [Piper core](../../apps/desktop/src-tauri/src/tts_release_core.rs) and [optional Chatterbox](../../apps/desktop/src-tauri/src/tts_optional_chatterbox.rs) | Local verification, optional download, activation, cleanup and removal |
| Shared contracts | [Schemas](../../packages/shared/schemas/) and [decoders](../../packages/shared/src/contracts/) | Versioned data shared across packages, storage and processes |

The desktop consumes the public APIs of `@voxleaf/epub` and `@voxleaf/shared`.
The EPUB engine depends on shared contracts and stays independent of React,
Tauri and model runtimes. Shared contracts have no dependency on their
consumers. Keep adapter details within the [speech service](../development/tts-service-organization.md).

[Native setup and commands](../../apps/desktop/src-tauri/src/main.rs) share
one installation root between package management and the Windows volume
probe. The [Chatterbox manifest](../../apps/desktop/src-tauri/src/tts_optional_chatterbox/manifest.rs)
defines accepted package metadata. The manager verifies installed files.
For removal, the command connects the manager to the supervisor. The
manager reserves the operation before Stop and holds the supervisor's
start guard through deletion. If Stop cannot be confirmed, the manager
restores the previous operation and leaves the files in place.

## Core data flow

1. **Open.** Read the selected file, validate it, compute its exact-byte
   identity and create a publication with immutable semantics. Restore a
   saved locator or select the first addressable primary passage.
2. **Read.** Materialize the target document, align the locator and track
   the visible passage. The browser reader can do this without a TTS service.
3. **Start.** Play uses the visible passage unless the user selects a
   specific start. Check the selected language, profile, hardware and
   installed runtime. The Windows app includes Piper for English and Spanish.
   Chatterbox v9 is optional on compatible hosts. Qwen is development-only.
4. **Prepare and synthesize.** Prepare bounded text with source ranges.
   Reserve FIFO capacity and send one segment to the selected local adapter.
   Validate the complete waveform and its identity before accepting it.
5. **Listen.** Start as soon as the playable target or a complete shorter
   remainder is ready. Follow the audible segment. A listener can scroll to
   another passage without moving playback or overwriting heard progress.
6. **Interrupt or close.** Retire obsolete work, save the last valid
   checkpoint and release owned resources. An explicit seek can resume the
   user's listening intent after placement. Closing or replacing the book
   prevents old work from affecting its successor.

See the [MVP](../product/mvp.md#implementation-status) for scope, the
[support matrix](tts-support-matrix-v2.md) for executable versions and the
[release assessment](../development/release-security-and-distribution.md#current-assessment)
for what has been verified on an installer.

## Publication and reader

### Opening and replacing a book

[App.tsx](../../apps/desktop/src/App.tsx) applies a [restoration result](../../apps/desktop/src/app-reader-restoration.ts)
only when the publication object and opening sequence both match. This
keeps an earlier result from replacing the current one when the user
reopens the same EPUB. The heading and Settings remain available while
the reader prepares the saved position.

[AppPresentation](../../apps/desktop/src/AppPresentation.tsx) renders the
application bar and status messages. [ReadyPublicationSection](../../apps/desktop/src/ReadyPublicationSection.tsx)
shows the reader and narration controls together. It tracks whether the
user dismissed the restoration notice. Dismissal leaves the reader mounted.
App keys the error boundary by opening sequence so a new opening gets its
own notice state.

The [controls](../../apps/desktop/src/tts/controls/ProductNarrationControls.tsx)
send actions to the narration coordinator and display its current state.
App connects that coordinator to the position saver through the
[audible progress bridge](../../apps/desktop/src/persistence/narration-position-save-bridge.ts).
Only segment starts and completions supply [heard checkpoints](#reading-state-persistence-boundary).
When the user selects another book, App closes the previous position saver,
cancels pending restoration and starts [narration cleanup](#cancellation-and-recovery)
before asking the reader to open the new book.

### Local file ingress

The [WebView file input](decisions/ADR-0009-capability-free-local-file-ingress.md)
grants access to the selected bytes. Check the 100 MiB input limit before
reading, verify the result size and discard late reads. Opening a book grants
no general filesystem access. Keep local paths out of application state,
errors, logs and progress records.

### Secure EPUB ingestion

[EPUB 3](decisions/ADR-0007-secure-epub-ingestion-boundary.md) and the
[bounded EPUB 2 profile](decisions/ADR-0048-admit-bounded-epub2-and-ncx-compatibility.md)
share one safe content model. The latter requires OPF 2.0 and a local NCX
selected by `spine@toc`. Only designated inert declarations are accepted.
Never resolve external entities or expose executable publisher markup.

- Validate ZIP entries, paths, sizes, compression ratios and XML before
  projecting reflowable XHTML into allowlisted blocks, inline values,
  navigation targets and opaque raster descriptors.
- Keep archive keys private to package operations. When a key cannot be
  represented directly in a serialized book path, assign a collision-checked
  alias. Read using the original key. Resolve package vocabulary prefixes
  locally, respecting explicit declarations.
- Resolve links against their spine occurrence and bounded fallback chain.
  A missing or empty fragment means document start. An unresolved nonempty
  fragment keeps its recovery status. Preserve literal XHTML `id` values
  and apply XML whitespace normalization to `xml:id`.
- Each [lazy image read](decisions/ADR-0057-reader-acquisition-correctness.md#lazy-epub-resources)
  repeats integrity, size, deadline and cancellation checks within its own
  budget. Close joins pending readers before releasing the archive.

### Visual reader boundary

[React renders safe semantics](decisions/ADR-0008-visual-reader-architecture.md)
in application-owned HTML. Publisher scripts, CSS, external navigation and
raw markup stay out of the DOM. Preserve language, direction and empty
decorative alternatives. Resolve each `dir="auto"` scope from eligible text
in cancellable work, excluding nested scopes and clearing temporary probes.

The EPUB package resolves semantic targets and creates structural locators
with Unicode code-point offsets. The reader maps them to a DOM range at the
reading line. Browser caret geometry may refine the offset. Block start is
the fallback. Reflow restores logical position across changes of font,
line spacing, width and image geometry.

An [unavailable chapter](decisions/ADR-0057-reader-acquisition-correctness.md#unavailable-chapter)
keeps navigation available and preserves the last valid locator. A later
valid placement enables controls without starting narration automatically.
Explicit navigation can move focus. Passive scrolling and reflow preserve it.
See the [reader controls](../product/reader-settings-and-playback-controls.md)
for placement, keyboard and Settings behavior.

### Raster image decode boundary

The loader checks [static raster metadata](decisions/ADR-0010-bounded-raster-image-decode.md)
before creating a Blob URL. Decoder dimensions must agree with the verified
size, accounting for [JPEG orientation and density](decisions/ADR-0066-bounded-orientation-and-silent-tail-corrections.md)
and [PNG orientation](decisions/ADR-0069-bounded-png-orientation.md).
Physical dimensions determine the pixel charge.

Visible demand precedes prefetch. Retire offscreen work, retain decoded
geometry for layout and retry transient pressure only when visibility or
capacity changes. Revoke each URL once and await active work on close.
[Reader limits](performance-budget.md#visual-reader-reference-limits) apply
to the active chapter, images and live DOM together.

### Reading-state persistence boundary

The [position repository](../../apps/desktop/src/persistence/reader-position-repository.ts)
stores at most 128 exact-byte book identities in a 262,144 UTF-16 code-unit
envelope. Display preferences have a separate 1,024-code-unit envelope.
Language, profile, start mode and playback rate have their own bounded
preferences. Exclude publication content, paths, hardware reports and audio.
Preserve unsupported storage versions and handle unavailable storage without
blocking reading.

Restore the exact locator when valid. Otherwise use package-owned recovery
and the [primary start](decisions/ADR-0060-primary-publication-start.md).
Suppress passive saves during placement. Coalesce ordinary scrolling with
a 500 ms debounce and request a flush on explicit navigation, interruption,
document hiding, replacement or close.

During narration the [heard checkpoint](decisions/ADR-0071-reader-checkpoint-and-image-lifetime.md)
takes precedence. Save segment start on audible output and advance to its end
only on matching completion. After Stop, a late image or reflow can change
the visual sample while the saved position stays protected until genuine
manual movement or explicit navigation. Mid-segment recovery can replay
the interrupted segment.

## Narration and playback

### Preparing text

[OpenedPublication.prepareNarration](decisions/ADR-0012-bounded-narration-preparation.md)
prepares ephemeral text from the same safe model the reader displays. Each
segment carries a half-open source range, a boundary reason and bounded
measurements. The desktop attaches work identities. The package never
assigns audio timing.

- Keep displayed text unchanged. Preserve source spans and typed omissions
  across [bilingual normalization](narration-normalization-v2.md), including
  unsupported numeric compounds, language changes and code.
- Apply [Piper expansion accounting](piper-narration-preparation-profile-v2.md)
  or [Chatterbox packing](chatterbox-narration-preparation-profile-v1.md)
  for the chosen voice. A [silent tail](decisions/ADR-0066-bounded-orientation-and-silent-tail-corrections.md)
  can contribute a boundary to the preceding spoken segment.
- Reconstruct a cold interior start from its containing block. A matching
  [continuation](decisions/ADR-0057-reader-acquisition-correctness.md#narration-traversal-v2)
  reuses one publication-owned structural checkpoint, with bounded lexical
  context. Clear it on failure, cancellation, incompatible context or close.

### Profile and process ownership

A fresh start requires both [compatible hardware](tts-support-matrix-v2.md#current-matrix)
and a configured local voice. The coordinator checks the selected profile
when refreshing availability and again before starting the service. A
healthy loaded voice can continue during an inconclusive recheck. A new
start requires a successful check. VoxLeaf never silently switches voices.

The [desktop client](../../apps/desktop/src/tts/transport/process-client.ts) reserves
a separate [one-use ticket](decisions/ADR-0083-cancellable-profile-checks.md)
for each check. The [Tauri commands](tts-service-protocol-v1.md#timeout-and-cleanup-limits)
use that ticket to cancel only the obsolete check. The release host keeps
the [original boolean probe](tts-profile-runtime-configuration-availability-v1.md).

The Rust supervisor selects one verified service, entry point and protocol.
It owns framed standard input and output, deadlines, process-tree cleanup
and the handoff to the desktop. The Python service runs one active adapter.
It has the user's OS privileges. The supervisor controls its lifetime and
constrains the messages it can exchange with the app.

[Protocol v1](tts-service-protocol-v1.md) carries control messages and
one complete 24 kHz mono float32 waveform per successful synthesis.
Chatterbox v9 uses v1. The [v8 protocol v2 experiment](decisions/ADR-0078-version-chatterbox-provider-loss.md)
is isolated from the distributed package. Neither the renderer nor the
book can select arbitrary executable paths or invoke shell commands.

### Buffering and audible progress

The coordinator owns prepared text and audio outside React state. Reserve
capacity before dispatch. Count only validated contiguous audio from the
active generation. The [budget](performance-budget.md) defines startup,
refill, reservations, backpressure and underrun measurement.

[Playback speed](decisions/ADR-0040-select-repository-wsola-for-boundary-deferred-playback.md)
changes at complete-unit boundaries. The [runtime rate module](../../apps/desktop/src/tts/narration-playback-rate.ts)
owns the supported speeds, source-frame arithmetic and pending selection.
The [comparison results](../../benchmarks/playback/boundary-deferred-v3-result.json)
record both candidates and the selected backend. The
[playback checks](../development/testing.md#speech-archive-and-playback-speed)
cover the live rate calculations and transitions after the
[experimental comparisons were retired](decisions/ADR-0084-close-experimental-records.md).
Speed changes preserve the current unit, original PCM, synthesis rate and
work identities. The player reports source-frame progress.
[Segment highlighting](decisions/ADR-0017-segment-level-reader-narration-synchronization.md)
uses the matching source range. Passive viewport inspection changes only the
visible target. Explicit chapter, passage or paragraph actions can replace
narration. Resume follows the audible range once.

### Cancellation and recovery

Invalidate the old identity before cancellation. A playback-only pause may
continue bounded production for that identity. Completion during Pause
releases the finished unit without starting its successor. While paused,
moving to a [neighboring passage](decisions/ADR-0073-passage-continuity-and-placement-outcomes.md)
or another chapter changes the target for Resume. Selecting the leaf beside
a paragraph or **Start narration at visible passage** requests playback
immediately.

The [coordinator](../../apps/desktop/src/tts/product-narration-coordinator.ts)
can notify listeners while it stops the previous run. Before registering
a move, it checks that the book is still open and that neither Stop nor a
newer navigation request has superseded the move. Only the current request
can trigger playback after cleanup and placement. A reader placement already
in progress can update the visible position after Stop without restarting
speech. See [navigation and recovery](../product/reader-settings-and-playback-controls.md#navigation-and-recovery).

Before dispatch, Stop cancels the profile check. If a file read outlasts
the five-second cleanup budget, the reader [shows a warning](../development/troubleshooting.md#a-narration-check-is-still-pending-after-stop).
Another book can open once the player and service are stopped. A check
of the same installation may still wait for the read to finish.

After dispatch, cancel a pending Start by its request ID even before
the child is available. Join cancellation and completion under the same
cleanup deadline. A matching terminal receipt can confirm containment
after the child exits. Unknown identities, timeouts and unverified
shutdown leave cleanup unresolved.
[Recovery](hardware-profile-recovery-authority-v1.md) retains the failed
owner until cleanup is verified. A recoverable failure allows at most one
[explicit restart](../product/mvp.md#reliability) from the last heard
checkpoint or, if no audio played, from the original starting position.
On exit, Rust refuses new starts and checks, drops unused tickets and
signals outstanding checks before shutting down the service.

## Distribution and privacy

The Windows core includes Piper and its two voices. The native package
manager requests [Chatterbox v9](decisions/ADR-0079-chatterbox-v9-distribution.md)
only after consent. It uses [public download URLs](../development/release-security-and-distribution.md#optional-chatterbox-acquisition-boundary).
Bind the confirmation to the current request, check it on both sides of
the native host probe and verify the runtime parts and six official model
files before promotion.

Cancellation before the [commit point](decisions/ADR-0057-reader-acquisition-correctness.md#acquisition-cancellation)
preserves the installed tree. Once promotion wins, report the completed
outcome. Observation leaves staging intact. Reclaim only [owned staging](decisions/ADR-0075-optional-staging-reconciliation.md)
and preserve a [sole backup](decisions/ADR-0061-owned-promotion-backup.md).
Removal can outlive book replacement. Delay narration handoff until removal
and old-service cleanup finish.

Reading and inference stay local. Never log book content or prepared text,
or persist generated audio. The [download diagnostic](decisions/ADR-0059-optional-download-diagnostics.md)
is a content-free record in native memory that the user can export explicitly.
See the [trust boundaries](system-diagram.md#privacy-persistence-cancellation-and-bounds)
for network and storage ownership.

## Shared contract authority

[JSON Schema](decisions/ADR-0006-json-schema-contract-authority.md) defines
versioned serialized data. Keep schema versions separate from transport
versions and stable voice identifiers. Regenerate validators and fixtures
through the owning tools. Validate identities, range ordering, lengths and
allowed error codes before admitting data across a boundary.

Book, locator and persisted-state contracts describe durable identity and
position. Session, segment, audio-frame and buffer-status contracts describe
transient work. Audio-frame metadata carries no PCM payload. Capability
and host reports expose bounded facts. Keep process paths, environment
values, private hardware identifiers and raw child output out of the renderer.
