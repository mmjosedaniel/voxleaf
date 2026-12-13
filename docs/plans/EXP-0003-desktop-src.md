# ExecPlan EXP-0003 — Simplify desktop reader and narration code

**Proposed on 2026-12-13. All four stages are pending.**

Branch `codex/exp-0003-desktop-src` starts at `main` commit
`3506473fecc73682769304f5bafabfc9c6f879bd`, after [EXP-0002](EXP-0002-desktop-scripts.md).
The audit was static. Establish behavioral baselines during execution.

## Outcome and boundaries

Simplify [desktop source](../../apps/desktop/src/) while preserving what
readers see, hear, control and recover after reopening a book. Remove
unused paths, give shared decisions a single owner and avoid publishing
unchanged startup preferences to React. Keep the existing feature layout.
Prefer deletion and reuse. Justify a new abstraction with concrete callers
and a net improvement in clarity.

Keep the [reader and playback contract](../product/reader-settings-and-playback-controls.md),
[terminology](../product/glossary.md), [complete-tail rule](../architecture/decisions/ADR-0004-start-after-audio-lead.md#decision)
and [frozen inputs](../architecture/decisions/ADR-0080-standalone-source-provenance.md).
Preserve the historical verification modules identified in
[EXP-0001](EXP-0001-residual-cleanup.md), the audio worklet loaded by URL,
storage formats, public commands, CI selection and dependencies.

Keep three separate functional questions for follow-up. F01 concerns
editing oversized narration preferences, F02 the profile message after
failed restoration, and F03 a language change settling after replacement
of the requesting book. Flag F03 early if encountered. Record evidence
and isolate a confirmed defect from the refactor. Defer fixes, broad
changes to App, navigation or session ownership, coordinator decomposition
and folder moves. Do not encode a suspected defect as a new requirement.

## Execution and review

Follow [AGENTS.md](../../AGENTS.md), [planning](../../.agents/PLANS.md),
[refactoring](../development/agentic-refactoring.md) and
[independent review](../development/agentic-change-review.md). Confirm the
branch, revision, local edits and callers. Preserve unrelated work. The
coordinator reads the plan, obtains an independent readiness check from
`change_reviewer` and owns scope, verification and acceptance.

Use `presentation_worker` for controls and styles and `code_worker` for
logic, types and their tests. Hand off stable work between writers. Keep
one writer per worktree and at most four active supporting threads. Use
the same `regression_controller` before edits and on each stable stage,
including corrections. Compare the original behavior, failure paths and
next user action. Have a fresh `change_reviewer` review each stable patch
and `final_reviewer` assess the combined journeys.

Keep a recoverable baseline and an identifiable diff per stage, including
new files and deletions. Recheck inputs on resumption. Plan one eventual
PR covering all four stages. [Git operations](../development/git-workflow.md)
require separate authorization.

## Stage 1 — Retire unused playback controls

[ProductNarrationControls](../../apps/desktop/src/tts/ProductNarrationControls.tsx)
turns off all three optional control groups in
[AdaptivePreparationControls](../../apps/desktop/src/tts/AdaptivePreparationControls.tsx).
Recheck consumers. Reduce the latter to the information it displays from
`state` and `startHint`. Remove the old single-speed selector, hidden
control groups, unused handlers, props and exclusive styles. Keep the active
narration bar and [Settings choices](../../apps/desktop/src/tts/NarrationStartPreferenceControls.tsx).
Check shared CSS selectors and [native automation](../../apps/desktop/scripts/native-smoke/tts-scenarios.mjs)
before removing any.

Retain the meaningful cases in `AdaptivePreparationControls.test.tsx`.
The [voice preflight](../../apps/desktop/package.json) and
[CI routing checks](../../scripts/ci-impact.test.mjs) reference that file.
Move assertions about live actions to their actual owners where needed.
Drop tests that exercise only retired controls.

**Accept when** opening and closing details keeps one working set of
controls, keyboard focus, accessible status announcements, preparation
estimates, capacity, low audio, buffering, pause and completion feedback.
Exercise the next action through the real bar or Settings, including
changing the Prepared target and returning to Quick start.

## Stage 2 — Narrow reader contracts and remove redundant APIs

Derive the reader props shared by [App](../../apps/desktop/src/App.tsx)
and [ReadyPublicationSection](../../apps/desktop/src/ReadyPublicationSection.tsx)
from [ReaderPublication](../../apps/desktop/src/reader/ReaderPublication.tsx).
Keep the injected reader's contract narrow. Remove the unused
`onPreferencesChange` prop and the dependency of `ReadyPublicationSection`
on App's types. Retain the live Settings handler. Applying preferences
from App must not trigger another storage write.

Trace consumers across the repository, including tests, fixtures and
scripts. Remove `progressValueMs` if still unused. Evaluate these methods
individually. Keep a method with a unique needed guarantee until an
equivalent production path is demonstrated. Record the reason either way.

| Candidate | Behavior to preserve through the live path |
| --- | --- |
| [Navigation](../../apps/desktop/src/reader/reader-navigation.ts) `setPreference` | Validate values through `updateReaderPreference` and apply `setPreferences`. Invalid and unchanged values do not trigger reflow or a write. |
| [PCM playback](../../apps/desktop/src/tts/pcm-playback.ts) `setPlaybackRate`, `invalidateForSeek` | Check the supported percentage API, invalid rates and rate changes at boundaries. Compare Stop and real seek invalidation, stale audio rejection and cleanup. |
| [Scheduler](../../apps/desktop/src/tts/adaptive-buffer-scheduler.ts) `consumeSampleFrames`, `beginReplacement` | Preserve rendered frame accounting while Pause settles. Verify stopped ownership, released audio and rejection of stale work before a replacement can play. |

**Accept when** the App type cycle is gone, controls still update the
reader, and essential assertions exercise supported paths. A paused device
may report already rendered frames. A mechanical substitution for the
playing-only helper could hide an invalid transition.

## Stage 3 — Consolidate equivalent decisions

- Share identical record checks and bounded preference reading in
  [persistence](../../apps/desktop/src/persistence/) where this removes
  duplication. Keep per-store limits, schemas, defaults, version handling,
  reset and rollback behavior. Compare missing, malformed, oversized,
  future-version and unavailable data without overwriting protected values.
- Share book identity equality. Keep position comparisons distinct where
  persistence includes progression and narration intentionally omits it.
- Use the [profile registry](../../apps/desktop/src/tts/hardware-profile-registry.ts)
  for the Chatterbox ID. Keep download eligibility separate from selection.
  Derive matching Prepared choices from the [buffer thresholds](../../apps/desktop/src/tts/adaptive-buffer-authority.ts)
  while keeping the persisted schema stable and test expectations independent.
- Compare the hardware and narration snapshot hooks. Share the subscription
  mechanism if it simplifies both. Check initial reads, source replacement
  and disposal. Reuse equivalent frame scheduling only where timing and
  cancellation match. Preserve WebView2's two-frame highlighting delay.

**Accept when** equivalent callers agree, distinct rules still differ,
Quick start remains about 15 seconds and Prepared offers 1, 2, 5 and 10
minutes. Check that appearance, profile, language and playback restore
correctly and that scrolling never seeks or restarts narration.

## Stage 4 — Avoid redundant preference updates

Trace [the preference binding](../../apps/desktop/src/settings/app-preference-effects.ts)
from [narrator notifications](../../apps/desktop/src/tts/product-narration-coordinator.ts)
to App's fallback state. Compare the current and incoming mode, Prepared
target when applicable, status and `canPersist`. Reuse the current state
when these values agree. Account for other writers such as hydration and
reset. Keep narrator notifications and other subscribers intact.

Compare the same controlled sequence before and after. Include repeated
notifications with newly allocated equivalent selections, a target change,
a status-only change, a permission-only change, reset, narrator replacement
and a late notification from the old source. Count actual state changes
and, where measurable, committed App renders with the same React setup.
Use temporary instrumentation only. Measure commits independently of
the narrator's 250 ms timer.

**Accept when** equivalent notifications retain state identity and cause
no extra App commits attributable to that binding, genuine changes remain
visible and detaching the narrator preserves the latest fallback. Confirm
that progress, highlighting and playback controls still update independently.

## Focused verification and completion

Use the [pinned tools and focused checks](../development/testing.md) from
the repository root. Run `pnpm.cmd build:packages` when outputs are missing
or stale. Select the smallest relevant checks on the original and changed
inputs. Reuse matching results. Adapt existing cases before adding coverage
for a specific gap. These commands illustrate focused selections.

```powershell
pnpm.cmd --filter @voxleaf/desktop exec vitest run src/tts/AdaptivePreparationControls.test.tsx src/tts/ProductNarrationControls.test.tsx
pnpm.cmd --filter @voxleaf/desktop exec vitest run src/settings/app-preference-effects.test.tsx src/App.test.tsx -t "narration start preference binding|disconnects replaced narrators|SPM-F1"
pnpm.cmd --filter @voxleaf/desktop typecheck
pnpm.cmd --filter @voxleaf/desktop exec playwright test tests/browser/reader-narration-bugfixes.smoke.spec.ts --grep "NSL-03|MAF-11"
```

For stages 2 and 3 select affected reader, Settings, scheduler, PCM,
persistence and profile cases by the decisions actually changed. Check
that filters ran the intended cases. Exercise affected browser and Windows
WebView2 journeys using synthetic books. Follow the [native prerequisites](../development/setup.md#native-smoke-prerequisites)
for `pnpm.cmd test:native-startup`. Distinguish simulated speech from real
listening. Record missing prerequisites and uncovered cases. Resolve any
blocking baseline failure before claiming preservation. If behavior drifts,
isolate the responsible edit against its baseline, correct or revert only
that edit, then repeat affected checks and reviews.

Record [evidence](../development/evidence-retention.md) here once. Include
inputs, commands, outcomes, review verdicts, remaining risks and next action.
Compare production and test lines added and removed, abstractions created
and retired, methods and props removed, tests removed, consolidated or
added, and module dependencies before and after. Use identical counting rules
including new files. Separate type-only cycles from runtime cycles. Explain
trade-offs without setting line or test quotas.

The initial inventory under `apps/desktop/src` counted 83 TypeScript files
(29,134 lines), 63 test and setup files (41,519 lines) and six stylesheets
(1,681 lines). Count `*.test.ts`, `*.test.tsx` and `test/` as test inputs. The static
audit reported 225 local module pairs, three cycles involving types and
zero runtime cycles. Recheck both revisions with the same method, including
type imports and the worklet URL.

| Stage | Status | Evidence to record |
| --- | --- | --- |
| 1. Preparation details | Pending | Live controls, Settings and accessibility |
| 2. Contracts and API cleanup | Pending | Decisions per candidate and preserved behavior |
| 3. Shared decisions | Pending | Equivalence, intentional differences and restore paths |
| 4. Preference state | Pending | Matched measurements, handoff and integrated review |
