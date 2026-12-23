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
| EPUB public signatures, readonly collections, nominal IDs and closed unions | `pnpm.cmd --filter @voxleaf/epub typecheck` includes [compile-only examples](../../packages/epub/test-support/contracts.ts) outside the emitted package |
| Process contracts | `pnpm.cmd --filter @voxleaf/shared test` |
| Shared IDs and measurement units | `pnpm.cmd --filter @voxleaf/shared typecheck` includes [incompatible type examples](../../packages/shared/test-support/contracts.ts) outside the emitted package |
| Reader and native test tooling (no WebView2 session) | `pnpm.cmd --filter @voxleaf/desktop test` |
| Original demo EPUB | `pnpm.cmd test:portfolio-sample` |
| Windows process ownership and both runtime configurations | `pnpm.cmd test:rust` |
| Local speech, packaging and archived TTS records | `pnpm.cmd test:python` |
| Piper runtime files included in the Windows core | `uv run --project services/tts --locked pytest services/tts/tests/test_release_core.py::test_core_copy_excludes_the_whole_maintainer_tree_and_keeps_runtime_siblings` |
| [Archived Chatterbox source identities](../archive/multi-engine-narration.md#choose-a-snapshot) | `uv run --project services/tts --locked pytest services/tts/tests/test_chatterbox_sources.py` |
| Evidence hygiene | `pnpm.cmd check:evidence` and `pnpm.cmd test:evidence` |
| Production dependency graphs | `pnpm.cmd audit:release` with network access, [uvx](setup.md#prerequisite-version-matrix) and [cargo-audit 0.22.2](../../services/tts/release/audit-policy.json) on `PATH` |

For a change to voice eligibility or the Piper adapter, choose the
corresponding test file.

```powershell
pnpm.cmd --filter @voxleaf/desktop exec vitest run src/tts/hardware-profile-registry.test.ts
uv run --project services/tts --locked pytest services/tts/tests/test_piper_adapter.py
```

### Synthetic EPUBs and package boundaries

Use `@voxleaf/epub` for the public opener and `@voxleaf/epub/testing` for
[synthetic book builders](../../packages/epub/test-support/index.ts). The
private workspace exposes the latter as TypeScript source so the pinned
Node.js can generate the sample before any package build. Root tooling
declares EPUB as a workspace development dependency. Tests that need
shared identifiers and clocks can import `@voxleaf/shared/testing`.

[ESLint](../../eslint.config.js) checks static imports and re-exports across
package boundaries. Use the public entry points instead of reaching into
`src`, `dist` or `test-support`. Keep both testing entries out of production
code. Review dynamic imports, file URLs and paths assembled from segments
separately. Package-internal tests can still exercise private modules.

### Speech archive and playback speed

For historical speech results, [run the archive checks](../../benchmarks/tts/README.md#verify-the-archive).
They cover published outcomes, input identities and privacy. If a check
fails, [look up the reason code](../../benchmarks/tts/README.md#understand-a-failed-check).
The feasibility profiles describe the [original experiment setup](../architecture/decisions/ADR-0084-close-experimental-records.md).
For a current development build, use the [active voice environments](dependencies.md#where-to-check-versions).

For playback speed, the [rate tests](../../apps/desktop/src/tts/narration-playback-rate.test.ts)
exercise all six speeds, duration rounding and when a pending speed takes
effect. The [result tests](../../apps/desktop/src/tts/reader-settings-playback-result-v3.test.ts)
check the recorded WSOLA selection and current desktop content security
policy. Run both from the repository root.

```powershell
pnpm.cmd --filter @voxleaf/desktop exec vitest run src/tts/narration-playback-rate.test.ts src/tts/reader-settings-playback-result-v3.test.ts
```

## Integration checks

### Browser and Windows desktop

| Target | Before running | Run from the repository root |
| --- | --- | --- |
| Browser rendering | Install Chromium once with `pnpm.cmd test:browser:install`. Leave port 4173 free for Playwright. | `pnpm.cmd test:browser` builds the packages and starts its own preview. |
| Windows startup and rendering | [Check the drivers](setup.md#native-smoke-prerequisites) and run `pnpm.cmd build:packages`. | `pnpm.cmd test:native-startup` builds the Tauri executable and opens it in WebView2. |
| Installer and installed app | Use the [Windows build guide](setup.md#build-the-windows-package) and an authorized, isolated host for lifecycle tests. | [Verify the installer](../user/windows-release.md#verify-a-release-artifact) and check the [installer lifecycle](setup.md#check-the-installer-lifecycle) separately. |
| Local MSIX | Run `python -B scripts/test_windows_msix.py` with Python 3.12, then [build and verify](setup.md#build-the-local-msix) the unsigned x64 packages. | [EXP-0038](../plans/EXP-0038-private-store-beta-and-updates.md) covers the signed Store installation, offline playback and saved state after an automatic update. |

A browser pass establishes browser behavior. The WebView2 check runs the
executable from the build directory. Check installation and
[listening in the installed app](../portfolio/try-voxleaf.md#desktop-narration-walkthrough)
separately.

For cancellation before a service starts, the startup smoke cannot show
when a blocked file read releases the installation lock. The
[EXP-0008 Windows checks](../plans/completed/EXP-0008-cancellable-profile-preflight.md#3-windows-integration-and-the-next-play)
used a synthetic installation to compare early and delayed release, then
verified Play in the next book.

### Speech and package checks

For request replay and error classification, run these focused checks
from the repository root. They need no voice downloads or GPU.

```powershell
uv run --project services/tts --locked pytest services/tts/tests/test_service.py::test_mismatched_cancel_and_immediate_duplicate_request_fail_content_free
uv run --project services/tts --locked pytest services/tts/tests/test_protocol.py::test_control_decoder_checks_error_classification
```

The [service case](../../services/tts/tests/test_service.py) checks that a
repeated ID produces no second synthesis and the next fresh request succeeds.
The [decoder cases](../../services/tts/tests/test_protocol.py) reject a
mismatched code, category or severity in v1, then accept a valid record.
See [which modules ship](tts-service-organization.md#distribution-inclusion-policies)
before applying these results to a package.

- Verify the [Piper core](setup.md#build-the-piper-core-payload) and both languages on the target host.
  During the build, the [packager](../../services/tts/src/voxleaf_tts/release_core.py)
  checks both voices with Python socket access blocked. Record the host's
  network state separately when checking [offline playback](../plans/completed/EXP-0024-piper-only-narration.md#evidence-for-offline-use).
- For [reader measurements](../architecture/performance-budget.md#measuring-the-reader)
  and authorized speech host checks, identify the engine, artifact, host,
  task and measurement window. The [TTS archive](../../benchmarks/tts/README.md)
  documents retired experiments and the checks for their original results.

### Full checks

`pnpm.cmd check` combines evidence guards, formatting, lint, types, tests
and builds on Windows. `pnpm.cmd check:portable` runs the portable subset.
Run the relevant integration checks above separately. Both suites need a
Git checkout with a committed HEAD. Use full history when comparing new
revisions. See [source provenance](../architecture/decisions/ADR-0080-standalone-source-provenance.md)
for earlier measurements.

## Where the tools live

Use the [root commands](../../package.json) to run checks. Start with the
following files when changing how a check works.

| Task | Entry point |
| --- | --- |
| Generate the bilingual book | [Generator](../../scripts/portfolio-sample.mjs) and [source chapters](../portfolio/sample/) |
| Select CI jobs or check evidence | [Impact selector](../../scripts/ci-impact.mjs) and [evidence guard](../../scripts/check-evidence.mjs) |
| Review dependencies | [Release audit](../../scripts/release-audit.mjs) and [inventory builder](../../scripts/release_inventory.py) |
| Exercise the Windows reader | [Native startup](../../apps/desktop/scripts/native-startup-smoke.mjs) and [WebView2 scenarios](../../apps/desktop/scripts/native-smoke/) |
| Check a Windows package | [Resource checks](../../apps/desktop/scripts/windows-release.mjs), [build](../../scripts/build-windows-release.ps1) and [installer lifecycle](../../scripts/test-windows-package-lifecycle.ps1) |
| Maintain speech packages | [Piper core](../../services/tts/src/voxleaf_tts/release_core.py) and [installer lifecycle](setup.md#check-the-installer-lifecycle) |

## CI selection

[Foundation](../../.github/workflows/foundation-checks.yml) and
[Release audit](../../.github/workflows/release-audit.yml) run for PRs into
`main` and pushes to `main`. Open the **Select checks by impact** step in
each of the five jobs to see why work ran or was skipped. Each job starts
independently. A failed selector or selected command fails its job.

On a complete run, the [two Windows jobs](../architecture/decisions/ADR-0081-independent-windows-ci-jobs.md)
cover the local `pnpm.cmd check` commands together. **Windows native foundation**
runs the evidence, Rust and Python checks, builds Tauri and exercises that
executable in WebView2. **Windows frontend foundation** runs TypeScript,
desktop Node, compiled NSIS and Chromium tests. Both start with separate
checkouts. Check both results alongside **Ubuntu portable foundation**,
**Ubuntu Rust foundation** and **Production dependency graphs**.

The [selector](../../scripts/ci-impact.mjs) compares the PR merge base with
its head, or the push's previous and new commits. It considers deletions and
both names of a move. The most comprehensive matching row wins, including
for bot PRs. Every route checks evidence and Markdown privacy on Ubuntu.

| Selection | Changes | Additional checks |
| --- | --- | --- |
| Editorial | Root README, CONTRIBUTING, SECURITY or AGENTS Markdown, `docs/README.md`, Markdown directly in `docs/{development,plans,portfolio,product}` except the distribution policy, both architecture system diagrams and the portfolio assets `reader.jpg` and `voxleaf-cover.png` | None |
| Short | Portfolio sample sources and tooling, isolated reader, EPUB and desktop speech unit tests, and the listed desktop test files in the selector | Ubuntu formatting, lint, TypeScript builds and types, generated contracts, EPUB, desktop and tooling tests, Vite build. Windows Chromium opens an EPUB 2 navigation target, restores saved progress after Stop and reopen (VF-0136), and checks Pause and Resume through a layout change (RCF-17). |
| Reader | Reader, styles and known EPUB modules outside the native and narration paths below, the dense matrix itself or browser smoke specs | Same frontend checks with full EPUB and Chromium, subject to the two isolated PR cases below |
| Foundation | Production EPUB narration and desktop speech TypeScript, native Rust source, Python benchmark modules and production code on the WebView2 paths below | Windows and Ubuntu suites including Python, shared tests, both Rust configurations, compiled NSIS checks and WebView2 on the built executable. Chromium runs in full except for the isolated changes below. |
| Full | Everything else, including shared contracts, release and dependency inputs, the distribution policy, the bundled Windows guide, CI policy, unknown paths or incomplete history | Foundation plus the production audits and inventory check. Inventory still runs after a graph failure. |

The editorial rule for `docs/plans/` covers files directly in that folder.
Moving a plan into `docs/plans/completed/` selects the full run, as do
changes to `benchmarks/tts/` and `services/tts/tests/`.

The WebView2 paths cover desktop file ingress, publication, persistence,
reader images, `ReaderPublication`, `SemanticDocument` and reflow restoration.
They include EPUB resources, opening a publication, XHTML projection and
ingestion policy. These paths exercise physical files, local Blob decoding
under the packaged security policy and restoration after restart. Isolated
unit tests in these areas take the short route. This also applies to
`.test.ts` files under `packages/epub/src/narration` and `.test.ts` or
`.test.tsx` files under `apps/desktop/src/tts`. A change to the dense
integration matrix itself always selects at least the reader route.

On a PR or push, **only Chromium** takes the short route when every
changed path belongs to the following list.

- Rust files under `apps/desktop/src-tauri/src/`
- `apps/desktop/src-tauri/Cargo.toml` and `apps/desktop/src-tauri/Cargo.lock`
- Python files under `services/tts/benchmarks/` and `services/tts/uv.lock`

The Vite preview uses simulated IPC. These changes still exercise the
actual Windows executable and the complete EPUB suite. Cargo and service
lock changes keep the production audits and inventory check. The selector
reports `shortChromium` separately from the short EPUB flag. Mixing these
paths with any other input restores the full browser run. Manual and
weekly runs always include every browser case.

The three short journeys have Playwright tags beginning with `@ci-short-`.
After building the workspace packages, list them without launching a browser.

```powershell
pnpm.cmd --filter @voxleaf/desktop exec playwright test --list --grep "@ci-short-"
```

The `short` output controls the EPUB filter on Ubuntu. It omits just the
two unquoted VF-0051 cases and keeps the quoted 1,365-item later window.
For a reader-level PR the selector also applies that filter in two cases.

- **Presentation only.** All paths are the CSS entry point, the five named
  stylesheets, `ParagraphLeaf.tsx`, `ReaderErrorBoundary.tsx` or
  `ReaderPreferences.tsx`. Chromium runs in full to check real layout.
- **Independent browser specs only.** All paths belong to the selector's
  `independentSpecs` list. Here `omitLongChromium` also omits the three
  tagged journeys owned by `reader-narration-bugfixes.smoke.spec.ts`.
  They exercise the real delayed image, VF-0048 restart and RCF-16 heard
  checkpoint. To list this selection locally use
  `pnpm.cmd --filter @voxleaf/desktop exec playwright test --list --grep-invert '@ci-long-(lazy-image|vf-0048|rcf-16)( |$)'`.

These extra filters do not apply on pushes, to mixed changes, new specs,
the owner of the tagged cases, shared helpers or the dense matrix itself.
When adding an import between specs, reassess their independence in the
selector. Keep the browser at one worker.
The desktop Node tests use the locked Python environment even on
frontend runs. The full commands above build shared and EPUB packages during
type checking, then reuse those outputs for tests and builds within the same
job. Standalone commands still prepare their own inputs as described above.

For the reasons behind these choices, see the
[CI timing comparisons](../plans/completed/ci-optimization.md#execution-record)
and [test coverage review](../plans/completed/essential-test-suite.md).
[EXP-0013](../plans/completed/EXP-0013-retire-obsolete-experimental-infrastructure.md#stage-5--integration-and-test-accounting)
separates retired experiments from checks moved to the archive or the
live player. Case counts alone cannot establish a change in CI duration.

### Request a full run

Both workflows run in full on Sundays at 06:17 UTC. To verify a specific
candidate, use **Actions → Run workflow** separately for **Foundation checks**
and **Release dependency audit** on the candidate ref. Check that both
completed successfully on the same intended commit SHA. A scoped green PR
alone cannot establish [release readiness](release-security-and-distribution.md#minimum-distributable-mvp).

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
