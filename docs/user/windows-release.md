# VoxLeaf for Windows

VoxLeaf 0.1.0 reads local EPUB books aloud in English and Spanish on
64-bit Windows. **Piper is included.** You can read and listen offline
without a separate graphics card or a voice download.

[Verify the installer](#verify-a-release-artifact) · [Install](#install) ·
[Listen with Piper](#listen-with-piper) · [Chatterbox availability](#optional-chatterbox-download) ·
[Fix a problem](#troubleshooting) · [Uninstall](#uninstall)

VoxLeaf is in Alpha. Its unsigned installer is for controlled local
evaluation. There is no trusted public installer. Use an authorized copy
of the Windows setup file. Files named `chatterbox-runtime-vN` contain
only optional voice components.

## Verify a release artifact

Keep these two files from the same build in one folder. Each rebuild has
its own checksum.

- `VoxLeaf_0.1.0_x64-setup.exe`
- `VoxLeaf_0.1.0_x64-setup.exe.sha256`

Open PowerShell in that folder and run the following block.

```powershell
& {
    $installer = ".\VoxLeaf_0.1.0_x64-setup.exe"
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
`Get-AuthenticodeSignature .\VoxLeaf_0.1.0_x64-setup.exe` in the same
folder. Require `Valid` and verify the expected publisher.

## Install

1. Use only an authorized Alpha build for local evaluation.
   [Verify your installer](#verify-a-release-artifact) and keep Windows security
   warnings enabled. Stay online during setup if you need Microsoft Edge WebView2.
2. Run `VoxLeaf_0.1.0_x64-setup.exe` and follow the prompts. VoxLeaf installs
   for your Windows account under Local App Data. You can leave your firewall
   and `PATH` unchanged. You need neither administrator access nor developer tools.
3. Launch VoxLeaf. Choose **Open a book** and select a local, reflowable EPUB
   without DRM. **Settings** appears once the book is ready. Check the
   installed version under **Settings → About**.

## Listen with Piper

1. Open **Settings → Narration**. Set **Narration language** to match the
   passage. Switching chapters or languages in the book leaves this choice
   unchanged.
2. Under **Local narration profile**, choose **joe** for English or
   **davefx** for Spanish. Check the [voice requirements](#piper-requirements)
   if your preferred voice is unavailable.
3. Select **Quick start**, close Settings, scroll to a passage and press
   **Play**. Follow the highlight as you listen.

| To… | Do this |
| --- | --- |
| Look back while listening | Scroll through the book. Playback continues at the original passage. |
| Start at a paragraph | Select the leaf beside it. Narration starts there even if you paused. Clicking the text leaves playback unchanged. |
| Take a break | Press **Pause**, then **Resume** to continue listening where you paused. |
| Start where you scrolled while paused | Select **Show narration details**, then **Start narration at visible passage**. **Resume** alone returns to where you paused. |
| Move one passage while paused | Open **Show narration details**. Choose **Previous narration passage** or **Next narration passage**, then press **Resume**. |
| Start somewhere else after stopping | Press **Stop**, scroll to the passage and press **Play**. |
| Slow the voice down | Change **Playback speed** in the narration bar. The new speed applies from the next audio segment. |
| Return after closing VoxLeaf | Choose **Open a book** and select the same EPUB again. |

**Quick start** aims to have about 15 seconds of speech ready to play.
The wait depends on your computer. For more audio up front, select
**Prepared playback** in Settings and choose 1, 2, 5 or 10 minutes.
A shorter ending can play once it is fully prepared. If the buffer fills
before reaching the target, choose **Play available audio** when offered.

### Piper requirements

Check **Settings → Device compatibility** for the selected voice. These are
the minimum resources needed to start narration. Keep the listed space
free on the drive where VoxLeaf stores its voice data.

| Voice | Logical processors | Total RAM | Available RAM | Free space |
| --- | ---: | ---: | ---: | ---: |
| English (joe) | 4 | 8,192 MiB | 2,460 MiB | 2,215 MiB |
| Spanish (davefx) | 1 | 6,537 MiB | 2,441 MiB | 2,214 MiB |

## Optional Chatterbox download

**New Chatterbox v9 downloads are currently unavailable.** Settings may
offer the download, but the three runtime files are unavailable at the
addresses VoxLeaf uses. Signing in to GitHub in a browser will not help.
V9 is the only supported download. [Use a bundled Piper voice](#listen-with-piper)
while you wait.

If you have a verified v9 installation on a compatible computer, you can
use it offline. In **Settings → Narration → Chatterbox quality voice**,
select **Activate Chatterbox** if offered. Close Settings and press **Play**.
Keep the installed files if you want to use the voice again.

For licences, open `resources/release/optional/chatterbox/THIRD-PARTY-NOTICES.md`
in the VoxLeaf installation folder. Its download conditions refer to v2.

### Before downloading

**Keep only one copy of VoxLeaf running** while downloading, installing,
verifying or removing Chatterbox. Opening a second copy can interrupt an
active download by clearing temporary files.

Open **Settings** and review **Device compatibility**. VoxLeaf checks the
computer again before transferring files. The default NVIDIA device and
driver must support the packaged CUDA runtime.

| Resource | Requirement |
| --- | --- |
| CPU | At least 8 logical processors |
| NVIDIA GPU | CUDA compute capability 12.0 with BF16 support and a driver compatible with CUDA 12.8 |
| Dedicated GPU memory (VRAM) | 5,632 MiB total and 4,668 MiB available. An 8 GB GPU is recommended. |
| System memory (RAM) | 24,576 MiB total and 7,042 MiB available |
| Storage for download | At least 20 GB free on the drive where VoxLeaf keeps its data |

A 6 GB GPU can qualify if it meets the other requirements. VoxLeaf checks
available RAM and VRAM separately before a download or a new start. Closing
other applications can free memory.

The v9 download is about 8.24 GB. The installed files occupy about 8.24 GB
and temporary space can reach 13.27 GB. Settings shows the exact amounts
before you confirm. Older retained packages can take up additional space.

### Download and activate Chatterbox

These steps apply once [public downloads resume](#optional-chatterbox-download).

1. Under **Settings** → **Narration** → **Chatterbox quality voice**, select
   **Review Chatterbox download**. Review the requirements and licences.
2. Select **Download Chatterbox** to fetch the runtime and six voice model
   files. VoxLeaf verifies them before installation.
3. After installation, select **Activate Chatterbox**. Close Settings and
   press **Play**.

The first start after launching VoxLeaf includes file checks and model
loading. It can take over a minute and temporarily slow down your computer.
You can keep reading while the voice loads.

### Cancel a download or stop narration

- Before confirming, choose **Cancel** to leave without downloading.
- During transfer or verification, choose **Cancel download** to discard
  incomplete files for this attempt. A later attempt starts over. Verified
  installations remain intact.
- While the voice loads, use **Cancel start** when available. Once playback
  begins, use **Stop**. Both leave Chatterbox installed.

### Remove Chatterbox

To free disk space, choose **Remove Chatterbox** in Settings. This removes
the current and retained VoxLeaf Chatterbox packages and their temporary
files. Piper, books, preferences and reading positions remain available.
You can reinstall Chatterbox only after public downloads resume.

## Troubleshooting

| Symptom | Next step |
| --- | --- |
| **Settings** is missing | Open a supported EPUB and wait for the book to appear. |
| **Play** is unavailable | Check that you are in the Windows app. Select **Show narration details** and review **Settings → Device compatibility**. Check the language and voice. Free resources if needed, then select **Check compatibility again**. |
| A narration check failed, timed out or was cancelled | If another check is running, wait for it to finish. Open **Settings → Device compatibility**, select **Check compatibility again**, then press **Play** when available. |
| A previous narration check did not confirm cleanup in time | You can keep reading or open another book. The warning clears when the old check finishes. Starting the same voice again may take longer while VoxLeaf finishes reading its files. |
| “Narration could not be stopped” | Restart VoxLeaf before playing another book. |
| The highlight moves but I hear nothing | Check **Volume** in the narration bar. At 0% the voice is silent. |
| Narration failed | **Restart local narration**, when offered, retries once from your last listening position. If audio never started, it uses your original starting point, even if you scrolled away. If prompted, choose a compatible profile in Settings. |
| The voice reads the wrong language | Stop playback and [choose the language and voice](#listen-with-piper) for the current passage. |
| Chatterbox will not start | Check [hardware and space](#before-downloading). To keep listening, select a compatible Piper voice manually. |
| Chatterbox download failed (HTTP 404) | The [runtime files are unavailable](#optional-chatterbox-download). Keep any verified v9 installation and choose Piper. |
| Another download error | [Export the error](#exporting-a-download-error) if needed. Once downloads are available, check the connection and free space before selecting **Review Chatterbox download again** and confirming. |
| Removal failed | Close applications using the files and try **Remove Chatterbox** again. |

### Exporting a download error

Before closing VoxLeaf, expand **Download troubleshooting** under
**Chatterbox quality voice** and choose **Export last download error**.
The download interface saves `voxleaf-download-error.json` locally.
VoxLeaf sends nothing automatically.

Only the latest transfer or verification failure is held in memory. A
retry or status check preserves it until another failure replaces it or
you close VoxLeaf. Cancelling or failing a compatibility check creates no
report. The file can include versions, byte counts, timing, artifact
identifiers and numeric error codes. It excludes URLs, paths, free-form
messages, response bodies, credentials, book text and audio.

## Repair or replace a version

Close VoxLeaf. Run the same installer again to repair it, or run a newer
installer to upgrade. Updates are manual and downgrades are blocked.
Repair and replacement preserve preferences, reading positions, recovery
state and separately installed Chatterbox files. Generated speech stays
in memory only.

## Uninstall

In Windows **Installed apps**, choose VoxLeaf and select **Uninstall**.
Review the two independent choices before proceeding. To keep an installed
voice while downloads are unavailable, clear **Remove Chatterbox optional data**.

| Choice | Default | Effect if selected |
| --- | --- | --- |
| Remove Chatterbox optional data, when present | Selected | Frees space used by all retained packages. Using Chatterbox again requires a new download. |
| Remove preferences, reading positions and recovery state | Cleared | Removes your saved settings and places in books. |

Your EPUB files remain untouched. If you keep Chatterbox, reinstall the
same VoxLeaf product, open a book and use **Remove Chatterbox** in Settings
to remove the files later. Avoid deleting Local App Data folders manually.

### Silent uninstall

Silent uninstall preserves both kinds of data by default. Only the exact
value `1` requests removal. The first two options can be combined.

| Uninstaller option | Data to remove |
| --- | --- |
| `/REMOVE_CHATTERBOX_DATA=1` | Chatterbox only |
| `/REMOVE_PREFERENCES_AND_RECOVERY=1` | Preferences, reading positions and recovery state only |
| `/REMOVE_APP_DATA=1` | Both kinds of data (legacy option) |
