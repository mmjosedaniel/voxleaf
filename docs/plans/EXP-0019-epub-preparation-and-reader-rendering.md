# ExecPlan EXP-0019 — Simplify EPUB preparation and semantic rendering

**Planned.** The audit used `ffd7504`. Recheck the current shared API
and rebuild affected package inputs if [EXP-0018](completed/EXP-0018-shared-contracts-and-epub-paths.md)
changed them. Record the actual execution base.

## Outcome and scope

Remove duplicate decisions about segment policy, block grouping and text
context. Preserve [bounded preparation](../architecture/decisions/ADR-0012-bounded-narration-preparation.md),
[semantic rendering](../architecture/decisions/ADR-0008-visual-reader-architecture.md)
and [narration terminology](../product/glossary.md#narration-terminology).
EPUB preparation stays independent of the DOM and audio playback.

Follow [AGENTS.md](../../AGENTS.md), [safe refactoring](../development/agentic-refactoring.md)
and [change review](../development/agentic-change-review.md). Capture the
original behavior with the same `regression_controller` used for the final
comparison. Evaluate each change independently. Exclude normalization
changes, new profile identities, altered limits, layout redesign and
[frozen records](../architecture/decisions/ADR-0080-standalone-source-provenance.md).

## 1. Clarify segment policy ownership

Trace [profile types](../../packages/epub/src/document/narration-model.ts),
[preparation](../../packages/epub/src/narration/narration-preparation.ts)
and [Piper policy](../../packages/epub/src/narration/narration-piper-policy.ts).
Reuse `NarrationPreparationProfileId` where the sets match. Retain runtime
validation of untrusted requests and legal language combinations. Put the
cross-profile choice and common type with existing neutral owners if this
removes the Piper and Chatterbox dependency cycle without new indirection.

Preserve the exact policy objects. The [packer](../../packages/epub/src/narration/narration-segment-packer.ts)
compares references. Keep default and bilingual selection, both Piper
variants, expansion weights and Chatterbox limits. Compare segment text,
ranges, reasons and continuation in memory with synthetic fixtures.

## 2. Separate reference implementations from production

Trace `projectNarrationSource` in the [projector](../../packages/epub/src/narration/narration-source-projector.ts)
and `mapNarrationSourceTokens` in [token mapping](../../packages/epub/src/narration/narration-source.ts).
Check source and type imports, exports, emitted declarations, tooling and
archived consumers. Preserve token ranges and offset helpers used by the
[windowed implementation](../../packages/epub/src/narration/narration-source-window.ts).

Move only proven test-only implementations into [test support](../../packages/epub/test-support/)
if the move reduces production complexity. Keep independent expectations
and the types needed by production code and emitted declarations.
Production modules must never import test support.
Retain the current layout if isolation would duplicate live algorithms.

## 3. Share rendering decisions

In [render planning](../../apps/desktop/src/reader/semantic-document-render-plan.ts),
share the index and flush logic for blocks and list items if this keeps
the two result shapes clear. Preserve order, immutable groups, the 250-block
target and intact oversized items. Compare text-context inheritance in
[SemanticDocument](../../apps/desktop/src/reader/SemanticDocument.tsx) and
[capacity accounting](../../apps/desktop/src/reader/large-chapter-rendering.ts).
Share only matching language, direction and automatic scope rules. Keep
actual direction resolution in the renderer. Preserve DOM node budgets,
list structure, semantic positions, highlighting and passive scrolling.

## Essential checks and completion

Use [focused checks](../development/testing.md#focused-test-commands)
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
Keep required gaps open and [archive after acceptance](../../.agents/PLANS.md).

## Execution record

- [ ] Record input revision, preservation cases and review.
- [ ] Resolve policy selection and test-only projection candidates.
- [ ] Compare grouping, directional context and rendered results.
- [ ] Record moves, retained responsibilities, checks, verdicts and limits.
