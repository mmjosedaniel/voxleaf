---
name: audit-logic
description: Review VoxLeaf source for logic errors and bugs, reconcile previous findings and report inspected coverage without implementing fixes. Use for repository or scoped static audits and repeated bug searches, including requests without tests. Use investigate-bug when implementation is requested; security-specific scans retain their own workflows.
---

# Audit VoxLeaf logic

Read `AGENTS.md` and the
[cumulative findings workflow](../../../docs/development/findings/README.md).
Use its registry, partial-import manifest and audit template progressively; load
the records and original sources relevant to the paths being examined.

- Identify full HEAD, branch and relevant dirty/untracked inputs. Plan the
  requested responsibility/journey coverage, including cross-owner event order.
  Recheck relevant drift before reporting; a path inventory is not full review.
- For broad audits with independently inspectable journeys, delegate read-only
  exploration to helpers as useful within the project's four supporting slots.
  Give each helper a distinct scope and ask for source evidence and gaps. The
  coordinator traces transitions across scopes, reconciles duplicate findings
  and is the sole writer of authorized audit records.
- Inspect code, callers, requirements and existing tests. Auditing alone
  authorizes no test execution, product edits, plans or Git mutations.
- For each candidate, identify trigger, invariant, actual owner and consequence.
  Reconcile earlier IDs by this identity, not by title. Verify old fixes and
  intentional policies against the inspected checkout; do not suppress a current
  counterexample. Link a different caller/validator/trigger as a variant.
- Distinguish source-supported sequences, natural reproductions, fault injection,
  modeled orderings, unsupported behavior and harness failures. Preserve confidence
  and frequency limits; a mock behavior alone does not establish a product bug.
- Record the bounded neighboring cases worth examining and an evidenced reason
  a repeated case escaped earlier work, or unknown. Do not implement fixes during
  discovery or turn the registry into an automatic broad refactor mandate.
- Finish a bounded pass with the template's coverage/gaps, scoped findings,
  withdrawals/intentional decisions, evidence limits and proposed next checks.
  Follow the [recording rules](../../../docs/development/findings/README.md#respect-audit-scope-and-keep-updates-small).
  Report coverage in the answer and save only new or materially changed cases,
  even without tests. Write a separate report only on explicit request.
  Read-only requests receive proposed updates in the answer only.

Keep source references content-safe under the existing evidence policy. Report
unique case IDs and classifications rather than treating the number of chat
bullets as a remaining-defect estimate. An implementation request transitions to
the existing bug skill, applicable ExecPlan and independent-review requirements.
