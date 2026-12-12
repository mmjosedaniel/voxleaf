# Cumulative logic audits and findings registry

Use this workflow for logic/bug audits and for corrections that have a finding
history. The [registry](registry.md) is a maintained index of triggers, decisions
and evidence; the [import manifest](history-import.md) states its historical
coverage, and the [audit index](audits/README.md) preserves coverage and decisions
from later audits. A recorded resolution is a starting point for inspection, never a
reason to suppress a current counterexample. The registry is not a bug-free
certificate, a replacement for an ExecPlan, or permission to change the product.

Use the [audit template](audit-template.md) for the answer and the
[record template](#record-template) for durable findings. A narrow fix can
link its existing task record.

## Start from an identified checkout

Record the full HEAD, branch, worktree/index changes and the paths in scope.
Identify any uncommitted inputs relevant to the conclusion by content identity
or a retained patch, including new files. HEAD alone cannot identify a dirty
checkout. Check again before reporting; investigate relevant drift rather than
silently combining observations from different versions. Use read-only Git
inspection (for example `git --no-optional-locks status`) where appropriate.
When raw evidence writing is separately authorized, keep inventories in the ignored location
required by [evidence retention](../evidence-retention.md). In-memory observations
and the answer are sufficient for a read-only audit; do not create scratch files
merely to satisfy this workflow.

Search the registry by symptom, owner, trigger and prior case aliases, then read
the relevant indexed audit and original plan/review/test needed to assess the
match. Consult prior coverage to identify unexamined journeys and avoid repeating
the same pass without a reason. Broaden to unimported
plans when the import manifest does not cover the relevant history. A missing
entry means unindexed history, not a proven new defect. Recovery, navigation,
normalization, resource ownership and release tools can share symptoms while
having different contracts and callers.

Bound this history lookup to the relevant owner, trigger and aliases. Record
unexamined history and tentative novelty when that search is incomplete; auditing
a case never requires importing or rereading every completed plan.

For broad audits, list responsibilities and cross-component journeys to inspect.
Mark each as inspected, partial, or not inspected, with concrete paths/sequences
and limits. File listing and a new chat do not establish whole-repository coverage.
Finish a bounded pass with this coverage record and remaining work; do not force
a finding quota or prolong a pass until it produces a defect.

## Reconcile each candidate

Identify the supported input, ordered events, violated contract, owning function,
publicly reachable caller and observable consequence. Separate supported product
paths from maintainer tools, frozen evaluation versions, unsupported inputs and
test-harness behavior. Assign severity by consequence and reachability, separately
from confidence. If probability or natural incidence is unknown, say so.

| Relationship | Action |
| --- | --- |
| Same trigger, invariant and owner | Check the fix against this route. Reuse the VF ID and record a material change once. |
| Same case persists after a claimed fix | Reopen the same ID with evidence; distinguish a missing/unmerged fix, failed closure and regression. Git introduction evidence is needed to call it a regression. |
| Related symptom, different trigger/owner/contract | Create a linked variant; state the distinguishing condition. Do not mark another validator or caller fixed by association. |
| Prior intentional/unsupported decision | Verify the policy and caller still apply. Retain the decision if they do; record a changed policy or a separate violating trigger explicitly. |
| Prior deferred decision | Preserve the open reason until an authorized decision or supported correction resolves it. A later resolution stays on the same identity. |
| Unconfirmed suspicion | Preserve evidence and the missing proof. A mock-only ordering is not a demonstrated product defect. |
| No matching imported case | Search relevant original sources, then create a candidate with its evidence limits. |

An ID is never recycled or renumbered. Allocate the next unused `VF-NNNN` only
during an authorized registry write, after checking other pending registry work.
For read-only proposals use existing IDs or temporary descriptive candidate labels.
Keep duplicate aliases on the surviving
entry; if an existing ID becomes a duplicate, retain it as `superseded` with the
canonical link so old references still resolve. An alias that was misclassified
must explain the mismatch, not silently equate two different routes.

## Keep historical decisions and current evidence separate

Each record has a historical disposition and a latest assessment tied to explicit
inputs. Dispositions are `candidate`, `confirmed`, `fixed`, `intentional`,
`not-confirmed`, `deferred`, or `superseded`. Retain dated transitions and their
sources when reopening or resolving a case; do not overwrite the old acceptance
claim or modify a completed plan/immutable review.

| Latest-check status | Meaning for the identified snapshot only |
| --- | --- |
| `not-revalidated` | Imported or awaiting a new assessment; historical evidence is attributed, not rerun. |
| `inspected-inconclusive` | Source was examined but reachability, policy or another necessary fact remains unresolved. State the missing proof. |
| `inspected-present` | A reachable failing sequence is supported by source inspection; no new runtime reproduction is claimed. |
| `inspected-absent` | The examined sequence is prevented or outside the current contract by source/policy evidence; not runtime validation. |
| `reproduced` | A recorded execution demonstrates the consequence. Identify ordinary interaction, controlled fault injection or modeled ordering and their limits. |
| `validated` | Discriminating current checks and required review support the scoped correction. Identify executed versus legitimately reused evidence and exact inputs. |

These assessments do not automatically carry forward to later commits. A final
source comparison can establish that a fix landed, but cannot turn historical
tests into a fresh behavioral PASS. For untouched evidence, follow the existing
review policy's full relevant-input equivalence requirements; matching one file
or merely refreshing a hash cannot renew acceptance.

State the proposition being assessed: intentional behavior can be present while
the alleged defect is absent. Record both the assessment date and target snapshot.
A retrospective check of an older commit remains historical and must not replace
the last assessment of the current checkout; preserve both observations with
their target identities. An old reproduced failure alone does not reopen a case
on a later, corrected checkout.

## Correct the causal family with a bounded change

Before editing, state the invariant and why this sequence escaped earlier work
when evidence establishes that reason. Otherwise record `unknown`; do not invent
causal certainty from chronology. Identify the minimum relevant neighboring
cases, callers and observable effects to preserve. Keep the production change
small even when the analysis crosses several owners.

Useful responsibility-specific examples, not a mandatory Cartesian product:

- Placement: exact/approximate/unavailable result; Stop or replacement while
  pending; the next explicit Play; independent visual, heard and saved positions.
- Async settings/resources: completion, cancellation, rejection, retry and later
  user action; retain ownership through cleanup and prevent stale publication.
- Narration: prefix/interior/suffix, supported token versus compound, Unicode
  separators, bounded continuation and unchanged source ranges.
- Receipts: the exact validator and consumer, semantic object order versus
  ordered arrays, primitive types, artifact identity and failure before overwrite.

Select existing fixtures and checks by these responsibilities. Where applicable,
use the same regression test against the pre-fix and corrected implementation:
RED must fail for the intended reason and GREEN must exercise the same trigger.
If historical inputs or host constraints prevent that comparison, record the
missing proof and an independently reviewed alternative; do not fabricate RED.

Check the outcome the user observes. A highlighted element does not prove its
reading position; directly injecting a manual-intent flag does not prove that a
real wheel/keyboard gesture reaches it. Continue a lifecycle regression through
the next relevant action, retry or reopen. Keep negative controls for preserved
rules, and distinguish a real browser path from a model or injected fault.

For behavioral corrections, the existing
[independent review](../agentic-change-review.md) verifies the original finding,
actual owner, discriminating test and final patch as one chain. A neighboring
test, renamed test label or large passing test count cannot close a different
trigger. New review findings receive registry IDs when they are distinct product
or tooling cases; evidence-only review adjustments stay linked to the original
case and are not counted as additional product defects.

## Respect audit scope and keep updates small

Report the scope, snapshot, inspected journeys, evidence level, gaps and next
checks in the answer. An audit grants no permission to run tests, edit the
product, create a plan or mutate Git. Apply these rules in order.

- **Read-only or no changes.** Return proposed updates in the answer only.
- **No new finding or material change.** Leave the registry untouched.
  A repeated inspection, new date or new HEAD alone needs only the answer
  unless the user expressly requests a saved report.
- **New supported finding, recurrence or changed disposition.** Update just
  the affected registry entries, even without tests. Include the trigger,
  owner, evidence and limitations. Preserve dated transitions and stable IDs.
  A newly supported withdrawal or resolution counts even with zero open bugs.
  Keep inconclusive observations in the answer unless they change a case.
- **Explicit request for a saved audit.** When writing is allowed, save one
  concise report under `audits/YYYY-MM-DD-short-topic.md` with a unique name.
  Link it from the [audit index](audits/README.md) with scope and snapshot.
  Refer to the registry for individual cases. Preserve completed reports.

Use one writer. If persistence fails, identify the unsaved changes. Keep public
records free of personal paths, account data, conversation excerpts, book text
and audio. Imported history establishes attribution only.

## Measure comparable outcomes

When comparing passes, distinguish candidates, static findings, reproduced
cases, recurrences and variants. Count unique IDs within the same scope and
snapshot. These classes overlap. Require evidence of introduction to call a
defect a regression. Report changed coverage and unresolved cases. An empty
audit establishes only what was inspected.

## Record template

Use a `## VF-NNNN` heading so links remain stable. The registry's compact imported
format is equivalent; future changes must retain the same information.

```text
Summary / family:
Aliases and related VF IDs (same trigger, variant, regression, policy successor):
Trigger: supported input, preconditions and ordered events.
Expected invariant / actual consequence:
Owner: exact function/validator and relevant caller; repository links.
Historical disposition and history:
  date, source/base, decision/fix commit (or unknown), plan/review links.
Why it escaped / causal origin: evidence-backed reason or unknown.
Regression proof: test file + test name, expected distinguishing assertion,
  neighboring controls, review/receipt, evidence level and limitations.
Latest assessment:
  assessment date, target snapshot (and working HEAD if different), branch +
  relevant dirty-input identities, proposition, status,
  inspected/executed/reused evidence and limitations.
Next action / unresolved scope:
```
