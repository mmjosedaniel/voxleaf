# Performance budget

Use the [MVP](../product/mvp.md#performance) for user-facing requirements
and the [support matrix](tts-support-matrix-v2.md#piper-on-cpu) for
host admission. A benchmark describes one workload, software build and host.
Record them together so that measurements remain comparable.

## User-visible targets

| Decision | Target |
| --- | --- |
| Startup and automatic recovery after an underrun | 3 seconds of contiguous playable audio |
| Rolling reserve | Request the next complete unit strictly below 15 seconds. Allow overshoot. |
| Low-water warning | At or below 2 seconds during playback while more audio is needed |
| Additional wait once the start target is met | 0 seconds |
| Involuntary buffering during sustained reading | At most 5 seconds per minute |
| Cancellation acknowledgement | Target below 500 ms |
| Stale audio after invalidation | 0 frames played |

For [startup and recovery](decisions/ADR-0089-automatic-piper-buffering.md), use the
[complete shorter remainder](decisions/ADR-0004-start-after-audio-lead.md#decision)
when the end of the requested range is known and all its remaining valid
audio is ready. A temporarily empty text queue cannot establish completion.
If capacity alone blocks further production below target, the user can
[play available audio](decisions/ADR-0057-reader-acquisition-correctness.md#capacity-escape)
without changing the target or discarding the queue.

## Measurements

### Startup latency

The [coordinator](../../apps/desktop/src/tts/product-narration-coordinator.ts)
records `commandToAudibleMs` from the start of a playback request to the
first confirmed output for that run. Delayed confirmation can increase the
reported time. Record model loading, warm-up and initial synthesis separately
when available. The [Windows measurements](../plans/completed/EXP-0030-automatic-piper-buffering.md#windows-observation)
distinguish a new Play after Stop from Resume with the same Piper process.

The [scheduler](../../apps/desktop/src/tts/adaptive-buffer-scheduler.ts)
records `initialPlaybackLeadMs` once when it activates the first unit's
playback rate. The state can already be `playing` while rate preparation
is pending. The [native report](../../apps/desktop/scripts/native-smoke/tts-scenarios.mjs)
copies the stored value into `playableLeadAtStartMs`. Later highlights
and refills do not change that measurement.

The [wait estimate](../../apps/desktop/src/tts/adaptive-preparation.ts) uses
up to eight completed synthesis timings from the current run. It needs at
least one observation and a ready or generating service. Starting a new
run clears the observations. While Piper loads, the player can show that
it is still calculating the estimate.

### Real-time factor

Divide generation time by the duration of generated audio. Report cold and
warm runs separately. A sustained factor below 1.0 means generation outpaces
normal-speed consumption over the measured interval. Report actual underruns
as well, since a mean can hide stalls.

### Buffer depth

Use effective listening time for startup, warning and refill decisions.
[Playback speed](../product/reader-settings-and-playback-controls.md#playback-speed)
applies at complete-unit boundaries. Count the current unit at its active
rate and queued units at the rate that will apply to them. Keep source-frame
accounting for memory and audible progress.

### Underruns

Count each transition from playing to involuntary buffering. Pair depletion
and resume on the scheduler's monotonic clock for the same playback and
refill identity. Leave duration absent if either edge is missing. Report
seconds of buffering per minute of playback. Logical transitions alone
cannot establish physical audibility.

Record [semantic pauses](playback-transition-pause-policy-v1.md) separately.
They add no playable frames and never delay startup or recovery from an
underrun. A low-audio warning alone adds no delay.

### Cancellation latency

Measure from cancellation to the matching native terminal acknowledgement
for the active synthesis and Stop. If generation won the race or the
acknowledgement is missing, leave the sample absent. Report cleanup time
separately. Check for idle playback, zero retained audio, cleared highlighting
and a safe preview or a checkpoint supported by heard audio.

### Memory

Report process-tree RAM and dedicated VRAM separately. Track prepared text,
reserved and retained PCM, transport copies and player work buffers separately
from model memory. The [Chatterbox evaluation](../../benchmarks/tts/README.md#find-an-experiment)
illustrates how measured peaks inform reserves for a fresh start.

## Adaptive buffering policy

The [resource limits](adaptive-buffer-authority-v1.md#simultaneous-resource-limits)
apply simultaneously. At 24 kHz mono float32, 43,200,000 source frames equal
172,800,000 payload bytes or 30 minutes of source audio. A queue of short
units can reach the 256-unit or 256-metadata-entry limit first.

Reserve space for a full 20-second result before dispatch (480,000 frames,
1,920,000 bytes, one unit and one metadata entry). Replace that reservation
with the validated result, or release it on failure, cancellation, timeout
or invalidation. The native handoff and active device buffer are separately
bounded to one unit each. [Time stretching](decisions/ADR-0040-select-repository-wsola-for-boundary-deferred-playback.md)
preserves source limits even when listening duration increases.

## Narration-preparation limits

Only one preparation and one synthesis may be active. The service queues
no further synthesis. The desktop retains at most one batch of 16 segments,
8,192 narration code points, 24,576 UTF-8 bytes and 64 sentences. The
[preparation limits](narration-preparation-limits-v1.md) also bound internal
lookahead, retained entries, parsing and normalization.

- [Traversal v2](decisions/ADR-0057-reader-acquisition-correctness.md#narration-traversal-v2)
  allows 16,384 source positions per window and `4*S + 16,384` inspections
  per request for `S` admitted source positions. Count replays. Report
  actual inspections separately from the conservative work allowance.
- Aim to check cancellation every 512 work units and yield every 4,096.
  The respective hard maxima are 1,024 and 8,192 work units.
- Check Unicode code points and UTF-8 bytes independently. Apply the selected
  [bilingual rules](bilingual-narration-authority-v2.md) and
  [Piper packing limits](piper-narration-preparation-profile-v2.md).
  Text limits cannot guarantee the length of a generated waveform.
  Reject oversized audio without truncation.

## Visual-reader reference limits

Render one spine document incrementally, yielding between batches of up to
250 semantic blocks. Accept at most 10,000 blocks and 80,000 projected live
DOM nodes. Reject either excess as `chapter-too-large` before partial rendering
and preserve the last valid locator. The publication-wide ingestion limit
serves a different purpose.

The following reference limits apply to synthetic fixtures on Windows x64.
The observations come from the original Chromium prototype. Its measurements
do not establish current performance on another host.

| Reader metric                          | Accepted maximum | Observed at 10,000 blocks |
| -------------------------------------- | ---------------: | ------------------------: |
| First useful 250-block batch           |            50 ms |                    9.7 ms |
| Longest batch script work              |            16 ms |                   12.8 ms |
| Deep target ready and aligned          |         1,000 ms |                  587.8 ms |
| Complete incremental append            |         1,000 ms |                  654.3 ms |
| Preference reflow and realignment      |           250 ms |                  132.5 ms |
| Live DOM nodes                         |           80,000 |                    78,123 |
| DOM-only Chromium working-set increase |          144 MiB |                 111.8 MiB |

[Raster decoding](decisions/ADR-0010-bounded-raster-image-decode.md) allows
one decode at a time, eight live sources and 16,777,216 aggregate live pixels.
The near-cap test uses eight 1,448 × 1,448 PNGs. Its reference ceilings are
150 ms for sequential decoding and 112 MiB of working-set growth. The
combined reader and image fixture allows 208 MiB of growth.

### Measuring the reader

From Windows PowerShell, [prepare the workspace](../development/setup.md#prepare-the-workspace)
and choose the path you want to measure. Each command builds the shared packages.

| Target | Prerequisites | Command |
| --- | --- | --- |
| Chromium fixtures and application | Run `pnpm.cmd test:browser:install` once. Leave port 4174 free. | `pnpm.cmd benchmark:reader` |
| Windows WebView2 | Set up the [native drivers](../development/setup.md#native-smoke-prerequisites). | `pnpm.cmd benchmark:reader:native` |

Both commands use synthetic content and report timings, counts and resource
use. The native command builds and launches the Tauri executable directly.
Measure installation separately. These benchmarks run outside
`pnpm.cmd check` and CI.

- Measure first-batch script time separately from file selection through
  first content, which includes file transfer, hashing, ingestion and preflight.
- Measure reflow from the scale action until the requested scale and the same
  noninitial locator settle at the reading line. Apply the 250 ms threshold
  in Chromium and WebView2.
- Record target readiness, append time and DOM counts. Separate incremental
  renderer memory from full application growth. Native working set covers
  only the known driver and recursive children. Use page-scoped WebView2
  observations for DOM and heap.
- Repeat open, navigation, image and close cycles and check recovery after
  an over-limit input. Check for surviving reader nodes, observers, Blob
  URLs or continuing storage writes after close. Compare first and last
  closed heap and working set.

### Historical observations

The original synthetic stress cases explain the [reader limits](decisions/ADR-0008-visual-reader-architecture.md).
A single synchronous 10,000-block render took 124.3 ms. At 20,000 blocks,
the incremental path reached 156,251 nodes, 20.7 ms maximum batch work and
1,213.4 ms target readiness. At 50,000 blocks it reached 390,623 nodes and
425.9 MiB working-set growth. The eight-image fixture used 16,773,632 live
pixels, 64.4 ms and 80.9 MiB. Combined with 10,000 blocks it used 174.8 MiB.

The production reference runs used the original reflow measurement method.
Keep their results separate from new runs using the settled-locator endpoint.

| Original run | Longest batch | Deep target | Append | Reflow | Selection to first content |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chromium | 7.2 ms | 795.1 ms | 761.2 ms | 101.3 ms | 128.5 ms |
| WebView2 | 8.8 ms | 282.6 ms | 303.4 ms | 102.4 ms | 159.9 ms |

## Benchmark reporting

Keep [content-safe summaries](../development/evidence-retention.md) tied
to the measured artifacts and host. Exclude book text, generated audio,
model weights, private paths and raw traces. The standalone batch and
dual-worker runners are retired. See [recovery](../development/benchmark-safety-v1.md)
for an interrupted historical session.

For historical results use the [TTS experiments](../../benchmarks/tts/README.md#find-an-experiment)
and [playback comparison](../../benchmarks/playback/boundary-deferred-v3-result.json).
Earlier Qwen experiments describe development profiles. Use the targets
above to assess current playback on the actual profile under test.
