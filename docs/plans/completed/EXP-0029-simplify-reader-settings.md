# ExecPlan EXP-0029 — Simplify reader settings and explain voice availability

**Completed · 2026-12-17.** Branch `codex/exp-0029-simplify-reader-settings`
started at [`d45811a`](https://github.com/mmjosedaniel/voxleaf/commit/d45811a9a7e8a4fe52371d6d58c1240e1d9b4712),
which includes [EXP-0028](EXP-0028-reader-and-narration-redesign.md).

## Outcome and boundaries

Readers can tell whether the selected voice works, what to do if it does
not, and what a reset will change. Keep the existing drawer, compact layout,
reading controls and independent interface language. The browser preview
should explain where listening is available. Reading always remains usable.

Follow [ADR-0087](../../architecture/decisions/ADR-0087-prioritize-piper-for-the-first-stable-release.md)
and [ADR-0088](../../architecture/decisions/ADR-0088-reader-and-narration-controls.md).
Keep Piper, hardware requirements, runtime checks, playback scheduling,
recovery, storage formats and previously installed data intact. Preserve
Stop, cancellation, book replacement and both reading and listening positions.
Use existing React, CSS and localization. Keep this work in Settings and
its immediate consumers.

## Execution

Follow [AGENTS.md](../../../AGENTS.md), [planning](../../../.agents/PLANS.md) and
[change review](../../development/agentic-change-review.md). Verify the branch,
current diff and remaining stages when resuming. Keep one writer at a time.
The coordinator owns scope, evidence, documentation and acceptance. Agree
on the state and action boundaries with `code_worker` and hand off the
visual and keyboard work to `presentation_worker`. Use the same
`regression_controller` before edits and on the stable result. Obtain
independent plan, patch and integrated reviews for the cross-component
changes and preference reset. Recheck only the affected paths after fixes.

## Six stages

### 1. Trace the current states and consumers

- [x] Follow [App](../../../apps/desktop/src/App.tsx), the
  [dialog](../../../apps/desktop/src/settings/ReaderSettingsDialog.tsx),
  [hardware controls](../../../apps/desktop/src/tts/controls/HardwareCompatibilityControls.tsx)
  and [player messages](../../../apps/desktop/src/tts/controls/product-narration-presentation.ts).
  Compare the selected language, admitted profile and native voice result.
  Confirm where a compatible device can lack a configured voice and where
  a failed check appears as a missing language. Record the observed messages,
  expected next actions and which cases use synthetic state.
- [x] Trace voice changes, manual recheck, reset, close and reopen. Identify
  dependent styles, translations, browser fixtures and native selectors.
  Reuse matching baseline evidence. Preserve the working next action for
  each affected journey.

### 2. Give Settings and the player a consistent explanation

- [x] Reuse the existing availability logic and current snapshots in both
  views. Match the voice and language before reporting a result. A hardware
  pass alone cannot establish readiness. While a check is pending or an
  older result belongs to another selection, avoid claiming success.
- [x] In English and Spanish distinguish ready, checking, device requirements
  unmet, missing configuration and inconclusive or failed checks. Give the
  next useful action, such as retrying or choosing another voice. Keep
  playback, cleanup and recovery messages accurate. An admitted playing
  voice can continue during an inconclusive recheck.
- [x] Opening Settings or expanding diagnostics must not start extra probes,
  load another voice or affect playback. Preserve explicit recheck and
  validation at Play. A successful recheck never starts speech by itself.

### 3. Simplify voice selection and playback startup

- [x] Offer one accessible voice group with English · Joe and Spanish · Davefx.
  Show selection and the current voice status once. Avoid inferring that an
  untested alternative is ready. Keep the player and Settings synchronized
  through the existing selection action, including pending and failed changes.
  Switching the interface language must leave narration untouched.
- [x] Keep Quick start and Prepared playback. Explain about 15 seconds of
  playable audio for Quick start. Show the 1, 2, 5 or 10 minute choice
  only for Prepared. Respect the [startup rules](../../architecture/decisions/ADR-0004-start-after-audio-lead.md#decision),
  saved preferences and restrictions during playback.

### 4. Organize appearance, diagnostics, reset and About

- [x] Present System, Light and Dark as a compact, keyboard-accessible choice.
  Preserve the saved theme and system response. Move profile facts and
  manual recheck into expandable Narration diagnostics. Keep failures and
  their next action discoverable while collapsed. Keep version, local
  processing, privacy and desktop uninstall information in an expandable About.
- [x] Place Reset narration settings last in Narration. Explain that it stops
  playback and restores English narration, Quick start and 1× speed. Require
  explicit confirmation within the existing dialog. Cancel, Escape or closing
  before confirmation must leave playback and preferences unchanged.
- [x] After confirmation run the [existing reset](../../../apps/desktop/src/settings/narration-settings-actions.ts)
  once. Preserve pending protection across closing and reopening, report
  partial failures and show actual values. Keep protected preferences,
  interface language, appearance and book position safe. Respect the
  [focus and layout contract](../../product/reader-settings-and-playback-controls.md#accessibility-and-layout)
  for Settings and Aa, including disclosures, focus return and small windows.

### 5. Adapt browser Settings and remove verified leftovers

- [x] Use the existing host distinction. In the [browser preview](../../portfolio/try-voxleaf.md#browser-preview)
  keep reading, appearance and interface language usable. Replace desktop
  narration controls and probe errors with a brief note about listening in
  the Windows app. Omit Windows uninstall steps in the browser. Retain
  simulated desktop journeys in the browser harness.
- [x] Check each candidate across production, styles, translations, tests
  and native scripts before removal. Start with `reader-settings-about`,
  `narration-start-settings` and `hardware-compatibility-reasons`. Remove
  only redundant hooks and copy with no remaining consumer. Keep shared
  diagnostics, migration safeguards and historical records.

### 6. Verify, document and show the finished UI

- [x] Update the [reader guide](../../product/reader-settings-and-playback-controls.md#settings),
  [Windows guide](../../user/windows-release.md) and affected walkthrough links.
  Account for older installed versions. Check for stale instructions pointing
  to Device compatibility. Validate changed links after moving this plan.
- [x] Use only [essential checks](../../development/testing.md). Adapt existing
  assertions that assume a failed browser probe or a one-click reset.
  Reuse evidence for unchanged behavior and avoid duplicating coverage.
  Do not run broad suites, builds of the installer or benchmarks by default.

| Evidence | Minimum observable result |
| --- | --- |
| Focused component or presentation checks | A compatible device with a missing voice, a failed probe and a late result after switching produce accurate guidance. Cancel leaves playback intact. Confirm runs once and handles a protected or partially failed reset. |
| Affected browser journeys | The real preview offers reading without a misleading failure. Synthetic desktop cases still exercise pending reset, protected data, close and reopen. Update affected selectors without weakening these outcomes. |
| One isolated Windows WebView2 walkthrough | Use the [demo EPUB](../../portfolio/try-voxleaf.md#generate-only-the-sample-epub) and [development app](../../development/setup.md#daily-launch). Check voice selection and player agreement, Prepared visibility, keyboard focus, reset cancellation during playback and confirmed reset followed by Play and Stop. Check narrow layout while taking captures. |

- [x] Finish with representative **screenshots embedded in the execution
  chat**. Show actual Windows Settings with voice and startup, expanded
  diagnostics, reset confirmation and a narrow view. Include the browser
  preview separately. Combine views where useful and cover both languages
  and light and dark themes across the set. Label host, state and size.
  Use a synthetic EPUB and an isolated profile. Keep captures and raw
  evidence local under `tmp/evidence/EXP-0029/`. Exclude private content,
  personal paths, audio and unrelated windows.
- [x] Record results and limitations below. Close and move the plan to
  `completed/` only after acceptance, fixing relative links. Keep blocked
  items open. Follow [Git authorization](../../development/git-workflow.md)
  separately and record the PR and merge commit only when available.

## Execution record

### Baseline and handoffs

- The implementation started from the clean plan commit `853f325` on
  `codex/exp-0029-simplify-reader-settings`. The independent plan review
  approved the scope. The regression controller traced the base before edits.
  The logic worker handed off the status function to the presentation worker.
  The coordinator then updated consumers, verified Windows and Chromium,
  corrected focus and About, and updated the guides. Only one writer worked
  in this checkout at a time.
- The old Settings card could report device compatibility with a missing
  native voice. A failed device probe supplied a missing-language reason,
  which could read as "No evaluated local narration profile is available".
  The player already had a separate runtime result. A reset could complete
  after the controls unmounted and lose the failure message.

### Implementation

- Settings and the player share the current device, language, profile and
  native availability result. A pending or mismatched voice stays in the
  checking state. A failed or inconclusive check points to a retry, a device
  warning points to diagnostics and missing configuration suggests a voice
  change. Retain active playback and recovery feedback. No new probes,
  native permissions, voice files, preference formats or scheduler changes.
- The two language choices identify Joe and Davefx. Prepared alone reveals
  the duration. Theme uses keyboard radio choices. Diagnostics explains the
  device results and contains the existing manual recheck. Reset asks for
  confirmation and retains pending ownership and partial failure feedback
  across dismissal. About uses the Tauri build version. The previous IPC
  lookup displayed the unavailable fallback in a real development window.
  [Windows release validation](../../../apps/desktop/scripts/windows-release.mjs)
  checks the same version against Cargo and the package manifests.
- Browser Settings retains reading controls and explains Windows listening.
  Synthetic desktop tests opt into that host explicitly. Removed the three
  unused classes listed in stage 5 and obsolete copy after checking source,
  styles, browser and native consumers. Kept the accessible device list,
  profile hooks, protected preferences, prior data and historical records.
  Updated the reader, Windows, demo, support and troubleshooting guides.

### Focused evidence and limits

- Vitest passed 84 checks across the affected presentation and component
  files and 11 selected App cases. Corrected a remaining test assertion for
  the old theme select and reran that case. After the About correction,
  all 19 dialog checks passed again. Synthetic cases cover missing and
  delayed voices, probe failures, protected bytes, failed containment
  and partial writes.
- Chromium passed 19 selected journeys. Seventeen passed initially. The
  two forced-colors failures exposed missing focus outlines after the theme
  change. Both passed after the CSS fix. The real browser preview retained
  appearance and reading with no Windows diagnostics. Simulated desktop
  cases exercised explicit recheck through Play and Stop, retained playback
  on contention, keyboard focus, pending reset, dismissal and retry.
- In a separate, muted Windows WebView2 profile, `pnpm.cmd dev:desktop`
  opened the generated two-chapter EPUB. At 960 × 720, verified tab order,
  theme arrows, Settings and Aa focus return, independent interface language,
  Joe and Davefx selection in sync with the player, the two-minute Prepared
  choice, Quick hiding the target and explicit recheck without autoplay.
  During highlighted Davefx playback at 0.75×, Cancel, Escape and dismissal
  preserved preferences and advancing playback. Confirm restored English,
  Quick and 1×. The Spanish UI, theme and chapter remained. Play highlighted
  text again and Stop returned to an enabled Play action.
- At an actual Windows client size of 320 × 480 the panel had no horizontal
  overflow. Both confirmation buttons fit and Escape returned focus. After
  the version change, About displayed VoxLeaf 0.1.0. The separate 960 × 720
  Chromium preview used no desktop injection. Screenshots show client
  areas. Audio output quality, a packaged installer, complete suites and
  performance benchmarks were outside this check.
- Local captures under `tmp/evidence/EXP-0029/` include
  `windows-es-voz-960x720.png`, `windows-en-diagnostics-960x720.png`,
  `windows-es-confirmacion-960x720.png`, `windows-es-narrow-320x480.png`,
  `windows-es-reset-320x480.png`, `windows-es-about-320x480.png` and
  `browser-en-960x720.png`. These test captures, demo books and recordings
  remain outside the patch.

### Review corrections

- The first stable comparison and independent patch review requested
  changes. Three mounted coordinator checks still assumed a desktop by
  default, an exposed recheck and a one-click reset. All three failed before
  correction. They now declare the simulated host, expand diagnostics or
  confirm reset and retain the next Play and pending edit checks.
- Reproduced two misleading messages in synthetic cases. A failed handoff
  to a different book could leave Settings checking indefinitely on a
  compatible device. It now shares the application's wait or restart
  message. A retained Stop owner appeared as an unconfigured voice.
  Settings now preserves the player's pending cancellation guidance until
  shutdown settles. A failed cleanup with a stopped service offers a retry
  or restart. An intermediate correction prioritized cleanup failure over an
  ongoing cancellation. The held Cancel test caught that difference.
- After correction the six DCR-20 handoff cases, two VF-0093 cancellation
  cases, two NSL-04 pending reset cases and affected presentation assertions
  passed. Both SAC-06 Chromium cases confirmed the matching pending guidance,
  retained block after a failed retry and Ready followed by Play and Stop
  after a successful retry. These checks used synthetic failures. The
  production changes concern status presentation only. The Windows evidence
  still applies to the normal playback and layout paths.
- Used targeted `vitest run` and `playwright test --grep` selections under
  the desktop package, the desktop TypeScript project with `--noEmit`, ESLint
  on changed source and test files, Prettier, `git diff --check` and
  `node scripts/check-evidence.mjs`. The build issued the existing Vite
  chunk size warning. No additional dependency or runtime capability was added.

### Acceptance

- The plan and corrected patch received independent approval. The original
  regression controller reported no remaining regressions on comparison
  with `853f325`. The integrated review approved the same candidate.
  Its uncommitted diff fingerprint for `apps/desktop` and the five guides
  was `b2bf4a21cc2e0ba4ca8ae52bdbbe6444323a5912` (Git blob hash of
  `git diff --binary HEAD` restricted to those paths, excluding this record).
- A transient Vite hot reload warning during the move of a shared export
  prompted a fresh launch of the final candidate. Windows opened without a
  module error and retained Spanish, Light and Prepared. Joe and Davefx were
  available in turn. About displayed the validated version and closing the
  panel returned to an enabled Play. The development app and its server
  exited normally and the isolated profile was removed.
- The coordinator accepted all six stages. The final chat includes local
  screenshots grouped by host and size. The archived plan and five guides
  passed local link and anchor checks. The implementation was unstaged at that
  checkpoint.

## Follow-up before publication

The approved change was committed as `b58ee48` after the initial closure.
Continue on the same branch and keep the original `853f325` plan commit.

1. Keep one decision about device and voice readiness. Only Settings
   should say **Voice available** or **Voz disponible**. A missing voice
   should offer a useful action in the open panel. Keep the check mark,
   live region, player status, prepared audio, cancellation and recovery.
2. In the browser, replace narration controls with a compact Windows
   listening note. Keep narration out of the tab order and avoid changing
   its preferences. Preserve browser reading, appearance, interface
   language, keyboard navigation, native and simulated desktop playback.
3. Refresh the demo image and affected guides. Reuse earlier evidence for
   unchanged paths. Check bilingual status and missing configuration,
   the browser at ordinary and narrow sizes, and a short isolated Windows
   walkthrough with the synthetic EPUB. Review the stable changes before
   publishing one more commit and a single draft pull request to main.

### Follow-up record

The baseline was clean at `b58ee48`. The same regression controller traced
the browser player, reader source, host check, preference owners and the
current status presentation before edits. The earlier browser capture
above records the initial implementation.

### Changes and evidence

- Settings and the player share the existing availability decision. Settings
  announces **Voice available** or **Voz disponible** with the check mark.
  When configuration is missing it suggests switching voices or retrying in
  Narration diagnostics. The idle player retains **Ready** or **Todo listo**.
- The browser renders a non-interactive listening note below the book. The
  desktop host flag gates the coordinator, narration startup preference
  hydration and hardware check binding. Reading, position, appearance and
  interface language still use their existing paths. Simulated desktop
  fixtures opt in to the same host behavior as Windows.
- Seven selected Vitest cases and six Playwright journeys passed for this
  follow-up. They cover status and pending selection, reader integration,
  missing configuration through retry and playback, desktop controls,
  recovery and browser navigation. The browser case checked a fresh store
  and preservation of all three seeded narration preferences on reopening.
  These selections overlap earlier coverage. TypeScript and targeted ESLint
  passed. The earlier reset, cancellation and partial-write evidence applies
  to the unchanged paths.
- In a fresh Windows WebView2 profile at 960 × 720, `pnpm.cmd dev:desktop`
  opened the synthetic bilingual sample. Joe was available. An explicit
  process-only override simulated an unconfigured Davefx without editing
  voice files. Checked both languages and the player, rechecked the missing
  configuration, verified Play stayed disabled, then switched back to Joe.
  Playback advanced and highlighted the passage. Stop restored Play. Output
  was muted, so this establishes no listening-quality result. The test
  window and server exited normally and the temporary profile was removed.
- In real Chromium the sample had a 576 px reading viewport at 960 × 720
  (English, Light) and 346 px at 320 × 480 (Spanish, Dark), rounded to the
  nearest CSS pixel. The note met the reader edge without horizontal
  overflow. Keyboard scrolling and chapter navigation worked. Only the
  maintained browser demo image was refreshed using the synthetic book.
  Local captures and test data stay outside Git. No full suites, installer
  or benchmarks were run for the follow-up.

### Follow-up reviews

The independent plan and patch reviews approved the follow-up. The same
regression controller found no actionable regression against `b58ee48`.
The reviewed diff for `apps/desktop`, the three updated guides and the
demo image had fingerprint `1b115cb7b4593f9414007c0f524417ad3460f7e6`
using the same method as the initial acceptance, excluding this record.

The independent integrated review approved the same candidate, including
the host-specific screenshots and the next Play and Stop after changing
voices. A successful retry of the same voice was covered in simulated
desktop. The accessibility checks covered keyboard operation and live
region semantics. No human screen reader assessment was performed.
The coordinator accepted all three changes after confirming the reviewed
diff, formatting, documentation links and privacy checks.
