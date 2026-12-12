---
name: safe-refactor
description: Audit maintainability, simplify code without changing behavior or validate an existing refactor. Use for readability, duplication, ownership and scoped cleanup across VoxLeaf. Use audit-logic for bug searches.
---

# Safe refactor

Distinguish an audit, an authorized change and validation of an existing patch.
Follow the [shared workflow](../../../docs/development/agentic-change-review.md)
for delegation and independent review.

Inspect the scoped files, including relevant new files and local edits.
Trace callers, side effects, tests and prior findings. Identify concrete
maintenance problems such as duplicated decisions or hidden state changes.
Skip style preferences and speculative abstractions. An audit ends with
findings, coverage and gaps, without tests, edits or Git mutations.

For implementation, establish the [baseline and checks](../../../docs/development/agentic-refactoring.md)
before editing. Preserve observable behavior, errors and the next action.
Use existing coverage where sufficient. If the change requires a new
contract or behavior, resolve scope before proceeding.

For validation alone, preserve the supplied candidate and respect static-only
requests. If the original baseline cannot be verified or recovered, report
preservation as `BLOCKED`. Candidate results establish only current behavior.
