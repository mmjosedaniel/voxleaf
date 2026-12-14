# ExecPlan EXP-0018 — Consolidate shared contracts and EPUB path checks

**Planned.** Based on `ffd7504`. Recount exports and recheck consumers
on the actual execution base. This work is independent of the Settings UI.

## Outcome and scope

Give shared package exports, book identity comparison and common path
checks a single definition each. Preserve runtime and type imports,
locator semantics, persisted data and the [EPUB ingestion boundary](../architecture/decisions/ADR-0007-secure-epub-ingestion-boundary.md).
Keep generated validators, schemas, package entry points and dependencies
unchanged. Avoid generic utility modules.

Follow [AGENTS.md](../../AGENTS.md), [safe refactoring](../development/agentic-refactoring.md)
and [review guidance](../development/agentic-change-review.md). Establish
the baseline and obtain independent plan review for the public contracts
and ingestion boundary. Use the same `regression_controller` before edits
and on the stable change. Treat each step as independently reversible.

## 1. Simplify the shared export lists

Compare [the root](../../packages/shared/src/index.ts) to the
[contracts](../../packages/shared/src/contracts/index.ts) and
[primitives](../../packages/shared/src/primitives/index.ts) indices.
The audit found 49 values and 71 types in both the root and the combined
lists. Compare names, export kinds, aliases and originating declarations
before and after this step. Preserve the separate
[testing entry point](../../packages/shared/package.json).

Remove redundant lists only when the remaining public surface is deliberate.
Avoid exporting new internal names by accident or adding runtime cycles.
Keep the original surface if simplification would weaken the boundary.

## 2. Centralize book identity equality

Compare [desktop equality](../../apps/desktop/src/publication/book-identity.ts),
[EPUB resolution](../../packages/epub/src/locator/locator-resolver.ts)
and the shared locator, narration-segment and persisted-state contracts.
Use [book.ts](../../packages/shared/src/contracts/book.ts) for a pure
comparison of `scheme`, `schemeVersion` and `value` where semantics match.
Expose the helper through the supported root API if required. Record that
intentional addition separately from step 1. Keep full locator equality,
wire validation and caller-specific errors with their existing owners.
Use independently constructed expected identities in tests.

## 3. Reuse only identical path checks

Compare [archive entries](../../packages/epub/src/paths/archive-path.ts)
with [OCF references](../../packages/epub/src/paths/ocf-reference.ts).
Reuse the existing import direction for identical Unicode and forbidden
code point checks. Preserve decoding order, relative resolution, fragments,
byte budgets and encoded-path restrictions. Preserve the distinction
between `unsafe-entry`, `broken-reference` and `resource-limit-exceeded`.
Do not merge the two parsers.

## Essential checks and completion

Use the [workspace build and focused checks](../development/testing.md#focused-test-commands)
when compiled package inputs change. Compare exports before introducing
any new helper. Check types only in affected packages and resolve a real
consumer through the built public entry point. Select the smallest existing
cases that distinguish equal identities, each mismatching field and
rejection of a foreign locator or restored position. For paths, choose
the relevant cases in `archive-path.test.ts` and `ocf-reference.test.ts`,
including a valid Unicode reference, malformed input and an encoded hazard.
Keep independently specified expected results. Avoid unrelated UI, TTS or
installer runs.

Stop the affected step for unexpected API drift, relaxed rejection or a
changed error category. Review the combined diff across packages, obtain
independent patch and integrated verdicts and [archive after acceptance](../../.agents/PLANS.md).

## Execution record

- [ ] Record base, original exports, caller map and review.
- [ ] Record export differences, intentional additions and equality consumers.
- [ ] Compare accepted paths and exact rejection outcomes.
- [ ] Record essential checks, results, retained exceptions and acceptance.
