# Active plans

Store implementation ExecPlans here while planning, work or required acceptance
is still pending. Follow [the plan format](../../../.agents/PLANS.md) and keep
each plan's progress and validation results current.

## Current plans

There are no active implementation plans.

The [production dependency correction](../completed/pr-353-production-dependencies.md)
has a relocation notice here to preserve earlier evidence links.

The retained deep-chat relocation notice supports links from historical
receipts. Its canonical record is archived. [Completed deep chat audit](../completed/deep-chat-audit-minimal-corrections.md)

Completed work is listed in the [completed-plan index](../completed/README.md).

The [roadmap](../roadmap.md) retains future priorities, deferred work and product
limitations; listing a plan here does not mean its implementation is complete.

## Adding and closing a plan

Use `MNNN-descriptive-name.md` for a milestone-specific plan, or
`MNNN-NNN-descriptive-name.md` when a milestone needs several plans. Keep a
descriptive name for work spanning milestones.

List new active plans under Current plans and remove the empty-list statement.
At closure move the plan to `completed/`, update both plan indexes and the
[documentation index](../../README.md), and update incoming links to the
completed path. For [compact closeout](../../development/agentic-change-review.md#compact-closeout)
prepare these changes before review. If closure is blocked, link the pending
plan here again and recheck the revised candidate before approval.
Preserve historical plan content apart from those path corrections. Keep
redirect files out of `active/`.
Keep completed summaries in the completed index rather than duplicating them
as current work here.
