# ExecPlan EXP-0023 — Improve project structure and developer experience

**Completed on 2026-12-14 against `b1002d4`.** [PR #43](https://github.com/mmjosedaniel/voxleaf/pull/43)
merged into `main` as [`c1b6806`](https://github.com/mmjosedaniel/voxleaf/commit/c1b68063af590ef7d747b15fd3810892c1aa9987).

## Outcome and execution

A first-time visitor can start the browser demo in two commands, navigate
a bilingual book and find the Windows and architecture guides. Contributors
get predictable root commands, a stable way to build synthetic EPUBs and
clearer ownership of speech and maintenance code.

Follow [AGENTS.md](../../../AGENTS.md), [change review](../../development/agentic-change-review.md)
and [safe refactoring](../../development/agentic-refactoring.md). Confirm the
branch, base, index, worktree and supplied plan before editing. Preserve
unrelated changes and keep one writer at a time. Have a fresh `change_reviewer`
check the plan. Use the same `regression_controller` before edits, at affected
block boundaries and on the stable patch. The coordinator owns acceptance.

Work through A, B and C in order. Keep a recoverable starting point and
record decisions, evidence and gaps at each checkpoint. Use the accepted
result as the next baseline. Revisit earlier checks only when their inputs
or behavior change. Resolve blocking regressions before proceeding.
[Git operations](../../development/git-workflow.md) require separate authorization.

Preserve local processing, privacy, existing test coverage, release identities
and [frozen inputs](../../architecture/decisions/ADR-0080-standalone-source-provenance.md).
Keep the current toolchain. Avoid new external dependencies, task runners,
product redesigns and cosmetic moves. Check callers and ownership before
each move or removal. Record justified decisions to leave candidates in place.

## Block A — First run and contributor commands

### 1. Audit and organize root scripts

Inventory the 95 starting [scripts](../../../package.json) by purpose and group
common commands first. Trace direct and indirect callers in workspace scripts,
CI, release validators, tests and guides. Preserve arguments, working
directories, exit codes and the [root checks](../../architecture/decisions/ADR-0005-engineering-workspace-and-quality-tooling.md).
Retire only proven redundant or obsolete commands. Preserve the distinct
[v4, v8 and v9 responsibilities](../../architecture/decisions/ADR-0086-retire-chatterbox-maintenance-interfaces.md).
Report removals separately from regrouping and aliases.

### 2. Add the development entry points

Wire `pnpm dev` to the browser reader, `pnpm dev:desktop` to Tauri development
and `pnpm demo` to package preparation, sample generation and the web server.
Reuse the [desktop scripts](../../../apps/desktop/package.json) and `demo:sample`.
Ensure fresh builds have the required workspace outputs. Avoid duplicate
servers or recursion through Tauri's `beforeDevCommand`. Propagate failures
and show the local URL and sample location. Keep file selection explicit.

Surface `node apps/desktop/scripts/windows-release.mjs check --for-installer`
before the expensive [Windows setup](../../development/setup.md#prepare-the-workspace)
steps once Node is available. Keep the [existing validator](../../../apps/desktop/scripts/windows-release.mjs)
as the authority for path limits. A long checkout can block NSIS packaging
without blocking the browser. Defer a general `doctor` command.

### 3. Make both languages navigable as chapters

Split the [original sample](../../portfolio/sample/) into English and Spanish
XHTML spine items. Update the OPF, navigation targets, language metadata and
[generator](../../../scripts/portfolio-sample.mjs). Keep the same output path,
stable bytes for identical inputs and two exact destinations in reading order.
Use existing fixture capabilities for additional entries. Keep real books
and generated EPUBs out of the repository. A newly generated edition may
have a different book identity. Verify reopening the same generated edition.

### 4. Align the README and walkthrough

Lead the [README](../../../README.md) browser path with these PowerShell commands
after the pinned Node.js and pnpm prerequisites.

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd demo
```

Keep the video and installer path easy to find. Add a short repository map
and a direct [diagram](../../architecture/system-diagram-compact.md) link. Update
the [walkthrough](../../portfolio/try-voxleaf.md), [setup](../../development/setup.md)
and affected examples. Explain manual opening, chapter controls, reopening
and stopping the server. Reserve Piper playback and voice selection for
Windows. Keep technical detail in the linked guides.

**Checkpoint A.** Verify the two-command route without relying on stale builds.
Use the [existing sample cases](../../../scripts/portfolio-sample.test.mjs) to check
repeatability and distinct chapter targets. In one browser journey, open the
sample, navigate both ways, change appearance and reopen at the saved passage.
Check changed launchers and installer guidance at their actual boundaries.

## Block B — EPUB test support and dependency direction

### 5. Give synthetic EPUB consumers a stable entry point

Use [shared testing exports](../../../packages/shared/package.json) as a precedent
for `@voxleaf/epub/testing`. Expose only needed [fixture helpers](../../../packages/epub/test-support/epub-fixture.ts)
and types. Keep [the main runtime export](../../../packages/epub/src/index.test.ts)
unchanged and fixture code out of the shipped application. Check compilation,
declarations and ESM resolution in the [EPUB package](../../../packages/epub/package.json).

Trace all consumers, including the initial 21 desktop code files, dynamic
file URLs, [desktop TypeScript inputs](../../../apps/desktop/tsconfig.json),
Node probes, Playwright and the root sample generator. Migrate supported
callers without depending on a TypeScript-only alias or accidental hoisting.
Use an explicit workspace development dependency if needed. Preserve
standalone generation and fixture behavior. Explain any necessary exception.

### 6. Protect useful package boundaries

Compare the resulting imports with [component ownership](../../architecture/overview.md#component-boundaries).
Use narrow [ESLint rules](../../../eslint.config.js) where they prevent real
cross-package deep imports or production use of testing helpers. Keep
legitimate package internals and test consumers working. Check a valid and
a forbidden import if a rule is added. Document its limits or why it was
unnecessary. Avoid broad exclusions and new lint dependencies.

**Checkpoint B.** Confirm the public opener, affected types, direct Node
resolution, a representative migrated browser consumer and the demo still
work. Check the production import graph for leaked test helpers. Search
for remaining path dependencies, including dynamic imports.

## Block C — Frontend and maintenance tools

### 7. Group related frontend responsibilities

Map [speech](../../../apps/desktop/src/tts/) imports, consumers and tests.
Consider controls, profiles, playback, preparation and transport where
ownership is clear. Move cohesive groups with their tests and update callers.
Review reader, Settings and App placement. Keep the existing App and
[narration coordination](EXP-0021-narration-coordinator.md) decisions
unless a concrete ownership problem warrants a move. Preserve the
[App composition](EXP-0022-app-coordination-and-composition.md),
focus, callback ownership, playback cancellation, chapter changes, audible
progress and the next Play. Avoid behavior changes, cycles and forwarding layers.

### 8. Review maintenance scripts and their callers

Review [root tools](../../../scripts/) and [desktop tools](../../../apps/desktop/scripts/)
by CI, verification, portfolio and Windows, Piper and Chatterbox release
responsibilities. Respect [existing entry points](EXP-0002-desktop-scripts.md).
Move only cohesive groups with a clear maintenance benefit. Check relative
paths, process launch, cleanup, configuration checks and documentation.
Keep supported command behavior and release inputs intact.

Across all stages, inspect [CI path selection](../../../scripts/ci-impact.mjs)
and [workflow references](../../../.github/workflows/). Account for both sides
of moves, new sample files and exact test paths. Preserve the intended
coverage for later changes to each path and the full fallback for unknown
inputs. Do not lower the coverage of this combined change to save time.

**Checkpoint C.** Verify affected entry points, imports, focused behavior
and [CI classification cases](../../../scripts/ci-impact.test.mjs). Recheck
links and commands affected by moves. Account for unchanged candidates.

## Essential verification and acceptance

Choose the smallest [focused checks](../../development/testing.md#focused-test-commands)
that cover each changed boundary and the next action. Compare preserved
behavior before and after edits. Reuse matching evidence. Extend an existing
case only for a missing signal. Select from these examples as applicable.

- Sample generation and navigation can use `pnpm.cmd test:portfolio-sample`
  and the single rendered journey in A.
- For imports, use affected package type checks, filtered Vitest or Playwright
  cases and a direct Node consumer. Check Windows integration only where
  affected. A browser preview cannot establish native behavior.
- For path policy, use `node --test scripts/ci-impact.test.mjs` when changed.
  Use the existing focused NSIS boundary cases if packaging paths change.

Avoid full suites, installer builds, model downloads, real synthesis and
benchmarks for routine structure changes. If a required check is blocked,
record the specific gap and leave that scope open. Keep evidence local and
sanitized. Inspect the final diff, including new files and removed paths.
Have a fresh `change_reviewer` check the stable patch and a separate
`final_reviewer` verify the integrated result. Resolve findings and repeat
only affected checks and reviews. Keep one [evidence record](../../development/evidence-retention.md).
After acceptance, [archive the plan](../../../.agents/PLANS.md) and repair links.

## Execution record

- [x] A1–A4. Commands, sample and first-run guidance.
- [x] B5–B6. Testing entry point, callers and import policy.
- [x] C7–C8. Frontend organization, maintenance tools and CI impact.
- [x] Integrated review and local acceptance.

### Starting point

Plan review approved. The regression controller mapped the sample, launch,
fixture, playback and CI paths before edits. The original untracked plan
was the only local change. Kept its copy and checkpoint snapshots under
ignored `tmp/evidence/exp-0023/`. Local checks used Windows, Node 24.18.0,
pnpm 11.15.1 and the project's Playwright Chromium.

### A — Commands and demo

1. Counted 36 test, 28 package, 8 format, 6 build, 4 lint, 3 check, 3
   typecheck, 2 audit, 2 benchmark, 2 inventory and 1 demo scripts. Traced
   workspace calls, CI, tests, validators and guides. Kept focused and
   host-only commands, including v4 layout, v8 candidate and v9 delivery.
   Absence of a literal caller cannot establish retirement. Compared JSON
   with the base. All 95 values matched, with three additions and no removals.
2. `dev` and `demo` delegate to Vite. `dev:desktop` leaves the single server
   to Tauri's package-local `beforeDevCommand`. Checked both development
   launchers through `--help`. The existing Node installer check reported
   261 > 259 before and after. Documented it ahead of setup and deferred
   `doctor`. A [later check](#native-startup-after-local-acceptance) verified
   the native window.
3. Kept the original prose and English path. Added Spanish XHTML, book
   metadata, ordered spine targets and its exact CI path. Before and after,
   `pnpm.cmd test:portfolio-sample` passed 2/2 and
   `node --test scripts/ci-impact.test.mjs` passed 8/8. The revised sample
   assertions cover deterministic bytes, two spine items, language and
   exact navigation. Unknown sample paths still use full CI.
4. Updated README, map, diagram link, walkthrough and developer guides.
   With empty build outputs, `pnpm.cmd install --frozen-lockfile` succeeded
   and `pnpm.cmd demo` built both packages and generated the EPUB before
   returning failure on occupied port 5173. Left the unrelated server alone.
   With `pnpm.cmd demo --port 5183`, Chromium opened English, navigated
   Next, Previous and contents to Spanish, changed text size, reloaded,
   reopened the same file in Spanish with the new size and returned to
   English. Verified server cleanup.

The controller found no A regression. Clarified the fallback URL in the
walkthrough before taking the A checkpoint.

### B — Test support

5. Exported 13 used fixture symbols with inferred signatures from a
   [test-only entry](../../../packages/epub/test-support/index.ts). Kept
   package-local tests, provenance strings and the production opener intact.
   Migrated all 21 direct desktop consumers and one more in the native
   fixture builder that assembled the old path from segments. Removed the
   deep TypeScript include, redundant fixture types and obsolete path
   arguments. The generator and its test use a root workspace development
   link. No external or production dependency changed. The lock update
   made the inventory stale. `pnpm.cmd inventory:release` regenerated only
   its pnpm digest and `inventory:release:check` passed.
6. Added static import restrictions and documented dynamic review limits
   in [testing](../../development/testing.md#synthetic-epubs-and-package-boundaries).
   Nine positive and negative lint probes passed. No external fixture paths
   remain, including file URLs and path segments. The Vite production
   graph contained the EPUB opener and no testing modules. The new entry,
   config and lock select full CI. No workflow filter changed.

EPUB and desktop type checks, the public index test, Chromium CLB-04
navigation and same-byte reopen, and three focused Node harness cases
passed before and after. Also checked emitted helper declarations, direct
ESM and equal fixture bytes, one integration matrix reopen, simulated
diagnostic export and cancellation, and the two sample cases. The native
fixture path change preserved 12 file and locator comparisons in Node.
The test-only source re-export needs `allowImportingTsExtensions` in
no-emit consumers (TS5097 when disabled). In a second fresh workspace,
`demo:sample` produced identical bytes before compilation. The A browser
journey passed again. No installed-client operations ran.

The controller found no B regression, including the segmented path,
prebuild use, typed fixture calls and independent opener.

### C — Frontend and maintenance

7. Grouped 14 rendering, subscription and control files under
   [controls](../../../apps/desktop/src/tts/controls/) and 11 native client,
   diagnostic and probe files under [transport](../../../apps/desktop/src/tts/transport/),
   including their tests. Updated imports, exact preflight filters and
   links. Left profile evidence and registry paths intact. Playback already
   isolates its worklet and backends. Kept preparation and buffering with
   their existing scheduler and coordinator. Reader owns placement, Settings
   owns the dialog and App owns construction and lifetimes. Moving those
   owners would add churn without resolving a dependency.
8. Kept existing script paths and added a [maintenance map](../../development/testing.md#where-the-tools-live).
   Five workflow jobs invoke the selector. Its tests and the evidence
   guard rely on repository-relative paths. The portfolio pair owns its
   sample paths and short CI route. Keep the Windows lifecycle helpers
   beside their entry point and preserve the release validator, installer
   ownership checks and nine desktop launchers. Native scenarios already
   group under `native-smoke` and `tts-host`. Piper, optional profiles,
   inventory and dependency probes have separate builder, workflow and
   test callers. No additional move, wrapper or retirement was justified.

Compared all 141 desktop TS/TSX syntax trees and 481 relative references
before and after, normalizing only the two moved directories. They matched.
Fourteen filtered Vitest cases across 12 files passed on both layouts,
including Play after Stop, Stop during Next, retired-session progress,
control announcements, focus, subscriptions and simulated native replies.
Desktop types and the 199-module production graph passed. Chromium passed
R8-06 before and after, PSC-03 after, and the final bilingual demo with
restoration. The initial Playwright run needed its own verified preview
stopped after sandbox cleanup stalled. Subsequent host runs exited cleanly.
The existing Vite chunk-size warning remained.

Selector tests passed 8/8. Verified old, new and combined paths for every
move. Each source selects foundation and each isolated test selects short.
The whole change selects full. Literal command targets, local links,
scoped lint and formatting, evidence hygiene and whitespace checks passed.
Local verification excluded full suites, benchmarks, model downloads and inference.

### Acceptance

Accepted all eight stages locally. The same regression controller compared
the baseline and checkpoints A, B and C. No blocking regressions remained.
The independent plan reviewer, a fresh patch reviewer and the separate
integration reviewer each returned `APPROVE` for their scope. The final two
reviews covered the same 115-path candidate (local manifest SHA-256
`d466c5de4a9c185c8d8a851bf659b6605bc97b30e90380ffa670590f4b0a5253`),
including both sides of 25 moves. Only this acceptance record and the
plan's archive location and relative links changed after review.

### Native startup after local acceptance

The Windows check used [`f782254`](https://github.com/mmjosedaniel/voxleaf/commit/f782254bf33a838cfd2a352a8f61715ccc896dfb).
Another project occupied port 5173. Running `pnpm.cmd dev:desktop` with a
[temporary configuration](../../development/troubleshooting.md#port-5173-is-already-in-use)
started one Vite server on port 5183. The VoxLeaf window responded in
WebView2, opened the bilingual sample in English and displayed the Spanish
chapter after **Next chapter**. The command exited with code 0 on close.
The session's processes exited and its temporary files were removed.

The default port, installer and speech synthesis were outside this check.
The merge preserved the verified tree.
