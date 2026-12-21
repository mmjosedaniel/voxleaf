# Development setup

| Goal | Start here | Piper voices |
| --- | --- | --- |
| Try reading in a browser | [Run the preview](../portfolio/try-voxleaf.md#run-the-reader-locally-and-generate-the-sample) with Node.js and pnpm. | The preview has no speech. |
| Use an existing Windows installer | [Verify and install it](../user/windows-release.md#verify-a-release-artifact). No build tools are needed. | Both included. |
| Run the Windows app from source | [Start the desktop app](#run-the-reader-from-source). | [Prepare one or both voices](#piper-on-cpu) once. Skip this for reading only. |
| Build the installer | [Prepare the workspace](#prepare-the-workspace) with the [Windows tools](#prerequisite-version-matrix). | [Download both voices](#download-the-piper-voices), then [build and check the installer](#create-and-check-the-installer). |

## Build the Windows package

Build `VoxLeaf_<version>_x64-setup.exe` with English and Spanish Piper voices.
For local MSIX testing, use the [separate build](#build-the-local-msix).
The installer is unsigned and intended for controlled local evaluation.
See [what the installer includes](../architecture/system-diagram.md#installation).

Use **PowerShell on Windows x64** with internet access for the first build.
You can start from PowerShell 7. The packaging command calls Windows
PowerShell 5.1 and checks its own Authenticode module before compiling
the desktop app. Leave the system module paths unchanged. You can skip
the browser preview, development voice settings and test drivers. Piper runs on the CPU.

### Prerequisite version matrix

Use the Windows x64 downloads. After installing the tools, open a new
PowerShell window so it can find them.

| Tool | What to install |
| --- | --- |
| Windows build tools | [Visual Studio Build Tools 2022](https://learn.microsoft.com/en-us/visualstudio/releases/2022/release-history) with **Desktop development with C++** and the Windows SDK |
| Desktop runtime | Use the [Microsoft Edge WebView2 Evergreen Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) already on Windows. Install it if missing before running from source. |
| Node.js and pnpm | [Node.js 24.18.0](https://nodejs.org/en/blog/release/v24.18.0) and [pnpm 11.15.1 via Corepack](#select-the-pinned-tools) |
| Python | [CPython 3.12.10](https://www.python.org/downloads/release/python-31210/), Windows installer (64-bit) |
| uv | Extract `uv.exe` from the [uv 0.11.29 Windows x64 archive](https://github.com/astral-sh/uv/releases/tag/0.11.29) into a folder on your `PATH`. For dependency audits, extract `uvx.exe` from the same archive to that folder too. |
| Rust | [rustup](https://rustup.rs/) with the MSVC toolchain. The [project configuration](../../rust-toolchain.toml) selects Rust 1.97.1, Cargo, rustfmt and Clippy. |

**WebView2 on the target PC.** The [Tauri release configuration](../../apps/desktop/src-tauri/tauri.release.conf.json)
embeds Microsoft's small setup program (`embedBootstrapper`). If the runtime
is missing, setup needs Internet access to download it. On an offline PC
that lacks WebView2, run Microsoft's [Evergreen Standalone Installer for x64](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution#offline-deployment)
first. The packaged app includes its own Python runtime and both voices.

### Prepare the workspace

1. Download or clone the repository into a short local path such as
   `C:\src\voxleaf`. Open PowerShell in the folder containing `pnpm-workspace.yaml`.
   Run the commands there one at a time. Stop if a command fails.

   **Installer only.** As soon as Node.js is available, check the checkout
   path before installing dependencies or downloading the Piper voices.

   ```powershell
   node apps/desktop/scripts/windows-release.mjs check --for-installer
   ```

   If the path is too long, use a shorter checkout within the limit shown
   and retry. The [validator](../../apps/desktop/scripts/windows-release.mjs)
   calculates the limit from the current resources and Piper manifest.
   The same check runs before packaging. The NSIS path limit does not
   apply to the [browser demo](../portfolio/try-voxleaf.md).

2. Check the tool versions against the table above.

   ```powershell
   node --version
   pnpm.cmd --version
   uv --version
   rustc -vV
   ```

   If pnpm is missing or reports a different version, [select the pinned tools](#select-the-pinned-tools).
   Rust should report `host: x86_64-pc-windows-msvc`. Leave Cargo's target
   and output directory at their defaults.

3. Install the project dependencies and build the shared packages.

   ```powershell
   pnpm.cmd install --frozen-lockfile
   pnpm.cmd build:packages
   uv sync --project services/tts --locked
   ```

### Download the Piper voices

The voice files are separate from the repository. Open the
[English voice (joe)](https://huggingface.co/rhasspy/piper-voices/tree/0d907f158acc877ddeebcbf827659ee13bea8bcd/en/en_US/joe/medium) and
[Spanish voice (davefx)](https://huggingface.co/rhasspy/piper-voices/tree/0d907f158acc877ddeebcbf827659ee13bea8bcd/es/es_ES/davefx/medium)
folders on Hugging Face. Use the linked versions even if newer ones are available.

For the installer, download both voices. For
[development](#piper-on-cpu), download just the languages you plan to use.
Create the corresponding folders below inside the repository. Save each
voice's three files together, including `MODEL_CARD` without a `.txt` extension.

```text
models/tts/
├── piper-1.4.2-en_US-joe-medium-0d907f1/
│   ├── en_US-joe-medium.onnx
│   ├── en_US-joe-medium.onnx.json
│   └── MODEL_CARD
└── piper-1.4.2-es_ES-davefx-medium-0d907f1/
    ├── es_ES-davefx-medium.onnx
    ├── es_ES-davefx-medium.onnx.json
    └── MODEL_CARD
```

### Create and check the installer

1. Build the installer. This command bundles the app and both Piper voices.
   The first build downloads the remaining runtime and source files.

   ```powershell
   pnpm.cmd package:windows
   ```

   Wait for `windows-release:built`. The lines starting with `installer=`
   and `checksum=` show where the build saved your files. The build also
   writes `.build-authority.json` and `.evidence.json` beside the installer.
   Preserve the [v4 receipt](../../apps/desktop/src-tauri/release/windows-package-evidence-v4.json)
   and earlier records as historical evidence.

2. Check the Windows package configuration and the bundled Piper manifest.

   ```powershell
   pnpm.cmd package:windows:check
   ```

   A successful check prints `windows-release:current`. This checks the
   inputs. If you change the [bundled guide](../user/windows-release.md)
   or another packaged resource, rebuild the installer to include the edit.

3. Open `apps/desktop/src-tauri/target/release/bundle/nsis/`. Keep
   `VoxLeaf_<version>_x64-setup.exe` and `VoxLeaf_<version>_x64-setup.exe.sha256`
   together. In that folder, [verify the checksum](../user/windows-release.md#verify-a-release-artifact).
   If it matches, [install VoxLeaf](../user/windows-release.md#install)
   and [try both voices](../portfolio/try-voxleaf.md#desktop-narration-walkthrough).

### If the build stops

| Message | What to check |
| --- | --- |
| `ERR_PNPM_UNSUPPORTED_ENGINE` | [Check which Node.js and pnpm versions PowerShell is using](#select-the-pinned-tools). |
| `piper-core-artifact-invalid` | Compare all six [voice files](#download-the-piper-voices) with the folder layout above. The build checks their sizes and SHA-256 hashes against the [source manifest](../../services/tts/release/core/source-manifest-v1.json). |
| `piper-core-staging-failed` | Check for an existing staging directory and make sure the build can write to the destination. Deep ONNX Runtime paths can reach the Windows path limit. Try a fresh checkout under a [short path](#prepare-the-workspace). |
| `piper-core-recovery-required` | Wait for other builds to finish. Keep the output and any `.previous` backup. [Check for conflicting copies or unexpected file types](#recover-an-interrupted-piper-build) before retrying. |
| `piper-core-runtime-manifest-stale` | Check the pinned tools, local service sources and lock against the same revision. [Review the payload changes](#build-the-piper-core-payload) before regenerating any release records. |
| `windows-release:nsis-source-path-too-long` | Use a [shorter checkout path](#prepare-the-workspace) within the limit shown in the message and retry the installer command. You can still run `pnpm.cmd package:windows:check` on an existing core. |
| `windows-release-cargo-layout` | Confirm that `rustc -vV` reports `x86_64-pc-windows-msvc` as the host. Look for Cargo settings that override the target or output directory. |
| `Get-AuthenticodeSignature` or `Microsoft.PowerShell.Security` fails | In Windows PowerShell 5.1, check that `Get-AuthenticodeSignature -LiteralPath .\scripts\build-windows-release.ps1` returns a status. The build imports the module shipped with that host. If verification stops, treat the build as incomplete even if an installer exists. |

## Select the pinned tools

Check `node --version` and `pnpm.cmd --version` at the repository root.
If pnpm is missing, use the Corepack bundled with Node.js 24.18.0 to
enable the project version.

```powershell
corepack.cmd enable pnpm
corepack.cmd prepare pnpm@11.15.1 --activate
pnpm.cmd --version
```

If another pnpm takes precedence or reports `ERR_PNPM_UNSUPPORTED_ENGINE`,
use the Corepack shim for the pinned Node version. For nvm-windows with
that version installed, this selects both tools in the current shell only.

```powershell
$version = (Get-Content -LiteralPath .nvmrc -Raw).Trim().TrimStart('v')
$nodeDir = Join-Path $env:NVM_HOME "v$version"
$shims = Join-Path $nodeDir 'node_modules\corepack\shims'
$env:Path = "$shims;$nodeDir;$env:Path"
node --version
pnpm.cmd --version
```

Confirm both versions against the [version table](#prerequisite-version-matrix).
Corepack reads the pnpm version from `package.json`. Offline use requires
that version in its cache.

## Native smoke prerequisites

For WebView2 smoke tests, use `tauri-driver` 2.0.6 and a Microsoft EdgeDriver
that matches the installed WebView2 runtime. Verify `tauri-driver.exe` and
`msedgedriver.exe` on PATH with `Get-Command`, or set
`VOXLEAF_TAURI_DRIVER_PATH` and `VOXLEAF_EDGE_DRIVER_PATH` to the respective
verified executables. Check the [driver versions](dependencies.md) and
[CI setup](../../.github/workflows/foundation-checks.yml) for installation,
WebView2 matching and signature verification.

## Run the reader from source

**Browser only?** Use the [browser preview](../portfolio/try-voxleaf.md#run-the-reader-locally-and-generate-the-sample).
You only need Node.js and pnpm for visual reading and navigation.
After `pnpm.cmd install --frozen-lockfile`, run `pnpm.cmd dev` to open your
own EPUB in the browser or `pnpm.cmd demo` to generate the sample as well.
Both commands build the workspace packages and start one Vite server.
Open the printed URL and choose **Open a book**. Press Ctrl+C to stop.

For the **Windows desktop app**, use PowerShell at the repository root.
Keep Windows and WSL checkouts, build outputs and Python environments separate.

### One-time setup

1. [Prepare the workspace](#prepare-the-workspace) once with the
   [Windows tools](#prerequisite-version-matrix). Skip the installer steps.
2. To [generate the bilingual sample](../portfolio/try-voxleaf.md#generate-only-the-sample-epub),
   run `pnpm.cmd demo:sample`. Skip this step if you have a supported EPUB.
3. To listen, [prepare Piper](#piper-on-cpu) and the voices you want.
   You can read with neither voice installed.

### Daily launch

Stop any browser preview you started with Ctrl+C. Tauri starts its own
Vite server. If another project uses port 5173, [choose a free port for
both Vite and Tauri](troubleshooting.md#port-5173-is-already-in-use).
Otherwise, run this command from the repository root in any PowerShell session.

```powershell
pnpm.cmd dev:desktop
```

The command detects English (joe) and Spanish (davefx) independently.
You can leave all Piper variables unset. Choose **Open a book** and select
`tmp/portfolio/voxleaf-sample.epub` or your own EPUB. In **Settings → Narration**,
select a language you prepared. English is the first-use default. If you
only have davefx, select Spanish before pressing **Play**. Detection leaves
your saved choice alone. Follow the [narration walkthrough](../portfolio/try-voxleaf.md#desktop-narration-walkthrough)
or [check why Play is disabled](troubleshooting.md#narration-controls-are-unavailable).

### Development build storage

A fresh checkout contains no user books, voice models, build caches or
native installer. Cargo and uv recreate their own local build outputs.
For a smaller development build, a PowerShell session may set
`$env:CARGO_INCREMENTAL = "0"` and `$env:CARGO_PROFILE_DEV_DEBUG = "0"`.
These reduce disk use at the expense of incremental speed and debug symbols.

## Optional local speech profiles

Only `pnpm.cmd dev:desktop` detects local voices. The installed app uses
its own interpreter and bundled voices. The browser preview has no speech.

### Piper on CPU

After [preparing the workspace](#prepare-the-workspace), [download the
three files for each voice you want](#download-the-piper-voices). Prepare
the shared [Piper core](../../services/tts/release/core/pyproject.toml) once.

```powershell
uv sync --project services/tts/release/core --locked --no-dev --reinstall-package voxleaf-tts
```

The [development launcher](../../apps/desktop/scripts/dev-desktop.mjs)
looks for `services/tts/release/core/.venv/Scripts/python.exe` and each
voice's `.onnx`, `.onnx.json` and `MODEL_CARD` in the [documented folders](#download-the-piper-voices).
It checks the [expected file sizes](../../services/tts/release/core/source-manifest-v1.json)
and skips a voice if a file is missing or truncated. It sets the matching
variables only for the launched process and its children. It downloads
nothing. Add a missing voice and relaunch to use it.

Keep the development interpreter's outbound firewall block in place.
The [native supervisor](../../apps/desktop/src-tauri/src/tts_service_supervisor.rs)
still checks the core interpreter, lock and service dependencies in
`services/tts/.venv`. The [device requirements](../architecture/tts-support-matrix-v2.md#piper-on-cpu)
and [voice file checks](../../services/tts/src/voxleaf_tts/adapters/piper.py)
still apply. The version in each model directory name identifies the
voice artifacts. The engine version comes from the core lock.

### Manual profile settings

Use these optional settings to override detection or to run a host
diagnostic that expects explicit variables. Set them in the PowerShell
session that will launch the command. The installed app ignores them.

Setting **any** of the three variables for a language reserves that whole
profile. The launcher preserves your values and leaves missing ones unset.
For example, `$env:VOXLEAF_TTS_PIPER_EN_ENABLED = "0"` disables English
while Spanish can still be detected. To restore detection, unset all three
variables for that language and relaunch.

To enable a profile manually, resolve the core interpreter first.

```powershell
$piperPython = (Resolve-Path "services/tts/release/core/.venv/Scripts/python.exe").Path
```

Run one or both blocks. For Spanish, use the davefx voice.

```powershell
$env:VOXLEAF_TTS_PIPER_ENABLED = "1"
$env:VOXLEAF_TTS_PIPER_PYTHON = $piperPython
$env:VOXLEAF_TTS_PIPER_MODEL_ROOT = (Resolve-Path "models/tts/piper-1.4.2-es_ES-davefx-medium-0d907f1").Path
```

For English, use the joe voice.

```powershell
$env:VOXLEAF_TTS_PIPER_EN_ENABLED = "1"
$env:VOXLEAF_TTS_PIPER_EN_PYTHON = $piperPython
$env:VOXLEAF_TTS_PIPER_EN_MODEL_ROOT = (Resolve-Path "models/tts/piper-1.4.2-en_US-joe-medium-0d907f1").Path
```

## Packaging for maintainers

### Change the product version

Edit only `version` in the [root package](../../package.json). Use a higher
three-part version within the [Windows ranges](../architecture/decisions/ADR-0094-windows-version-and-test-package.md).
Keep Alpha as the channel. Run `pnpm.cmd version:sync` from the root. It
updates the desktop and Tauri manifests, the version shown in About and the
Cargo package. Cargo refreshes its lock offline and the inventory builder
regenerates the release inventory. Review those diffs. If interrupted,
resolve the cause and repeat the command. The Windows validator rejects
mixed versions. Preserve previous binaries, hashes and receipts separately
before building a new version.

### Build the local MSIX

Use an x64 Windows build host with the [pinned tools](#prerequisite-version-matrix)
and the x64 Windows SDK 10.0.26100.0. [Prepare the workspace](#prepare-the-workspace)
and [build both voices](#build-the-piper-core-payload) first. Use the
following commands for each version, keeping the build inputs for each.

```powershell
pnpm.cmd package:msix
pnpm.cmd package:msix:check
```

Find the unsigned package, SHA-256 checksum and build record under
`apps/desktop/src-tauri/target/x86_64-pc-windows-msvc/release/bundle/msix/`.
The command prints a subdirectory keyed by version and build inputs.
Each verified set appears together. Earlier sets stay separate. If the
check detects a mismatch, preserve the suspect set for diagnosis and
rebuild from verified inputs in a fresh output directory.
The check requires the corresponding build tree. It verifies the x64
executable, identity, assets, release resources, block map and record.
The [packager](../../scripts/windows_msix.py) includes one expanded Piper
core and the same notices as NSIS. The executable embeds the book fonts.
Keep all outputs outside Git. A checksum needs an independent trusted copy.
Neither the unsigned artifact nor a test signature is a public release.

### Test a local MSIX upgrade

Use only an authorized disposable Windows x64 guest with recovery snapshots,
a standard test user and synthetic EPUBs. Do not change a daily-use machine.
Keep the same test identity and signing key for both builds. Have the guest
administrator provision WebView2 Evergreen, SDK SignTool and trust for the
public test certificate in the guest only. Use a test-only code signing
certificate with subject `CN=VoxLeaf Local Test` in the signing user's
personal store. Keep its private key there. Follow Microsoft's
[test signing guidance](https://learn.microsoft.com/en-us/windows/msix/package/sign-msix-package-guide).

1. Transfer each verified unsigned package and the
   [test helper](../../scripts/test-windows-msix.ps1) to the isolated signing
   environment. Set `$package` to its path, `$expected` to the independently
   retained unsigned SHA-256 and `$thumbprint` to the designated test signer.
   Run the following for N and N+1. The helper signs a new copy, verifies
   trust and signer, then returns its signed SHA-256. Stop on any failure.

   ```powershell
   .\test-windows-msix.ps1 -UnsignedPackage $package -ExpectedSha256 $expected -TestThumbprint $thumbprint
   ```

2. As the standard guest user run `.\test-windows-msix.ps1 -CheckRuntime`.
   If missing, provision the [offline runtime](#prerequisite-version-matrix)
   in the guest and retry. Verify the signed file hashes before installation.
   Use `Add-AppxPackage -Path $signedN` for N. Disconnect the guest before
   first launch. Open **VoxLeaf Alpha Test**, check About, navigate a synthetic
   book, change settings and listen to both languages. Inspect the Python
   image path under the read-only package, measure time to heard audio,
   press Stop and close. Confirm the child exits. Keep the EPUB outside
   the package.
3. Record the actual WebView2 user data directory, origin, local storage,
   IndexedDB and package family privately. Expect separate data under the
   Tauri identifier `com.voxleaf.desktop.msixtest`. Inspect the package's
   LocalCache as well as Local App Data. NSIS uses `com.voxleaf.desktop`.
   Use distinct markers in both profiles and retain separate visual and
   audible positions. Never import or delete the other channel's data.
4. From a snapshot of N, try a damaged copy of signed N+1. Require a
   deployment failure, then reopen N and confirm reading and narration
   still work with the saved state. Stop and close. Install the intact
   N+1 with `Add-AppxPackage -Path $signedNext` without forcing shutdown.
   Check the new version, stable identity and profile, library, settings,
   both positions, one-click reopening and resumed speech. Verify relocation
   on a moved synthetic file. Check Repair where available, Reset and removal
   on separate snapshots. Confirm the original books and NSIS profile survive.
5. In a separate guest snapshot exercise [NSIS retention](#check-the-installer-lifecycle)
   and an actual NSIS version increase with both profiles populated. Do not
   infer replacement from repair. Record times and on-disk sizes, failures,
   recovery and cleanup for the actual signed artifacts in
   [EXP-0036](../plans/EXP-0036-windows-versioning-and-msix.md#execution-record).

### Check the installer lifecycle

Use an authorized, isolated Windows environment with recovery available
and no existing VoxLeaf installation for the test user.

1. [Verify the installer](../user/windows-release.md#verify-a-release-artifact).
   Keep the build output, checksum and `.build-authority.json` file together.
2. Run `pnpm.cmd package:windows:lifecycle`. It installs the app, checks
   startup, runs the same installer for repair and exercises uninstall
   options. It checks markers for both reader preferences and the
   [library store](../architecture/decisions/ADR-0092-local-book-library.md#windows-retention)
   and preserves another IndexedDB origin. Receipts from before the library
   checks lack the required scenarios. It writes
   `tmp/evidence/windows-release/windows-lifecycle-receipt-v2.json`.
3. Run `pnpm.cmd package:windows:evidence` in the original build checkout
   with that receipt at the path above. Review the installer's updated
   `.evidence.json` beside its checksum separately from source edits.

Running the same installer again only tests repair. Record listening
checks and upgrades separately. See [what the Alpha verified](../plans/completed/EXP-0024-piper-only-narration.md#approved-alpha-scope)
and the [offline and clean Windows checks for distribution](release-security-and-distribution.md#minimum-distributable-mvp).

### Build the Piper core payload

Use this separate step only to build the speech package on its own.
After [preparing the workspace](#prepare-the-workspace) and
[downloading the voices](#download-the-piper-voices), run the following
commands from the repository root.

```powershell
pnpm.cmd package:piper-core
pnpm.cmd package:piper-core:check
```

The output under `services/tts/release/core/dist/` includes a private
interpreter, the production speech service, both voices, model cards,
notices and the matching Piper and eSpeak NG sources. To package Windows
with this verified core, use `pnpm.cmd package:windows:verified-core`
in place of `pnpm.cmd package:windows`. Reserve
`pnpm.cmd package:piper-core:write-manifest` for intentional changes to
the tracked runtime manifest and package evidence. Review the
[runtime manifest](../../services/tts/release/core/runtime-manifest-v1.json)
and [core package record](../../services/tts/release/core/core-package-evidence-v1.json)
together. A change to a [shipped service module](tts-service-organization.md#distribution-inclusion-policies)
can change the package even when the voices and dependencies stay the same.

When updating the core lock, review the exact `.dist-info/RECORD` exclusions
in the [builder](../../services/tts/src/voxleaf_tts/release_core.py).
Windows launchers under `Scripts/` embed the build path. Their hashes can
change those installation records even though the launchers stay outside
the package. Check a new manifest and ZIP with an ordinary build in a
second short checkout before accepting the new identity.

### Recover an interrupted Piper build

The [Piper builder](../../services/tts/src/voxleaf_tts/release_core.py)
checks the package directory and ZIP together before replacing either.
When writing a new manifest it also checks the manifest and evidence files.
Each backup sits beside its output. For example, the backup of
`voxleaf-piper-core-v1.zip` is `.voxleaf-piper-core-v1.zip.previous`.

- If an output is missing and only its valid backup remains, retry the same
  command with no other build running. The builder restores the backup
  after checking all the paths.
- If both copies exist, a path is a link or an output has the wrong type,
  preserve the files. Identify the unexpected item before moving it aside.
  If its origin is unclear, use a fresh checkout and keep both copies.

After a successful build, run `pnpm.cmd package:piper-core:check`.
The [recovery cases](../plans/completed/EXP-0009-tts-package-recovery.md#follow-up-in-pr-28--piper-output-types)
document which conflicts the builder detects.
