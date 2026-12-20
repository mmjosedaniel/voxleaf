# ExecPlan EXP-0034 — Make paragraph narration leaves visible

**Planned.** Branch `codex/exp-0034-visible-narration-leaves` from
`main` at `ee0b3f6` (PR #60). Implementation and verification are pending.

Readers should see where they can start listening before moving the pointer.
Keep the text unobscured, selectable and stable. Only an explicit activation
starts narration at the beginning of the chosen paragraph or heading.
Keep [reading and listening positions](../product/glossary.md#reading-and-position)
independent. Preserve the player, EPUB model, Piper scheduling, storage and
browser preview. No new dependencies or preferences are needed.

## Execution and acceptance

Follow the [review workflow](../development/agentic-change-review.md).
The coordinator owns integration, documentation and acceptance. Use
`presentation_worker` for the reader UI and `code_worker` for projection or
input logic as needed. Keep one writer at a time. Use the same
`regression_controller` before editing and on the stable patch.

### 1. Define the interaction and update the decision

- [ ] Confirm the branch, base and working changes. **Before editing**, capture
  the current behavior using a synthetic EPUB and an isolated Windows profile.
  Include ordinary prose and headings, closely spaced one-line paragraphs,
  help over text, and a narrow window in focus mode during narration. Record
  the passage, viewport, theme, font and interaction for each comparison.
- [ ] Update the single-control decision in [ADR-0018](../architecture/decisions/ADR-0018-reader-experience-stabilization.md)
  and the [reader state definitions](../../apps/desktop/src/reader/reader-experience-authority.ts).
  Explain the density fallback and single Tab stop. Retain the highlight,
  viewport, explicit activation and stale-work protections. Preserve the
  distinction between available targets and the one confirmed spoken range.

### 2. Place visible leaves without overlapping targets

- [ ] In [ReaderPublication](../../apps/desktop/src/reader/ReaderPublication.tsx)
  and [ParagraphLeaf](../../apps/desktop/src/reader/ParagraphLeaf.tsx), use
  registered, narrable paragraphs and headings in the current spine occurrence.
  Align a subtle 16–18 px leaf with each first line in the reading margin.
  Keep interactive areas at least 44 × 44 CSS px, clear of text and other
  controls. Preserve the reading line, line breaks and scroll position.
- [ ] Limit mounted controls and measurement to the viewport and a small nearby
  range. Recompute on scroll, resize, font changes and reflow. Avoid scanning
  the chapter on each pointer move or attaching one observer per paragraph.
  Clear obsolete bindings on chapter changes, book replacement and close.
- [ ] When targets would overlap, use one contextual leaf for that dense group.
  Default to the reading line or the nearest member. Allow pointer preview,
  arrow navigation and touch selection without requiring hover. Keep the
  intended target stable across the gutter and through activation. In focus
  mode retain only the selected or active leaf.

### 3. Preserve narration state and keyboard access

- [ ] Adapt the [leaf controller](../../apps/desktop/src/reader/paragraph-leaf-controller.ts)
  to project per-block state from existing observations. Use a quiet available
  icon, stronger hover, dashed preparing ring, solid audible treatment and
  outlined checkpoint. Dim disabled controls and prevent activation. Keep
  visible focus, non-color cues and forced colors. Only confirmed playback
  owns the synchronized highlight and current marker.
- [ ] Provide one Tab stop across all leaves. Up and Down move between eligible
  blocks in reading order while a leaf has focus. Enter, Space or a deliberate
  click or tap invokes the existing `startAtLocator` path once. Keep focus
  usable as controls leave the viewport. Preserve text selection, normal
  scrolling, links and touch panning. Hover, focus and passive scroll must
  leave speech and the listening checkpoint alone. Preserve start from pause,
  Stop, cancellation and [Return to narration](../architecture/decisions/ADR-0088-reader-and-narration-controls.md).

### 4. Shorten help and keep it off the book

- [ ] Separate short visual help from precise, localized accessible names.
  Identify the block and actual action, including when a leaf restarts a
  paragraph during playback. Keep book text out of control labels.
  Distinguish the leaf from the player's visible-passage action.

  | State | English | Spanish |
  | --- | --- | --- |
  | Available | Start narration here | Escuchar desde aquí |
  | Preparing | Preparing… | Preparando… |
  | Audible | Narrating | Narrando |
  | Saved | Restart paragraph | Reiniciar párrafo |

- [ ] Show help after about 500 ms of pointer hover and immediately for
  keyboard focus. Prefer free margin space. On narrow screens use available
  space outside the text without covering controls, warnings or progress.
  Avoid layout shifts. Dismiss on departure, blur or Escape and cancel
  pending help when the target changes. Touch activation must work directly.
  Update the [reader guide](../product/reader-settings-and-playback-controls.md#reading-position-and-paragraph-actions)
  and any other current instructions that still describe a single moving leaf.

### 5. Verify the essential journeys and compare results

- [ ] Reuse [focused checks](../development/testing.md). Audit single-leaf
  assumptions in reader tests, browser scenarios and the [native smoke
  helpers](../../apps/desktop/scripts/native-smoke/tts/synchronization.mjs).
  Replace first-match lookups and fixed counts with checks for the intended
  block, its action and at most one current leaf. Keep the reading-only
  preview free of narration controls. Adapt existing coverage before adding
  a new case.
- [ ] In a real layout, check ordinary and dense content at wide and narrow
  sizes (include 320 × 480), small text with compact spacing, and a reflow.
  Verify bounded control count during a long scroll, non-overlapping targets,
  Tab and arrow navigation, touch, selection and unobscured bilingual help.
- [ ] In one Windows WebView2 journey with Piper, start at a chosen block,
  inspect another without interrupting playback, return, pause, activate a
  different leaf and Stop. Confirm the correct range, checkpoint and next Play.
  Reuse matching results and skip unrelated suites, benchmarks and installer.
- [ ] Show paired **before and after** captures from the same scenarios.
  Label any emulation. Keep raw evidence under `tmp/evidence/EXP-0034/` out
  of Git. Review the exact diff, links and privacy. Obtain regression and
  independent patch review, then check integrated behavior. Record results,
  limitations and remaining work below. [Archive the plan](../../.agents/PLANS.md)
  and adjust links only after acceptance. Keep blocked work open.

## Execution record

Pending. No implementation, test results or screenshots are claimed yet.
