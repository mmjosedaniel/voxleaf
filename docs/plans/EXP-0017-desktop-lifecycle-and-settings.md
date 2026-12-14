# ExecPlan EXP-0017 — Simplify the reader lifecycle and narration settings

**Planned.** Preserve the accepted behavior from
[EXP-0016](completed/EXP-0016-reader-and-narration-fixes.md). Check its actual
outcomes before changing overlapping paths. The audit used `ffd7504`.

## Outcome and limits

Remove proven obsolete desktop interfaces and give each selection rule
one owner. Keep the [reader workspace](../product/reader-settings-and-playback-controls.md#reader-workspace)
and [voice selection](../product/reader-settings-and-playback-controls.md#language-and-profile-selection)
unchanged. Exclude UI redesign, native admission, persisted formats,
package handling and new playback behavior.

Follow [AGENTS.md](../../AGENTS.md), [safe refactoring](../development/agentic-refactoring.md)
and [independent review](../development/agentic-change-review.md). Inspect
the current diff and preserve the baseline. Use the same `regression_controller`
before edits and after stabilization. For each candidate trace production
callers, injected implementations, tests and public entry points. Record
what still owns each effect before removing anything. Keep uncertain cases.

## 1. Remove the obsolete manual close path

[ADR-0041](../architecture/decisions/ADR-0041-simplify-empty-and-ready-reader-chrome.md)
removed the manual Close action. Confirm that only tests call
[ReaderLifecycle.close](../../apps/desktop/src/publication/reader-lifecycle.ts).
If so, retire that method, its `closing` state and unused presentation
branches in [App](../../apps/desktop/src/App.tsx) and
[AppPresentation](../../apps/desktop/src/AppPresentation.tsx).
Keep `OpenBookControl` local if no importer requires its export.

Trace `trackClose` and `#closePromise` through `failRendering` first.
Preserve cleanup on unmount, replacement, empty content and rendering
failure, including late completion after a newer open. Keep session and
open-flow close operations, ownership checks and the blocking `close-failed`
state. Move any still-relevant assertions to a real entry point.

## 2. Simplify Settings dependencies

Review [Settings actions](../../apps/desktop/src/settings/narration-settings-actions.ts)
and their App callbacks. Collapse nested `Pick` types where the actual
contract is clearer. Remove the legacy `stop()` fallback only after
checking every supplied coordinator. A present coordinator must verify
containment before a change. Preserve valid operations with no coordinator,
including reset. Remove the forwarding `activateChatterbox` method if the
same selection path can be called directly without bypassing its guards.

## 3. Share profile eligibility

Compare `admittedForLanguage` in [compatibility](../../apps/desktop/src/tts/hardware-profile-compatibility.ts)
with [the picker](../../apps/desktop/src/tts/HardwareCompatibilityControls.tsx),
[the dialog](../../apps/desktop/src/settings/ReaderSettingsDialog.tsx)
and the action. Reuse the common language, support and device checks.
Keep operation-specific rules for storage, pending work, native selection,
loaded sessions, acquisition and removal. Revalidate after awaits and
preserve rollback when a newer choice or book takes over. Avoid moving
components between folders solely to group their names.

## Essential checks and completion

Choose [focused desktop cases](../development/testing.md#focused-test-commands)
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
separate. [Archive after acceptance](../../.agents/PLANS.md) and repair links.

## Execution record

- [ ] Record base, consumers, exclusions and original behavior.
- [ ] Resolve manual close, rendering cleanup and presentation candidates.
- [ ] Resolve coordinator compatibility and profile eligibility candidates.
- [ ] Record focused results, regressions, verdicts, limits and final decision.
