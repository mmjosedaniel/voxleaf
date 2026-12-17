# ExecPlan EXP-0029 — Simplify reader settings and explain voice availability

**Planned · 2026-12-17.** Branch `codex/exp-0029-simplify-reader-settings`
starts at [`d45811a`](https://github.com/mmjosedaniel/voxleaf/commit/d45811a9a7e8a4fe52371d6d58c1240e1d9b4712),
which includes [EXP-0028](completed/EXP-0028-reader-and-narration-redesign.md).

## Outcome and boundaries

Readers can tell whether the selected voice works, what to do if it does
not, and what a reset will change. Keep the existing drawer, compact layout,
reading controls and independent interface language. The browser preview
should explain where listening is available. Reading always remains usable.

Follow [ADR-0087](../architecture/decisions/ADR-0087-prioritize-piper-for-the-first-stable-release.md)
and [ADR-0088](../architecture/decisions/ADR-0088-reader-and-narration-controls.md).
Keep Piper, hardware requirements, runtime checks, playback scheduling,
recovery, storage formats and previously installed data intact. Preserve
Stop, cancellation, book replacement and both reading and listening positions.
Use existing React, CSS and localization. Keep this work in Settings and
its immediate consumers.

## Execution

Follow [AGENTS.md](../../AGENTS.md), [planning](../../.agents/PLANS.md) and
[change review](../development/agentic-change-review.md). Verify the branch,
current diff and remaining stages when resuming. Keep one writer at a time.
The coordinator owns scope, evidence, documentation and acceptance. Agree
on the state and action boundaries with `code_worker` and hand off the
visual and keyboard work to `presentation_worker`. Use the same
`regression_controller` before edits and on the stable result. Obtain
independent plan, patch and integrated reviews for the cross-component
changes and preference reset. Recheck only the affected paths after fixes.

## Six stages

### 1. Trace the current states and consumers

- [ ] Follow [App](../../apps/desktop/src/App.tsx), the
  [dialog](../../apps/desktop/src/settings/ReaderSettingsDialog.tsx),
  [hardware controls](../../apps/desktop/src/tts/controls/HardwareCompatibilityControls.tsx)
  and [player messages](../../apps/desktop/src/tts/controls/product-narration-presentation.ts).
  Compare the selected language, admitted profile and native voice result.
  Confirm where a compatible device can lack a configured voice and where
  a failed check appears as a missing language. Record the observed messages,
  expected next actions and which cases use synthetic state.
- [ ] Trace voice changes, manual recheck, reset, close and reopen. Identify
  dependent styles, translations, browser fixtures and native selectors.
  Reuse matching baseline evidence. Preserve the working next action for
  each affected journey.

### 2. Give Settings and the player a consistent explanation

- [ ] Reuse the existing availability logic and current snapshots in both
  views. Match the voice and language before reporting a result. A hardware
  pass alone cannot establish readiness. While a check is pending or an
  older result belongs to another selection, avoid claiming success.
- [ ] In English and Spanish distinguish ready, checking, device requirements
  unmet, missing configuration and inconclusive or failed checks. Give the
  next useful action, such as retrying or choosing another voice. Keep
  playback, cleanup and recovery messages accurate. An admitted playing
  voice can continue during an inconclusive recheck.
- [ ] Opening Settings or expanding diagnostics must not start extra probes,
  load another voice or affect playback. Preserve explicit recheck and
  validation at Play. A successful recheck never starts speech by itself.

### 3. Simplify voice selection and playback startup

- [ ] Offer one accessible voice group with English · Joe and Spanish · Davefx.
  Show selection and the current voice status once. Avoid inferring that an
  untested alternative is ready. Keep the player and Settings synchronized
  through the existing selection action, including pending and failed changes.
  Switching the interface language must leave narration untouched.
- [ ] Keep Quick start and Prepared playback. Explain about 15 seconds of
  playable audio for Quick start. Show the 1, 2, 5 or 10 minute choice
  only for Prepared. Respect the [startup rules](../architecture/decisions/ADR-0004-start-after-audio-lead.md#decision),
  saved preferences and restrictions during playback.

### 4. Organize appearance, diagnostics, reset and About

- [ ] Present System, Light and Dark as a compact, keyboard-accessible choice.
  Preserve the saved theme and system response. Move profile facts and
  manual recheck into expandable Narration diagnostics. Keep failures and
  their next action discoverable while collapsed. Keep version, local
  processing, privacy and desktop uninstall information in an expandable About.
- [ ] Place Reset narration settings last in Narration. Explain that it stops
  playback and restores English narration, Quick start and 1× speed. Require
  explicit confirmation within the existing dialog. Cancel, Escape or closing
  before confirmation must leave playback and preferences unchanged.
- [ ] After confirmation run the [existing reset](../../apps/desktop/src/settings/narration-settings-actions.ts)
  once. Preserve pending protection across closing and reopening, report
  partial failures and show actual values. Keep protected preferences,
  interface language, appearance and book position safe. Respect the
  [focus and layout contract](../product/reader-settings-and-playback-controls.md#accessibility-and-layout)
  for Settings and Aa, including disclosures, focus return and small windows.

### 5. Adapt browser Settings and remove verified leftovers

- [ ] Use the existing host distinction. In the [browser preview](../portfolio/try-voxleaf.md#browser-preview)
  keep reading, appearance and interface language usable. Replace desktop
  narration controls and probe errors with a brief note about listening in
  the Windows app. Omit Windows uninstall steps in the browser. Retain
  simulated desktop journeys in the browser harness.
- [ ] Check each candidate across production, styles, translations, tests
  and native scripts before removal. Start with `reader-settings-about`,
  `narration-start-settings` and `hardware-compatibility-reasons`. Remove
  only redundant hooks and copy with no remaining consumer. Keep shared
  diagnostics, migration safeguards and historical records.

### 6. Verify, document and show the finished UI

- [ ] Update the [reader guide](../product/reader-settings-and-playback-controls.md#settings),
  [Windows guide](../user/windows-release.md) and affected walkthrough links.
  Account for older installed versions. Check for stale instructions pointing
  to Device compatibility. Validate changed links after moving this plan.
- [ ] Use only [essential checks](../development/testing.md). Adapt existing
  assertions that assume a failed browser probe or a one-click reset.
  Reuse evidence for unchanged behavior and avoid duplicating coverage.
  Do not run broad suites, builds of the installer or benchmarks by default.

| Evidence | Minimum observable result |
| --- | --- |
| Focused component or presentation checks | A compatible device with a missing voice, a failed probe and a late result after switching produce accurate guidance. Cancel leaves playback intact. Confirm runs once and handles a protected or partially failed reset. |
| Affected browser journeys | The real preview offers reading without a misleading failure. Synthetic desktop cases still exercise pending reset, protected data, close and reopen. Update affected selectors without weakening these outcomes. |
| One isolated Windows WebView2 walkthrough | Use the [demo EPUB](../portfolio/try-voxleaf.md#generate-only-the-sample-epub) and [development app](../development/setup.md#daily-launch). Check voice selection and player agreement, Prepared visibility, keyboard focus, reset cancellation during playback and confirmed reset followed by Play and Stop. Check narrow layout while taking captures. |

- [ ] Finish with representative **screenshots embedded in the execution
  chat**. Show actual Windows Settings with voice and startup, expanded
  diagnostics, reset confirmation and a narrow view. Include the browser
  preview separately. Combine views where useful and cover both languages
  and light and dark themes across the set. Label host, state and size.
  Use a synthetic EPUB and an isolated profile. Keep captures and raw
  evidence local under `tmp/evidence/EXP-0029/`. Exclude private content,
  personal paths, audio and unrelated windows.
- [ ] Record results and limitations below. Close and move the plan to
  `completed/` only after acceptance, fixing relative links. Keep blocked
  items open. Follow [Git authorization](../development/git-workflow.md)
  separately and record the PR and merge commit only when available.

## Execution record

Planning baseline is `d45811a`. Implementation and verification are pending.
Update this record with stage outcomes, changed inputs, focused checks,
review verdicts, screenshot locations and unresolved limitations.
