# VoxLeaf project instructions

VoxLeaf is a pre-alpha desktop EPUB reader with local speech generation. Check the
[roadmap](docs/plans/roadmap.md) and [system diagram](docs/architecture/system-diagram.md)
before claiming support. Distinguish implemented, validated and planned work.

## Scope and authorization

Inspect Git status and the relevant diff before editing. Preserve unrelated work.
Continue through authorized milestones. Resolve overlap, a changed contract or
missing authority before dependent work. Allow one writer per worktree, including
the coordinator. Run independent reads in parallel only on stable inputs.

Keep acceptance separate from Git. Require current user authorization for each
mutation, including staging, committing, pushing, opening a PR, merging or
publishing. An authorized commit includes its exact-path staging. Follow the
[Git workflow](docs/development/git-workflow.md).

## Product constraints

- EPUB contents stay on the device. Inference runs locally. Generated audio stays
  in bounded memory by default. Keep book text out of logs. Never commit private
  data, secrets, copyrighted books, generated audio or model weights.
- Reject stale work before cancellation. Cancel start, Stop, invalidating seeks,
  chapter or voice changes, book closure and session replacement cancel obsolete
  generation. Playback-only pause may continue bounded work for the same identity.
- Quick targets about 15 seconds of playable audio. Prepared uses the selected
  1, 2, 5 or 10 minutes. Apply the [buffer policy](docs/architecture/adaptive-buffer-authority-v1.md)
  to shorter complete tails. Never substitute a timer. Measure underruns against
  the MVP allowance of up to 5 seconds of buffering per minute.
- Use stable EPUB locators. Follow the audible segment for highlighting and heard
  progress. Passive inspection may move the viewport independently and must
  never seek, restart or cancel narration. Follow the [playback rules](docs/product/mvp.md#playback)
  and [synchronization decision](docs/architecture/decisions/ADR-0017-segment-level-reader-narration-synchronization.md).

## Start here

Start with the [task routes](docs/README.md#task-reading-routes) and applicable
product requirements. Inspect the actual owner, callers, tests and configured
commands. Read relevant sections of the [canonical diagram](docs/architecture/system-diagram.md),
[overview](docs/architecture/overview.md) and ADRs. For component, contract or
flow changes trace the complete affected boundaries. Use history for specific
claims. Apply [ExecPlan rules](.agents/PLANS.md) before substantial work.

For narration preparation check [M005](docs/plans/completed/M005-narration-text-preparation.md)
against the roadmap. Normalization, segmentation, narration contracts, locator
ranges and the safe-document boundary also require the
[narration terminology](docs/plans/completed/M005-narration-text-preparation.md#definitions-and-terminology)
and canonical diagram. M005 alone establishes no TTS, playback or sync results.

## Engineering conventions

Keep extraction, normalization, scheduling, inference, buffering and playback
separate from presentation. Use typed process contracts, bound queues and make
long work cancellable. Preserve public contracts unless explicitly changing
them. Make focused edits, regenerate outputs with their builders and justify
abstractions with real uses. Document purpose and alternatives before adding
production dependencies.

## Delegation

The coordinator owns scope, interfaces, assignments, evidence and plan state.
Keep the user's model selection and at most four supporting threads. Children
inherit permissions. Follow the [contributor workflow](docs/README.md#contributor-workflow)
and the named roles below. Do not silently substitute a model.

- For logic audits follow the [findings workflow](docs/development/findings/README.md).
  Reconcile trigger, invariant and owner against the checkout, registry, import
  coverage and original sources. Retain recurrence IDs and distinct variants.
  Record coverage and gaps even with zero findings. Ordinary audits update only
  the affected registry and indexed audit record, including audits without
  tests. Explicit read-only requests return proposed updates in chat. Auditing
  alone authorizes no tests, product edits, plans or Git mutations.
- For authorized findings corrections, tie the original trigger to its owner,
  distinguishing assertion, adjacent protections and next action. Record why
  the case escaped earlier coverage when known. Keep historical and current
  evidence separate.
- For features and fixes follow [independent change review](docs/development/agentic-change-review.md).
  Assign `code_worker` or `presentation_worker` by responsibility and the same
  `regression_controller` before and after qualifying changes. Delegate plan
  readiness and required patch review to `change_reviewer`, and integrated plan
  closure to a fresh `final_reviewer` when required. A one-file behavioral fix
  still needs independent review. Apply substantive review to changes in public
  contracts, commands, support or privacy claims, acceptance and coverage.
  Trivial editorial changes are exempt.
- For multi-file maintainability campaigns use
  [$orchestrate-safe-refactor](.agents/skills/orchestrate-safe-refactor/SKILL.md)
  and [$validate-safe-refactor](.agents/skills/validate-safe-refactor/SKILL.md).
  The [campaign roles](docs/development/agentic-refactoring.md#roles),
  [contracts](.agents/skills/orchestrate-safe-refactor/references/refactor-contracts.md)
  and [validation policy](.agents/skills/validate-safe-refactor/references/validation-policy.md)
  govern every unit. Audit each target, accept `SKIP`, preserve frozen and
  historical inputs, and require independent baseline and post-change validation.
  Keep the index empty between units and allowlisted paths initially clean.
  Only the validator decides reuse. Bind staging to immutable approved identities.

## Testing expectations

Run every test and validation command in normal local PowerShell outside the
managed sandbox. Repeat exploratory sandbox checks unchanged on the host before
reporting a pass, failure or rejection. Use existing configured commands and the
[smallest relevant checks](docs/development/testing.md#focused-test-commands).
Cover behavior changes with tests. Exercise actual journeys and required native,
hardware and performance checks. Reuse evidence only under the applicable policy
when inputs and environment match. Rerun affected checks if equivalence is unknown.

## Definition of done

Check the final diff for regressions and unrelated changes. Require relevant
tests, lint, types, remaining integration gates and applicable independent
approvals on the exact candidate. Missing required evidence blocks acceptance.
Report exact commands, outcomes, justified reuse and gaps. Update affected
product, setup, testing and operational guidance. Use ADRs for durable decisions.
Review the canonical diagram for boundary, dependency, data flow, persistence or
deployment changes and update it when the architecture changes. Follow the
[plan rules](.agents/PLANS.md) for archival and compact closeout.
