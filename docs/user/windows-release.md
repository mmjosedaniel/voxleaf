# VoxLeaf for Windows

VoxLeaf 0.1.0 reads local EPUB books aloud in English and Spanish on
64-bit Windows. **Piper is included.** You can read and listen offline
without a separate graphics card or a voice download.

[Verify the installer](#verify-a-release-artifact) · [Install](#install) ·
[Listen with Piper](#listen-with-piper) ·
[Fix a problem](#troubleshooting) · [Uninstall](#uninstall)

VoxLeaf is in Alpha. Its unsigned installer is for controlled local
evaluation. There is no trusted public installer. Use an authorized copy
of the Windows setup file.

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

**Upgrading from an older Alpha?** Previously downloaded Chatterbox files
stay on disk. To reclaim that space, use **Remove Chatterbox** in the old
app's Settings before upgrading. This version cannot manage those files.
Your language stays selected. An old voice selection cannot start playback.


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
2. Piper uses **joe** for English and **davefx** for Spanish automatically.
   Check the [voice requirements](#piper-requirements) if your preferred voice is unavailable.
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

## Troubleshooting

| Symptom | Next step |
| --- | --- |
| **Settings** is missing | Open a supported EPUB and wait for the book to appear. |
| **Play** is unavailable | Check that you are in the Windows app. Select **Show narration details** and review **Settings → Device compatibility**. Check the language and voice. Free resources if needed, then select **Check compatibility again**. |
| A narration check failed, timed out or was cancelled | If another check is running, wait for it to finish. Open **Settings → Device compatibility**, select **Check compatibility again**, then press **Play** when available. |
| A previous narration check did not confirm cleanup in time | You can keep reading or open another book. The warning clears when the old check finishes. Starting the same voice again may take longer while VoxLeaf finishes reading its files. |
| “Narration could not be stopped” | Restart VoxLeaf before playing another book. |
| The highlight moves but I hear nothing | Check **Volume** in the narration bar. At 0% the voice is silent. |
| Narration failed | **Restart local narration**, when offered, retries once from your last listening position. If audio never started, it uses your original starting point, even if you scrolled away. |
| The voice reads the wrong language | Stop playback and [choose the language](#listen-with-piper) for the current passage. |

## Repair or replace a version

Close VoxLeaf. Run the same installer again to repair it, or run a newer
installer to upgrade. Updates are manual and downgrades are blocked.
Repair and replacement preserve preferences, reading positions, recovery
state and separately installed Chatterbox files. Generated speech stays
in memory only.

## Uninstall

Uninstalling leaves your EPUBs and any previously downloaded voice packages
alone. Keep the preferences and recovery checkbox clear to preserve settings
and reading positions. Selecting it also removes saved positions.

### Silent uninstall

Silent removal preserves your data by default. Only
`/REMOVE_PREFERENCES_AND_RECOVERY=1` requests removal of preferences,
reading positions and recovery state. The old `/REMOVE_APP_DATA=1` and
`/REMOVE_CHATTERBOX_DATA=1` switches are ignored. Repair and upgrades
always preserve that state.
