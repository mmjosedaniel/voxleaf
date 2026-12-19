# ExecPlan EXP-0031 — Simplify the reader interface and improve reading comfort

**Completed.** [PR #56](https://github.com/mmjosedaniel/voxleaf/pull/56)
uses branch `codex/exp-0031-simplify-reader-interface` starting at
[`251016a`](https://github.com/mmjosedaniel/voxleaf/commit/251016ab76dd71c78376b49288f1c206305d3a99)
after [EXP-0030](EXP-0030-automatic-piper-buffering.md).

## Outcome and scope

Readers can listen without monitoring the audio reserve, find all preferences
through one Settings button and read quotations as easily as ordinary prose.
Mouse clicks leave the page visually quiet. Keyboard users can always tell
where the next action will occur. Keep English and Spanish equivalent.

Preserve [Piper buffering](../../architecture/decisions/ADR-0089-automatic-piper-buffering.md),
voice eligibility, local processing, resource limits, semantic positions and
heard progress. Keep the 3 s start and recovery threshold, whole-unit refill
below 15 s, 2 s warning when more speech is needed and complete shorter ending.
Leave service contracts, dependencies, packaging and stored preferences alone.

Follow [AGENTS.md](../../../AGENTS.md) and the [review workflow](../../development/agentic-change-review.md).
Confirm the checkout and review this plan before implementation. Use the same
`regression_controller` before edits and on the stable patch. Assign visual
work and interactions to `presentation_worker` and shared logic to
`code_worker` where needed. Use one writer at a time. The coordinator owns
documentation, verification and acceptance. Track progress below.

## Seven stages

### 1. Update the reader decisions

- [x] Trace the current controls, focus destinations, retry paths and their
  consumers. Record the new presentation rules in ADR-0090 and the
  [decision index](../../architecture/decisions/README.md). Identify which parts of
  [ADR-0018](../../architecture/decisions/ADR-0018-reader-experience-stabilization.md)
  and [ADR-0088](../../architecture/decisions/ADR-0088-reader-and-narration-controls.md)
  change. Reconcile the active [reader state table](../../../apps/desktop/src/reader/reader-experience-authority.ts)
  and its consumers. Preserve the [frozen record](../../architecture/reader-experience-authority-v1.md),
  historical measurements, highlight requirements and single reading viewport.

### 2. Simplify the player

- [x] In `apps/desktop/src/tts/controls/` remove ready seconds, targets,
  countdowns and wait estimates from the player, tooltips and announcements.
  Retain internal measurements used for playback and verification. Show concise
  state changes, including starting, playing, paused, buffering and completion.
  Keep warnings, failures, speed changes and required actions accessible,
  including Cancel start, Stop, Play available audio and recovery in focus mode.
- [x] Keep language, speed, volume and transport controls usable at narrow
  widths. Preserve book progress. Avoid a change in reader height or position
  when Play, Pause, Resume and Stop replace one another.

### 3. Retire Narration details and the ellipsis

- [x] Remove the disclosure, panel, Escape listener and detail-only focus
  fallback from `ProductNarrationControls.tsx`. Restore focus to a usable
  control when a focused action disappears. Keep previous and next passage
  reachable whenever eligible, including when the scheduler has no UI state.
- [x] Keep ordinary Play at the settled visible location. When browsing away
  during playback or pause, offer **Read from here** for an explicit start
  at the settled visible passage. Keep **Return to narration** for returning
  to the spoken passage without seeking, resuming or starting synthesis.
  Preserve both actions' own availability checks, paragraph leaf activation
  and the existing Resume target, including explicit navigation while paused.
  Passive scrolling must never replace playback. Stop must invalidate pending
  navigation before cancellation.

### 4. Consolidate Settings and voice recovery

- [x] Remove `Aa` and its shortcut state from `AppPresentation.tsx`, `App.tsx`
  and `ReaderSettingsDialog.tsx`. Keep the gear, all reading and appearance
  choices, separate interface and narration languages, reset confirmation and
  About. Remove the local-storage subtitle in both desktop and preview, its
  translations and the unused `aria-describedby` reference. Keep privacy
  information in About and actual save failures visible.
- [x] Replace the diagnostics disclosure and routine compatibility list in
  `HardwareCompatibilityControls.tsx` with contextual guidance. Offer **Retry**
  for a failed or inconclusive check and another voice when appropriate.
  Keep the manual recheck, recovery reset, busy protection and stale-result
  handling. Opening Settings must not trigger an extra check. Update every
  message pointing to the retired section. Preserve the reading-only preview.

### 5. Improve reading contrast

- [x] Use `#F5F6F5` for dark reading text on `#171D1B`, including quotations
  currently styled as secondary text in `styles/reader.css`. Retain indentation,
  italics and the quotation border. Keep secondary UI colors independent.
  Check rendered prose, quotes, links and highlighted speech in both themes.
  Preserve the active underline, at least 4.5:1 text contrast and Windows
  forced colors. Avoid changing font metrics or reflow.

### 6. Make focus predictable across the reader

- [x] Audit `:focus`, `:focus-within`, `:focus-visible` and programmatic focus
  across the header, file picker, contents, reading destinations, paragraph
  leaf, player, Settings and reset. Use `:focus-visible` where appropriate.
  Remove the bright outline around the entire contents panel on pointer open.
  Keep focus transfer into the index, keyboard navigation, visible skip links,
  Escape order and return to the trigger. Distinguish selected, expanded,
  hovered and keyboard-focused controls. Preserve high-contrast indicators.
  Never clear focus just to hide a ring.

### 7. Clean up, verify and show the result

- [x] Trace callers before deleting obsolete helpers, styles, strings, fixtures
  and tests. Update affected component, browser and `apps/desktop/scripts/native-smoke/`
  selectors. Retain independent checks of the behavior behind retired controls.
  Refresh [reader controls](../../product/reader-settings-and-playback-controls.md),
  [Windows guidance](../../user/windows-release.md), [troubleshooting](../../development/troubleshooting.md),
  walkthroughs and affected diagrams or links. Keep completed plans intact.
- [x] Use only [essential checks](../../development/testing.md). Reuse matching
  results and existing cases. Avoid full suites, installer builds and benchmarks.

| Evidence | Acceptance |
| --- | --- |
| Focused component or simulated cases | Failed voice check → Retry → usable Play. A late result cannot override a new selection. Low audio, capacity and recovery actions remain actionable without details. |
| Focused browser interaction | Pointer and keyboard opening of contents, Tab, Escape, focus return and forced colors. Check narrow layout, stable reading position and the reading-only preview. |
| One isolated [Windows walkthrough](../../development/setup.md#daily-launch) | Use `pnpm.cmd dev:desktop` with a [synthetic bilingual sample](../../portfolio/try-voxleaf.md#generate-only-the-sample-epub). Play, browse away, return without changing speech, pause, read from a new location, Stop and Play again. Check both interface languages and focus mode. |

- [x] End the execution reply with **embedded screenshots** of the simplified
  player during narration, dark prose and a quotation, Settings, contents
  opened by mouse and visible keyboard focus. Combine views where useful.
  Include light and dark themes and a narrow 320 × 480 view. Label host,
  size and state. Distinguish simulated and native evidence. Use only synthetic
  content in an isolated profile. If needed, add a `blockquote` to a temporary
  sample without changing the shared fixture. Keep captures under `tmp/evidence/EXP-0031/`
  outside Git. Exclude private text, paths, audio and unrelated windows.
- [x] Obtain independent patch and integrated reviews. Check the final diff
  and links. Record results and limits once, resolve findings and repeat only
  affected checks. Follow [plan closure](../../../.agents/PLANS.md) after
  acceptance. Keep the plan open if required evidence is missing.

## Execution record

Started from the clean plan commit `41d7858` on `251016a`. Independent plan
review approved the scope. The pre-edit regression review traced start, pause,
explicit navigation, visual return, voice recheck, focus and the next action.
[ADR-0090](../../architecture/decisions/ADR-0090-simplified-reader-interface.md) records the revised UI.

### Implementation and verification

- The state table keeps the viewport, leaf and highlight rules. Tracing the
  timing labels found a display-only wait estimator, its inverse conversion
  and unused presentation fields. Removed those paths. Kept scheduler inputs,
  selected and active rates, capacity and low-audio actions, measurements
  for verification, storage, service contracts and ADR-0089 intact.
- The player exposes Read from here after measured browsing away from the
  listening target during confirmed playback or pause. This also covers
  paused navigation without a live range. Return to narration revalidates
  the spoken range and does not restart speech. Play also
  starts from the visible passage after completion. Settings keeps one
  manual check with a contextual Retry label. Its status is separate from
  the idle player status. Updated reader guidance, walkthrough, preflight
  and browser and native selectors. No changes to historical records.
- Focused `vitest run` cases passed for the state table, rates, preparation,
  cancellation, low audio, capacity and recovery, paused navigation, focus
  replacement, stale checks and reset. A test caught missing disabled
  passage hints during an active check without a scheduler snapshot.
  Retaining the controls for an active intent fixed it.
- Targeted `playwright test --grep` runs in Chromium passed the reading-only
  preview with narrow layout, pointer and keyboard Contents, Tab, Escape,
  forced colors and focus return. Six
  simulated desktop journeys passed with synthetic voices (EFC-07 failed
  check through Retry and Play, VAF pending recheck, MPA-01/03 speed,
  RAF-04 paused navigation through Busy, scroll, reflow and the next Play,
  VUC-01 Resume and fresh Play at the heard passage, MAF-11 short completion
  and restart). Corrected a leftover condition and a test locator tied to
  the English dialog name. RAF-04 and VUC-01 now await first rendered audio
  before pausing. RAF-04 focuses the leaf before scrolling so focus does
  not scroll its long paragraph back to the start.
- On Windows, `pnpm.cmd dev:desktop` ran with an isolated WebView2 profile,
  separate Vite port, cache and Cargo output because another session was
  active. A temporary extended bilingual demo included a quotation and a
  working internal link. Piper Joe rendered with output muted. The confirmed
  highlight survived a visual return while playing and while paused with
  the same service identity. Read from here during pause started a new run
  at the inspected passage. Verified focus mode, Pause, Resume, Stop and
  a fresh Play. The walkthrough used the service instance and range to
  distinguish a new run after confirming that the Stop counter only tracks
  explicit stops.
- Reading height stayed at 533.4 CSS px in 960 × 720 and 240.4 CSS px in
  320 × 480 through normal transport changes. At 960 × 720 focus mode gave
  579.6 CSS px. Rendered prose, quotes and internal links measured 15.78:1
  dark and 14.70:1 light. Underlined speech measured 6.88:1 and 13.40:1
  respectively. Mouse opening focused Contents without a panel ring.
  Keyboard opening, Tab and Escape retained visible focus and returned to
  the trigger. Both interface languages and themes are represented in
  local WebView2 captures under `tmp/evidence/EXP-0031/`.
- Desktop typecheck, scoped ESLint and Prettier, the affected CI path case,
  evidence retention, local links and diff checks passed. These are
  development checks. Forced colors were emulated in Chromium. No listening
  assessment, packaged smoke, installer, full suite or benchmark was run.

### Review and corrections

The first regression comparison found that Read from here could restart
the very passage being followed. Independent patch review found a focus
loss when Return to narration disappeared automatically. The coordinator
restricted the first action to measured browsing and returned focus to the
viewport without scrolling only when the disappearing button owned focus.
Fifteen focused Vitest cases, RAF-04, VUC-01 and both Windows window sizes
passed after the corrections. Earlier results cover the unchanged paths.

Integrated review identified two stale references and a multi-frame scroll
case. Removed the instruction to predict startup delays and refreshed the
[browser preview](../../portfolio/try-voxleaf.md#browser-preview) with the
standard `buildPortfolioSample()` book in Chromium, light theme, 960 × 720.
Only that existing documentation image is a repository asset.

With Joe paused at the title in WebView2, a scrollbar drag from 0 to 7 and
then 929 px, or Page Down to 466 px, initially offered only Return. The
first frame still pointed to the title and consumed the only manual sample.
The tracker now admits further movement while the thumb is held. Animated
input retains its original deadline and direction until scroll end. An
intermediate patch failed VF-0136 after Stop. A trace showed that the
compositor could advance before the scheduled sample and deliver scrollend
before the last scroll. Revalidating that movement and preserving the final
sample fixed saving and reopening the inspected passage.

Ten selected tracker cases passed, including the four new gesture cases.
VF-0136, VF-0034 (stationary click and held thumb), VUC-01 and RAF-04
passed together in Chromium. Both gestures passed in isolated WebView2
at 960 × 720 through Read from here, a new confirmed highlight, Stop and
another Play. The Page Down journey also verified visual return in pause.

Regression review identified a related ordering risk if scrollend precedes
the only scroll event. The viewport now uses the same handler to admit the
last movement and interrupt pending automatic follow. A component case
simulated this order. Fifteen focused reader cases (including the ten
tracker cases), VF-0136, VF-0034, RAF-04 and both Windows gesture journeys
passed on the revised handler. The first development process had exited,
so the final gesture checks reused the isolated profile and test ports
in a new launch. The same regression reviewer found no remaining issue.
Independent patch review approved the corrected candidate.

### Local acceptance

Independent plan, corrected patch and integrated reviews returned APPROVE.
The same regression reviewer compared the original and corrected behavior.
The coordinator accepted the seven stages on the local changes to
`41d7858`. The reviewed SHA-256 prefix was `7efd6e2f36c6` for the binary
diff from HEAD and new paths with contents, excluding plan records.
The final test window exited and its isolated profile, build output and
Vite cache were removed. Evidence stays local. At acceptance the
implementation was unstaged for review on the original branch.

### PR #56 and the keyboard correction

The seven-stage implementation was published as `a4c16a4`. Its first Windows
browser run passed 100 of 101 cases. The forced-colors case expected a
keyboard ring after a pointer click. In `9a1fd04` the test moves away with
Shift+Tab and back with Tab, verifies that Dark remains selected and then
checks the outline. All five checks passed for that commit, including
[101 of 101 Windows browser cases](https://github.com/mmjosedaniel/voxleaf/actions/runs/50392050586/job/155472333142)
in [Foundation checks](https://github.com/mmjosedaniel/voxleaf/actions/runs/50392050586)
and the separate [dependency audit](https://github.com/mmjosedaniel/voxleaf/actions/runs/50392050531).
Those results belong to the base of the following change.

### Follow-up to stage 4 on PR #56

- [x] Check the clean shared branch, upstream and draft head at `9a1fd04`.
  Trace the selected voice, native checks, recovery and storage states,
  keyboard destinations, test selectors and host consumers before editing.
- [x] Keep the selected radio and reset action in healthy Settings. Remove
  the redundant confirmation, permanent check button and their bilingual
  copy and styles. Preserve the live announcement of problems without a
  blank row. The idle player still owns **Ready**. Opening the dialog
  requests no new checks. The reading-only browser preview stays unchanged.
- [x] Offer **Retry** for recoverable causes. Protect in-flight work and
  ignore a replaced result. Repeated failure keeps focus on the action.
  When it disappears, restore focus to the selected voice or an enabled
  fallback only if the reader has not moved elsewhere.
- [x] Align [ADR-0090](../../architecture/decisions/ADR-0090-simplified-reader-interface.md),
  the [reading routes](../../README.md#task-reading-routes),
  [reader controls](../../product/reader-settings-and-playback-controls.md),
  [Windows guide](../../user/windows-release.md#piper-requirements),
  [troubleshooting](../../development/troubleshooting.md#compatibility-is-unknown-failed-or-unavailable),
  [support matrix](../../architecture/tts-support-matrix-v2.md#piper-on-cpu)
  and [walkthrough](../../portfolio/try-voxleaf.md#desktop-narration-walkthrough).
  The buffering route describes automatic preparation without promising
  visible reserve figures. No changes to Piper, persistence or packaging.

The same regression reviewer compared the base and both candidates.
The initial patch and regression reviews identified two combinations.
A temporary preference read failure still needs a retry on a permanently
incompatible host. A blocked one-time restart needs a fresh check without
resetting the recovery episode. Three targeted checks reproduced the gaps.
The revised flow checks the saved language independently and refreshes the
selected profile while a restart is pending. Only the player's explicit
restart uses the attempt. Held Cancel and failed Stop cleanup keep their
existing recovery path.

**Verification and limits**

- The first selection passed 66 Vitest and eight Chromium cases. After the
  findings, all 14 affected Vitest cases passed, including EXP-0016 F01
  through the button, VF-0093, superseded checks and focus ownership.
  Five targeted Chromium cases passed on the correction. EFC-07 covers
  opening without probes, a failed automatic check, an unconfigured voice,
  bilingual keyboard retry, focus and Play. VAF covers navigation during
  a pending retry. Both SAC-06 variants cover retained Stop ownership.
  R8-08 now covers Busy, failed voice configuration and a successful check
  with no extra service before the single explicit restart, followed by Stop.
  Reused N02 Busy at Play, CCF-C12 and RAF-04 for unchanged paths.
- Integrated review found one more storage case. With Davefx selected, a
  temporary read failure at Play made the device check fall back to Joe.
  A new Chromium case reproduced the missing action. Settings now allows a
  fresh read without presenting the stale voice result. Nine affected
  Vitest cases and two Chromium cases passed, including VF-0044. Retry
  restored and focused Davefx without starting a service. The next Play
  started Davefx and Stop returned to idle. These targeted runs overlap.
- Isolated Windows WebView2 at 960 × 900 with the synthetic bilingual EPUB
  showed English Settings with Joe selected and no redundant row. Play
  rendered audio and highlighted the passage. Stop released the service
  and enabled Play. This muted healthy journey preceded the exceptional
  state corrections and remains applicable. No listening assessment.
- Chromium at 320 × 480 used the simulated desktop bridge, a failed probe
  and Spanish controls. Enter returned focus to the selected voice, then
  Play and Stop succeeded before the separate fallback fix. No real voice
  files were changed. Both captures stay under `tmp/evidence/EXP-0031/`,
  outside Git.
  No full local suite, installer or benchmark.
- Desktop TypeScript, scoped ESLint and Prettier, 229 local links including
  146 anchors, evidence retention and whitespace checks passed. The test
  window exited. Its temporary profile, build and Vite cache were removed.
  The SHA-256 prefix of the binary diff from `9a1fd04` excluding plan
  records was `5729a12f239a`. There were no new tracked inputs.
- The independent patch and integrated reviewers returned APPROVE after
  rechecking the corrections. The regression reviewer confirmed the same
  candidate with no outstanding findings. The coordinator accepted this
  follow-up for publication on the existing PR. The PR links the checks
  for the published revision separately from the keyboard correction.
