# Safe refactoring

Use [safe-refactor](../../.agents/skills/safe-refactor/SKILL.md) for
maintainability work and the [shared workflow](agentic-change-review.md)
for delegation and review. Audits stay read-only.

## Preserve behavior

Group changes by observable behavior. Identify the affected callers, errors,
next action and assertions. Skip speculative work. Before editing, establish
a recoverable baseline that includes any explicitly supplied changes. Stop
on ambiguous overlap. Preserve contracts, dependencies, test strength and
frozen inputs. Use the owning builders for generated outputs.

Run the smallest [applicable checks](testing.md) on the original inputs and
repeat affected checks on the stable change. A relevant pre-existing failure
blocks that comparison. Report missing prerequisites or an unavailable
baseline. Checks of the edited version alone cannot establish preservation.

## Select checks by impact

| Change | Evidence |
| --- | --- |
| Documentation and agent configuration | Check links, command names, TOML, skill metadata and relevant workflow scenarios. Build the product only if affected. |
| Shared contracts or EPUB | Build dependencies and check affected types and tests. Verify generated contracts with `pnpm.cmd --filter @voxleaf/shared generate:check` when affected. Use the relevant [ingestion](../architecture/decisions/ADR-0007-secure-epub-ingestion-boundary.md), [preparation](../architecture/decisions/ADR-0012-bounded-narration-preparation.md), [original](../architecture/narration-normalization-v1.md) and [bilingual](../architecture/narration-normalization-v2.md) fixtures. |
| Reader and tooling | Follow actual callers. Exercise rendered behavior in the browser and affected Windows integration on WebView2. |
| Speech and native processes | Check the affected runtime, lifecycle, profile, package or hardware. Cover both Rust configurations when Rust is affected. |

## Larger changes

Plan overlapping edits together. Track covered, skipped and blocked areas.
Share expensive checks when they exercise the same inputs. Complete affected
integration checks before accepting changes to cancellation, bounds, privacy,
persistence, synchronization or process contracts. Track outstanding package and release checks
until the combined candidate passes.

Choose [focused or aggregate checks](testing.md#integration-checks) by
impact and CI requirements. Reuse overlapping results only when the command,
environment, toolchain, configuration, tests, fixtures, dependencies and
artifacts match. Keep distinct Windows and Linux coverage. Repeat affected
checks when uncertain and report only what ran.

For interrupted historical experiments, follow the
[recovery guide](benchmark-safety-v1.md). For stateful checks,
isolate outputs, identify owned processes by executable, creation
time and PID, and restore only task-owned host changes, including firewall
rules. Verify cleanup after success, failure or interruption. Incomplete
restoration blocks acceptance.
