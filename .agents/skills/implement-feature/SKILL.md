---
name: implement-feature
description: Implement a complete VoxLeaf feature across the affected desktop, EPUB, shared-contract, TTS, test, and documentation areas. Use for user-visible features or coordinated behavior changes. Do not use for isolated typo fixes or documentation-only edits.
---

# Implement a VoxLeaf feature

## Required context

1. Read `AGENTS.md`.
2. Read `docs/product/mvp.md`.
3. Read the relevant architecture documents and ADRs.
4. Inspect an existing similar implementation and its tests.
5. The coordinator creates an ExecPlan when the change meets `.agents/PLANS.md`
   criteria and obtains the required readiness decision before implementation.
6. Read [independent change review](../../../docs/development/agentic-change-review.md)
   for review inputs, verdicts, and exact-patch acceptance.

## Procedure

1. State the user-visible behavior and acceptance criteria.
2. Identify affected boundaries and privacy implications. Consult the relevant
   [findings registry](../../../docs/development/findings/README.md) for existing
   invariants, policies and regressions to preserve. This is a scoped lookup, not
   an obligation to audit or import the whole history for every feature.
3. Agree typed contracts and preservation cases. The coordinator assigns the
   [writer and applicable regression passes](../../../docs/development/agentic-change-review.md#assignment-and-implementation)
   before code, fixture or test edits.
4. Implement the smallest vertical path. For mixed work, hand over stable
   interfaces to the presentation writer and verify the integrated journey.
5. Add cancellation and stale-session handling where long-running work is involved.
6. Add relevant unit, integration, end-to-end, and performance coverage. For a
   discovered regression, follow the findings workflow's identity reconciliation
   and discriminating outcome/adjacent-control rules; keep its registry entry
   current during authorized implementation.
7. Update product, architecture, setup, or testing documentation.
8. Run applicable host checks, including [target observations](../../../docs/development/testing.md#presentation-and-audiovisual-evidence)
   for visible and interactive changes.
9. Review the final diff for unrelated changes.
10. Return the stable patch and evidence to the coordinator. The coordinator
    obtains any required post-edit comparison and follows the
    [independent review sequence](../../../docs/development/agentic-change-review.md#independent-review-sequence)
    for milestone approval, corrections and applicable integrated approval.
    Required approvals must cover the current candidate.

## Constraints

- Do not persist generated audio by default.
- Do not log book text.
- Do not create unbounded queues.
- Do not allow inactive sessions to enqueue playable audio.
- Do not duplicate protocol contracts.
- Do not add model-specific behavior to general application interfaces without justification.
- Do not add dependencies without documenting their purpose.

## Completion report

Report:

- Behavior implemented.
- Files changed.
- Tests or benchmarks added.
- Commands executed and results.
- Privacy and performance implications.
- Applicable independent review IDs, verdicts and dispositions, or exemption reason.
- Remaining risks and assumptions.
