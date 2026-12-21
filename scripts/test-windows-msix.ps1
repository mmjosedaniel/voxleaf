# Guest-only test signing. Trust must already be provisioned outside this script.
[CmdletBinding(DefaultParameterSetName='Runtime')]
param(
  [Parameter(Mandatory,ParameterSetName='Runtime')][switch]$CheckRuntime,
  [Parameter(Mandatory,ParameterSetName='Sign')][string]$UnsignedPackage,
  [Parameter(Mandatory,ParameterSetName='Sign')][ValidatePattern('^[0-9a-fA-F]{64}$')][string]$ExpectedSha256,
  [Parameter(Mandatory,ParameterSetName='Sign')][ValidatePattern('^[0-9a-fA-F]{40}$')][string]$TestThumbprint
)

$ErrorActionPreference = 'Stop'
if ($CheckRuntime) {
  $client = 'Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
  foreach ($key in @("HKLM:\SOFTWARE\WOW6432Node\$client", "HKCU:\SOFTWARE\$client")) {
    $pv = Get-ItemPropertyValue -LiteralPath $key -Name pv -ErrorAction SilentlyContinue
    $parsed = $null
    if ([version]::TryParse($pv, [ref]$parsed) -and $parsed -gt [version]'0.0.0.0') {
      Write-Output 'windows-msix:webview2-present'
      return
    }
  }
  throw 'windows-msix:webview2-missing. Provision the x64 Evergreen Standalone Installer before offline launch.'
}

$tool = Join-Path ${env:ProgramFiles(x86)} 'Windows Kits\10\bin\10.0.26100.0\x64\signtool.exe'
$source = Get-Item -LiteralPath $UnsignedPackage
if ($source.Name -cnotmatch '^VoxLeaf\.Alpha\.Test_[1-9][0-9]*\.[0-9]+\.[0-9]+\.0_x64\.msix$') {
  throw 'windows-msix:test-package'
}
$certificate = Get-Item -LiteralPath "Cert:\CurrentUser\My\$TestThumbprint"
if (!$certificate.HasPrivateKey -or $certificate.Subject -cne 'CN=VoxLeaf Local Test') {
  throw 'windows-msix:test-signer'
}
$signed = Join-Path $source.DirectoryName ($source.BaseName + '.signed.msix')
$candidate = Join-Path $source.DirectoryName ([Guid]::NewGuid().ToString('N') + '.msix')
[IO.File]::Copy($source.FullName, $candidate, $false)
try {
  if ((Get-FileHash -LiteralPath $candidate -Algorithm SHA256).Hash -ne $ExpectedSha256) {
    throw 'windows-msix:input-checksum'
  }
  & $tool sign /fd SHA256 /s My /sha1 $TestThumbprint $candidate
  if ($LASTEXITCODE -ne 0) { throw 'windows-msix:signing-failed' }
  & $tool verify /pa /all $candidate
  if ($LASTEXITCODE -ne 0) { throw 'windows-msix:signature-verification' }
  $signature = Get-AuthenticodeSignature -LiteralPath $candidate
  if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Thumbprint -ne $TestThumbprint) {
    throw 'windows-msix:unexpected-signer'
  }
  [IO.File]::Move($candidate, $signed)
  Get-FileHash -LiteralPath $signed -Algorithm SHA256 | Select-Object -ExpandProperty Hash
} finally {
  [IO.File]::Delete($candidate)
}
