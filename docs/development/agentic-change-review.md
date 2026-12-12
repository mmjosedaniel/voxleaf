# Independent feature and bug review

This workflow adds a non-editing correctness review to `implement-feature` and
`investigate-bug`. It is contributor tooling, not part of VoxLeaf's runtime.

## When review is required

Delegate to `change_reviewer` before declaring a feature or bug fix complete
when it changes runtime behavior, public contracts, or interactions between
components/processes. This includes a one-file behavioral fix. Test changes
that alter acceptance criteria or remove behavioral coverage also require review.
A read-only investigation with no patch needs no change review.

Trivial documentation, spelling, or formatting-only changes with no behavioral
or contract effect are exempt. Record the exemption briefly in the final report.
Changes to documented commands, support claims, privacy rules, or acceptance
criteria require substantive review and the affected checks. Identify consumers
of Markdown and XML inputs used by builds, fixtures, or benchmarks, and follow
their scope restrictions and acceptance gates. If the plan protects such an
input, obtain an authorized scope change before editing it.

The [ExecPlan rules](../../.agents/PLANS.md) exempt small isolated documentation
changes and obvious one-file fixes from planning. A one-file behavioral fix
still requires change review. A related bounded no-change audit may record its
scope, findings, and limitations in an existing authorized task record when a
separate plan is unnecessary. Broad or repeated logic audits follow the
[findings workflow](findings/README.md), including coverage for zero findings
and the limits of the requested write scope.

Behavior-preserving refactor campaigns continue to use their independent
`refactor_validator`; do not add this reviewer to every refactor unit.

## Roles and permissions

