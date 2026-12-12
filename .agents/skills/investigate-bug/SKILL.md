---
name: investigate-bug
description: Diagnose a VoxLeaf defect and implement a focused correction when authorized. Use for crashes, stale state, incorrect behavior or performance regressions. Use audit-logic for static bug searches.
---

# Investigate a VoxLeaf defect

Identify the trigger, affected version, owner, expected behavior and nearest
working control. Reproduce with synthetic input when authorized. Inspect
related issues and tests. Trace state identity and event order through the
next action. For narration, distinguish generation, buffering, playback and
visible progress. Keep book contents out of diagnostics.

For an authorized fix, follow the [regression and review workflow](../../../docs/development/agentic-change-review.md#regression-review)
before editing and on the stable change. Verify the trigger, adjacent success
and recovery with [focused checks](../../../docs/development/testing.md#regression-and-preservation-cases).
Report unresolved uncertainty. Investigation alone grants no permission to
edit or mutate Git.
