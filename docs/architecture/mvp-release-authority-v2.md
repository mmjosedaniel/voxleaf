# MVP support and release evidence authority v2

## Status

Accepted on 2026-08-03 through
[ADR-0049](decisions/ADR-0049-use-representative-compatible-host-evidence.md).
This authority supersedes only the independent-claim table and the exhaustive
clean-host interpretation in
[`mvp-release-authority-v1.md`](mvp-release-authority-v1.md). The v1 package,
trust, dependency, licence, integrity, privacy, cancellation, cleanup,
installation, and normal-user boundaries remain in force.

[ADR-0050](decisions/ADR-0050-promote-ordinary-chatterbox-acquisition-and-retire-validation-overlay.md)
subsequently supersedes ADR-0045 only for the acquisition channel and its
validation-only overlay. It does not widen the support claim or authorize
signed public publication.

The evidence policy still applies. The decisions below cover the artifacts
evaluated at the time. See the [current release assessment](../development/release-security-and-distribution.md#current-assessment)
for the separate status of the Windows installer and Chatterbox v9.

## Purpose

VoxLeaf supports a profile when all of the following are true:

- the implementation and packaged runtime exist;
- automated and interactive evidence exercises the behavior on representative
  compatible hardware;
- the application publishes and enforces the profile's operating-system,
  provider, memory, processor, storage, and runtime prerequisites; and
- the applicable licence, integrity, privacy, cancellation, lifecycle, and
  bounded-resource checks pass.

Support does not require testing every possible computer, GPU, driver, or
Windows configuration. No finite hardware matrix can provide that guarantee.
A machine that meets the published requirements is in the supported class;
individual driver, resource-contention, damaged-installation, or hardware
failures remain possible and are handled through compatibility checks,
fail-closed errors, repair, and troubleshooting.

Representative evidence must not be overstated. A result on one host supports
the compatible class defined by the published requirements, but it does not
promise identical latency or resource use on every member of that class.

## Representative evidence for the original releases

### Piper core

Piper Spanish and English are CPU profiles. Their executable registry requires
Windows x64 and does not require a discrete GPU. Repository, package, privacy,
cancellation, lifecycle, and bilingual narration evidence passed on the main
development computer. The maintainer also reports that VoxLeaf worked on an
independent older Windows computer with 16 GB RAM and a 4-GB-VRAM GPU. That
second result is valid representative functionality evidence; it is not an
assertion that the exact current installer hash or every lifecycle arm ran on
that computer.

### Chatterbox

The tested package passed the bilingual runtime and installation checks
on Windows 11 with an Intel Core Ultra 7 255HX, 20 logical processors,
33,752,997,888 bytes of RAM and an NVIDIA GeForce RTX 5060 Laptop GPU.
That machine represents the recommended 8 GB GPU class.

The original policy listed 4,096 MiB of available **system RAM**. This is
still the manifest floor. [ADR-0068](decisions/ADR-0068-align-chatterbox-effective-ram-admission.md)
requires 7,042 MiB of available system RAM for a download or a fresh start.
[Dedicated VRAM](decisions/ADR-0044-use-measured-capacity-for-chatterbox-vram-admission.md)
has a separate threshold of 5,632 MiB total and 4,668 MiB available. See the
[support matrix](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/docs/architecture/tts-support-matrix-v2.md#chatterbox-admission) for measured
peaks, reserves and the other hardware requirements.

## Decisions for the evaluated artifacts

| Claim | Decision at evaluation | Scope |
| --- | --- | --- |
| `piper-core-portfolio-ready` | **GO** | Bundled bilingual CPU voices for controlled local use. |
| `chatterbox-runtime-support` | **GO on compatible hosts** | Bilingual offline execution, privacy, cancellation and bounded resources on the representative host. |
| `chatterbox-optional-portfolio-ready` | **GO on compatible hosts** | The evaluated package passed the installation and removal journey below. |
| `chatterbox-download-available` | **GO after both checks** | The app checks compatibility before presenting the option and again in native code before transfer. |
| `unsigned-local-portfolio-build` | **GO** | The specific unsigned Windows 0.1.0 candidate with its recorded SHA-256. |
| `signed-public-windows-installer` | **Pending external authorization** | Public distribution requires signing, signature and checksum verification, and release-channel approval. |

The original journey covered installation, cancelled and completed downloads,
verification, offline Spanish and English narration, restart, removal, both
Piper voices, reacquisition and uninstall. These results apply to the tested
manifest and installer. See the [release assessment](../development/release-security-and-distribution.md#current-assessment)
for the separate v9 delivery and installer checks.

The [original Windows package record](../../apps/desktop/src-tauri/release/windows-package-evidence-v2.json)
separates installer and installed-payload identities. Regenerate them after
each rebuild. Its `publicPublicationAllowed` flag is `false`.

## Evidence and change control

- Exact hashes continue to identify and verify artifacts. A new hash requires
  the applicable deterministic package and integrity checks, but not a claim
  that every possible computer has been retested.
- New operating systems, CPU architectures, providers, profile families,
  artifact origins, network operations, cleanup roots, or weaker security
  controls still require explicit authority before implementation.
- A support issue on one otherwise compatible computer is investigated as a
  defect or environment-specific limitation. It does not automatically revoke
  the profile for every compatible computer.
- Generated audio remains memory-only, book contents remain local, long-running
  work remains cancellable, and all acquisition and installation limits remain
  bounded.
