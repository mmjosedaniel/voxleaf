# Reduce routine contributor records

## Goal

Remove recurring administrative work and retire surplus evidence while keeping changes reviewable and historical ExecPlans usable.

## User-visible outcome

A small fix needs its checks and independent verdict. A clean audit can end in the answer. A reviewer can reconstruct a correction without receiving another copy of every unchanged input.

## Current state

The user authorized this cleanup from clean main at `b3b20ab7fd9d4ec5b5a8a45bfcec792604213627`. Manual experiments collected model usage. No recurring project collector was found. Two PR 353 inventories repeated 271 rows. Completion depends on the [policy review](../evidence/contributor-records/policy.md), [closing patch review](../evidence/contributor-records/cleanup.md), [integrated review](../evidence/contributor-records/integrated.md) and the final identity check.

## Scope and non-goals

Change contributor instructions, templates and retention. Preserve completed plans, working references, real findings and their history, security and release evidence, ADRs, protected captures and the nine roles, models, routing and review independence. Leave the product, tests, CI, dependencies, benchmarks, personal settings and Git state alone. No staging, commits or publication.

## Relevant files and documentation

- [Project instructions](../../../AGENTS.md), [contributor routes](../../README.md#contributor-workflow), [planning](../../../.agents/PLANS.md), [review](../../development/agentic-change-review.md), [retention](../../development/evidence-retention.md) and [testing](../../development/testing.md#validation-artifact-retention).
- [Audit skill](../../../.agents/skills/audit-logic/SKILL.md), [findings](../../development/findings/README.md), its template and audit index.
- [Refactoring](../../development/agentic-refactoring.md), [contracts](../../../.agents/skills/orchestrate-safe-refactor/references/refactor-contracts.md), [worker](../../../.codex/agents/clean-code-worker.toml) and [validation skill](../../../.agents/skills/validate-safe-refactor/SKILL.md) with its policy and record.

## Architecture and constraints

No runtime or deployment boundary changes. The coordinator is the only writer. Apply the starting review and retention rules to this migration. Use fresh independent patch review for each milestone and integrated review on the closing candidate because of data-loss risk. The static controller remains required for qualifying behavior changes. No application source, fixture or test edits are planned.

## Milestones

1. **Stop routine generation.** Remove usage accounting, compulsory model comparisons and administrative phase durations at every active instruction and template. Keep gate order, timeouts, product performance measurements, retries and proof of reuse. Keep current plan state and material decisions. Record audit coverage in the answer when nothing changed. Persist supported findings and changed dispositions once. Use concise, immutable verdicts, one optional closeout and verified base plus changes for subsequent reviews. Permit discarding owned, unneeded routine output without per-file archiving. Exclude unknown, active or required evidence.
2. **Retire surplus records.** Check the full documentation tree for obsolete material. Archive only detached administrative records under `docs/plans/evidence/` in the verified starting commit. Check inbound links, literal paths, IDs, implicit dependencies and Git recovery. Keep all architectural material wherever stored, both dependency audit records, product and operational evidence. Keep completed plan files byte-identical. Their index may point to an archived review at its original commit. Remove old local comparison helpers and redundant scratch from closed runs under ignored `tmp/evidence/` only after a private, verified recovery copy and dry run. Recheck ownership and bytes immediately before removal. Skip active, ambiguous, modified, hard-linked, redirected or externally owned paths. No recursive sweeps.
3. **Close.** Recheck the combined workflows, recovery, protected documents and scope. Archive this plan and update indexes using the existing [closeout rules](../../development/agentic-change-review.md#compact-closeout). Record only the required independent verdicts and final checks.

## Testing and benchmark strategy

Run `pnpm.cmd check:evidence`, `pnpm.cmd test:evidence` and `git diff --check` in host PowerShell. Check new files, Markdown targets and anchors, TOML, changed skills, role settings and configured commands. Independently trace a clean audit, a no-test recurrence, an explicit read-only request, a one-file fix, a correction with a missing base, refactor reuse after input drift and a failed release. Verify valid deltas reconstruct the full set and missing proof blocks reuse. Compare historical plans with the starting commit. Exercise a safe recovery and rejection of a protected or changed input. No application builds or model benchmarks for contributor-only changes.

## Risks and rollback

Never retire a unique required input. Git can recover tracked bytes from the starting commit only after verifying the path and blob. For ignored files verify an independent local recovery copy with original relative names and hashes before retirement. Avoid reparse points, hard links, user content, executable environments and runtime assets. Restore only absent owned paths and verify bytes. On a mismatch stop the affected removal and preserve both states. Undo only task edits. Do not overwrite other work.

## Progress log

2026-12-12 — Independent `change_reviewer` returned READY initially and on the expanded documentation scope with all architecture protected. Policy and cleanup applied. Closing checks and approvals are recorded by the linked authorities.

## Discoveries and decisions

Preserving completed plans changes the earlier estimate. Of 44 supporting documents under `docs/plans/evidence/` in `typescript-function-readability`, `findings-registry`, `documentation-status-sync`, `agent-workflow-astra-63` and `codex-model-rollout` excluding the two CI records, 36 are reachable from completed plans. The wider check also inspected IDs, hashes and operational use. Preserve referenced authorities, including the privacy review dependency and incomplete refactor recovery record. The [first cleanup review](../evidence/contributor-records/cleanup-r1.md) exposed approvals referenced only in prose. The [recovery table](README.md#archived-documentation-reviews) now identifies all fourteen administrative records by commit and path, including earlier failures.

## Final validation results

Host evidence checks and all 34 guard tests passed. Three skills validated. The nine role settings are unchanged. The worker instruction drops phase durations. This work makes no live dispatch or runtime performance claim.

Local recovery uses the verified private `tmp/evidence/contributor-records/legacy.zip` and adjacent SHA-256. Its `manifest.json` maps original paths, including historical pilot helpers, to `objects/<sha256>`. Restore only missing paths after verifying the archive and entry. Checks covered the complete archive, surviving duplicates and all retired paths. The closing reports and final identity check establish acceptance.
