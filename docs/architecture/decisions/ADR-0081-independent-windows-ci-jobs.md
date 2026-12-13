# ADR-0081. Run native and frontend Windows checks independently

## Status

Accepted. Supersedes the single Windows job assignment in
[ADR-0005](ADR-0005-engineering-workspace-and-quality-tooling.md#continuous-integration).

## Context

Rust compilation, TypeScript tests and Chromium occupied the same Windows
runner in sequence. Playwright serves the desktop Vite output while Tauri
builds and embeds that directory. Concurrent builds in one checkout risk
replacing files during a read. Moving only the browser leaves most work on
the native runner.

## Decision

[Foundation](../../../.github/workflows/foundation-checks.yml) distributes the
existing `pnpm check` commands between two independent `windows-2022` jobs.
The native job owns evidence, Rust, Python, Tauri and WebView2 on the
executable it built. The frontend job owns TypeScript, Node, the compiled
NSIS regressions and Chromium. Its Node fixtures need a pinned Rust toolchain
and locked Python environment even though the product build runs elsewhere.

Each job selects checks in its own checkout, installs its own dependencies
and builds the workspace packages it consumes. Neither job takes compiled
outputs from the other. Keep the aggregate local commands and the separate
production graph and inventory checks. See the
[selection rules](../../development/testing.md#ci-selection).

## Consequences

The jobs can fail independently. Both results matter for acceptance.
The split trades repeated setup and potential queue time for a shorter
critical path. Compare elapsed time and summed job time separately. A full
distribution check still requires the complete browser and native suites
on the same candidate.
