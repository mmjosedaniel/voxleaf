# ExecPlan EXP-0003 — Simplify desktop reader and narration code

**Completed.** [PR #22](https://github.com/mmjosedaniel/voxleaf/pull/22)
merged all four accepted stages into `main` as `ff98085` on 2026-12-13.

Branch `codex/exp-0003-desktop-src` started at `main` commit
`3506473fecc73682769304f5bafabfc9c6f879bd`, after [EXP-0002](EXP-0002-desktop-scripts.md).
The execution record documents the behavioral baselines from plan commit `3ddc7b2`.

## Outcome and boundaries

Simplify [desktop source](../../../apps/desktop/src/) while preserving what
readers see, hear, control and recover after reopening a book. Remove
unused paths, give shared decisions a single owner and avoid publishing
unchanged startup preferences to React. Keep the existing feature layout.
Prefer deletion and reuse. Justify a new abstraction with concrete callers
and a net improvement in clarity.

Keep the [reader and playback contract](../../product/reader-settings-and-playback-controls.md),
[terminology](../../product/glossary.md), [complete-tail rule](../../architecture/decisions/ADR-0004-start-after-audio-lead.md#decision)
and [frozen inputs](../../architecture/decisions/ADR-0080-standalone-source-provenance.md).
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

Follow [AGENTS.md](../../../AGENTS.md), [planning](../../../.agents/PLANS.md),
[refactoring](../../development/agentic-refactoring.md) and
[independent review](../../development/agentic-change-review.md). Confirm the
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
new files and deletions. Recheck inputs on resumption.
[Git operations](../../development/git-workflow.md) require separate authorization.

## Stage 1 — Retire unused playback controls

[ProductNarrationControls at the baseline](https://github.com/mmjosedaniel/voxleaf/blob/3506473fecc73682769304f5bafabfc9c6f879bd/apps/desktop/src/tts/ProductNarrationControls.tsx)
turns off all three optional control groups in
[AdaptivePreparationControls](https://github.com/mmjosedaniel/voxleaf/blob/3506473fecc73682769304f5bafabfc9c6f879bd/apps/desktop/src/tts/AdaptivePreparationControls.tsx).
Recheck consumers. Reduce the latter to the information it displays from
`state` and `startHint`. Remove the old single-speed selector, hidden
control groups, unused handlers, props and exclusive styles. Keep the active
narration bar and [Settings choices at the EXP-0003 merge](https://github.com/mmjosedaniel/voxleaf/blob/ff9808591dd151ca7d5ba2a9ae9a18f254a2f8fc/apps/desktop/src/tts/NarrationStartPreferenceControls.tsx).
Check shared CSS selectors and [native automation](../../../apps/desktop/scripts/native-smoke/tts-scenarios.mjs)
before removing any.

Retain the meaningful cases in `AdaptivePreparationControls.test.tsx`.
The [voice preflight](../../../apps/desktop/package.json) and
[CI routing checks](../../../scripts/ci-impact.test.mjs) reference that file.
Move assertions about live actions to their actual owners where needed.
Drop tests that exercise only retired controls.

**Accept when** opening and closing details keeps one working set of
controls, keyboard focus, accessible status announcements, preparation
estimates, capacity, low audio, buffering, pause and completion feedback.
Exercise the next action through the real bar or Settings, including
changing the Prepared target and returning to Quick start.

## Stage 2 — Narrow reader contracts and remove redundant APIs

Derive the reader props shared by [App](../../../apps/desktop/src/App.tsx)
and [ReadyPublicationSection](../../../apps/desktop/src/ReadyPublicationSection.tsx)
from [ReaderPublication](../../../apps/desktop/src/reader/ReaderPublication.tsx).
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
| [Navigation](../../../apps/desktop/src/reader/reader-navigation.ts) `setPreference` | Validate values through `updateReaderPreference` and apply `setPreferences`. Invalid and unchanged values do not trigger reflow or a write. |
| [PCM playback](../../../apps/desktop/src/tts/pcm-playback.ts) `setPlaybackRate`, `invalidateForSeek` | Check the supported percentage API, invalid rates and rate changes at boundaries. Compare Stop and real seek invalidation, stale audio rejection and cleanup. |
| [Scheduler](../../../apps/desktop/src/tts/adaptive-buffer-scheduler.ts) `consumeSampleFrames`, `beginReplacement` | Preserve rendered frame accounting while Pause settles. Verify stopped ownership, released audio and rejection of stale work before a replacement can play. |

**Accept when** the App type cycle is gone, controls still update the
reader, and essential assertions exercise supported paths. A paused device
may report already rendered frames. A mechanical substitution for the
playing-only helper could hide an invalid transition.

## Stage 3 — Consolidate equivalent decisions

- Share identical record checks and bounded preference reading in
  [persistence](../../../apps/desktop/src/persistence/) where this removes
  duplication. Keep per-store limits, schemas, defaults, version handling,
  reset and rollback behavior. Compare missing, malformed, oversized,
  future-version and unavailable data without overwriting protected values.
- Share book identity equality. Keep position comparisons distinct where
  persistence includes progression and narration intentionally omits it.
- Use the [profile registry](../../../apps/desktop/src/tts/hardware-profile-registry.ts)
  for the Chatterbox ID. Keep download eligibility separate from selection.
  Derive matching Prepared choices from the [buffer thresholds](../../../apps/desktop/src/tts/adaptive-buffer-authority.ts)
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

Trace [the preference binding](../../../apps/desktop/src/settings/app-preference-effects.ts)
from [narrator notifications](../../../apps/desktop/src/tts/product-narration-coordinator.ts)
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

Use the [pinned tools and focused checks](../../development/testing.md) from
the repository root. Run `pnpm.cmd build:packages` when outputs are missing
or stale. Select the smallest relevant checks on the original and changed
inputs. Reuse matching results. Adapt existing cases before adding coverage
for a specific gap. These commands illustrate focused selections.

```powershell
pnpm.cmd --filter @voxleaf/desktop exec vitest run src/tts/controls/AdaptivePreparationControls.test.tsx src/tts/controls/ProductNarrationControls.test.tsx
pnpm.cmd --filter @voxleaf/desktop exec vitest run src/settings/app-preference-effects.test.tsx src/App.test.tsx -t "narration start preference binding|disconnects replaced narrators|SPM-F1"
pnpm.cmd --filter @voxleaf/desktop typecheck
pnpm.cmd --filter @voxleaf/desktop exec playwright test tests/browser/reader-narration-bugfixes.smoke.spec.ts --grep "NSL-03|MAF-11"
```

For stages 2 and 3 select affected reader, Settings, scheduler, PCM,
persistence and profile cases by the decisions actually changed. Check
that filters ran the intended cases. Exercise affected browser and Windows
WebView2 journeys using synthetic books. Follow the [native prerequisites](../../development/setup.md#native-smoke-prerequisites)
for `pnpm.cmd test:native-startup`. Distinguish simulated speech from real
listening. Record missing prerequisites and uncovered cases. Resolve any
blocking baseline failure before claiming preservation. If behavior drifts,
isolate the responsible edit against its baseline, correct or revert only
that edit, then repeat affected checks and reviews.

Record [evidence](../../development/evidence-retention.md) here once. Include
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

| Stage | Status | Evidence |
| --- | --- | --- |
| 1. Preparation details | Accepted | Live controls, Settings and keyboard journeys passed |
| 2. Contracts and API cleanup | Accepted | Narrow reader props, five methods and two properties retired |
| 3. Shared decisions | Accepted | Protected envelopes, identities, timing and subscription behavior |
| 4. Preference state | Accepted | Equivalent notifications caused zero additional App commits |

## Execution record

The branch matched the plan, with a clean index and working tree. The
independent plan reviewer returned APPROVE. Each stage uses the previous
source snapshot as its baseline, including tests, styles and path changes.
The coordinator retained local copies and SHA-256 fingerprints outside the
patch. One writer works at a time. The shared browser and native comparison
uses the original and integrated source, with focused checks between stages.

F03 remains open. The initial regression review traced the language write
after awaiting the original narrator's stop. It lacks the profile action's
requesting-book guard. This is static evidence only. F01, F02 and F03 remain
outside this change.

Node 24.18.0 and pnpm 11.15.1 were selected with the project Corepack shim.
The host supplied the pinned package manager after sandbox DNS failed.
`pnpm.cmd build:packages` refreshed stale workspace outputs. The baseline
`pnpm.cmd test:native-startup` passed using tauri-driver 2.0.6 and signed
Microsoft EdgeDriver 158.0.4370.61 matching WebView2. The driver override
applies only to the smoke command.

### Stage 1

Source fingerprint prefixes changed from `87973b8e93d4` to `8e9c7ae8e381`.
Only the compact bar used the detail panel and it hid all three sets of
interactive controls. Removed those groups, 12 props and exclusive styles.
Kept the information panel, live region, shared Settings selectors and
native routes. Moved the two retired choice and hydration cases into
existing live-owner coverage. The dialog exercises loading, rejection,
retry, all four choices, 1 to 5 minutes and return to Quick. The bar checks
focus, a single volume control and actions. The panel checks busy state,
completion, estimates, capacity and playback feedback.

The first focused Vitest command above plus
`src/settings/ReaderSettingsDialog.test.tsx` passed 56 cases before and 54
after. Focus used explicit focus and simulated clicks. The same regression
controller compared the original with the stable patch and found no drift.
Independent stage review returned APPROVE. The original Chromium selection
passed all 12 cases. Integrated checks follow stage 4.

### Stage 2

At `5d83f68ac5fa`, the shared reader interface lives with ReaderPublication.
Its extension alone accepts four mapping and environment inputs. App's
live Settings handler owns validation, application and persistence. Removed
its redundant forwarding callback, the unused `onPreferencesChange` and
`progressValueMs` after checking production, fixtures, indexed calls and
scripts. The App type cycle disappeared.

| Retired method | Evidence for the supported path |
| --- | --- |
| `setPreference` | Invalid and unchanged Settings edits cause no write or reflow. `setPreferences` emits one immutable change and controlled reader updates do not write to storage. |
| `setPlaybackRate` | The percentage API rejects 125 with RangeError, preserves the previous rate and admits a valid selection. Subsequent units honor the boundary. |
| `invalidateForSeek` | It duplicated Stop. Three duplicate PCM rows were removed. Stop, close and independent work remain distinct. PSC-01, VCA-06, RAF-04 and paragraph navigation cover actual invalidation and cleanup. |
| `consumeSampleFrames` | A test helper asserts playing before accounting. CLB-02 and DCR-06 retain real paused device receipts. |
| `beginReplacement` | The retired scheduler is stopped, invalidated and empty before a fresh scheduler starts. Product cleanup waits for releases and rejects retained ownership or stale work. CCF-C07, RAF-14 and PSC-01 cover the next action. |

Desktop typecheck passed. Filtered Vitest covered 169 matched cases before
and 166 after across the above suites, reader preferences, App, reader
rendering, highlighting, preparation, position bridge and bar. Reused 13
bar cases. A short filter needed quoting through the Windows shim. The
additional StrictMode case ran against the saved original, correcting the
relative path of a dynamic fixture import for the copied tree. Neither
runner issue reached a failing assertion. Regression comparison found
no drift. Independent stage review returned APPROVE.

### Stage 3

Source `7cb2cfc51c18` has three new modules and retires two hooks.

- The [envelope helpers](../../../apps/desktop/src/persistence/preference-envelope.ts)
  serve five repositories. Three narration stores share bounded UTF-8 reads
  and guarded writes. The language serializer now prepares its small, validated
  output before checking existing storage. Only V1 and V2 language records
  are accepted. Future and oversized values remain protected. Multibyte
  overflow now exercises both read and reset. Hardware keeps its separate
  UTF-16 limit and conditional rollback. Reader migrations remain local.
- [Book identity](../../../apps/desktop/src/publication/book-identity.ts)
  centralizes scheme, version and value in eight modules and shares full
  locator equality across saving, navigation and visual sampling. Narration
  omits progression. Highlighting also omits offset and still waits two
  frames. Reflow reuses the visual sampler's cancellable single frame.
- The registry owns the Chatterbox ID. Acquisition and activation still
  test their own conditions. One threshold tuple supplies runtime Prepared
  choices and typing. Existing duration formatting replaces the label table.
  The V1 schema stays pinned, including the Quick 60-second serialized
  sentinel. The playable Quick lead stays 15 seconds.
- [One hook](../../../apps/desktop/src/tts/controls/use-coordinator-snapshot.ts)
  serves three UI modules. Eight tests became four covering stable reads,
  replacement, concurrent consumers, Strict Mode, cleanup and server render.

Focused Vitest passed 461 before and 457 after. The original selection used
392 repository, profile, controller, Settings, hook and control cases, 19
additional cases and 50 matching stage 2 results. The changed selection
ran 404 in those core suites and 53 in App, reader, highlighting, scheduler
and product coordinator. Direct comparison found only the four consolidated
rows. Desktop types, ESLint and Prettier passed on the changed inputs.
Regression comparison found no drift. Independent review returned APPROVE.

### Stage 4

Source `c7ad9576cb1e` captures the projection synchronously and passes a
functional updater to the existing state setter. It compares the actual
pending fallback. A cache of the narrator's last notification would miss
changes by hydration, a direct edit or reset. Initial observation still
precedes subscription and the original unsubscribe function is returned.
No change to the coordinator, timer or other subscribers was needed.

The same temporary Vitest probe ran on the stage 3 and 4 trees. A layout
effect in App recorded committed fallback references. Each notification
ran in its own React `act` with fresh objects and a controlled narrator,
independent of the timer. The probe checked resulting values and Settings
props at each step. Both trees matched their fingerprints after removal.

| Stimuli | Reference changes before / after | App commits before / after |
| --- | --- | --- |
| Four Quick, four Prepared, one equivalent after replacement | 9 / 0 | 9 / 0 |
| Mode, target, status, permission and new owner change | 5 / 5 | 5 / 5 |
| Late hydration, reset and the two subsequent reconciliations | 4 / 4 | 4 / 4 |
| Attach, detach, replacement and old source notification | 2 / 2 | 9 / 9 |
| Total after initial mount | 20 / 11 | 27 / 18 |

The detached source caused zero App commits. An independent listener on
the original source received 15 notifications in each run. These counts
exclude updates confined to child components. They measure this controlled
sequence and do not establish a general speedup. The two focused suites
above also covered hydration, edit and reset ordering and CCF-C12. All 25
cases passed on both inputs, reusing SPM-F1 and CCF-C12 from stage 3.
The existing binding case now checks identity and real changes. Types,
lint and formatting passed. Regression comparison found no drift.
Independent review returned APPROVE.

## Combined change

The base was `3ddc7b2b72e158dc7b99183f8f63529506a48897`. Final source
SHA-256 is `c7ad9576cb1e0fc043a536bd50c416f013ce1d7b3e64630a23bd50939d26d82e`.
Each snapshot hashes sorted relative paths with forward slashes, a NUL,
file bytes and a NUL per source file. The comparison uses
`git diff --no-index --no-renames --numstat` on both complete source trees.
It counts new and deleted paths and excludes this plan.

| Source | Original files / lines | Final files / lines | Added | Removed | Net |
| --- | --- | --- | --- | --- | --- |
| Production TS and TSX | 83 / 29,134 | 84 / 28,615 | 345 | 864 | −519 |
| Styles | 6 / 1,681 | 6 / 1,631 | 2 | 52 | −50 |
| Production total | 89 / 30,815 | 90 / 30,246 | 347 | 916 | −569 |
| Tests and setup | 63 / 41,519 | 63 / 41,435 | 357 | 441 | −84 |

The detail panel retired `selection`, `onSelectionChange`, `onStart`,
`onPause`, `onResume`, `onStop`, `onVolumeChange`, `startDisabled`,
`selectionDisabled`, `showPlaybackControls`, `showSelectionControls` and
`showPlayerSettings`. It keeps `state` and `startHint`. Across stages,
two hidden-control cases and four duplicate hook rows were consolidated,
three duplicate PCM rows retired and zero permanent cases added. New
assertions use existing tests. Filtered run totals overlap.

The TypeScript syntax scan counted unique directed local production
module pairs including imports, re-exports, inline types and the worklet
URL with its query removed. Tests, styles and external packages are
excluded. A pair with a value edge counts once as runtime.

| Dependency measure | Original | Final |
| --- | --- | --- |
| All directed pairs | 225 | 235 |
| Runtime pairs | 147 | 159 |
| Type-only pairs | 78 | 76 |
| Cyclic groups including types | 3 | 2 |
| Cyclic groups at runtime | 0 | 0 |

The two remaining groups connect large-chapter rendering to semantic
direction and reader navigation to the narration coordinator. Both involve
types. The extra direct imports make the shared decisions explicit. The
net benefit is fewer places to change validation, identity checks,
subscription cleanup and labels, at the cost of one additional production
module. No dependency, public command, CI route or frozen input changed.

### Integrated verification

The coordinator held one writing assignment at a time. The presentation
worker handled controls and styles, the code worker handled logic, contracts
and tests. The same regression controller compared each stage before and
after. Four fresh patch reviewers returned APPROVE. No product correction
or extra review pass was needed.

From the repository root, focused checks used
`pnpm.cmd --filter @voxleaf/desktop exec vitest run --reporter=verbose`
with the suites and filters described above. Each filter was checked
against the case list. Desktop `typecheck` passed after stages 2, 3 and 4.
`pnpm.cmd exec eslint` and `pnpm.cmd exec prettier --check` covered all
changed surviving TS/TSX inputs, with styles included for Prettier.
The same browser selection passed 12 of 12 on both builds.

```powershell
pnpm.cmd --filter @voxleaf/desktop exec playwright test tests/browser/foundation.smoke.spec.ts tests/browser/reader-narration-bugfixes.smoke.spec.ts --grep "controls the browser boundary|NSL-03|MAF-11|VF-0136|RCF-17|MPA-01/03|CAF-3 |VF-0044 DCR-03|CCF-C12 / NSL-04|RAF-04 VCA-06|VAF optional recheck|SAC-15"
pnpm.cmd test:native-startup
```

The browser cases exercised the live bar, rate changes through the real
worklet, saved position, protected preferences, pending reset, switching
back to Quick after Stop and completion, passive scrolling, reflow, Resume,
profile recheck and focus. An additional temporary Chromium case on both
bundles used Enter and Space to toggle details without losing focus,
then changed Quick to Prepared, selected 1, 2 and 5 minutes with arrow
keys, checked the saved envelope, returned to Quick and closed with Escape.
The four duration labels and returned Settings focus matched.

The Windows WebView2 smoke passed on both builds. It covered a synthetic
EPUB, keyboard and narrow reader journeys, synchronization checks,
restoration on restart and reselection, replacement cleanup, bounded binary
delivery, cancellation and crash recovery with a supervised fake service.
No private book or listening session was used. The build retained its
existing chunk-size warning. Full CI, real voice inference, GPU performance,
screen reader output and packaged release checks remain unverified.

### Residual findings

The original keyboard probe found two nested regions named “Local
narration” when details are open. An unscoped accessible-name lookup
matched both. Scoping the probe to the details panel resolved the test
ambiguity. The visible names were preserved. Assess distinct landmark
labels with assistive technology separately. F01, F02 and F03 remain
separate follow-ups, as do broader ownership and folder changes.

### Acceptance

The independent final reviewer returned APPROVE on source `c7ad9576cb1e`
and the execution record before this status update. The reviewer confirmed
the 152 original files against the base commit, the integrated journeys,
the counts and the limitations. The coordinator accepted all four stages.
The local evidence directory `tmp/evidence/exp0003/` retains the command
list, logs, matched measurement and source snapshots outside the patch.
The merged change covered 55 source and test paths and this plan.
