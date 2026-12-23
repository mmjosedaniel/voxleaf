# Troubleshooting

For the **installed Windows app**, start with the [Windows troubleshooting
table](../user/windows-release.md#troubleshooting). The checks below also
cover development and automated tests. Reproduce issues with the
[sample book](../portfolio/try-voxleaf.md#run-the-reader-locally-and-generate-the-sample)
and keep [diagnostics free of private content](#safe-diagnostic-boundaries).

| Problem | Start here |
| --- | --- |
| Installation or build failed | [Build messages](setup.md#if-the-build-stops), [installer verification](../user/windows-release.md#verify-a-release-artifact) or [WebView2 setup](../user/windows-release.md#install) |
| Vite reports a port conflict | [Choose a free port for the browser or desktop app](#port-5173-is-already-in-use) |
| The desktop window closes or the book never opens | [Development startup](#native-development-loop) |
| VoxLeaf rejects a particular EPUB | [Check the file](../user/windows-release.md#if-a-book-will-not-open) and [trace the rejection](#one-epub-is-rejected) |
| Play is disabled or the wrong voice is selected | [Check the launch mode, profile and device](#narration-controls-are-unavailable) |
| A voice check times out or a warning persists after Stop | [Distinguish a pending check from a failed stop](#a-narration-check-is-still-pending-after-stop) |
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

### One EPUB is rejected

First separate a missing or inaccessible file from an ingestion error.
Reproduce the structure with a [synthetic EPUB](testing.md#synthetic-epubs-and-package-boundaries).
Trace the [public result](../../packages/epub/src/public/epub-result.ts) to the
[desktop message](../../apps/desktop/src/publication/local-publication-open.ts).
For example, a malformed NCX can yield `invalid-input` even when another
reader opens the book. An unsupported layout yields `unsupported-input`.
Check the [EPUB 2 navigation rules](../architecture/decisions/ADR-0048-admit-bounded-epub2-and-ncx-compatibility.md)
before changing the parser. Keep private books and their metadata out of reports.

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

Check the launch mode first. Under **Settings → Narration**, select
**English · Joe** or **Spanish · Davefx**. Check the [requirements for that voice](../architecture/tts-support-matrix-v2.md#piper-on-cpu).
A PC can qualify for one voice but lack the resources for the other.

| Where the problem occurs | What to check | Smallest useful confirmation |
| --- | --- | --- |
| Browser demo | Speech needs the native host. | Open the sample in the [desktop loop](setup.md#run-the-reader-from-source). |
| Development desktop | Check the [Piper core and all three voice files](setup.md#piper-on-cpu). Any [manual setting](setup.md#manual-profile-settings) disables detection for that language, even if the other two variables are missing. | Relaunch with `pnpm.cmd dev:desktop`, select the matching language and check whether Play becomes available. |
| Installed package | Both voices are bundled. Development environment variables have no effect. | Try [both passages](../portfolio/try-voxleaf.md#desktop-narration-walkthrough) and check for [voice warnings](../user/windows-release.md#troubleshooting) in each language. |

In a development build, both Piper voices require the [release-core interpreter](setup.md#piper-on-cpu).
The [native supervisor](../../apps/desktop/src-tauri/src/tts_service_supervisor.rs)
rejects a benchmark interpreter even when its voice files match. The
historical version in a profile ID or model directory is intentional.

If the service still fails, check the lock and outbound firewall rule.
The [profile diagnostic](../../apps/desktop/scripts/bilingual-tts-profiles-host.mjs)
runs separately from `dev:desktop`. [Set its variables manually](setup.md#manual-profile-settings)
in the same session. For example, on an offline Windows host configured
for Spanish Piper, run only that profile.

```powershell
pnpm.cmd --filter @voxleaf/desktop test:tts:bilingual-profiles-exact-host --profile=piper-1-4-2-onnx-cpu-es-es-davefx-medium-v1
```

This builds the native host and exercises the selected service. Check
audible playback separately if that is where the symptom occurs.
Omitting the filter requests both Piper profiles.

### Compatibility is unknown, failed or unavailable

Open a book and check the selected voice in **Settings → Narration**.
If a check needs attention, guidance appears below the voices.

- **Checking voice…** means the current selection has no settled result yet.
- Wait for any busy check to finish. Use **Retry** if offered after a failure.
- A device warning points to the resource or platform requirement to check.
- **Voice not configured** can appear even on a compatible PC. Check the
  [files for the active voice](setup.md#piper-on-cpu) in development or
  [repair the installed app](../user/windows-release.md#repair-or-replace-a-version).

Compare the result with the [requirements for the selected voice](../architecture/tts-support-matrix-v2.md#piper-on-cpu).
If available RAM is low, close other memory-intensive applications.
For a storage warning, check the drive containing `%LOCALAPPDATA%`.
Moving the EPUB to another drive may leave the warning unchanged.
After freeing resources, select **Retry** if offered. Once the warning
clears, close Settings and press **Play**. The desktop rechecks the host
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

### An installed build appears to use development Python

Check that the package came from the
[Windows release procedure](setup.md#build-the-windows-package).
The [layout harness](../../apps/desktop/scripts/tts-adapter-layout-host.mjs)
checks private interpreter paths for a verified local NSIS build. Keep the
matching installer, `.evidence.json` and `.build-authority.json` in the
build's NSIS output directory. The historical v4 record applies only to
its original binary. On `desktop-binary-identity`, check the executable,
installer and core against the same build before retrying.

Missing or invalid package data must prevent that runtime from starting.
Treat a fallback to system Python or a development environment as a
packaging defect.

## Playback and reader position

### Playback takes longer than expected

The 3-second startup target measures speech ready to play. Loading Piper
and generating the first complete passages take time. After Stop, the next
Play starts a new process. The player reports startup and buffering states.
The [startup measurement](../architecture/performance-budget.md#startup-latency)
allows for a [complete shorter ending](../architecture/decisions/ADR-0089-automatic-piper-buffering.md#decision).
If the buffer fills before it reaches the target, choose **Play available
audio** when offered. Use **Cancel start** to end startup without waiting.

### Audio runs out during playback

The reader requests another whole unit below 15 seconds of playable audio.
At 2 seconds or less, a warning means more audio is needed. If generation
falls behind and audio runs out, playback resumes at 3 seconds or with a
complete shorter ending. Measure against the [MVP](../product/mvp.md)
allowance of five seconds of involuntary buffering per minute.

During Pause, Piper can still finish whole units for the same session.
The last unit can take the reserve above 15 seconds. Resume can use
the retained audio immediately.
Keep the [memory and queue limits](../architecture/adaptive-buffer-authority-v1.md#simultaneous-resource-limits)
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
original starting point even if you scrolled away.

For a development diagnosis, inspect the fixed
`data-narration-preparation-failure` value and service
phase. The [coordinator](../../apps/desktop/src/tts/product-narration-coordinator.ts)
requests eight segments at a time. The [preparation limit](../architecture/decisions/ADR-0012-bounded-narration-preparation.md)
is 16. A valid fragment can have zero sentence boundaries while its text
and byte counts remain positive.

| Symptom | Likely boundary | Check |
| --- | --- | --- |
| Service ready, no first unit | Preparation rejected the request or exceeded a resource limit. | Inspect the fixed error and batch size. |
| Piper fails on expanded text | Numbers and abbreviations can increase spoken duration. | Confirm `narration-piper-v2` for either language. |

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

If a checkpoint restart times out after a keyboard action succeeded,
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
for the scope of installer evidence.
