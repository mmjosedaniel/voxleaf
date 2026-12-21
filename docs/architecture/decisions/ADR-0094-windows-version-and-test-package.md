# ADR-0094 — Windows product versions and local MSIX identity

## Status

Accepted for versioning and local package generation in
[EXP-0036](../../plans/completed/EXP-0036-windows-versioning-and-msix.md#scope-decision-and-closure).
The Store identity belongs to [EXP-0037](../../plans/EXP-0037-store-privacy-and-listing.md).
[EXP-0038](../../plans/EXP-0038-private-store-beta-and-updates.md) verifies
installed behavior and data retention across an automatic update.

## Decision

Use [package.json](../../../package.json) as the product version authority.
Synchronize desktop, Cargo, its lock and Tauri before packaging. About
continues to use the Tauri version. Keep Alpha as an independent channel.
The NSIS name and checksum include the product version.

For canonical decimal `major.minor.patch`, use
`(major + 1).minor.patch.0` in MSIX. Limit the major to 0–65534 and the
other two fields to 0–65535. Increasing the first component by one preserves
numeric ordering and distinguishes major zero from one. For example,
`0.1.9` precedes `0.1.10` and `0.65535.65535` precedes `1.0.0`.
Reject leading zeros, prerelease labels and metadata to prevent aliases.
Use a larger product version for replacement. These bounds follow the
[Store version rules](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/app-package-requirements).

Use the [SDK packager](../../../scripts/windows_msix.py) for the x64
Windows Desktop test identity `VoxLeaf.Alpha.Test`, publisher
`CN=VoxLeaf Local Test` and application ID `VoxLeaf`. The test floor is
Windows 10 build 19041. SDK 26100 supplies the manifest target and tools.
This floor is a packaging constraint with no claim of OS coverage.
The [full-trust desktop entry point](https://learn.microsoft.com/en-us/windows/msix/desktop/desktop-to-uwp-manual-conversion)
needs `runFullTrust` for the Win32 reader and its private Python child.
It runs under the signed-in user. Request no other capabilities.

Use `com.voxleaf.desktop.msixtest` for the test Tauri profile. Preserve
the NSIS identifier `com.voxleaf.desktop`, its data roots and removal
controls. Keep the [library](ADR-0092-local-book-library.md) and
[protected file references](ADR-0093-windows-library-file-access.md) in the
originating profile. Do not migrate them automatically. Verify the actual
WebView2 profile, origin and any redirection under the installed identity.

Build an independent release executable with `release-locked-runtime`.
Package the release resource mapping once with stable paths so Windows can
compare [individual file blocks](https://learn.microsoft.com/en-us/windows/msix/desktop/managing-your-msix-deployment-update).
Use the SDK's sequential writer to keep the block map in order. Normalize
the timestamps of fresh unsigned output before checking all files and
SHA-256 blocks. Reproducibility applies to fixed input bytes
and SDK, independent of Rust rebuilds or signing. Keep test signing and trust
in an authorized disposable environment. The current test identity confers
no Store identity, publication permission or automatic update channel.
See [build and test instructions](../../development/setup.md#build-the-local-msix).
