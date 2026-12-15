# ExecPlan EXP-0019 — Simplify EPUB preparation and semantic rendering

**Completed on 2026-12-14 against `aaa1de50`.** [PR #39](https://github.com/mmjosedaniel/voxleaf/pull/39)
merged into `main` as [`f24f6de`](https://github.com/mmjosedaniel/voxleaf/commit/f24f6deef6333719dce0df465e491f2e79934f45).
The audit used `ffd7504`. Rechecked the shared API and rebuilt affected inputs
after [EXP-0018](EXP-0018-shared-contracts-and-epub-paths.md).

## Outcome and scope

Remove duplicate decisions about segment policy, block grouping and text
context. Preserve [bounded preparation](../../architecture/decisions/ADR-0012-bounded-narration-preparation.md),
[semantic rendering](../../architecture/decisions/ADR-0008-visual-reader-architecture.md)
and [narration terminology](../../product/glossary.md#narration-terminology).
EPUB preparation stays independent of the DOM and audio playback.

Follow [AGENTS.md](../../../AGENTS.md), [safe refactoring](../../development/agentic-refactoring.md)
and [change review](../../development/agentic-change-review.md). Capture the
original behavior with the same `regression_controller` used for the final
comparison. Evaluate each change independently. Exclude normalization
changes, new profile identities, altered limits, layout redesign and
[frozen records](../../architecture/decisions/ADR-0080-standalone-source-provenance.md).

## 1. Clarify segment policy ownership

Trace [profile types](../../../packages/epub/src/document/narration-model.ts),
[preparation](../../../packages/epub/src/narration/narration-preparation.ts)
and [Piper policy](../../../packages/epub/src/narration/narration-piper-policy.ts).
Reuse `NarrationPreparationProfileId` where the sets match. Retain runtime
validation of untrusted requests and legal language combinations. Put the
cross-profile choice and common type with existing neutral owners if this
removes the Piper and Chatterbox dependency cycle without new indirection.

Preserve the exact policy objects. The [packer](../../../packages/epub/src/narration/narration-segment-packer.ts)
compares references. Keep default and bilingual selection, both Piper
variants, expansion weights and Chatterbox limits. Compare segment text,
ranges, reasons and continuation in memory with synthetic fixtures.

## 2. Separate reference implementations from production

Trace `projectNarrationSource` in the [projector](../../../packages/epub/src/narration/narration-source-projector.ts)
and `mapNarrationSourceTokens` in [token mapping](../../../packages/epub/src/narration/narration-source.ts).
Check source and type imports, exports, emitted declarations, tooling and
archived consumers. Preserve token ranges and offset helpers used by the
[windowed implementation](../../../packages/epub/src/narration/narration-source-window.ts).

Move only proven test-only implementations into [test support](../../../packages/epub/test-support/)
if the move reduces production complexity. Keep independent expectations
and the types needed by production code and emitted declarations.
Production modules must never import test support.
Retain the current layout if isolation would duplicate live algorithms.

## 3. Share rendering decisions

In [render planning](../../../apps/desktop/src/reader/semantic-document-render-plan.ts),
share the index and flush logic for blocks and list items if this keeps
the two result shapes clear. Preserve order, immutable groups, the 250-block
target and intact oversized items. Compare text-context inheritance in
[SemanticDocument](../../../apps/desktop/src/reader/SemanticDocument.tsx) and
[capacity accounting](../../../apps/desktop/src/reader/large-chapter-rendering.ts).
Share only matching language, direction and automatic scope rules. Keep
actual direction resolution in the renderer. Preserve DOM node budgets,
list structure, semantic positions, highlighting and passive scrolling.

## Essential checks and completion

Use [focused checks](../../development/testing.md#focused-test-commands)
before and after each affected behavior. Select existing packer or window
cases for a distinguishing profile boundary and a resumed request. Include
cancellation or input rejection if its path changes. For rendering, select
a nested list crossing a group boundary and inherited or overridden
`dir="auto"` from `SemanticDocument.test.tsx` or `large-chapter-rendering.test.ts`.
Check actual rendered output when DOM behavior is involved. Use a targeted
browser or WebView2 journey only where the changed behavior needs it.
No speech model or installer is required for the proposed changes.

Review the stable patch independently and verify the integrated result
across touched owners. Revert only the affected task-owned edits on drift.
Keep required gaps open and [archive after acceptance](../../../.agents/PLANS.md).

## Execution record

- [x] Started on `codex/exp-0019-epub-preparation-and-reader-rendering`
      at `aaa1de50ffa134852d871e3b20ab5e87f0e55c30`, matching main and
      origin/main with a clean worktree and index. The tree matches the
      accepted EXP-0018 commit. Rebuilt both packages and resolved their
      compiled roots including `sameBookIdentity`. Independent plan review
      approved. The regression controller traced preparation, grouping and
      context inheritance before edits.
- [x] Baseline on Windows with Node 24.18.0, pnpm 11.15.1 and Vitest
      5.0.5. Five focused EPUB cases, four desktop cases and one Chromium
      reopen journey passed. A separate in-memory plan checked frozen
      groups and order for list items containing 1, 251 and 1 blocks.
      A synthetic public preparation run retained results only in memory
      for five profiles including continuation through completion.
      Leave `narration-policy.ts` intact. Its bytes are pinned by historical
      corpus and profile records.
- [x] Step 1 source diff `65173368872c`. Preparation selects the original
      frozen constants using the existing profile union. The two Piper
      identities and Chatterbox remain distinct even where limits coincide.
      The segment type belongs to the internal narration model. The mixed
      type and runtime dependency between the two policy modules is gone.
      Request shape and the bilingual profile check are reused. Runtime
      validation and cancellation are unchanged.
- [x] Step 2 cumulative EPUB diff `3ad4c54b351e` plus the new
      [reference implementation](../../../packages/epub/test-support/narration-source-reference.ts)
      (`1a4d2a80f431`). Only six test files used the full projection and
      mapping. Their imports changed, with all assertions retained. The
      archived normalizer fixture only references types. Production keeps
      structural and text contexts, boundaries, offset validation, spans
      and ranges. The reference counts code points by emitted tokens and
      reuses the existing validated single-token constructor. No test
      support import or full projector remains in production JS or types.
- [x] Rebuilt EPUB and checked the 65 public exports, declaration origins
      and entry declaration against the baseline. No change. The policy
      switch, weights, packer, request validation and range constructor
      matched the original source. Compared complete segment objects in
      memory through the compiled API, one segment per request. Default,
      bilingual, Chatterbox, Piper v1 and v2 gave identical text, ranges,
      reasons, per-segment measurements, starts and continuation through
      completion over
      2, 2, 3, 3 and 9 batches respectively. The same five cases passed
      after the changes (Piper expansion, resumed window, projection order,
      Unicode spans and fixed errors). EPUB type checks, targeted ESLint
      and Prettier passed. No test was removed.
- [x] Step 3 desktop diff `ff4d9c22717f`. One grouping loop uses the
      existing first and last indices and summed spans. It freezes both
      result shapes and retains the empty item index and 250-block target.
      Capacity and rendering share language, direction and Auto scope
      inheritance and override checks. The renderer owns the resolution
      map. It still applies list item context to children where the counter
      uses list context. This pre-existing traversal difference needs
      separate evidence before changing any admission decision.
- [x] All four desktop cases passed again. Mounted output preserved
      the nested list at 248, 498 and 500 paragraphs, inherited and
      explicit Auto and language overrides. The Auto scope change counted
      an extra span in the capacity check. Capacity accepted 80,000
      projected nodes and rejected 80,001. The in-memory grouping check
      again preserved all 255 preorder indices, frozen groups and the
      intact 251-block item with child groups of 250 and 1. Chromium
      preserved computed directions, nested emphasis and the saved
      locator on reopening the same bytes. Desktop types, targeted
      ESLint, Prettier and whitespace checks passed.
- [x] The same regression controller found no regression. Independent
      plan, patch and integrated reviews returned APPROVE. Verified the
      tracked diff (`46a5b746f70d`), tracked source (`2c389c261966`) and
      new reference file (`1a4d2a80f431`) before and after review. No
      corrective code changes were required. The coordinator accepted
      the three steps and archived the plan with adjusted links.

### Verification scope

Used `pnpm.cmd build:packages` on the baseline and
`pnpm.cmd --filter @voxleaf/epub build` after the EPUB changes. Both
affected packages passed their filtered `typecheck` scripts. Ran
`pnpm.cmd --filter <package> exec vitest run <files> -t <cases>` on both
versions, limited to the cases above in the EPUB segment packer, source
window, source projector and source tests and the desktop SemanticDocument
and large-chapter-rendering tests. Ran the desktop Playwright test in
`reader-reflow-restoration.smoke.spec.ts` filtered to `FSF-VF-0075 nested
explicit Auto resolves locally after same-byte reopen` with tracing off.
The baseline passed before an isolated Vite preview needed manual shutdown.
The final run exited normally. Vite reported its existing chunk size warning.
Cancellation, request rejection, highlighting and passive scrolling paths
were inspected for changes. No additional runtime coverage is claimed for
them. The synthetic segment comparison excluded aggregate batch
measurements. No full suite, native host, model or installer run.
