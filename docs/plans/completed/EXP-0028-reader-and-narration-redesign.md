# ExecPlan EXP-0028 — Redesign the VoxLeaf reader and narration controls

**Completed locally on 2026-12-16 · Direction A.** Started from
[`c1a10e7`](https://github.com/mmjosedaniel/voxleaf/commit/c1a10e795282aa90c3def3c0df12c9633772c0ba)
on `codex/exp-0028-reader-and-narration-redesign`. The base includes
automatic detection of local Piper voices in `pnpm.cmd dev:desktop`.

## Outcome and execution

A reader can open a local EPUB, read comfortably, start listening in either
language and find the spoken passage again. The book gets the most space.
A disabled control explains what the reader can do next. The user chooses
one of three visual directions before product implementation and sees
screenshots of the working Windows app at the end.

Keep one plan and one execution record across all four blocks. Follow
[AGENTS.md](../../../AGENTS.md), [planning](../../../.agents/PLANS.md) and
[change review](../../development/agentic-change-review.md). Check the branch,
status, existing changes and current stage whenever resuming. Preserve
unrelated work and the original comparison point. The coordinator owns
acceptance and documentation. Use one writer at a time.

- Use `presentation_worker` for visual alternatives, assets, layout and
  interaction. Use `code_worker` for state, persistence, playback integration
  and progress calculations. Agree on interfaces before handing off edits.
- Have the same `regression_controller` inspect the original journeys before
  edits and compare them with the stable patch, including any corrections.
  Use a fresh `change_reviewer` for the plan and another for the actual patch.
  Finish with an independent `final_reviewer`. Reuse matching evidence.
- Record each block's outcome, checks and remaining gaps here. Keep stage
  decisions recoverable across the visual approval pause. Follow the
  [Git workflow](../../development/git-workflow.md) for separate authorization
  of commits, publication and integration.

## Block A — Visual direction

### 1. Measure the current Windows experience

- [x] Use the [development setup](../../development/setup.md#daily-launch)
  with an isolated profile, `pnpm.cmd demo:sample` and `pnpm.cmd dev:desktop`.
  Capture the real WebView2 window before edits. Record the client size,
  scale, theme, book location, playback state and visible controls. Include
  welcome, idle reading, active narration and Settings. Reuse these views
  for comparison. The [browser preview](../../portfolio/try-voxleaf.md#browser-preview)
  is a separate reference with speech disabled.
- [x] At 960 × 720 CSS pixels measure the unobscured height available to the
  EPUB divided by the application client height. Exclude bars, overlays and
  padding outside the scroll viewport. Record idle and playing separately
  with default text size and details collapsed. Check a narrow layout below
  800 pixels and a wide one at or above 1200. Note clipping, overlap,
  focus and whether actions stay reachable.

### 2. Show three original proposals and ask for a choice

- [x] Present three distinct, rendered alternatives using the same sample
  passage, window size and active controls. Explore a quiet, text-first
  layout inspired by Kindle, a typographic layout inspired by Apple Books
  and a listening-first layout inspired by Spotify. Keep VoxLeaf's identity,
  leaf control and local-first experience. Use original assets or suitable
  project artwork. Compare usable reading space, discoverability and
  keyboard access. Include light and dark treatments.
- [x] **Visual approval.** Show the alternatives as labeled images directly
  in the execution chat. Explain the trade-offs in Spanish, recommend one
  and ask the user to choose A, B, C or a combination. Keep prototypes
  separate from product code. Wait for an explicit choice before applying
  a design. Record that choice and any requested changes. Resume this plan
  at stage 3 without repeating completed work.

### 3. Establish the selected design

- [x] Turn the selection into reusable styles for typography, spacing,
  icons, color, borders, focus, disabled states, warnings, errors and
  highlights. Use the [cover](../../portfolio/assets/voxleaf-cover.png) as a
  reference. Try ivory, forest green, sage, charcoal and a gold highlight
  against Georgia body text and a Windows system UI font. Choose final
  colors by contrast and legibility. Prefer existing React and CSS.
- [x] Make System, Light and Dark coherent across welcome, book, dialogs,
  menus, player and form controls. Preserve the saved choice and respect
  system changes. Check sample screens in both themes before expanding the
  design to the rest of the reader.

## Block B — Opening and reading a book

### 4. Simplify the welcome and opening flow

- [x] In the [application shell](../../../apps/desktop/src/AppPresentation.tsx),
  give the welcome view a restrained book or landscape illustration, one
  prominent Open a book action and a short local privacy message. Explain
  desktop listening and browser reading accurately. Keep opening, empty,
  interrupted, failure and retry messages readable at narrow widths.
  Actionable text can wrap. Keep the native picker mounted and preserve
  focus, replacement cleanup and the [opening contract](../../architecture/decisions/ADR-0041-simplify-empty-and-ready-reader-chrome.md).

### 5. Give the book more room

- [x] Compact branding, title, author, opening action and Settings into a
  clear header. Make opening another book a secondary, reachable action.
  Remove redundant labels, nested card borders and unnecessary padding.
  Keep the EPUB's own headings intact even when title and chapter match.
  Preserve typography, reading width, semantic locations and a single
  scrolling [reader viewport](../../../apps/desktop/src/reader/ReaderPublication.tsx).
- [x] Target at least 70% unobscured reading height in the stage 1 reference
  layout, equivalent to 504 of 720 CSS pixels. Recheck after the player
  moves. Report actual numbers and explain any shortfall. Keep essential
  controls, focus indicators and warnings usable at all sizes.

### 6. Make navigation and settings easier to reach

- [x] Simplify chapter actions and the contents overlay. Retain opening,
  closing, returning focus to an already open index, the skip link, disabled
  destinations, scroll retention and destination focus. Preserve the
  optimization for a large hidden index.
- [x] Provide an accessible `Aa` shortcut into reading preferences. Remove
  duplicate visible headings in [Settings](../../../apps/desktop/src/settings/ReaderSettingsDialog.tsx)
  while preserving group names and the reading, appearance, narration,
  device and about sections. Keep one dialog, a visible close action,
  Escape and focus return to the actual trigger. Opening or closing a
  panel leaves playback and reading position intact.

## Block C — Listening and returning to the book

### 7. Move narration to a compact bottom player

- [x] Place the [player](../../../apps/desktop/src/tts/controls/ProductNarrationControls.tsx)
  outside the EPUB scroll area. Reserve its space so it never covers text.
  Make Play, Pause or Resume the primary action. Keep Stop and startup
  cancellation reachable, including during navigation and recovery. Retain
  passage navigation, play-available, speed, volume, language, startup mode,
  loaded duration and details. Distinguish chapter actions from passage
  actions. Keep visual and keyboard order consistent as controls wrap.
- [x] Route both language selectors through the same
  [settings actions](../../../apps/desktop/src/settings/narration-settings-actions.ts).
  Preserve saved choices, cancellation before replacement, cleanup, recovery
  limits and protection against obsolete results. A completed change checks
  the selected voice once. Preserve the separate manual recheck and fresh
  Play validation. Keep Piper English (joe) and Spanish (davefx) selection
  explicit and independent of the book and interface language.

### 8. Explain playback states and problems

- [x] Use short, localized [status messages](../../../apps/desktop/src/tts/controls/product-narration-presentation.ts)
  for readiness, checking, startup, preparation, playback, pause, waiting,
  buffering, completion and recovery. Explain a disabled Play button with
  the known reason and next action. Distinguish browser-only reading,
  missing configuration, device limits and temporary failures when evidence
  supports the distinction. For an unknown cause, offer a compatibility
  check without guessing. Keep technical diagnostics in Details.
- [x] Keep actionable errors, low-buffer warnings, recovery and cancellation
  visible with details closed. Preserve [Quick start, Prepared and complete-tail behavior](../../product/reader-settings-and-playback-controls.md#startup-and-buffering).
  Show playable time and target as concise text, separate from book position.
  Announce meaningful transitions without reading out every buffer update.

### 9. Make the spoken passage easy to find

- [x] Give the [paragraph leaf](../../../apps/desktop/src/reader/ParagraphLeaf.tsx)
  visible help on hover and keyboard focus, with touch access and a label
  matching each state. Preserve a single contextual control, explicit
  start at the selected block even from pause, and inert ordinary text.
  Highlight only confirmed audio with visible contrast and a non-color cue.
- [x] Offer Return to spoken passage when the confirmed passage is outside
  the viewport. Move the view to that passage while preserving the active
  session, paused state, queued audio, selection and heard checkpoint.
  Never route it through Start at visible passage. Ignore stale targets
  after Stop, replacement or navigation. Keep passive scrolling independent
  of playback as specified in [ADR-0018](../../architecture/decisions/ADR-0018-reader-experience-stabilization.md).

## Block D — Reading tools, localization and acceptance

### 10. Add focus mode and meaningful reading progress

- [x] Let readers reduce the visible controls and restore them by keyboard
  or pointer. Provide a discoverable exit and preserve access to Stop,
  errors and recovery. Resolve Escape in the topmost open surface first.
  Entering and leaving focus mode must preserve location and playback.
- [x] Derive a book-position percentage from the settled
  [visual locator](../../product/glossary.md#reading-and-position) and ordered
  readable content. Define the denominator, endpoints, rounding, unavailable
  sections and fallback when a reliable position cannot be computed.
  Use existing bounded EPUB metadata where possible. Avoid loading the
  entire book on scroll. The same logical position should survive resize,
  font changes and reopening. Keep this readout separate from audio
  readiness, elapsed playback and the checkpoint used to resume listening.

### 11. Localize the interface

- [x] Provide English and Spanish UI choices with a persisted preference
  and safe fallback. Include controls, accessibility names, status and
  recovery text, numbers, units and help. Preserve EPUB content and its
  own language metadata. Changing the interface language must leave the
  chosen voice, playback, book position and existing preferences intact.
  Check longer translations in the compact player and narrow dialogs.

### 12. Verify the integrated experience and deliver screenshots

- [x] Apply the [accessibility and layout requirements](../../product/reader-settings-and-playback-controls.md#accessibility-and-layout)
  throughout. Check keyboard order, visible focus, Escape, accessible names,
  primary targets of at least 44 × 44 CSS pixels, forced colors, reduced
  motion and text scaling. Keep important messages readable and controls
  usable without horizontal overflow. Check the narrow, default and wide
  layouts from stage 1 with details open and closed where relevant.
- [x] Update affected README sections, [user guide](../../user/windows-release.md),
  [walkthrough](../../portfolio/try-voxleaf.md), product guidance, relevant
  [diagrams](../../architecture/system-diagram.md) and portfolio captures.
  Distinguish native screenshots from browser previews. Use an ADR for
  changed durable decisions. Preserve frozen historical records. Check
  changed links and keep generated output under its owning builder.
- [x] Complete the focused verification and reviews below. Show the final
  screenshots in the execution chat. Record any unmet criterion explicitly.
  Once accepted, move the plan to `docs/plans/completed/`, fix relative
  links and record the PR and merge commit when known.

## Essential verification and visual handoff

Reuse matching [checks](../../development/testing.md) and extend coverage only
for a material gap. Select narrow tests for new progress math, language
independence and non-seeking return behavior. Reuse existing reader,
navigation, settings, recovery and Stop cases where affected. Avoid repeated
full suites, broad benchmarks and installer builds for this UI work.

Use a short real Windows journey with the bilingual sample. Open, navigate,
adjust appearance, play, scroll away, return, pause, resume, change voice,
play again, stop and reopen. Check the next action after each change.
Exercise Stop during pending work, saved location, a recovery or unavailable
voice and independent UI language selection. Use a focused browser check
for reading-only behavior. Distinguish native playback evidence, muted
rendering, synthetic cases and any listening observations.

**Final delivery in the execution chat.** Show the user real screenshots
inline with short Spanish captions. Include a matched before/after pair
and the measured reading area, welcome, light and dark reading, active
narration with a visible highlight and bottom controls, contents, Settings,
focus mode with progress, and a narrow or recovery view. Combine states
where useful and show both interface languages. Label each environment.
Separate proposals from actual results. Capture only the app with the
synthetic sample. Exclude personal paths, private titles, desktop content,
logs and generated audio. Keep the displayed captures available locally
under ignored `tmp/evidence/EXP-0028/` per the [evidence policy](../../development/evidence-retention.md).
Only curated project-safe assets belong in portfolio documentation. If a
capture or native check is blocked, identify the gap and leave it open.

## Execution record

### Before implementation

The supplied plan was the only untracked file. The index and tracked
worktree matched `c1a10e795282aa90c3def3c0df12c9633772c0ba`. The independent
plan review returned **APPROVE**. The pre-edit `regression_controller`
(`baseline`) mapped picker replacement and restoration, index and dialog
focus, Piper detection and voice changes, pending starts and Stop, and
visual versus heard position. Reuse that reviewer on the stable patch.
Keep the pending language operation shared between controls, derive progress
from settled visual updates including automatic follow, and check consumers
of English labels and the previous highlight color when changing them.

### Stage 1 · Windows reference

`pnpm.cmd demo:sample` reproduced the bilingual sample (SHA-256
`d25080d7f0d673688c33271ee0ed01694a2d08b1e1d4b8f5ed6ca3ef29ccd822`).
`pnpm.cmd dev:desktop` ran Tauri with a fresh temporary WebView2 profile,
no voice overrides, Node 24.18.0 and pnpm 11.15.1. Win32 client bounds
and WebView2 159.0.4402.55 agreed at 96 DPI and device scale 1.
Cirro captured only the native client. The existing browser preview is
separate and supplies no Windows measurements.

Use the first English chapter of *A Quiet Morning*, default standard text
and width, comfortable spacing, Light, 1.00×, Quick start and collapsed
details. The 960 × 720 pair shows the opening heading and the first
paragraph. The playing capture shows its first sentence highlighted.
The native player confirmed rendering with the automatically detected
English Piper voice. Only this instance was muted. This checks rendering
and synchronization on screen, without a listening or voice quality claim.

Measure the height of `.reader-viewport` intersected with the client and
clipping ancestors, floored at zero, divided by client height. Exclude
the surrounding padding, toolbars and player. These are observed snapshots
as the text showing available audio can wrap differently over time.

| Client in CSS pixels | Idle height | Playing height |
| --- | ---: | ---: |
| 960 × 720 | 372.64 px (51.76%) | 331.67 px (46.07%) |
| 720 × 720 | 325.14 px (45.16%) | 206.50 px (28.68%) |
| 1280 × 720 | 362.20 px (50.31%) | 358.23 px (49.75%) |

Ignored evidence lives under `tmp/evidence/EXP-0028/stage-1/`. Use
`light-idle-window.png` and `light-playing-window.png` with the matching
JSON measurements for the final comparison. Also retained are the welcome,
Settings, system theme, narrow and wide views. The system theme produced
a dark page inside light controls. The first automation connection briefly
overrode the system media query. The reference pair uses explicit Light
with automation defaults disabled. A separate native check confirmed the
system setting and the same idle height.

The open action, Settings, speed, Play or Pause, volume and Stop during
playback, details, contents and chapter actions fit with details closed
at all three widths. Multiple buttons measured 40 px high. Escape returned
focus from Settings. The keyboard return link focused the open contents
panel at both 720 and 1280 px. No horizontal page or viewport overflow
was observed at the measured sizes.

Two pre-existing clipping cases need a follow-up in stage 12. At 720 × 720,
expanding details during playback left **0 px** of visible book and hid
chapter actions. The top controls remained available. Collapsing details
restored the book and Stop returned to idle. The initial diagnostic's
signed percentage for this disjoint rectangle is invalid. The visible
height was zero and the calculation now clamps the percentage too. At the
320 × 480 minimum, even idle with details closed left **0 px** visible.
See `narrow-playing-details-window.png` and `minimum-idle-window.png`.
The owned development instance closed, both local ports were released
and its temporary profile was removed.

### Stage 2 · Visual alternatives and resumption

The `presentation_worker` rendered the same English opening and active
first sentence in six standalone Chromium views, each 960 × 720 at scale
1. Keep the original sample, leaf, chapter controls, focus and reading
shortcuts and bottom player comparable. Book position and playback data
are illustrative. These prototypes do not run the product or Piper.

| Direction | Reading viewport | Trade-off |
| --- | ---: | --- |
| A · Quiet | 578 px (80.3%) | Most vertical space. The ellipsis makes Details less obvious. |
| B · Editorial | 564 px (78.3%) | A chapter illustration scrolls with the text. The voice and Details have visible labels. |
| C · Listening | 534 px (74.2%) | A prominent player shows the active voice. The vertical toolbar takes 72 px of width. |

The ignored `tmp/evidence/EXP-0028/stage-2/` folder holds `study.html`,
`geometry.json`, the six PNGs and the three `A-pair.png`, `B-pair.png`
and `C-pair.png` comparison images. Light is on the left. All six views
had 16 visible Tab stops with focus outlines, targets at least 44 × 44 px,
no overlapping controls or horizontal page overflow, and a reachable last
paragraph. A and B put chapter navigation after the passage leaf in the
Tab sequence. C groups it in the header before the reading viewport.
These checks cover prototype layout and focus only.

**Visual approval.** The user selected A (“Me gusta la A”) without
additional changes. Resume with the quiet design at stage 3. Branch and
HEAD still match the original reference. Only this supplied plan was
pending. Reuse the native comparison and the pre-edit regression review.

### Block A · Stage 3

The presentation worker translated A into shared Segoe UI and Georgia styles,
an original book and leaf mark, light and dark system colors, gold underlined
highlights and focus rings. Checked both themes with the synthetic publication
and Settings before accepting the visual handoff. Kept native form controls.
No new runtime dependency, font download or installer change.

### Block B · Stages 4–6

The welcome, application bar and single EPUB viewport share one theme.
The mounted picker, error recovery, chapter controls, memoized contents,
skip link and destination focus remain in place. Aa opens the existing
dialog on text size. Dismissal returns to the initiating control. The
previous and next chapter actions move into the toolbar on smaller screens.

### Block C · Stages 7–9

The state worker connected the bottom voice control to the existing Settings
transaction, shared its pending state, and added the visual position index
and a guarded return to the confirmed segment. The presentation worker
integrated the UI after the state handoff. The coordinator localized the
UI, separated short announcements from duration updates, added readiness
guidance and checked keyboard transitions. Both selectors use the existing
stop, selection, compatibility and refresh path. No changes to Piper
discovery, inference, audio queues or saved listening semantics.

### Block D · Stages 10–12

Focus mode keeps a visible exit, position, transport controls and recovery.
Escape closes the uppermost surface first. English and Spanish controls
use an independent local preference. The position definition and trade-offs
are in [ADR-0088](../../architecture/decisions/ADR-0088-reader-and-narration-controls.md).
Updated README, Windows guide, product guidance, architecture diagrams and
the walkthrough. Its curated image is the actual browser preview with the
synthetic sample. Windows evidence stays outside version control.

Corrections from focused checks included the following.

- An initial text inset shorter than the reading line left reflow trying
  to scroll past zero. A transient change in transport height could also
  move the reader after Stop. Reserved both spaces. Chromium RCF-17,
  PSC-03 and RAF-04 then passed, including the next Play.
- The synthetic desktop bridge now identifies itself as a Tauri host.
  Busy admission preserves the paused message and the next action.
- After opening a saved position, development StrictMode could acquire
  two visual sampling suspensions for one tracker. Observed a frozen 0%
  after scrolling in WebView2. Pairing the suspension with viewport
  attachment fixed it. The mounted regression checks 0% to 20% in a
  synthetic document. Native reopening at 53% retained the Spanish voice,
  dark theme and UI, then End and Home changed the position to 98% and 52%.
- Tooltip tests now compare the on-screen leaf hint with its accessible
  name. The native highlight check reads the resolved foreground,
  background and underline in each theme instead of a fixed yellow.

### Verification receipts

Used the same sample hash, isolated Windows launch and measurement method
as stage 1. A temporary memory rejection was reported in Settings. A
manual compatibility check then enabled joe. Both joe and davefx rendered
through the native app with muted WebView2 output. Paused and playing
returns kept their state, scrolling did not replace the voice, a voice
change returned to idle, Cancel start permitted a fresh Play, and Stop
and reopen retained the heard passage. Verified keyboard entry, Escape,
Aa focus return, the leaf hint, the checked destination, and the active
underline. No listening, installed package or voice quality claim.

| Windows client | Idle | Active, Details closed |
| --- | ---: | ---: |
| 960 × 720 | 530.86 px (73.73%) | 530.86 px (73.73%) |
| 720 × 720 | 501.41 px (69.64%) | 501.41 px (69.64%) |
| 1280 × 720 | 530.86 px (73.73%) | 530.86 px (73.73%) |

Only the first row is the matched light English reference. The other
rows exercise the longer Spanish UI in Dark. With the 960 × 720 player
active, focus mode yielded 579.63 px (80.50%). The open details panel
reduces unobscured height, leaving 228.81 px at 720 × 720 in the observed
active sample. At 320 × 480, idle height was 217.86 px. Small windows
can scroll the panel and player vertically. Local measurements and
app-only PNGs are in `tmp/evidence/EXP-0028/stage-12/`.

- Scoped Vitest selections covered visual position and restoration, leaf,
  confirmed return, application and picker lifecycle, localization,
  shared voice actions, status, duration, recovery and cancellation.
  Results overlap. The local `ui-*.log` and `reopen-*.log` files record
  the failing observations and affected reruns.
- Chromium covered browser-only reading, system changes, independent UI
  selection, stacked Escape, forced colors and reduced motion. At 320 × 480
  with 150% root text and 640 × 720 with 200%, the tested primary controls
  measured at least 44 × 44 CSS pixels without page or reading overflow.
  These are emulated text and contrast checks. No physical touch device or
  screen reader was used.
- Selected Playwright journeys passed after the corrections. See the
  browser boundary, VF-0044, MPA-01/03, DCR-01/06/10, VUC-01, R8-08,
  RCF-17, PSC-03 and RAF-04 in `chromium-*.log`. Narration in these
  journeys uses a synthetic service. The build reported a chunk-size
  advisory. Desktop TypeScript, scoped ESLint, formatting, evidence
  retention and whitespace checks passed. No broad suite or installer run.

### Review corrections

Both reviewers checked the same initial candidate (47 paths, digest
`8A177AC2F61D050CADF3B0FA7F3524CE751D8FD3580239F41BCF654A6A64F88D`).
The baseline comparison requested a focus correction. The independent
review requested a compact placement notice and keyboard consumer updates.

- Reproduced focus returning to the body after keyboard Return to spoken
  passage. WebView2 stayed at scroll position 80 on the next Page Down.
  After the correction, focus stayed on the viewport, Page Down moved to
  544 and 42%, and Stop focused Play. Pointer activation preserves focus.
- In the Windows dialog, Tab visited text size, spacing, width, interface
  language and theme, and Escape returned to Settings. The two keyboard
  smoke consumers now expect that order.
- A failed passage placement now appears with Details closed. An accepted
  visible start or measured recovery clears the stale notice. Three more
  Chromium cases passed, including missing-range placement, keyboard
  recovery through fresh Play and the narrow keyboard journey. Six affected
  Vitest checks passed. See `chromium-review.log` and `ui-review.log`.
- Final local reference pair for playback is `stage-1/light-playing-window.png`
  and `stage-12/final-playing-window.png`. Idle uses the corresponding
  `light-idle` and `final-idle` files. At 320 × 480 with playback the
  reading area measured 217.86 px, or 98.86 px with Details open.
  Checked 294 local documentation links, including 128 fragments.

### Integrated review correction

The first integrated review identified progress appearing before a valid
destination existed or after Auto text direction preparation failed. Both
held Auto tests reproduced the premature 36% label. The display now
requires the current navigation revision to have a mounted initial
destination or a confirmed position from restoration, navigation, follow
or measured manual movement. A failure removes it. These presentation
updates leave narrator and persistence admission unchanged.

The two new assertions failed before the fix. The affected selections
passed (21 cases, then 11 overlapping initial restoration cases after the
final callback adjustment). See `auto-red.log`, `auto-green.log` and
`auto-restoration.log`. Chromium PN-02 stopped-playing and VF-0075 nested
Auto reopen passed in `chromium-auto.log`. Windows showed 0%, 50%, 52%
and 0% for reopen, End, next chapter and previous chapter respectively.
Targeted lint, format, desktop type checking and whitespace passed.

### Local acceptance

The same regression controller, the independent patch reviewer and a
fresh integrated reviewer each returned **APPROVE** on the corrected
50-file candidate. Its SHA-256 digest before this plan-only closeout was
`C2B4AFD9D81BF12024607F28DF7A23563B01E12F6EDB69A3EC70D25787E9B7B4`.
The digest covers sorted LF-separated path, space and uppercase SHA-256
records, including new source, documentation and the supplied plan.

The native pointer check kept the same 49-character selection, focus and
pause. Switching voice in Settings and closing it during the change kept
the player selector disabled. It settled in Spanish with an English
interface and idle playback. Changing it back in the player selected
English in Settings. Native highlight contrast measured 13.40 to 1 in
Light and 6.88 to 1 in Dark with an underline in both. See the additional
local observations and reproducible keyboard check in `stage-12/`.
The isolated app exited, both development ports were released and the
temporary WebView2 profile was removed.

All four blocks are complete locally. The execution chat includes the
native comparison and selected screenshots. No staging, commit, push,
PR or merge was requested or performed. Record the PR and merge commit
here when available.

## Follow-up in the same delivery

The first local acceptance above preceded publication. Commit
[`68708b2`](https://github.com/mmjosedaniel/voxleaf/commit/68708b2a5670aaa1d70a3603dc85597edd8faa83)
also contains the subsequent width adjustment. With a default root font,
Standard and Wide grow beyond 1024 CSS px and stop at 832 and 1152 px of
usable text. At 2560 px in Chromium they previously measured 592 and 752
px. Narrow stayed at 432 px. Thirty combinations of window size and
preference had no horizontal overflow or height change. The passage stayed
visible across resizing and preference changes, followed by Page Down.
The canonical passage and RCF-17 cases passed. The regression controller
approved that change. The earlier Windows session was observed at 960 px,
so those wider measurements are browser results.

### Additional acceptance criteria

Keep Direction A, the column limits, typography and one scrolling EPUB
viewport. Use the existing interface preference and narration state.
The regression controller inspected the published base. Coordinate
sequential work on localized audio presentation and reader controls,
then check the integrated app and obtain independent reviews.

- [x] Bring the chapter arrows closer to the column on large screens.
  Leave space for the leaf, scrollbar and focus outlines. Preserve
  smaller layouts, keyboard navigation and destination focus.
- [x] Increase visible reading space with Details open at 320 × 480 and
  720 × 720 over the previous 98.86 and 228.81 px. Check a clear way to
  close it, keyboard focus, 44 px targets, transport, cancellation and
  recovery, including longer Spanish labels.
- [x] Choose the interface language before opening a book. Confirm
  persistence, Settings synchronization, file input identity, and
  independence from the EPUB and Piper language.
- [x] Explain ready audio and the applicable goal in both languages.
  Distinguish startup, refill and playback from reading progress.
  Keep the complete-tail rule, timing thresholds and persistence intact.
- [x] On isolated Windows WebView2 with synthetic text, maximize and
  restore during narration from 960 px for Standard and Wide. Verify
  the spoken passage, highlight, independent scrolling, Pause, Resume
  and Stop. Keep screenshots local. Record browser checks separately,
  unresolved limitations, review outcomes and documentation updates.

### Follow-up verification

Used the local development app at 96 DPI with `pnpm.cmd dev:desktop`,
a fresh WebView2 profile, automatic Piper detection and muted output.
The synthetic bilingual demo had an extended first chapter for scrolling.
Only the test window was controlled. Measurements are in CSS pixels.

| Windows client | Text, Standard | Text, Wide |
| --- | ---: | ---: |
| 960 × 720 before maximizing | 592 | 722 |
| 2560 × 1369 maximized | 832 | 1152 |
| 960 × 720 restored | 592 | 722 |

For each pass the same confirmed opening range remained highlighted as
the playback clock advanced. The font stayed at 19 px. At maximum size
the chapter buttons cleared the text by 72 px and the leaf target by
16.81 px. Keyboard Next and Previous chapter focused the destination.
Page Down then moved the viewport. In Standard the paused clock held at
3862.75 ms while browsing and returning. In Wide, browsing and returning
during playback preserved the active range while audio advanced.
The first test probe assumed the instantaneous phase could never change
between two samples. It encountered an intentional boundary wait. Checking
playback intent across that transition and the next confirmed highlight
resolved the measurement error. Both cases passed Resume and Stop.

| Windows client | Closed before | Closed after | Details before | Details after |
| --- | ---: | ---: | ---: | ---: |
| 320 × 480 | 217.86 | 236.41 | 98.86 | 117.41 |
| 720 × 720 | 501.41 | 511.00 | 228.81 | 323.34 |

The table reports unobscured reading height during playback. The panel
height varies with the status and language. The initial narrow panel put
a privacy message ahead of the useful information. The revised version
explains the reserve first and keeps the local processing note before
playback. At minimum size the panel can cover the highlight near the
bottom of the viewport. Closing it reveals the same passage. The panel
scrolls separately, with a persistent X in the player. Tab reached the
visible-passage action, Escape returned focus and Stop worked with the
panel open. Pause and Resume passed in both sizes. Startup cancellation
returned focus to Play at 320 × 480.

Changing the language on the welcome screen kept the mounted file input.
Spanish persisted after reload. Settings reflected it and switching back to
English persisted to the next welcome. The English book and voice remained
English with Spanish controls. The narrow welcome fits at default scale.

- Chromium covered 26 layout observations including both sides of the
  width threshold, the three column settings, 150% and 200% text scaling,
  no horizontal overflow and minimum 44 px targets. An additional check
  confirmed removal of 22 px of vertical welcome overflow at 320 × 480.
  The browser has no audible leaf. Its button clearances were checked in
  Windows. MPA-02 and DCR-01/06/10 passed at 320 × 480 with synthetic
  failure, restart, cancellation and cleanup.
- Focused Vitest selections covered language persistence, keyboard focus,
  capacity, failure recovery, startup, refill, reserve and the complete
  remainder. The final audio selection passed 18 cases, overlapping the
  earlier checks. Desktop type checking, scoped lint and formatting passed.
  Audio wording and control layout do not change scheduling or persistence.
- The Windows evidence verifies visual synchronization and transport.
  It does not establish listening quality, physical touch or screen reader
  behavior. No installer or broad suite was run. Local captures, readings,
  synthetic EPUB and probes stay in the ignored evidence directory.

### Follow-up acceptance

The independent plan review, the same regression controller before and
after edits, the independent patch review and the integrated review all
completed. The three final verdicts were **APPROVE** on the 16-file
candidate before this administrative entry. Its SHA-256 digest, using the
same method as the first acceptance, was
`17D1EEE85AFC6717ADEA39F09847E8A089C7B5C0533A97949B7344C9066CC096`.
All 113 local documentation links in the changed guides and plan resolved,
including 68 fragments. The isolated app exited normally, its two ports
were released and its temporary WebView2 profile was removed.

This follow-up is accepted for the same draft pull request as the first
commit. Record the PR number and merge commit after integration.

### Windows checks on PR #53

On `62321e0`, the [Windows foundation run](https://github.com/mmjosedaniel/voxleaf/actions/runs/49965155571)
reported three Chromium failures and a WebView2 synchronization failure.
The correction changes only the test setup and assertions. It keeps the
redesign, the reading line, playback and the CI selection unchanged.

- **DCR-20 RAC-01.** During book replacement, pending layout restoration
  undid a scripted scroll before the new passage was sampled. The test
  now uses the mouse wheel, checks the target against the reading line
  and checks the paragraph leaf when Play becomes available. The first
  synthesis request must still use the exact target in the third book.
- **VF-0035.** A fixed wheel distance left the reading line in a gap.
  The test chose the next paragraph even when the previous one was closer.
  It now places anchor 6 across the line and verifies that Play returns
  there after failed follow. The saved heard checkpoint must remain 23.
- **VF-0048.** The test opens Details for the visible-passage command
  and closes it before scrolling or using the paragraph leaf. The two
  restarts still require fresh generations, exact anchors and cleanup.
- **WebView2.** The dialogue already intersected the reader at the top
  of the short chapter. The test starts at the end, requires the range
  to be fully above the viewport and verifies actual movement into view
  with focus, selection, contrast and highlight registration preserved.

All three focused Playwright cases passed on Windows with synthetic
speech. The two wheel cases passed again after sharing the sampling step.
The release executable built with `tauri build --no-bundle` passed
`node apps/desktop/scripts/native-startup-smoke.mjs`, including restart
and position restoration, with a temporary profile and WebView2 159.
The failing hosted runner used WebView2 131. Hosted results belong to
the corresponding GitHub Actions run. No installer was built locally.
