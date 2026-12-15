# ExecPlan EXP-0017 — Simplify the reader lifecycle and narration settings

**Completed on 2026-12-14 against `975c4ad`.** [PR #37](https://github.com/mmjosedaniel/voxleaf/pull/37)
merged into `main` as [`d2334ff`](https://github.com/mmjosedaniel/voxleaf/commit/d2334ff025001018bce978bae0a4dd0a323c14d4).
Preserved the accepted behavior from [EXP-0016](EXP-0016-reader-and-narration-fixes.md).
The original audit used `ffd7504`.

## Outcome and limits

Remove proven obsolete desktop interfaces and give each selection rule
one owner. Keep the [reader workspace](../../product/reader-settings-and-playback-controls.md#reader-workspace)
and [voice selection](../../product/reader-settings-and-playback-controls.md#language-and-profile-selection)
unchanged. Exclude UI redesign, native admission, persisted formats,
package handling and new playback behavior.

Follow [AGENTS.md](../../../AGENTS.md), [safe refactoring](../../development/agentic-refactoring.md)
and [independent review](../../development/agentic-change-review.md). Inspect
the current diff and preserve the baseline. Use the same `regression_controller`
before edits and after stabilization. For each candidate trace production
callers, injected implementations, tests and public entry points. Record
what still owns each effect before removing anything. Keep uncertain cases.

## 1. Remove the obsolete manual close path

[ADR-0041](../../architecture/decisions/ADR-0041-simplify-empty-and-ready-reader-chrome.md)
removed the manual Close action. Confirm that only tests call
[ReaderLifecycle.close](../../../apps/desktop/src/publication/reader-lifecycle.ts).
If so, retire that method, its `closing` state and unused presentation
branches in [App](../../../apps/desktop/src/App.tsx) and
[AppPresentation](../../../apps/desktop/src/AppPresentation.tsx).
Keep `OpenBookControl` local if no importer requires its export.

Trace `trackClose` and `#closePromise` through `failRendering` first.
Preserve cleanup on unmount, replacement, empty content and rendering
failure, including late completion after a newer open. Keep session and
open-flow close operations, ownership checks and the blocking `close-failed`
state. Move any still-relevant assertions to a real entry point.

## 2. Simplify Settings dependencies

Review [Settings actions](../../../apps/desktop/src/settings/narration-settings-actions.ts)
and their App callbacks. Collapse nested `Pick` types where the actual
contract is clearer. Remove the legacy `stop()` fallback only after
checking every supplied coordinator. A present coordinator must verify
containment before a change. Preserve valid operations with no coordinator,
including reset. Remove the forwarding `activateChatterbox` method if the
same selection path can be called directly without bypassing its guards.

## 3. Share profile eligibility

Compare `admittedForLanguage` in [compatibility](../../../apps/desktop/src/tts/hardware-profile-compatibility.ts)
with [the picker](../../../apps/desktop/src/tts/controls/HardwareCompatibilityControls.tsx),
[the dialog](../../../apps/desktop/src/settings/ReaderSettingsDialog.tsx)
and the action. Reuse the common language, support and device checks.
Keep operation-specific rules for storage, pending work, native selection,
loaded sessions, acquisition and removal. Revalidate after awaits and
preserve rollback when a newer choice or book takes over. Avoid moving
components between folders solely to group their names.

## Essential checks and completion

Choose [focused desktop cases](../../development/testing.md#focused-test-commands)
from `reader-lifecycle.test.ts`, `App.test.tsx`, `narration-settings-actions.test.ts`
and `ReaderSettingsDialog.test.tsx` by changed path. Compare only the
affected cases before and after. Exercise replacement during cleanup,
a failed stop with no write, a valid change without a narrator and a
successful recheck followed by selection where relevant. Reuse EXP-0016
results only for matching inputs. Check desktop types if interfaces change.
Do not run an entire suite to confirm an unused export.

Before accepting, repeat the caller search, verify test removals against
surviving assertions, and obtain independent patch and integrated review.
Record actual removals separately from moves. Keep functional discoveries
separate. [Archive after acceptance](../../../.agents/PLANS.md) and repair links.

## Execution record

- [x] Started on `codex/exp-0017-desktop-lifecycle-and-settings` at
      `975c4ad0ef20a984a7627e63e985b9b8c66979a7`, matching local main with
      a clean index and worktree. Plan review APPROVE. The regression
      controller traced the original code before edits. The desktop package
      is private and exposes no library entry point for these helpers.
      Only lifecycle tests call the manual close. The real coordinator and
      App's injected coordinator support verified Stop. The picker repeats
      the basic admission rule, while EXP-0016 already shares selection
      eligibility. Keep F01–F04, native gates and optional package behavior.
- [x] Compared the original manual close pair and mixed coordinator test
      (3 passed) before moving assertions. With production unchanged, 32
      selected cases passed across lifecycle, App, actions, real containment,
      picker and rollback. Both migrated render paths passed, including
      rejection after replacement. The EXP-0016 test tree at `93b157c`
      matches the starting tree (`8bc18db6900a`). Reuse matching controls.
- [x] Removed lifecycle manual close and its private tracking. Only that
      entry point needed to join the render cleanup promise. Rendering still
      drops visible data and starts the close immediately. Its completion
      checks the intent version. Session and open-flow close, replacement,
      empty content, unmount and the blocking failure remain independently
      owned. The two cases now assert current and stale render failures.
      Manual promise identity and the manual closing-to-idle transition
      retired with the method.
- [x] Removed the nested hardware alias, the unverified Stop fallback and
      the activation forwarding method. Only a dedicated test supplied a
      Stop-only double. Its mixed case now checks successful language and
      profile selection without a narrator. Retained optional observation,
      configuration reservation and healthy-session checks for partial
      inputs. A present narrator must return `contained` before preference
      writes or removal. The native preflight still precedes Stop.
- [x] Removed the unreachable busy, disabled and message branches. Kept
      `OpenBookControl` local to its only consumer. App uses the existing
      selection callback with the Chatterbox ID and the same operation and
      book checks. The picker shares `admittedForLanguage` for membership.
      Using the full selection guard here would hide disabled options.
      Keep that guard in the dialog, action and coordinator. Pending work,
      retained facts during recheck, loaded sessions, acquisition, removal,
      post-await checks and reversible preference writes keep their owners.
      A second caller search found no remaining use of the retired paths.
      Two manual tests transferred, one mixed test adapted, zero tests
      deleted. Removed only manual-specific and legacy Stop assertions.

### Verification

Windows, Node 24.18.0, pnpm 11.15.1 and Vitest 5.0.5. The source diff
against `975c4ad` has SHA-256 prefix `d98a7fbae250` for
`git diff --binary --no-ext-diff HEAD -- apps/desktop/src`.

- `pnpm.cmd --filter @voxleaf/desktop exec vitest run` with file and name
  filters passed **46 cases in seven files**. Compared the 32 cases above
  and two more against the original six production modules loaded from
  `975c4ad` in memory (no narrator and replacement during selection).
  Reused the matching EXP-0016 results for the other twelve baseline
  controls. The original three tests above are separate from this count.
  Matched both F01 cases, F02, F03, App language changes on close,
  replacement and failed Stop, NSL-01 changed admission, NSL-02 narrator
  attachment, reset with a failed language write, RAF-08 continuation
  and SAF-09 serialization against the original passing output.
- Lifecycle and App covered empty cleanup, stale replacement, current
  and late rendering failures, unmount, opening, F02, closing Settings
  while changing language and NSL-02 narrator attachment. Actions and
  the real coordinator covered rejected, missing and failed Stop results,
  partial reset, successful changes with no narrator, F01, changed
  admission and packaged and development activation. The picker, dialog
  and compatibility coordinator covered focus, languages, pending and
  disabled choices, F03, healthy continuation and SAF-09 rollback.
- Desktop `typecheck`, Prettier and ESLint on the eight affected TypeScript
  files and `git diff --check` passed. The same regression controller
  compared the stable source to the original and found no new regressions.
- Matched the original EXP-0016 executable and frontend before rebuilding.
  `pnpm.cmd --filter @voxleaf/desktop tauri build --no-bundle` produced
  executable `91f603c7d21f` and frontend JS `d3a29d74d58f` (SHA-256
  prefixes). Replayed only the Chromium and WebView2 checks from ignored
  `tmp/evidence/exp-0016/rendered-checks.md` with the new build.
- Chromium 156 passed at 480 × 720 with synthetic IPC. An incompatible
  report kept Piper playing and Remove available. A successful recheck
  allowed explicit activation and a separate simulated Play. Focus returned.
  WebView2 and EdgeDriver 158.0.4370.61 passed invalid then valid synthetic
  EPUB, narrow dialog and focus, unavailable language storage with reset
  available, recovery and Spanish selection retained after reopening Settings
  without autoplay. The optional check again went from checking to failed.
  The isolated profile and owned processes were removed.
- No installer, model downloads, hardware changes, real synthesis or
  physical GPU validation. No separate functional defect identified.

### Acceptance

- [x] Independent patch review and integrated review both returned
      APPROVE on the same nine-file candidate (SHA-256 prefix
      `3f61353784c3` of the full binary diff before archival). No changes
      were requested. The coordinator verified the source, test coverage,
      rendered checks and review inputs and accepted all three steps.
- [x] Archived this plan and updated the EXP-0016 link. The changes
      required no updates to the product guidance.
