# ExecPlan EXP-0031 — Simplify the reader interface and improve reading comfort

**Planned.** Branch `codex/exp-0031-simplify-reader-interface` starts at
[`251016a`](https://github.com/mmjosedaniel/voxleaf/commit/251016ab76dd71c78376b49288f1c206305d3a99)
after [EXP-0030](completed/EXP-0030-automatic-piper-buffering.md).

## Outcome and scope

Readers can listen without monitoring the audio reserve, find all preferences
through one Settings button and read quotations as easily as ordinary prose.
Mouse clicks leave the page visually quiet. Keyboard users can always tell
where the next action will occur. Keep English and Spanish equivalent.

Preserve [Piper buffering](../architecture/decisions/ADR-0089-automatic-piper-buffering.md),
voice eligibility, local processing, resource limits, semantic positions and
heard progress. Keep the 3 s start and recovery threshold, whole-unit refill
below 15 s, 2 s warning when more speech is needed and complete shorter ending.
Leave service contracts, dependencies, packaging and stored preferences alone.

Follow [AGENTS.md](../../AGENTS.md) and the [review workflow](../development/agentic-change-review.md).
Confirm the checkout and review this plan before implementation. Use the same
`regression_controller` before edits and on the stable patch. Assign visual
work and interactions to `presentation_worker` and shared logic to
`code_worker` where needed. Use one writer at a time. The coordinator owns
documentation, verification and acceptance. Track progress below.

## Seven stages

### 1. Update the reader decisions

- [ ] Trace the current controls, focus destinations, retry paths and their
  consumers. Record the new presentation rules in ADR-0090 and the
  [decision index](../architecture/decisions/README.md). Identify which parts of
  [ADR-0018](../architecture/decisions/ADR-0018-reader-experience-stabilization.md)
  and [ADR-0088](../architecture/decisions/ADR-0088-reader-and-narration-controls.md)
  change. Reconcile the active [reader state table](../../apps/desktop/src/reader/reader-experience-authority.ts)
  and its consumers. Preserve the [frozen record](../architecture/reader-experience-authority-v1.md),
  historical measurements, highlight requirements and single reading viewport.

### 2. Simplify the player

- [ ] In `apps/desktop/src/tts/controls/` remove ready seconds, targets,
  countdowns and wait estimates from the player, tooltips and announcements.
  Retain internal measurements used for playback and verification. Show concise
  state changes, including starting, playing, paused, buffering and completion.
  Keep warnings, failures, speed changes and required actions accessible,
  including Cancel start, Stop, Play available audio and recovery in focus mode.
- [ ] Keep language, speed, volume and transport controls usable at narrow
  widths. Preserve book progress. Avoid a change in reader height or position
  when Play, Pause, Resume and Stop replace one another.

### 3. Retire Narration details and the ellipsis

- [ ] Remove the disclosure, panel, Escape listener and detail-only focus
  fallback from `ProductNarrationControls.tsx`. Restore focus to a usable
  control when a focused action disappears. Keep previous and next passage
  reachable whenever eligible, including when the scheduler has no UI state.
- [ ] Keep ordinary Play at the settled visible location. When browsing away
  during playback or pause, offer **Read from here** for an explicit start
  at the settled visible passage. Keep **Return to narration** for returning
  to the spoken passage without seeking, resuming or starting synthesis.
  Preserve both actions' own availability checks, paragraph leaf activation
  and the existing Resume target, including explicit navigation while paused.
  Passive scrolling must never replace playback. Stop must invalidate pending
  navigation before cancellation.

### 4. Consolidate Settings and voice recovery

- [ ] Remove `Aa` and its shortcut state from `AppPresentation.tsx`, `App.tsx`
  and `ReaderSettingsDialog.tsx`. Keep the gear, all reading and appearance
  choices, separate interface and narration languages, reset confirmation and
  About. Remove the local-storage subtitle in both desktop and preview, its
  translations and the unused `aria-describedby` reference. Keep privacy
  information in About and actual save failures visible.
- [ ] Replace the diagnostics disclosure and routine compatibility list in
  `HardwareCompatibilityControls.tsx` with contextual guidance. Offer **Retry**
  for a failed or inconclusive check and another voice when appropriate.
  Keep the manual recheck, recovery reset, busy protection and stale-result
  handling. Opening Settings must not trigger an extra check. Update every
  message pointing to the retired section. Preserve the reading-only preview.

### 5. Improve reading contrast

- [ ] Use `#F5F6F5` for dark reading text on `#171D1B`, including quotations
  currently styled as secondary text in `styles/reader.css`. Retain indentation,
  italics and the quotation border. Keep secondary UI colors independent.
  Check rendered prose, quotes, links and highlighted speech in both themes.
  Preserve the active underline, at least 4.5:1 text contrast and Windows
  forced colors. Avoid changing font metrics or reflow.

### 6. Make focus predictable across the reader

- [ ] Audit `:focus`, `:focus-within`, `:focus-visible` and programmatic focus
  across the header, file picker, contents, reading destinations, paragraph
  leaf, player, Settings and reset. Use `:focus-visible` where appropriate.
  Remove the bright outline around the entire contents panel on pointer open.
  Keep focus transfer into the index, keyboard navigation, visible skip links,
  Escape order and return to the trigger. Distinguish selected, expanded,
  hovered and keyboard-focused controls. Preserve high-contrast indicators.
  Never clear focus just to hide a ring.

### 7. Clean up, verify and show the result

- [ ] Trace callers before deleting obsolete helpers, styles, strings, fixtures
  and tests. Update affected component, browser and `apps/desktop/scripts/native-smoke/`
  selectors. Retain independent checks of the behavior behind retired controls.
  Refresh [reader controls](../product/reader-settings-and-playback-controls.md),
  [Windows guidance](../user/windows-release.md), [troubleshooting](../development/troubleshooting.md),
  walkthroughs and affected diagrams or links. Keep completed plans intact.
- [ ] Use only [essential checks](../development/testing.md). Reuse matching
  results and existing cases. Avoid full suites, installer builds and benchmarks.

| Evidence | Acceptance |
| --- | --- |
| Focused component or simulated cases | Failed voice check → Retry → usable Play. A late result cannot override a new selection. Low audio, capacity and recovery actions remain actionable without details. |
| Focused browser interaction | Pointer and keyboard opening of contents, Tab, Escape, focus return and forced colors. Check narrow layout, stable reading position and the reading-only preview. |
| One isolated [Windows walkthrough](../development/setup.md#daily-launch) | Use `pnpm.cmd dev:desktop` with a [synthetic bilingual sample](../portfolio/try-voxleaf.md#generate-only-the-sample-epub). Play, browse away, return without changing speech, pause, read from a new location, Stop and Play again. Check both interface languages and focus mode. |

- [ ] End the execution reply with **embedded screenshots** of the simplified
  player during narration, dark prose and a quotation, Settings, contents
  opened by mouse and visible keyboard focus. Combine views where useful.
  Include light and dark themes and a narrow 320 × 480 view. Label host,
  size and state. Distinguish simulated and native evidence. Use only synthetic
  content in an isolated profile. If needed, add a `blockquote` to a temporary
  sample without changing the shared fixture. Keep captures under `tmp/evidence/EXP-0031/`
  outside Git. Exclude private text, paths, audio and unrelated windows.
- [ ] Obtain independent patch and integrated reviews. Check the final diff
  and links. Record results and limits once, resolve findings and repeat only
  affected checks. Follow [plan closure](../../.agents/PLANS.md) after
  acceptance. Keep the plan open if required evidence is missing.

## Execution record

Pending. Record decisions, checks, review verdicts and any gaps here.
