# ExecPlan EXP-0005 — Simplify reader and narration responsibilities

**Completed.** [PR #24](https://github.com/mmjosedaniel/voxleaf/pull/24)
merged all four stages into `main` as `617dd57` on 2026-12-13.

The planning branch
`codex/exp-0005-desktop-src-architecture` started at `2884f9c` on `main`
after [EXP-0004](EXP-0004-narration-corrections.md).
Execution started from clean `17ad771ddcf7991194c7695c09754e42fdc623bc`.

## Outcome and prerequisites

Make ownership of Settings changes, book replacement, reader placement and
narration easier to follow. Keep one decision maker for each operation and
remove the navigation module's type dependency on the narration coordinator.
Preserve observable behavior from opening a book through playback,
navigation, recovery and reopening at the saved position.

Preserve the [EXP-0004 baseline](EXP-0004-narration-corrections.md#refactoring-baseline)
for language changes, protected preferences, recovery, device checks and
landmarks. Use the merged `App.test.tsx` case for pagehide position repair.
This frontend work can proceed independently of [EXP-0006](EXP-0006-native-runtime-simplification.md).

[EXP-0008](../EXP-0008-cancellable-profile-preflight.md) owns the remaining
N01 repair. Preserve the configuration checks in `checkAvailability` and
the `start-service` action, the `startPreflight` handling in Stop and the
handoff to the typed client. Keep their timing and ownership unchanged.
If a proposed extraction crosses this boundary, defer that extraction,
document why and continue with the independent work in the same stage.

Keep the existing feature folders, storage formats, worklet URL, public
commands, dependencies, CI routes and historical verification modules.
Leave Rust changes and functional fixes out of this refactor. Preserve the
[reader and playback contract](../../product/reader-settings-and-playback-controls.md),
[glossary](../../product/glossary.md), [complete-tail rule](../../architecture/decisions/ADR-0004-start-after-audio-lead.md#decision)
and [frozen inputs](../../architecture/decisions/ADR-0080-standalone-source-provenance.md).
Prefer deleting duplicate decisions and reusing existing owners. Skip a
move if it only relocates code or introduces a layer of forwarding.

## Execution and review

Follow [AGENTS.md](../../../AGENTS.md), [planning](../../../.agents/PLANS.md),
[safe refactoring](../../development/agentic-refactoring.md) and
[change review](../../development/agentic-change-review.md). The coordinator
reads the plan, checks revision, local changes and consumers, preserves a
recoverable baseline and obtains a fresh `change_reviewer` readiness review.
Recheck inputs on resumption. Track each stage's diff including new paths
and deletions. Keep one writer per worktree. Use `code_worker` for state,
types and persistence and `presentation_worker` for React presentation,
focus and interactions. Hand off stable changes between writers.

Use the same `regression_controller` before edits and on each stable stage,
including corrections. Compare each trigger, owner, failure and next action.
Get a fresh `change_reviewer` verdict on each patch and a fresh
`final_reviewer` verdict on the combined journeys. The coordinator checks
the evidence and decides acceptance. [Git operations](../../development/git-workflow.md)
require separate authorization.

## Stage 1 — Clarify App lifetime and Settings ownership

Map [App](../../../apps/desktop/src/App.tsx) effects to application, book and
narrator lifetimes. Keep composition, book replacement and the close barrier
in App. Move cohesive preference synchronization and pending Settings decisions
to [preference effects](../../../apps/desktop/src/settings/app-preference-effects.ts)
and [Settings actions](../../../apps/desktop/src/settings/narration-settings-actions.ts)
where the owner and invalidation checks stay clear. Preserve EXP-0003's
stable preference references and the protection established in EXP-0004.

Compare the position-save and application cleanup tokens with the
[StrictMode cleanup hook](../../../apps/desktop/src/strict-mode-resource-cleanup.ts).
Reuse only equivalent behavior. Preserve immediate invalidation, closing
the previous saver, starting its replacement, flushing audible progress and
deferring a final close across a development effect replay.

**Accept when** simulated remount, real unmount, delayed hydration, pending
reset, failed close and replacement leave the correct owner active. No
stale completion updates the next book. A valid Settings change takes effect
once, keyboard focus returns, and reopening restores the correct position.
Equivalent startup preference notifications cause no extra App renders
through the preference binding.

## Stage 2 — Give placement contracts a single owner

Trace `ReaderPlacementRequest` and `ReaderNavigationSettlement` in
[reader navigation](../../../apps/desktop/src/reader/reader-navigation.ts)
and `ProductNarrationNavigationRequest` in the
[narration coordinator](../../../apps/desktop/src/tts/product-narration-coordinator.ts).
Define the minimal placement request and result types alongside navigation.
Have narration consume those types. Check type-only imports, inline imports,
injected readers, tests and fallback callbacks. Keep narration-specific
policy and playback intent with the coordinator.

**Accept when** the reader-navigation and narration-coordinator type cycle
is gone without a new runtime cycle. Preserve request object identity,
publication identity and distinct placement and narration revisions. Check
exact, approximate, rejected, superseded and unavailable outcomes, including
a chapter too large to render. A request settles at most once. A late result
after Stop or replacement cannot resume the earlier narration or save a
stale location. Verify the next valid navigation still works.

## Stage 3 — Separate reader placement from passive observation

Trace [ReaderPublication](../../../apps/desktop/src/reader/ReaderPublication.tsx)
through [initial restoration](../../../apps/desktop/src/app-reader-restoration.ts),
[visual tracking](../../../apps/desktop/src/reader/active-visual-locator.ts),
[reflow](../../../apps/desktop/src/reader/reader-reflow-restoration.ts) and
[position saving](../../../apps/desktop/src/persistence/reader-position-save-coordinator.ts).
Keep rendering and DOM attachment together. Give placement completion,
supersession and restoration one clear path through the existing owners.

Compare the direct `updateVisibleLocator(locator, true)` call with App's
`onActiveLocatorChange` handler before consolidating them. A measured manual
observation can matter even when the locator is unchanged. Retain passive
saving, narrator recovery, the settlement callback fallback and suppression
of saves after rejected placement. Preserve full locator equality in
persistence and the narrator's distinct semantic comparison.

**Accept when** opening, delayed chapter placement, keyboard scrolling,
resizing, changing typography and following speech preserve the intended
viewport and audible checkpoint. Passive movement never seeks, restarts or
cancels speech. A pending jump takes precedence over reflow. Check paused
inspection followed by Resume, Stop followed by PageDown and Play, and
reopening after completion. Keep the two-frame highlight timing in WebView2.

## Stage 4 — Narrow ProductNarrationCoordinator

Trace remaining calculations in `#createSnapshot`, `#captureFinalMetrics`,
`#fail` and preparation. Reuse the existing owners for
[episode metrics](../../../apps/desktop/src/tts/playback-episode-metrics.ts),
[recovery](../../../apps/desktop/src/tts/operational-recovery.ts),
[preparation estimates](../../../apps/desktop/src/tts/adaptive-preparation.ts),
[playback rate](../../../apps/desktop/src/tts/narration-playback-rate.ts) and
[compatibility](../../../apps/desktop/src/tts/hardware-profile-compatibility.ts)
only where a decision is still duplicated. Keep session identity, run tokens,
work invalidation, navigation intent, cancellation, shutdown and retry
ordering together. Preserve bounded queues and keep book text out of logs.

**Accept when** Quick start, Prepared targets and short final passages
retain their thresholds. Compare buffering, underruns, audible progress
and metrics across speed changes, pause and completion. Check Stop during
startup, navigation during synthesis, stale audio, voice changes, failure
before first audio and recovery after playback. Verify the next explicit
Play succeeds after cleanup and never reuses another session's audio.

## Checks and execution record

Use [focused checks](../../development/testing.md) on original and final inputs.
Build packages on a fresh checkout. Select only affected cases with
`pnpm.cmd --filter @voxleaf/desktop exec vitest run`. Start with App,
Settings and position persistence for stage 1, reader and coordinator
placement for stages 2–3, and the coordinator and affected owner suites
for stage 4. Check desktop types, changed-file lint and formatting.
Verify that filters select live cases. Reuse matching results. Extend an
existing case only when essential behavior lacks coverage.

For integrated behavior select the affected [Chromium journeys](../../../apps/desktop/tests/browser/reader-narration-bugfixes.smoke.spec.ts).
Useful cases include SAF-09 for stale selection, CCF-C12 for reset,
VF-0136 for keyboard movement, RCF-17 for paused reflow and RCF-16 for
completion. Group related corrections before repeating expensive checks.
Verify the stable integrated candidate and repeat earlier host checks
only when the affected behavior requires them.
Follow the [Windows prerequisites](../../development/setup.md#native-smoke-prerequisites)
and run `pnpm.cmd build:packages` and `pnpm.cmd test:native-startup` for
the affected WebView2 paths. Record any gaps in real voice, assistive
technology or host coverage. A missing or failing baseline blocks the
affected comparison.

| Stage | Status | Evidence |
| --- | --- | --- |
| 1. App and Settings | Accepted | `4b6381d70534`, 85 App/Settings cases, 19 reader cases and 30 targeted rechecks |
| 2. Placement contracts | Accepted | `c5a19b82b442`, 45 matching cases and identical production emit |
| 3. Reader | Accepted | `7bd4b6e048d3`, 94 focused cases for placement and observation |
| 4. Narration | Accepted | `d926da2f80b6`, 110 cases and matched speed observations |
| Integrated acceptance | Approved | 14 matched Chromium journeys, React observations and packaged WebView2 |

Update this [record](../../development/evidence-retention.md) with inputs,
decisions, checks, outcomes, limitations and verdicts. Repeat the
[EXP-0003 comparison](EXP-0003-desktop-src.md#combined-change)
on the actual base and final candidate. Report production and test lines
added and removed, abstractions introduced or retired, cases consolidated
or added and dependency cycles by kind. Explain which decisions became
easier to change and what remains coupled. Keep performance claims tied
to matched measurements.

## Execution record

The independent plan review approved `17ad771`. On handoff the coordinator
verified the branch, clean index and tree, read the plan and repeated the
baseline analysis with one regression controller for all stages. The
original 153 source paths are preserved under ignored
`tmp/evidence/exp0005/base/src`. Their combined SHA-256 is
`c7633bb70bfebe2b2966dc90e038cfe2c59ea33ae79fe798ca0e7646a2704ad0`,
using the EXP-0003 algorithm. Each stage keeps a source snapshot, changed
paths and command logs in that evidence directory.

Windows used Node 24.18.0, pnpm 11.15.1, Rust 1.97.1 MSVC and
tauri-driver 2.0.6. Microsoft-signed EdgeDriver and installed WebView2
both reported 158.0.4370.61. The package build passed. The previous
Windows smoke used the same production code. Of 195 archived desktop
inputs from EXP-0004, only the unbundled VF-0044 test changed. The
[merged Windows run](https://github.com/mmjosedaniel/voxleaf/actions/runs/49180215633/job/151291046117)
also passed with that test revision. Only planning documents differ from
that run at `227c574`. The native run below covers the integrated desktop.

Before editing, filtered Vitest runs passed 66 and 19 App/Settings cases,
45 placement cases, 56 reader cases and 59 and 14 narration cases.
Selections overlap. There is no separate metrics test file. The first narration
filter selected no recovery controller cases. The second filter
covered recovery classification, identity-first cleanup, estimates, bounds,
pause and refill. Player and coordinator cases exercise episode counters.
The original Chromium selection passed 14 journeys including held Reset,
stale selection, measured PageDown, paused reflow and natural completion.

### Stage 1

App owns the application lifetime, book switch and cumulative close barrier.
The position saver belongs to a restored publication. The shared StrictMode
hook now returns an immediate close function. Its effect releases the old
owner before the adjacent saver start effect and audible binding. App still
invalidates selection synchronously on cleanup, then releases the global
writer, restoration, saver and reader after the replay check.

Hydration checks the appearance writer before publishing. Its existing
revision already ignores superseded writes. This removed the adapter,
mirroring effect and repeated field comparisons. `presentReaderPreferences`
applies one protection rule. `runPendingSettingsAction` holds the original
promise across dialog closure, with distinct Reset and removal slots. The
startup binding still returns the original object for equivalent notifications.

The first candidate `8be8539fe6f5` passed the 85 selected App and Settings
cases and 19 reader cases. ESLint warned about the two cleanup generation
increments. Explicit assignments kept their ordering. The controller checked
both candidates. The second passed 30 affected cases, desktop types, Prettier
and ESLint with zero warnings. The production change was +131/−193, with
one fixture line to supply the writer guard. Independent review approved
both the original and corrected stage.

### Stage 2

`NarrationPlacementRequest` replaces `ProductNarrationNavigationRequest`
in reader navigation. The publishing narrator retains playback intent.
The reader still carries the exact request object, publication identity,
its own revision and the optional narration revision. App, the highlight
source, both injected readers and coordinator tests use the same contracts.
No compatibility alias was needed.

The five production files emitted identical JavaScript under TypeScript
6.0.3 with comments removed. The only test emit difference was a trailing
comma in one import. The placement cycle disappeared. Runtime edges stayed
at 163 with zero runtime cycles. The 45 original cases passed again,
including exact, clamped, approximate, unavailable, superseded, rejected,
Stop and late attachment paths. Desktop types, changed-file lint and
formatting passed. The controller found no behavioral drift. Independent
review approved this stage.

### Stage 3

Only `ReaderPublication.tsx` changed (+160/−190). A pending placement holds
the original request, reason and expected destination revision. A destination
ref can settle synchronously. The reader assigns the expected revision
before navigation and checks the pending object again before accepting a
later result. One initial restoration phase replaces two overlapping flags.
Measurement and release now have shared paths. A block partially in view
and an interior range fully in view still provide different evidence.

Both manual notifications are necessary. The standalone narrator can
recover on a measured movement at the same locator. App separately routes
the observation to persistence and handles injected readers. A rejected
settlement still suppresses saving. The host callback takes precedence over
the optional narrator fallback. The phase change leaves keyboard focus and
highlight frame timing with their existing owners. The controller checked
these transitions. The combined placement, observer and focus filters passed
94 cases plus desktop types, lint and formatting. Of the 94, 93 match
the earlier selection and one additional case covers RPI-01. Independent
review approved this stage.

### Stage 4

`preparationProfile` chooses the same EPUB profile for segmentation identity
and new requests. It replaces `#preparationContext` and the repeated mapping.
`AdaptivePreparationEstimator.estimate` reads five fields from the scheduler,
chooses the start or refill threshold, and converts only the missing
listening time at the selected rate. It returns milliseconds or an absent
estimate. This retired `AdaptivePreparationEstimateInput`, the optional
target-frame override, the raw-duration test path, `AdaptivePreparationEstimate`
and its test-only `timingObservationCount`. The bound is now checked by
the actual 82,500 ms estimate after nine different samples.

The failure path reads the recovery phase once. Final metric capture still
protects teardown against diagnostic errors. Live synchronization, the
immediate run/player/scheduler check, failure observation, episode preview
and committed counters serve different purposes. Extracting them would
split ownership or add forwarding. No changes to admission or shutdown.

The controller and independent reviewer approved the four-file result.
It passed types, formatting, lint and 110 focused cases. The earlier filters
covered 101 of the same names. Nine adjacent PCM and scheduler checks also
ran on the candidate. The extra selection before editing included language
replacement, failure before any confirmed audio, explicit recovery and
Piper and Chatterbox preparation. No case was added or removed. RAF-05
now checks the published state instead of intercepting a prototype.

The same local subscription to RAF-05 before and after the change observed
these synthetic waits in milliseconds. Prepared requested 120 seconds and
automatic refill used the existing 60-second threshold.

| Speed | First prepared unit | Playing | Empty buffer |
| --- | ---: | ---: | ---: |
| 1.00× | 7,000 | 0 | 4,000 |
| 0.75× | 5,000 | 0 | 3,000 |

The six method bodies for `checkAvailability`, `stop`, `#stopActiveRun`,
`#requestPump`, `#declineServiceStart` and `#execute` matched the base
byte for byte. The typed process client, Rust and IPC stayed unchanged.
N01 remains open for EXP-0008. Stop may still return while native preflight
holds the installation lock.

## Combined change

The final source candidate hashes to
`d926da2f80b6ac77fa2fc39f0aee5f9e4f35509da9832bcd3996924aadd22c32`.
The complete source snapshots compared with
`git diff --no-index --no-renames --numstat` agree with the tracked delta.
No source file was added or deleted. Nine production and four test files
changed. All six style files and the worklet path are unchanged.

| Source | Original lines | Final lines | Added | Removed | Net |
| --- | ---: | ---: | ---: | ---: | ---: |
| Production TS and TSX | 28,930 | 28,797 | 365 | 498 | −133 |
| Styles | 1,631 | 1,631 | 0 | 0 | 0 |
| Production total | 30,561 | 30,428 | 365 | 498 | −133 |
| Tests and setup | 42,235 | 42,198 | 52 | 89 | −37 |

| Production module | Before | After |
| --- | ---: | ---: |
| App | 1,017 | 930 |
| app-preference-effects | 169 | 178 |
| narration-settings-actions | 224 | 243 |
| strict-mode-resource-cleanup | 37 | 33 |
| reader-navigation | 456 | 463 |
| ReaderPublication | 1,374 | 1,345 |
| segment-highlight-controller | 567 | 569 |
| product-narration-coordinator | 2,859 | 2,826 |
| adaptive-preparation | 277 | 260 |

The EXP-0003 syntax scan counts directed local production module pairs.
A value import takes precedence over a type import for the same pair.
The total stays at 240 with 163 runtime and 77 type-only pairs.
Cross-feature pairs fall from 94 to 93. Navigation and ReaderPublication
no longer import the product coordinator directly. Hydration now depends
on the writer's type. The estimator owns the runtime rate conversion
while the coordinator uses the rate type. Cyclic groups including types
fall from two to one. The remaining large-chapter rendering and semantic
direction group is type-only. Runtime cycles stay at zero.

### Integrated checks

The original and final `pnpm.cmd --filter @voxleaf/desktop exec playwright test`
runs selected the same 14 reader-narration journeys. All passed, including
VF-0044, CAF-3, MPA-01/03, VF-0136, RCF-17, N02 Busy at Play, CCF-C12,
MAF-11, SAF-09, DCR-20 RAC-01, PSC-03, BNC-01, RAF-04 and RCF-16.
The package inputs and build remained unchanged. On the final candidate
`pnpm.cmd test:native-startup` rebuilt Tauri once. The packaged WebView2
run passed startup, supervised synthetic service cancellation and recovery,
keyboard and narrow layouts, highlight registration across two frames,
file replacement and position and preference restoration after restart.

The local EXP-0003 App probe used both source snapshots with identical
inputs. Its first loader attempted to execute a worker URL. Excluding
worker assets and disabling the probe's module cache fixed the harness.
Polling for the start of replacement sampled different points in React's
commit cycle. Awaiting each selection in `act` gave identical counts for
all 16 rows. Four equivalent Quick and four equivalent Prepared notifications
caused zero extra App commits. Changing selection, target, status or
permission caused one each. The independent listener received all 15
notifications in both runs. This measures the existing render optimization
under controlled conditions.

The four independent patch reviews approved their respective snapshots.
The same regression controller checked the original, each stable stage and
the cleanup correction. No permanent test was added or deleted. Four test
files changed, including the shared types and the two behavior-oriented
estimate checks. Verification used synthetic publications and audio.
Real voices, GPU inference, human screen-reader evaluation and the installer
were outside these local checks. The existing Vite
large-chunk advisory remains. No new functional defect was confirmed.

### Acceptance and follow-up

The independent final reviewer approved the combined candidate and the
coordinator accepted all four stages. All five GitHub Actions jobs passed
on `1c33dfe` across [Foundation checks](https://github.com/mmjosedaniel/voxleaf/actions/runs/49185983874)
and [Release dependency audit](https://github.com/mmjosedaniel/voxleaf/actions/runs/49185984008).
The merged tree matches the tested PR commit.

The gain is concentrated in fewer competing owners. Appearance writes,
placement completion and wait estimation each have one place to change.
App still coordinates replacement, the reader owns live DOM attachment,
and the narrator retains session identity and cancellation. These remain
large modules. Only revisit their boundaries with a concrete independent
decision to separate. Keep EXP-0008 ahead of any work that changes native
preflight ownership.
