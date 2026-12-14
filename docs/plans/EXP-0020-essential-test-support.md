# ExecPlan EXP-0020 — Simplify test support and keep essential coverage

**Planned.** Reassess candidates on the branch used for execution.
The initial observations predate EXP-0016 through EXP-0019. Check which
fixtures, assertions and test names still exist after those changes.

## Outcome and boundaries

Reduce repeated setup and remove demonstrably redundant cases while
protecting distinct failures and next actions. Start with the
[previous reduction](completed/essential-test-suite.md) and
[CI selection](../development/testing.md#ci-selection) only for the paths
being considered. Earlier counts and timings are historical.

Follow [AGENTS.md](../../AGENTS.md), [safe refactoring](../development/agentic-refactoring.md)
and [independent review](../development/agentic-change-review.md). Preserve
the starting diff and original cases. Review coverage changes before
deletion. Use the same `regression_controller` before and after changes
to behavioral coverage. Keep product behavior, release inputs, CI jobs,
platform coverage and supported commands unchanged. Exclude model downloads,
installer builds and changes to the packaged fake engine.

## 1. Identify the behavior protected by each candidate

For each cluster record the trigger, fixture, real or simulated boundary,
assertion, failure it catches and next action. Compare independent coverage
before sharing helpers. Similar setup can protect different outcomes.
Start with these concrete candidates from `ffd7504`.

- [Coordinator tests](../../apps/desktop/src/tts/product-narration-coordinator.test.ts)
  repeat protocol control, state and capability builders. Share immutable
  defaults locally where possible. Keep instance IDs bound to the correct
  request, controllable delays, malformed responses and shutdown assertions.
- [Boundary scanner](../../packages/epub/src/narration/narration-boundary-scanner.test.ts)
  and [segment packer](../../packages/epub/src/narration/narration-segment-packer.test.ts)
  duplicate synthetic block builders. Reuse existing EPUB test support
  where inputs match. Keep independent expectations for boundaries and
  packed ranges. Never derive expected values through the code under test.
- Trace `cleanupNativeRun` in the [startup harness](../../apps/desktop/scripts/native-startup-smoke.mjs)
  to its [Node test](../../apps/desktop/scripts/native-smoke.node-test.mjs)
  and [session owner](../../apps/desktop/scripts/native-smoke/session.mjs).
  Retire the wrapper only if the test still exercises real settlement,
  cleanup ordering and failure reporting with the same dependencies.

## 2. Consolidate or remove only proven duplication

Prefer local helpers, then an existing test-support module for multiple
consumers. Avoid shared mutable state, new generic mocking layers and
splitting files by size. Inspect the [browser journeys](../../apps/desktop/tests/browser/reader-narration-bugfixes.smoke.spec.ts),
App, ReaderPublication or native cases only for identified overlap.
Preserve browser tags, test discovery, serial ordering, cleanup and the
difference between a simulated response and a real host.

For each deletion name the surviving assertion that catches the same
failure under equivalent conditions, or document the retired requirement.
When uncertain, use one controlled failure to show the retained case would
detect the regression. Remove any temporary fault and recheck. Keep the
case if its independence or environment matters. Remove orphan fixtures
only after checking imports, filters, scripts and documentation.

## Essential checks and completion

Compare just the affected cases before and after using
[focused commands](../development/testing.md#focused-test-commands).
Verify collection if names, tags or locations change. For native harness
edits select the relevant Node case and exercise actual host cleanup only
if its implementation changed. Never infer faster CI from fewer files,
shared setup or case counts. Do not launch a full timing campaign.

Report cases retained, actually deleted, merged, moved or skipped
separately from helper deletions. No quota applies. Obtain independent
patch review and verify affected consumers together. Keep required gaps
open. [Archive](../../.agents/PLANS.md) once the evidence supports acceptance.

## Execution record

- [ ] Record base, affected cases and the original failure each detects.
- [ ] Record decisions for coordinator, EPUB and native support.
- [ ] Verify survivors, discovery, cleanup and actual deletion counts.
- [ ] Record focused results, limitations, reviewer verdicts and acceptance.
