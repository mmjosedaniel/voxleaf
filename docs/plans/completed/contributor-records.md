# Reduce routine contributor records

## Goal

Remove recurring administrative work and retire surplus evidence while keeping changes reviewable and historical ExecPlans usable.

## User-visible outcome

A small fix needs its checks and independent verdict. A clean audit can end in the answer. A reviewer can reconstruct a correction without receiving another copy of every unchanged input.

## Current state

**Milestone 5.** The user authorized guide, inventory and local log cleanup on top of milestone 4. Keep its uncommitted work intact. The [guide review](../evidence/contributor-records/guides.md), [integrated review](../evidence/contributor-records/guides-integrated.md) and final coordinator checks determine closure.

**Milestone 4.** The user reopened this plan at `8c830ba4313c92c2f40b67398c99a7f69411b469` for deeper cleanup. The [patch review](../evidence/contributor-records/archive.md), [integrated review](../evidence/contributor-records/archive-integrated.md) and final identity check determine closure. The first three milestones keep their original outcomes.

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

4. **Archive historical administrative reports.** Use the shared main snapshot `b3b20ab7fd9d4ec5b5a8a45bfcec792604213627` for old work orders, inventories, validation records and reviews whose bytes match. Keep operational, security, release, architecture, privacy, findings, recovery and application authorities and their dependencies in place. This includes historical privacy evidence and the first three milestones' reports.

   Correct only the affected references in earlier plans. Keep the original words, decisions, IDs, anchors and encoding. Use the [retrieval guide](README.md#archived-documentation-reviews) and an exact Git lookup per link. Retain uncertain inputs. No runtime changes, additional local cleanup, staging or publication.

5. **Shorten contributor guidance and remove redundant output.** Consolidate historical recaps in testing, setup, the roadmap and the completed index. Retain commands, limitations, acceptance criteria, destinations and meaningful anchors. Keep active guidance easy to find. Preserve all earlier plan bodies, architecture, ADRs, findings, immutable review chains, security, release, support, privacy and recovery records. Keep the nine roles, code, tests and CI unchanged.

   Reassess repeated inventories and administrative reports against actual readers and the shared Git snapshot. Retire only verified surplus with recoverable references. Never rewrite an issued review. For old local output under ignored `tmp/evidence/`, select closed, attributable, disposable captures only. Verify references, content, ownership, a private recovery archive and a dry run. Recheck exact paths and bytes immediately before removal. Exclude active runs, unique evidence, failures, sensitive or ambiguous files, links, caches, environments and protected inputs. No recursive deletion or Git mutations.

## Testing and benchmark strategy

For milestone 5 compare navigation, historical citations, commands, support and test requirements with the accepted starting state. Check that setup, test selection, milestone lookup and historical recovery still work. Verify retained inventory dependencies, private recovery and rejection of ineligible files. Run the evidence guards and whitespace checks on the host. Recheck the entire combined change and the earlier milestone inputs outside the approved delta.

For milestone 4 verify every archived blob against the shared ancestor and the clean starting tree. Reconstruct each redirected reference and compare all other historical plan bytes. Check directory links, plain paths, unchanged protected inputs including historical privacy files and dependencies, recovery of failures and approvals, and rejection of changed or missing sources. Run the evidence guards and whitespace checks on the host. Measure the final reduction including the guide and verdicts.

Run `pnpm.cmd check:evidence`, `pnpm.cmd test:evidence` and `git diff --check` in host PowerShell. Check new files, Markdown targets and anchors, TOML, changed skills, role settings and configured commands. Independently trace a clean audit, a no-test recurrence, an explicit read-only request, a one-file fix, a correction with a missing base, refactor reuse after input drift and a failed release. Verify valid deltas reconstruct the full set and missing proof blocks reuse. Compare historical plans with the starting commit. Exercise a safe recovery and rejection of a protected or changed input. No application builds or model benchmarks for contributor-only changes.

## Risks and rollback

A branch-only commit may disappear after integration. Use the shared ancestor above and confirm it covers every retired path. Restore by original path from that tree, including related records together, after checking for local changes. Keep the prior plan links recoverable from the original plans. Stop on ambiguous references or recovery failure.

Never retire a unique required input. Git can recover tracked bytes from the starting commit only after verifying the path and blob. For ignored files verify an independent local recovery copy with original relative names and hashes before retirement. Avoid reparse points, hard links, user content, executable environments and runtime assets. Restore only absent owned paths and verify bytes. On a mismatch stop the affected removal and preserve both states. Undo only task edits. Do not overwrite other work.

## Progress log

Milestone 5 received READY. The [first review](../evidence/contributor-records/guides-r1.md) prompted a [verified correction](../evidence/contributor-records/guides-r2.md) to the protected-token unit. The [first integrated review](../evidence/contributor-records/guides-integrated-r1.md) identified missing delivery commits. The index now preserves commit and PR associations, including separate delivery and main revisions for PR #325.

Milestone 4 received READY after clarifying privacy protection. The [first archive review](../evidence/contributor-records/archive-r1.md) identified a RustSec review cited in prose and reconstruction data cited by digest. Restored those files and related records, 66 in total, with their original links.

2026-12-12 — Independent `change_reviewer` returned READY initially and on the expanded documentation scope with all architecture protected. Policy and cleanup applied. Closing checks and approvals are recorded by the linked authorities.

## Discoveries and decisions

The 1,521 repeated inventory rows span 97 documents. They bind separate approvals, protected records or host evidence, including the two execution receipts in the [deep chat plan](deep-chat-audit-minimal-corrections.md). Keep these originals. For older logs, retain the receipt and one identical copy in the same completed task. Recover removed copies from the private `tmp/evidence/contributor-archive/CR5-logs.zip`. Verify its adjacent SHA-256 and the entry in `manifest.json` before restoring `objects/<sha256>` to a missing original path.

Milestone 4 distinguishes a historical citation from an active dependency. The archive is on main so it remains reachable after a squash. Earlier plans can be read with their original reports at that revision. Protected records stay local to the checkout even when also available in Git.

Preserving completed plans changes the earlier estimate. Of 44 supporting documents under `docs/plans/evidence/` in `typescript-function-readability`, `findings-registry`, `documentation-status-sync`, `agent-workflow-astra-63` and `codex-model-rollout` excluding the two CI records, 36 are reachable from completed plans. The wider check also inspected IDs, hashes and operational use. Preserve referenced authorities, including the privacy review dependency and incomplete refactor recovery record. The [first cleanup review](../evidence/contributor-records/cleanup-r1.md) exposed approvals referenced only in prose. The [recovery table](README.md#archived-documentation-reviews) now identifies all fourteen administrative records by commit and path, including earlier failures.

## Final validation results

Milestone 5 shortened four guides from 5,257 to 3,676 lines. All 114 plans, 303 archive lookups, guide destinations and setup and test commands remain available. The host evidence guard, 34 tests and whitespace checks passed. The private archive reproduced every removed log and all corresponding receipts and duplicate files remained intact.

Milestone 4 retired 274 reports across 42 families (19,474 lines). All original blobs matched. The 303 updated references in 50 plans and their index resolve to files or directories in the snapshot. Reversing the reference changes reproduced the original bytes. The host checks above passed, including 34 guard tests and retrieval of a failed review and its subsequent approval. Architecture, ADRs, privacy evidence, product code and tests were unchanged.

Host evidence checks and all 34 guard tests passed. Three skills validated. The nine role settings are unchanged. The worker instruction drops phase durations. This work makes no live dispatch or runtime performance claim.

Local recovery uses the verified private `tmp/evidence/contributor-records/legacy.zip` and adjacent SHA-256. Its `manifest.json` maps original paths, including historical pilot helpers, to `objects/<sha256>`. Restore only missing paths after verifying the archive and entry. Checks covered the complete archive, surviving duplicates and all retired paths. The closing reports and final identity check establish acceptance.
