# Security policy

## Reporting a vulnerability

**Report vulnerabilities privately.** This includes issues that could
expose local files, book contents, generated audio or preferences, or
allow arbitrary code execution.

1. Use GitHub's private vulnerability reporting feature for this repository
   when enabled. Otherwise, use the contact method listed on the owner's
   GitHub profile.
2. Describe the issue, affected version or commit, reproduction steps,
   expected impact and any suggested mitigation.
3. Use synthetic examples. Leave out private EPUBs, narration, audio,
   personal paths, credentials and raw logs. See [evidence retention](docs/development/evidence-retention.md).

## Security boundaries

Treat every EPUB as untrusted. Include regression tests for security fixes
when practical.

| Area | What to check |
| --- | --- |
| Archive and markup | Check for path traversal, excessive decompression, memory exhaustion and malicious HTML, SVG, scripts or external references. |
| Reader | Render only sanitized local resources. Keep active content, remote resources and unsafe styling out of the reader. Validate restored positions against the open book. |
| Speech | Prepare narration only from the sanitized semantic model. Never reopen publisher markup or URLs for speech. Treat derived text as sensitive as the original book. Keep it local and ephemeral. |
| Diagnostics | Keep book and narration text out of storage, logs, errors, snapshots and benchmarks, including during normalization and segmentation. |
| Native processes | Check process invocation, exposure of local services beyond loopback and the origin and integrity of models and checkpoints. |

## Current release readiness

VoxLeaf is in Alpha. The Windows package is unsigned and restricted to
controlled evaluation. Trusted distribution requires approval, signing and
checks on the exact artifact. Keep security fixes, privacy checks and release
approval separate.

The native supervisor bounds work, enforces profile identity and contains
child processes. The Python service runs with the user's ordinary filesystem
and network permissions. Development firewall rules and offline settings
add local controls. They do not establish OS sandboxing or prove the behavior
of an installer.

The core includes Piper voices. Optional Chatterbox acquisition requires
explicit consent, live compatibility checks, verified HTTPS origins, integrity
checks, bounded staging and safe removal. Runtime v9 is the active selection.
A local recipe or historical lifecycle result cannot prove a fresh v9
download and install. Review the [release requirements](docs/development/release-security-and-distribution.md),
[Windows guide](docs/user/windows-release.md) and
[v9 distribution decision](docs/architecture/decisions/ADR-0079-chatterbox-v9-distribution.md).
