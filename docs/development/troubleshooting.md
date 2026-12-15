# Troubleshooting

For the **installed Windows app**, start with the [Windows troubleshooting
table](../user/windows-release.md#troubleshooting). The checks below also
cover development and automated tests. Reproduce issues with the
[sample book](../portfolio/try-voxleaf.md#run-the-reader-locally-and-generate-the-sample)
and keep [diagnostics free of private content](#safe-diagnostic-boundaries).

| Problem | Start here |
| --- | --- |
| Installation or build failed | [Build messages](setup.md#if-the-build-stops) or [installer verification](../user/windows-release.md#verify-a-release-artifact) |
| Vite reports a port conflict | [Choose a free port for the browser or desktop app](#port-5173-is-already-in-use) |
| The desktop window closes or the book never opens | [Development startup](#native-development-loop) |
| Play is disabled or the wrong voice is selected | [Check the launch mode, profile and device](#narration-controls-are-unavailable) |
| A voice check times out or a warning persists after Stop | [Distinguish a pending check from a failed stop](#a-narration-check-is-still-pending-after-stop) |
| Chatterbox is unavailable | [Download fails with HTTP 404](#chatterbox-download-fails-with-http-404) or [download button is disabled](#chatterbox-download-is-disabled) |
| Audio takes too long or stops | [Check preparation and playback](#playback-and-reader-position) |
| Playback restarts after Stop or jumps when I scroll | [Check navigation and playback](#unexpected-playback-after-stop-or-scrolling) |
| A desktop test fails after the browser passes | [Check the native drivers](#the-browser-passes-but-webview2-cannot-start) |

## Native development loop

### Port 5173 is already in use

Both the browser preview and Tauri start Vite on port 5173 by default.
If you left a preview running, press Ctrl+C in its terminal and retry.
To see which processes are listening on the default and example ports,
run this in PowerShell.

```powershell
Get-NetTCPConnection -State Listen |
  Where-Object { $_.LocalPort -in 5173, 5183 } |
  Select-Object LocalPort, OwningProcess
```

Leave other projects running. If 5183 is free, choose one of the following
options from the repository root. Use a different free port if needed.

**Browser preview.** Run `pnpm.cmd demo --port 5183` and open the URL Vite
prints. Use the same port when checking saved positions and preferences.
The browser keeps separate storage for each origin.

**Windows app.** Tauri starts Vite through `beforeDevCommand` and loads
`devUrl` in WebView2. Set both to the same port for this session. The
following override leaves the [project configuration](../../apps/desktop/src-tauri/tauri.conf.json)
unchanged.

```powershell
$port = 5183
$configPath = Join-Path $env:TEMP ("voxleaf-{0}.conf.json" -f [guid]::NewGuid())
@{
  build = @{
    beforeDevCommand = "pnpm dev --port $port"
    devUrl = "http://127.0.0.1:$port"
  }
} | ConvertTo-Json -Depth 3 |
  Set-Content -LiteralPath $configPath -Encoding ascii -ErrorAction Stop
try {
  pnpm.cmd dev:desktop --config $configPath
} finally {
  Remove-Item -LiteralPath $configPath
}
```

Open the [sample book](../portfolio/try-voxleaf.md#desktop-narration-walkthrough)
in the VoxLeaf window. From the English chapter, choose **Next chapter**
to reach the Spanish chapter. Close the window to end the session. Once
5173 is free, use `pnpm.cmd dev:desktop` again.

### Tauri exits with an `EBUSY` watcher error

Windows can lock the running executable under `src-tauri/target/debug/deps`.
The [Vite configuration](../../apps/desktop/vite.config.ts) excludes
`**/src-tauri/**` so Cargo and Tauri own native file watching.

Stop older development sessions you started with Ctrl+C. From the repository
root, launch one native session. The command builds the workspace packages
and Tauri starts its own Vite server.

```powershell
pnpm.cmd dev:desktop
```

Check that the window stays open and a frontend edit reloads the reader.
Leave the native target directory intact while a process owns it.

### Opening a book stalls at “Preparing the saved reader state”

React StrictMode runs an extra setup and cleanup cycle in development.
Disposing the publication or restoration coordinator during that cycle
can leave the next setup with closed resources. The application defers
final cleanup by one microtask so a matching setup can supersede it.

Restart the development session and reopen the sample. If it still stalls,
check the mount and restoration path from the repository root.

```powershell
pnpm.cmd --filter @voxleaf/desktop exec vitest run src/App.test.tsx -t "does not cancel restoration during the React StrictMode mount probe"
```

Treat a persistent stall as a regression. Preserve saved reader data and
keep restoration enabled.

## Local narration

### Narration controls are unavailable

Check the launch mode first. The [support matrix](../architecture/tts-support-matrix-v2.md#current-matrix)
lists eligible engines, languages and hardware. A compatible host can still
lack the selected runtime.

| Where the problem occurs | What to check | Smallest useful confirmation |
| --- | --- | --- |
| Browser demo | Speech needs the native host. | Open the sample in the [desktop loop](setup.md#run-the-reader-from-source). |
| Development desktop | Verify the [three variables for the selected profile](setup.md#optional-local-speech-profiles) in the launching PowerShell session. Check the interpreter, model root, lock and outbound firewall rule. | Relaunch from that session, select the matching language and check whether Play becomes available. |
| Installed package | The release uses private interpreters. Confirm the packaged Piper core or the verified Chatterbox installation. | Check Piper with the sample first. For Chatterbox, inspect its package status in Settings. |

In a development build, both Piper voices require the [release-core interpreter](setup.md#piper-on-cpu).
The [native supervisor](../../apps/desktop/src-tauri/src/tts_service_supervisor.rs)
rejects a benchmark interpreter even when its voice files match. The
historical version in a profile ID or model directory is intentional.

If development configuration is correct and the service still fails, the
[profile diagnostic](../../apps/desktop/scripts/bilingual-tts-profiles-host.mjs)
accepts a specific profile. For example, on a configured offline Windows
host with Spanish Piper selected, run only that profile.

```powershell
pnpm.cmd --filter @voxleaf/desktop test:tts:bilingual-profiles-exact-host --profile=piper-1-4-2-onnx-cpu-es-es-davefx-medium-v1
```

This builds the native host and exercises the selected service. Check
audible playback separately if that is where the symptom occurs.
Omitting the filter requests all profiles, including development-only Qwen.

### Compatibility is unknown, failed or unavailable

Open a book, then open **Settings → Device compatibility**.

- **Unknown** means the check could not collect all the required information.
- **Failed** means the check itself failed.
- **Unavailable** means no eligible profile matched.

Close other applications using substantial memory, then choose **Check
compatibility again**. Compare the result with the requirements for
[Piper](../architecture/tts-support-matrix-v2.md#piper-on-cpu) or
[Chatterbox](../architecture/tts-support-matrix-v2.md#chatterbox-admission).
Windows can report a smaller allocatable GPU budget than a vendor utility.

Check whether the profile becomes selectable. The desktop rechecks the host
and runtime before starting the child. Never edit stored preferences or
bypass those checks. Changing the narration language can select a matching
Piper voice. Check the active profile before pressing **Play**.

### A narration check is still pending after Stop

VoxLeaf shows a warning if it cannot confirm cleanup within five seconds.
A file read can still hold the installation lock. A new book can open
once the player and service have stopped, but a check of the same
installation may have to wait.

If the app says **Narration could not be stopped**, restart VoxLeaf before
playing another book. For a failed or cancelled check, follow the
[Windows troubleshooting steps](../user/windows-release.md#troubleshooting).

When investigating, track the [profile check](../architecture/decisions/ADR-0083-cancellable-profile-checks.md)
separately from the service. A stopped service cannot confirm that a check
released the lock. See the [Windows comparison](../plans/completed/EXP-0008-cancellable-profile-preflight.md#3-windows-integration-and-the-next-play)
for the held read, the next Play and the late cancellation.

### Chatterbox download fails with HTTP 404

A 404 means a required file could not be found. Check the failed artifact
and the [release assessment](release-security-and-distribution.md#current-assessment).
VoxLeaf requests the three runtime parts and six model files without a
browser session. Keep a verified installation or select a bundled Piper voice.

If a transfer or verification failed, [export the last error](../user/windows-release.md#exporting-a-download-error)
before closing the app. After resolving the reported issue, select
**Review Chatterbox download again** when offered and confirm the download.

### Chatterbox Download is disabled

A pending operation or an unmet compatibility requirement can disable the
download. Wait for any current operation to finish, check the package state,
then recheck compatibility and available disk space. For an absent package,
look for **Review Chatterbox download**. Native code repeats the host check
before acquisition. A failed check must leave the network idle.

Passing these checks can enable the button even when a
[remote file is missing](#chatterbox-download-fails-with-http-404).

### Chatterbox starts slowly or the computer becomes less responsive

A cold load can exceed a minute. Model loading and inference use GPU memory,
RAM and CPU. Installed files consume disk space even when the model is idle.

Confirm the visual reader stays usable while loading. Use **Cancel start**
when available before audio begins or **Stop** during playback. Verify the
supervised process tree exits and releases its GPU allocation. If resource
pressure persists, select Piper explicitly. Avoid launching a second model.

### An installed build appears to use development Python

Check that the package came from the
[Windows release procedure](setup.md#build-the-windows-package).
The [isolation harness](../../apps/desktop/scripts/ordinary-chatterbox-release-host.mjs)
changes the child environment and checks the private runtime paths.
It can exercise the release without uninstalling developer tools.

Missing or invalid package data must prevent that runtime from starting.
Treat a fallback to system Python or a development environment as a
packaging defect.

## Playback and reader position

### Quick start takes longer than expected

Quick start targets about 15 seconds of playable audio. Cold loading and
complete-waveform synthesis affect elapsed time. Check the displayed
loaded duration against the active target, accounting for the
[complete tail and capacity rules](../architecture/decisions/ADR-0004-start-after-audio-lead.md).
If the buffer fills before it reaches the target, choose **Play available
audio** when offered. Use **Cancel start** to end startup without waiting.

### Audio runs out during playback

Generation can fall behind playback, particularly with the
[development-only Qwen profiles](../architecture/decisions/ADR-0051-defer-qwen3-and-prioritize-piper-and-chatterbox.md).
Check the low-water warning, the buffering state at zero and resumption
after refill. Measure underruns against the [MVP](../product/mvp.md)
allowance of five seconds per minute.

Prepared playback offers 1, 2, 5 or 10 minutes of lead. Playback-only pause
can also build lead for the same session. Neither changes model throughput.
Keep the [memory and queue limits](../architecture/adaptive-buffer-authority-v1.md)
intact. If playback is blocked below target, check
[available audio at capacity](../architecture/decisions/ADR-0057-reader-acquisition-correctness.md#capacity-escape).

### Adjacent passages run together or pause twice

If the join occurs between complete units, inspect the
[transition policy](../architecture/decisions/ADR-0021-boundary-aware-audio-transitions.md)
and the next unit's availability. A semantic pause applies only when the
successor is ready. Artificial hard and token splits stay continuous.
An actual buffering gap takes the place of the transition pause.

Check the boundary reason and the **Brief pause between narration passages**
status. Compare the [policy cases](../../apps/desktop/src/tts/playback-transition-policy.test.ts)
with [player behavior](../../apps/desktop/src/tts/pcm-playback.test.ts).
An extra pause after refill points to scheduling. Keep intentional delays
out of the playable-audio count.

### Preparation stops before or between units

If **Restart local narration** appears, wait for the passage and
compatibility check to settle, then select it to retry once. VoxLeaf uses
the last heard checkpoint. If audio never started, it retries from the
original starting point even if you scrolled away. If the app asks for
another profile, select a compatible one in **Settings → Narration**.

For a development diagnosis, inspect the fixed
`data-narration-preparation-failure` value and service
phase. The [coordinator](../../apps/desktop/src/tts/product-narration-coordinator.ts)
requests eight segments at a time. The [preparation limit](../architecture/decisions/ADR-0012-bounded-narration-preparation.md)
is 16. A valid fragment can have zero sentence boundaries while its text
and byte counts remain positive.

| Symptom | Likely boundary | Check |
| --- | --- | --- |
| Service ready, no first unit | Preparation rejected the request or exceeded a resource limit. | Inspect the fixed error and batch size before diagnosing the GPU. |
| Piper fails on expanded text | Numbers and abbreviations can increase spoken duration. | Confirm `narration-piper-v2` for either language. |
| Chatterbox fails on a long unit | A complete waveform can exceed the protocol limit. | Confirm [`narration-chatterbox-v1`](../architecture/decisions/ADR-0032-bound-chatterbox-complete-waveform-units.md). |
| Qwen reaches its generation limit | The development adapter bounds codec output. | Compare the [adapter limit](../architecture/decisions/ADR-0016-rust-owned-stdio-tts-protocol.md) with the live request. |

Protocol v1 admits at most 480,000 samples per unit at 24 kHz, or 20 seconds.
Preserve source ranges and complete waveforms. Never truncate audio, raise
the protocol limit or add automatic retries to hide a failure. Use only
the explicit recovery action offered for the current failure.

### Unexpected playback after Stop or scrolling

Compare the action with the [playback controls](../product/reader-settings-and-playback-controls.md#navigation-and-recovery).

- **Speech resumes after Stop.** If the reader was already moving, it can
  finish displaying the passage. It must stay silent. For a regression
  check, use the [focused Stop case](../plans/completed/EXP-0021-narration-coordinator.md#follow-up-on-reentrant-stop).
  It calls Stop from a coordinator notification before Next reaches the
  reader. In that case the reader should receive no move request and the
  next explicit Play should use the unchanged visible passage.
- **Scrolling changes what you hear.** Check [reader movement](../../apps/desktop/src/reader/ReaderPublication.test.tsx)
  and [coordinator behavior](../../apps/desktop/src/tts/product-narration-coordinator.test.ts).
  Passive scrolling, reflow and automatic following must leave playback
  and the spoken highlight intact. Explicit navigation can change the target.

Closing or replacing a book also cancels the old narration. If you hear
audio from a cancelled run, stop playback and report the
[steps to reproduce it](../../CONTRIBUTING.md#reproduce-the-problem).

## Native WebView2 checks

### The browser passes but WebView2 cannot start

For `webdriver-session-not-created` or `chrome not reachable`, check the
[native drivers](setup.md#native-smoke-prerequisites) against the installed
WebView2 version. From host PowerShell with current workspace builds, run
`pnpm.cmd test:native-startup`. This builds and runs the desktop executable
directly. If the driver cannot open a session, the app still needs testing.

### Highlight or follow assertions fail

Use a text-only synthetic target. A deferred raster can change geometry
during scrolling and invalidate DOM, follow and viewport observations
together. Inspect the fixed observation flags and distinguish highlight
registration from [visible rendering](../architecture/decisions/ADR-0018-reader-experience-stabilization.md).

If a later prepared checkpoint times out after a keyboard action succeeded,
check whether the control was off-screen. The harness checks keyboard
activation separately and uses native click for the repeated action.
Keep assertions intact and isolate the failing case before a broader rerun.

### Vite or a supervised child remains after a check

Inspect only processes owned by the run. Check their executable, creation
time and process ID before cleanup. Confirm teardown and resource release.
Use the [host guidance](testing.md#focused-test-commands) if isolation
interferes with startup or shutdown.

## Safe diagnostic boundaries

Keep the interpreter's outbound block active for local inference. Never
attach private books, prose, rendered text, audio, model paths, process
command lines, private screenshots or raw driver logs. Record only fixed
failure codes, phases, counts and timings under the
[retention policy](evidence-retention.md). A local pass applies only to
the tested configuration. See the [release assessment](release-security-and-distribution.md#current-assessment)
for the scope of installer and live acquisition evidence.
