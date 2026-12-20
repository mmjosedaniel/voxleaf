# ADR-0001: Build VoxLeaf as a local-first desktop application

## Status

Accepted

## Context

The product must open local EPUB files, run neural TTS on the user's hardware, manage a local model process, and play streamed audio without sending book contents to a remote service.

A conventional browser application would face file-system, process-management, model-runtime, and distribution limitations.

## Decision

Build VoxLeaf as a desktop application with a web-based user interface and native desktop shell.

Use Tauri 2 with React and TypeScript. The initial shell had one window and
no native commands. The [desktop host](../../../apps/desktop/src-tauri/src/main.rs)
now registers narrow commands for hardware detection, speech, optional
packages and [one selected Windows EPUB](ADR-0093-windows-library-file-access.md).
The browser preview uses the [WebView input](ADR-0009-capability-free-local-file-ingress.md).
Review new permissions against the local processing and privacy boundaries.

See [ADR-0042](ADR-0042-freeze-mvp-release-authority.md) for packaging and the
[release assessment](../../development/release-security-and-distribution.md#current-assessment)
for current validation and signing limits.

## Consequences

- The application can manage local files and processes.
- Distribution requires platform-specific packaging.
- Rust and native build dependencies become part of development setup.
- The UI can remain aligned with the maintainer's React and TypeScript experience.
- Browser-only deployment is not an MVP objective.
- Future Tauri plugins, commands, capabilities, and scopes require explicit security review; they must not be inherited from a broad starter capability.
- Packaging and signing need separate release decisions and validation.

## Foundation validation

The 2026-07-20 Windows smoke check launched the initial shell. Current
[verification guidance](../../development/testing.md) distinguishes a shell
launch from native narration and installer validation.

## Alternatives considered

- Electron: mature but expected to have a larger runtime footprint.
- Browser-only application: insufficient local process and model integration for the intended MVP.
- Fully native UI: would add a larger learning and implementation cost without clear MVP benefit.
