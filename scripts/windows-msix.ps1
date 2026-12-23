# Called by build-windows-release.ps1 with the release executable held read-only.
[CmdletBinding()]
param(
  [Parameter(Mandatory)][ValidateSet("build", "verify")][string]$Operation,
  [Parameter(Mandatory)][string]$Version,
  [Parameter(Mandatory)][string]$BinaryHash
)

$ErrorActionPreference = 'Stop'
$src = Join-Path $PSScriptRoot '..\apps\desktop\src-tauri'
$assets = Join-Path $src 'target\msix-assets'
$null = [IO.Directory]::CreateDirectory($assets)
Add-Type -AssemblyName System.Drawing
$icon = [Drawing.Image]::FromFile((Join-Path $src 'icons\icon.png'))
try {
  foreach ($size in 44, 50, 150) {
    $bitmap = [Drawing.Bitmap]::new($icon, $size, $size)
    try {
      $bitmap.Save((Join-Path $assets "Logo$size.png"), [Drawing.Imaging.ImageFormat]::Png)
    } finally {
      $bitmap.Dispose()
    }
  }
} finally {
  $icon.Dispose()
}

$packager = Join-Path $PSScriptRoot 'windows_msix.py'
& uv run --no-project --offline --no-python-downloads --python 3.12.10 python -I -B $packager $Operation $Version $BinaryHash
if ($LASTEXITCODE -ne 0) { throw 'windows-release-msix-failed' }