The coordinator owns scope, interfaces, acceptance, the task record and any
authorized Git handoff. Follow the [role map](../README.md#contributor-workflow).
Keep one writer in the worktree. Parallel inspection is safe only while its
inputs and evidence stay stable. Isolate writable check outputs and profiles.
Pause edits and Git mutations during review.

Use named roles. Check availability before dependent work. Reload a stale
definition in a fresh project session. If a required role still cannot run,
record the gap and leave its gate BLOCKED. Continue independent work within
scope. Never replace an independent review with self-approval.

Reviewers and the controller may inspect files, diffs, identities and supplied
evidence. They do not edit, run tests or builds, delegate or mutate Git. The
parent supplies sandbox and approval settings. Use a read-only parent for
filesystem enforcement. The implementer or assigned test executor runs checks
in normal local PowerShell outside the managed sandbox.

## Plan readiness

For a new or materially changed feature or fix ExecPlan, assign a fresh
`change_reviewer` in `plan-readiness` mode before dependent implementation.
Supply the authorized goal, scoped plan and relevant requirements. Check
assumptions, affected callers, interfaces, negative and preservation cases,
test feasibility and any integrated journeys. Return READY, REVISE with
specific gaps, or BLOCKED with the missing prerequisite. Record the decision
in the plan. Resolve gaps before starting. Readiness gives neither execution
permission nor patch approval.

## Assignment and implementation

Give the writer the milestone, scope and exclusions, agreed interfaces,
trigger, observed and expected behavior, preservation cases, next action,
evidence to reuse or invalidate, host checks and remaining correction budget.
Include the pre-edit comparison when required.

- Assign `code_worker` for features and fixes in EPUB, contracts, native
  processes, TTS and application state. Prefer splitting complex work at
  testable interfaces. For a difficult cross-process change the coordinator
  may explicitly assign Astra High with the same [worker instructions](../../.codex/agents/code-worker.toml)
  in a fresh context where supported. Record that choice and its reason.
  A named role's fixed effort takes precedence over a spawn override.
  Keep the named default if explicit assignment is unavailable.
- Assign `presentation_worker` for interaction, layout and accessibility.
  In mixed work, agree the interface first. The logic writer establishes
  state and contract checks. Hand the stable result to the UI writer to
  exercise the integrated flow. Recheck affected cases after integration.
- The coordinator can handle small documentation and configuration tasks
  directly. Use the applicable substantive review and structural checks.
  Reserve `clean_code_worker` for approved refactor orders.

Return changed paths, intent, commands and actual results, relevant target
observations, remaining gaps and any contract conflict. Keep plan updates and
acceptance with the coordinator.

## Regression review

For behavioral fixes and changes to state transitions, concurrency, persistence
or interactions between owners, assign the same `regression_controller` before
the first source, fixture or test edit and again on the stable patch. One
coherent change gets one pair of passes. Isolated presentation adjustments,
mechanical edits, documentation and configuration without those risks skip
these passes. Required patch review still applies.

1. **Before editing**, identify HEAD, affected paths and relevant staged,
   unstaged and untracked inputs. Use the commit for clean inputs. Preserve
   the scoped local delta in approved private scratch or reference a recoverable
   snapshot for dirty inputs. A hash alone cannot reconstruct them. Trace the
   actual callers, selected tests and relevant VF records or history. State
   the intended difference, nearby working behavior and next user action.
2. **During implementation**, the writer follows the
   [regression checks](testing.md#regression-and-preservation-cases). For
   example, if installation wins just before Cancel, verify availability
   when Download settles, silence until Play and success on explicit Play.
   Keep ordinary completion as a passing control.
3. **After editing**, freeze the full scoped patch, including new files.
   The controller traces the same cases against the recorded baseline and
   separates intended changes, preserved behavior, new regressions, existing
   defects and open runtime questions. Route runtime checks to the writer.
   Repeat on changed code. Before a correction, have the controller check the
   last candidate as the next baseline and retain the original preservation
   cases. Return new scope to the pre-edit pass before touching it.

The controller returns baseline and candidate references, cases, before/after
observations, source references and unresolved questions. The coordinator
records only the delta in the existing plan or standalone handoff. After
interruption, reconstruct both inputs before resuming. If the thread is lost,
use a fresh controller to reestablish the comparison from the original inputs.
Missing inputs block claims about the earlier state.

## Independent review sequence

Use a fresh `change_reviewer` for each meaningful milestone or standalone
patch, separate from plan readiness. Start initial reviews with
`fork_turns="none"` where supported, otherwise use a separate fresh context.
Supply requirements, the exact candidate and primary evidence first. Provide
prior judgments, controller conclusions and proposed dispositions for
reconciliation after the reviewer forms an independent assessment. Keep
requirements and original triggers visible throughout. For corrections on
the same contract, reuse the reviewer with a fresh request and verdict.

### Integrated review

For feature or fix plans with multiple implementation milestones, changes
across components or material privacy or data-loss risk, run the applicable
integrated checks after milestone acceptance. Assign a fresh `final_reviewer`
to the complete closing candidate. Include each original outcome, changed
interface and user journey through its next action. Check preservation cases
and remaining gaps against current inputs. A prior milestone approval covers
only its own reviewed state.

Use the same request, identity checks and verdict rules below. Title the
report `Integrated Review Report`, give it a unique ID and map each outcome
to its evidence. Require both applicable patch and integrated approvals.
A correction returns to the affected writer, checks and patch review before
renewed integrated review. Reuse the same final reviewer for corrections
under the same contract, with a new report ID. A changed contract requires a
fresh initial review. Standalone fixes use patch review. Refactor
campaigns retain their own baseline, package and final validation.

## Review request

The coordinator supplies:

- Task ID, requested behavior or reproduction, acceptance criteria, and relevant
  requirements/ADRs. Separate intended changes from behavior to preserve.
- For findings-based work, include stable IDs and original trigger/owner links
  from the [findings registry](findings/README.md), plus the bounded neighboring
  cases and evidence-backed reason earlier coverage missed the case, or unknown.
- Exact base commit and current HEAD, task-owned changed paths, complete diff,
  and full contents of new/untracked files. Include relevant callers and tests.
  Identify pre-existing user changes explicitly; do not include them as task work.
- A closed reviewed-path list and identities. Reuse the status, SHA-256,
  filter-aware blob ID, and DELETED representation from the
  [refactor identity contract](../../.agents/skills/orchestrate-safe-refactor/references/refactor-contracts.md#validation-identity-and-freshness),
  including both sides of renames and unchanged supporting paths examined.
- Exact test commands, execution environment, exit statuses, results, and the
  code identities to which those results apply. Mark missing evidence honestly.
  Provide only content-safe results; never include private EPUB text or audio.
  For hosted evidence, check the run's actual revision, workflow and observed
  result. A run predating the change can establish a baseline only.

For a compact request, pin a retrievable immutable manifest by path, record ID and verified SHA-256. Either list the exact inherited subset or inherit its complete closed set plus an explicit delta; do not re-enumerate unchanged paths in the latter case. Record additions/replacements/removals and both rename sides with their current identities. Include unchanged supporting inputs. Reconstruct the complete closed manifest deterministically with existing Git/hash tools (task-local scripts may help), then compare it to the actual diff, untracked contents and current path identities.

Missing records, cycles, duplicate or ambiguous entries and identity mismatches block inheritance. A newly captured full manifest allows a fresh review request, not renewal of an old approval or repair of invalid test evidence. Gate reuse still needs complete input/environment proof and the reviewer must issue a new verdict. Manifest composition never inherits approval.

The reviewer checks that the request covers the actual task diff and snapshots
base/HEAD and reviewed identities before and after inspection. Evidence from a
different code revision cannot establish acceptance. The identity representation
is shared with refactoring; its behavior-preserving work orders and Validation
Report verdicts are not imposed on this workflow.

## Change Review Report

```text
# Change Review Report
Review ID: <unique task/revision/attempt identifier; never reuse>
Task ID: <request identifier>
Verdict: APPROVE | CHANGES_REQUESTED | BLOCKED
Base commit and reviewed HEAD: <full SHAs>
Reviewed paths and identities: <closed manifest>
Identity recheck: PASS | FAIL, <comparison before/after review>
Acceptance review: <criteria checked, evidence, and remaining gaps>
Test evidence reviewed: <attributed commands/results and matching code identity>
Findings: none | <for each: severity, file/line or symbol, trigger, consequence,
  evidence, and bounded correction criterion>
Remaining uncertainty: none | <specific unverified issue>
Required next action: none | <correction or missing evidence>
```

APPROVE requires complete scope, matching identities, relevant passing check
results from the host, and no actionable findings. It means the independent
review gate passed, not that the reviewer executed those tests. CHANGES_REQUESTED
requires a concrete defect, regression, or demonstrated acceptance/coverage gap.
BLOCKED covers missing requirements, unavailable evidence, or identity drift;
it is not a claim that the implementation is defective. Do not invent findings
to justify the review or treat subjective style preferences as blockers.

For findings-based work, first verify that the original trigger, current owner,
regression test and proposed resolution describe the same path. Inspect the
test's distinguishing assertion and relevant continuation/negative controls.
Separate direct mocked calls, controlled fault injection and actual interaction
coverage. A renamed test or a passing neighboring validator does not close the
reported case. Confirm historical disposition and latest-check status remain
separate, and link any recurrence or variant without rewriting old evidence.

## Corrections and completion

Allow up to two automatic correction rounds per milestone or standalone
change contract, including integrated findings against it. Count across
threads and review modes. On a repeated failure without new evidence, a
changed contract or two unsuccessful rounds, stop retries, diagnose and
replan. Record the revised approach before proceeding. Ask only for missing
authority or a necessary decision. Keep stricter gate-specific retry limits.

The implementer addresses findings within the authorized scope, reruns affected
checks, and sends the revised diff and evidence to the reviewer. If a finding is
disputed, provide concrete counterevidence for the reviewer to reassess; the
implementer cannot dismiss its own review gate. Escalate unresolved requirement
or scope decisions to the coordinator or user as appropriate.

Each report is immutable. Any later base/HEAD, reviewed-path, or content change
requires a new review ID and assessment of the current patch. Do not refresh old
hashes to renew approval. Reuse unaffected check evidence only when repository
policy permits it and the evidence proves that relevant inputs and execution
conditions still match. Changes to a runner, configuration, or other supporting
input invalidate the affected check evidence. Run affected checks on current
inputs and record their results. Before completion or an authorized commit, the
coordinator rechecks the reviewed identities against the current state. A
staging-only porcelain status change does not require another review when HEAD,
paths, file contents, and expected staged blobs still match. A staged blob
mismatch blocks acceptance. Recheck the index after any authorized correction.
If the staged candidate differs from the reviewed patch, it requires a new
assessment.

### Compact closeout

Prepare the final plan location, indexes and guide edits before freezing the
closing candidate. Preserve separate implementation and archival approvals
when an existing plan or the user requires them. Reserve one absent path
and unique ID for each applicable terminal verdict and, if needed, one
absent coordinator closeout path. Use
neutral links to these authorities. An archival move alone grants no approval.

Exclude only the exact reserved terminal records from their own candidate
manifest. These are the authentic patch report, any required integrated report
on the same frozen inputs, and the narrow coordinator record of post-persistence
commands, outcomes and identity checks. Supply prior verdicts directly for
reconciliation. Persist both reports after review so the candidate stays fixed.
Source, tests, policies, plans and indexes remain reviewed inputs. The coordinator
record cannot introduce decisions, expand scope, reinterpret results or change
verdicts. Any other drift requires a new assessment under the rules above.

Save each issued report unchanged and verify it against the reviewer output.
Recheck affected documents, links and frozen identities. Bind the closeout to
each applicable report ID and verdict. Check privacy, links, HEAD, worktree
identities and index against the frozen candidate plus only the reserved
additions. The staging-only exception still applies. Report this last check in
the final response. Failure blocks completion. Preserve failed and corrective
reports as immutable evidence and include them in the next candidate.

Link the applicable reports from the ExecPlan. Final delivery names their IDs,
verdicts, addressed findings, exact checks and remaining limitations. Exempt
changes need only the exemption reason. This closeout preserves refactor
validation, Git contracts and earlier plan requirements.

A Change Review Report does not grant Git permissions and cannot replace the
POST-CHANGE Validation Report required by a refactor Git Action Order. Keep the
[existing Git workflow](git-workflow.md) and user authorization boundaries.
