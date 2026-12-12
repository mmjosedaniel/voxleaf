---
name: audit-logic
description: Inspect VoxLeaf logic for bugs and reconcile earlier findings in a read-only audit. Use for scoped or repeated static bug searches. Use investigate-bug for fixes and safe-refactor for maintainability.
---

# Audit VoxLeaf logic

Identify the requested scope, revision and local changes. Inspect the relevant
requirements, callers, error paths, tests and available history through the
next user action. Follow the [review workflow](../../../docs/development/agentic-change-review.md)
if an independent assessment would help.

Prioritize findings by severity. Give the trigger, location, violated
invariant, consequence and evidence. Link related issues when available.
Distinguish possible failures from observed ones. Report coverage and gaps
even when there are no findings.

An audit alone authorizes no tests, edits or Git mutations. Respond in the
task unless a separate report was requested.
