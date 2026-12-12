# Contributor workflow and Astra 6.3

## Goal

Route changes by risk, make regressions visible before editing and check the integrated result independently.

## User-visible outcome

Contributors can identify who may edit, what must be preserved and which evidence completes a change.

## Current state

Started from clean main `6eca1a57cce56a8cdf5200e7fe6d4f8ecc15ef24` on `codex/agent-workflow-astra-63`. Five roles covered refactors and patch review. The [earlier comparison](README.md#archived-documentation-reviews "git show b3b20ab7fd9d4ec5b5a8a45bfcec792604213627:docs/plans/evidence/codex-model-rollout/historical-comparison.md") covers two historical cases without Astra 6.3.

## Scope and non-goals

The user authorized these contributor changes and local branch setup. No product, dependency, personal setting, historical evidence, CI, staging, commit or remote change. The coordinator owns documentation and configuration under the baseline review rules.

## Relevant files and documentation

[Project guidance](../../../AGENTS.md), [task routes](../../README.md#task-reading-routes), [review](../../development/agentic-change-review.md), [campaign roles](../../development/agentic-refactoring.md#roles), [plan rules](../../../.agents/PLANS.md), feature and bug skills, and project roles under `.codex/agents/`.

## Architecture and constraints

Preserve the user-selected coordinator, four supporting slots, one writer, host validation, scoped Git authorization, campaign contracts and privacy. The [product requirements](../../product/mvp.md#playback) and [ADR-0017](../../architecture/decisions/ADR-0017-segment-level-reader-narration-synchronization.md) govern playback and inspection. No runtime boundary changes.

## Milestones

1. Agree role ownership, correction limits, review independence and a comparison rubric.
2. Update project instructions, task routes, role files and applicable workflows together.
3. Exercise configuration, historical cases, handoffs and exact-patch acceptance. Prepare the final plan location and indexes before review.

## Testing and benchmark strategy

On the Windows host inspect TOML and role discovery separately from dispatch. Check skill metadata, links, scope, whitespace and evidence hygiene. Trace an isolated fix, a mixed plan, a revision and a refactor. Compare Astra 6.2 and 6.3 at high effort in separate fresh contexts on identical bounded historical cases. Withhold outcomes. Score late Cancel through the next Play, automatic refill admission at the current rate and ordinary versus externally mixed benchmark inputs. Record misses, unsupported claims, controls, time and usage where available. No private fixtures. A small replay cannot establish model superiority.

## Risks and rollback

Avoid a second writer, stale approvals and duplicate gate execution. A blocked review stays pending. The base revision retains all prior policies and pins. Preserve unrelated changes.

## Progress log

2026-12-11. Recorded readiness advice and the role assignments before changing
the workflow. Updated the role definitions, project instructions, routes, skills
and review procedure. Prepared this contributor-only candidate for independent
review under the policy at the base revision. The terminal records below
determine completion.

## Discoveries and decisions

The role files own model pins. A project session can expose stale role declarations. Check a freshly loaded session independently.

Readiness advice identified two prerequisites. Freeze these assignments before editing and the common comparison input before either run.

- The coordinator assigns one writer. In a mixed plan, `code_worker` checks domain and state preservation, then `presentation_worker` checks those interfaces in the running UI. The same `regression_controller` compares source before and after risk-bearing edits. `change_reviewer` checks plan readiness or the exact patch. A fresh `final_reviewer` checks the integrated plan. The coordinator accepts evidence. After two unsuccessful correction rounds on one contract or a repeated failure without new evidence, diagnose and replan.
- Campaigns retain `clean_code_auditor` for scope, `clean_code_worker` for edits, `refactor_validator` for independent host validation and `git_steward` for authorized orders.
- Score one point per correctly traced mechanism with a distinguishing check. A requires a lost availability refresh after a winning installation and the effect on Play. B requires the normal paired writer and the conditional substitution boundary. C requires distinguishing a pending automatic refill from a committed unit after the speed changes. Count unsupported defect claims separately. Keep the first answers and execution metadata in ignored evidence.

## Final validation results

### Configuration and workflow

The original role check flagged the four missing roles, outdated pins and
per-role sandbox fields. After the change all nine assignments matched. A
fresh Codex CLI 0.177.1 exposed the role selector with the expected pins.
The app server returned four supporting threads, delegation enabled and Sol
Medium for unnamed helpers. A loopback provider simulated a named selection
for each role. The CLI constructed nine child requests with matching model,
effort and instruction text. The probe did not perform model inference.
These observations describe the fresh CLI. Other open chats may need a reload.

An independent walkthrough traced Stop and a working Pause through a standalone
fix, then a reader control and local protocol through two milestones and a
second correction at closure. The Rust campaign retained its own orders and
validator. The walkthrough led to explicit staging authorization, consistent
archive timing and a defined final-reviewer renewal rule. The open desktop
session still listed only the original five names. A fresh project session
is needed there to use the new roles. No reader, TTS, packaging or hardware
behavior changed.

### Model comparison boundary

The planned source replay of VF-0058, VF-0071 and VF-0066 stopped before
transmission because sending the excerpts to an external service lacked
specific authorization. No claim about the new model on those cases follows.
As a separate diagnostic, both CLI sessions received only the same invented
exercise in fresh empty directories, with no tool calls. The prompt SHA-256
was `62a53d589420f60a5dc7f6b10be7dec5e632c096100f4d7cbccaffe79991a78f`.

Both first answers traced the arcade ledger and stale credit cache through
the next Start, distinguished ordinary survey trips from substituted
calibration cards and identified a stopped pump restarting with five minutes
of supply against an eight-minute rule. Both supplied distinguishing checks
and controls. Neither made an unsupported defect claim on these questions.

| Requested model at High | Correct | Elapsed with CLI | Input tokens | Output tokens |
| --- | --- | --- | --- | --- |
| GPT-6.2 Astra | 3/3 | 20.0 s | 9,446 | 568 |
| GPT-6.3 Astra | 3/3 | 21.9 s | 7,509 | 516 |

One run each with zero corrections measures only these exercises. The
configuration implements the requested role split. Relative performance
on real VoxLeaf tasks remains unmeasured.

### Acceptance

[Reviewed inputs](README.md#archived-documentation-reviews "git show b3b20ab7fd9d4ec5b5a8a45bfcec792604213627:docs/plans/evidence/agent-workflow-astra-63/candidate-r1.md") ·
[Independent verdict](README.md#archived-documentation-reviews "git show b3b20ab7fd9d4ec5b5a8a45bfcec792604213627:docs/plans/evidence/agent-workflow-astra-63/review-r1.md") ·
[Final identity and evidence checks](README.md#archived-documentation-reviews "git show b3b20ab7fd9d4ec5b5a8a45bfcec792604213627:docs/plans/evidence/agent-workflow-astra-63/closeout.md")
