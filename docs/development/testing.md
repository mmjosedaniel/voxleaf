# Testing VoxLeaf

Start with the smallest check that exercises what changed. From the
repository root, [install the dependencies](setup.md#prepare-the-workspace)
for your target. If you just want to try VoxLeaf, follow the
[reader walkthrough](../portfolio/try-voxleaf.md).

## Focused test commands

Use [the pinned tools](setup.md#select-the-pinned-tools) from the repository
root. Choose checks for the affected behavior and callers. Portable checks
can run in a sandbox when inputs, tools and execution conditions match.
Use PowerShell on the Windows host outside the sandbox for native integration,
installer, GPU, firewall, performance and other host-dependent evidence.
If isolation interferes with a check or cleanup, repeat it on the required
host before attributing the failure to the product.

Run `pnpm.cmd build:packages` before focused EPUB or desktop checks on a
fresh checkout or after changing workspace dependencies. EPUB imports
compiled `@voxleaf/shared` output. The reader consumes both packages.

| Area | Command |
| --- | --- |
| EPUB parser and narration preparation | `pnpm.cmd --filter @voxleaf/epub test` |
| Process contracts | `pnpm.cmd --filter @voxleaf/shared test` |
| Reader and native test tooling (no WebView2 session) | `pnpm.cmd --filter @voxleaf/desktop test` |
| Original demo EPUB | `pnpm.cmd test:portfolio-sample` |
| Windows process ownership and both runtime configurations | `pnpm.cmd test:rust` |
| Local speech, tooling and benchmarks | `pnpm.cmd test:python` |
| Frozen runtime sources and v9 admission | `pnpm.cmd test:chatterbox:v9:preparation` |
| Evidence hygiene | `pnpm.cmd check:evidence` and `pnpm.cmd test:evidence` |
| Production dependency graphs | `pnpm.cmd audit:release` with network access, [uvx](setup.md#prerequisite-version-matrix) and [cargo-audit 0.22.2](../../services/tts/release/audit-policy.json) on `PATH` |

For one change, you can run a single file. For example, check the hardware
registry or the Chatterbox sources with the corresponding command.

```powershell
pnpm.cmd --filter @voxleaf/desktop exec vitest run src/tts/hardware-profile-registry.test.ts
uv run --project services/tts --locked pytest services/tts/tests/test_chatterbox_sources.py
```

## Integration checks

### Browser and Windows desktop

| Target | Before running | Run from the repository root |
| --- | --- | --- |
| Browser rendering | Install Chromium once with `pnpm.cmd test:browser:install`. Leave port 4173 free for Playwright. | `pnpm.cmd test:browser` builds the packages and starts its own preview. |
| Windows startup and rendering | [Check the drivers](setup.md#native-smoke-prerequisites) and run `pnpm.cmd build:packages`. | `pnpm.cmd test:native-startup` builds the Tauri executable and opens it in WebView2. |
| Installer and installed app | Use the [Windows build guide](setup.md#build-the-windows-package) and an authorized, isolated host for lifecycle tests. | [Verify the installer](../user/windows-release.md#verify-a-release-artifact) and check the [installer lifecycle](setup.md#check-the-installer-lifecycle) separately. |

A browser pass establishes browser behavior. The WebView2 check runs the
executable from the build directory. Neither check verifies installation,
a working voice or GPU performance.

### Speech and package checks

- For Chatterbox v9, run `pnpm.cmd package:chatterbox-optional:v9:check-source`
  for the recipe and `pnpm.cmd package:chatterbox-optional:v9:check-acquisition`
  for local acquisition metadata. Live download, loading, emitted audio and
  listening quality need separate evidence.
- For performance and model evaluations, use the [benchmark protocol](../../benchmarks/tts/README.md),
  the correct hardware and any [operator safety gates](benchmark-safety-v1.md).
  Identify the engine, artifact, host, task and measurement window.

### Full checks

`pnpm.cmd check` combines evidence guards, formatting, lint, types, tests
and builds on Windows. `pnpm.cmd check:portable` runs the portable subset.
Run the relevant integration checks above separately. Both suites need a
Git checkout with a committed HEAD. Use full history when comparing new
revisions. See [source provenance](../architecture/decisions/ADR-0080-standalone-source-provenance.md)
for earlier measurements.

## Regression and preservation cases

Reproduce defects with synthetic input. Check existing coverage and add
or extend a regression test where it protects against a missed recurrence.

Test a nearby successful path. Include stale work and cancellation where
applicable. Exercise the next user action after recovery. Keep malformed EPUB
and unsafe markup rejection, locator stability, heard progress, bounded memory
and generated-text privacy intact. Reuse only results with matching commands,
inputs, environment and configuration.

## Presentation and audiovisual evidence

For visible or interactive changes check the actual target, keyboard focus,
accessibility, layout, recovery and follow-up actions. For speech and
synchronization inspect the native listening path. Distinguish synthetic
test signals from heard output and report any missing target evidence.

## Validation artifact retention

Keep the command, relevant identity, outcome and limits once. Do not retain
book contents, audio or personal paths in logs. Follow [retention](evidence-retention.md)
and the [release requirements](release-security-and-distribution.md).
