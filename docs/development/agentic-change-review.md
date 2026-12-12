# Independent change review

The coordinator decides how much help the task needs. Follow the highest
applicable risk, regardless of file count. Supporting agents stay within
their assignments and leave delegation and acceptance to the coordinator.

## Choose the task

- **Questions and audits.** Answer directly. Use [audit-logic](../../.agents/skills/audit-logic/SKILL.md)
  for bug searches or [safe-refactor](../../.agents/skills/safe-refactor/SKILL.md)
  for maintainability. Ask `change_reviewer` for a second opinion when useful.
  An audit alone ends with static findings, coverage and gaps.
- **Validation only.** Preserve the supplied candidate. Run only authorized
  checks, respect static-only requests and state what the evidence proves.
- **Small isolated edits.** The coordinator can handle editorial work,
  routine tooling and local refactors directly. Verify the affected behavior,
  links or accuracy. Small changes still follow any applicable risk rules.
- **Implementation.** Use [implement-feature](../../.agents/skills/implement-feature/SKILL.md),
  [investigate-bug](../../.agents/skills/investigate-bug/SKILL.md) or
  [safe-refactor](../../.agents/skills/safe-refactor/SKILL.md) as applicable.
  Prefer `code_worker` for application logic, shared contracts and tooling,
  and `presentation_worker` for frontend development, visual design and
  graphical content across the project.
  Run routine checks for the authorized scope unless the user limits them.
  Respect separate host and release permissions.
- **Workflow rules.** The coordinator owns documentation, skills and agent
  instructions. For changes to permissions, review requirements or acceptance
  criteria, check realistic scenarios and obtain independent patch review.

When delegating a mixed task, divide work by responsibility. For a playback
control, `presentation_worker` handles layout, focus and interaction while
`code_worker` handles playback state and cancellation. Agree on interfaces
and hand off stable changes between writers. The coordinator checks the
combined behavior.

## Regression review

For behavioral fixes, state transitions, concurrency, persistence or component
interactions, use the same `regression_controller` before editing and on the
stable patch. Keep a recoverable base including relevant local changes.
Compare the trigger, owner, adjacent working behavior and next action.
Repeat the comparison after corrections. Static inspection cannot establish
runtime behavior.

## Independent review

Use independent patch review for risky or substantial changes, including
fixes, features and refactors. This covers concurrency hazards and changes
to public contracts, supported commands, privacy, security or required coverage.

Require plan, patch and integrated review for critical risks such as data
loss or disclosure. For work spanning components or delivery stages, assess
the risk at their boundaries. A routine change can use the same review as
an isolated change of comparable risk. The [regression review](#regression-review)
still applies independently.

1. When plan review applies, have a fresh `change_reviewer` check the
   [plan](../../.agents/PLANS.md), interfaces and acceptance cases before edits.
2. For patch review, give a fresh `change_reviewer` the requirements, exact
   changes including new files, relevant unchanged inputs and original
   [check results](testing.md). Verify the candidate before and after review.
   Assess correctness, maintainability and the cost of unnecessary complexity.
   Separate pre-existing problems from regressions.
3. For integrated review, a fresh `final_reviewer` checks the approved
   candidate against the original goal across affected journeys through the
   next action. Verify that the evidence supports each claimed outcome.
   Integrated review cannot replace patch review, required host checks or
   user authorization.

Keep independent reviewers separate from authors. Return `APPROVE` for a
verified scope with no actionable findings, `REQUEST_CHANGES` for concrete
defects or `BLOCKED` for missing proof or drift. Repeat affected checks and
reviews after corrections. Diagnose repeated failures before retrying.

## Acceptance record

Keep [one record](evidence-retention.md) in the task. Identify the base,
scope, results, limits and applicable verdicts. Verify delegated results
and run missing checks. Resolve required integration and cleanup before
final acceptance. Reassess changed inputs and preserve prior evidence with
its original scope. [Git authorization](git-workflow.md) is separate.
