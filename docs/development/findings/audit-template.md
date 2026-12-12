# Logic-audit record template

Apply the [recording rules](README.md#respect-audit-scope-and-keep-updates-small)
before writing. Use the applicable fields once in the answer or requested report.

- **Scope.** Give branch, HEAD, any other target snapshot, relevant dirty input
  identities and restrictions. Recheck drift before reporting.
- **Coverage.** Name inspected journeys and paths, partial or missing coverage,
  relevant history and gaps. A file list alone cannot establish coverage.
- **Findings.** Give the VF ID or provisional label, ordered trigger, violated
  invariant, reachable owner, consequence, severity, confidence and next step.
  Link [registry entries](registry.md) for details. Distinguish recurrences,
  variants, withdrawals and prior intentional decisions with their reasons.
- **Evidence.** Distinguish source inspection, reproduction, fault injection
  and models. State actual commands and results or that no tests ran. Include
  limitations, unresolved questions and any unsaved changes.

For authorized corrections use the [existing task or plan](../../../.agents/PLANS.md)
for the discriminating test, adjacent cases, next action, results and review.
