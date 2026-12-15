# ExecPlan EXP-0020 — Simplify test support and keep essential coverage

**Completed on 2026-12-14 against `f24f6dee`.** [PR #40](https://github.com/mmjosedaniel/voxleaf/pull/40)
merged into `main` as [`31e8fa4`](https://github.com/mmjosedaniel/voxleaf/commit/31e8fa47c543dab63ead784c5c1715a93803cf64).
Rechecked the original fixtures, assertions and test names after
[EXP-0016](EXP-0016-reader-and-narration-fixes.md) through
[EXP-0019](EXP-0019-epub-preparation-and-reader-rendering.md).

## Outcome and boundaries

Reduce repeated setup and remove demonstrably redundant cases while
protecting distinct failures and next actions. Start with the
[previous reduction](essential-test-suite.md) and
[CI selection](../../development/testing.md#ci-selection) only for the paths
being considered. Earlier counts and timings are historical.

Follow [AGENTS.md](../../../AGENTS.md), [safe refactoring](../../development/agentic-refactoring.md)
and [independent review](../../development/agentic-change-review.md). Preserve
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

- [Coordinator tests](../../../apps/desktop/src/tts/product-narration-coordinator.test.ts)
  repeat protocol control, state and capability builders. Share immutable
  defaults locally where possible. Keep instance IDs bound to the correct
  request, controllable delays, malformed responses and shutdown assertions.
- [Boundary scanner](../../../packages/epub/src/narration/narration-boundary-scanner.test.ts)
  and [segment packer](../../../packages/epub/src/narration/narration-segment-packer.test.ts)
  duplicate synthetic block builders. Reuse existing EPUB test support
  where inputs match. Keep independent expectations for boundaries and
  packed ranges. Never derive expected values through the code under test.
- Trace `cleanupNativeRun` in the [startup harness](../../../apps/desktop/scripts/native-startup-smoke.mjs)
  to its [Node test](../../../apps/desktop/scripts/native-smoke.node-test.mjs)
  and [session owner](../../../apps/desktop/scripts/native-smoke/session.mjs).
  Retire the wrapper only if the test still exercises real settlement,
  cleanup ordering and failure reporting with the same dependencies.

## 2. Consolidate or remove only proven duplication

Prefer local helpers, then an existing test-support module for multiple
consumers. Avoid shared mutable state, new generic mocking layers and
splitting files by size. Inspect the [browser journeys](../../../apps/desktop/tests/browser/reader-narration-bugfixes.smoke.spec.ts),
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
[focused commands](../../development/testing.md#focused-test-commands).
Verify collection if names, tags or locations change. For native harness
edits select the relevant Node case and exercise actual host cleanup only
if its implementation changed. Never infer faster CI from fewer files,
shared setup or case counts. Do not launch a full timing campaign.

Report cases retained, actually deleted, merged, moved or skipped
separately from helper deletions. No quota applies. Obtain independent
patch review and verify affected consumers together. Keep required gaps
open. [Archive](../../../.agents/PLANS.md) once the evidence supports acceptance.

## Execution record

- [x] Started on `codex/exp-0020-essential-test-support`. At the user’s request,
      local main advanced from `aaa1de50` without switching branches.
      EXP-0020 was already current. HEAD, main and origin/main matched
      `f24f6deef6333719dce0df465e491f2e79934f45` with a clean index and
      worktree. This tree matches the accepted EXP-0019 inputs. Verified
      both compiled package roots and reused their builds. Independent
      plan review approved. The regression controller checked the base
      and both reviewers checked coverage before removing assertions.
- [x] Compared the current inventory with the historical test report and
      CI rules. Windows baseline with Node 24.18.0, pnpm 11.15.1 and
      Vitest 5.0.5 passed 10 coordinator cases, 16 EPUB cases in six
      files and all six Windows SAF-13 cleanup variants in Node.
- [x] Consolidated protocol replies and EPUB fixtures. Removed the native
      adapter and two redundant assertion sites after checking survivors.
- [x] Repeated the same 32 cases successfully. Verified the registrations,
      dependencies, Windows cleanup and counts below.
- [x] The same regression controller compared the stable implementation
      with the clean base and found no regression. Separate reviewers
      returned APPROVE for the plan, combined patch and integrated result.
      SHA-256 prefixes before and after review matched for the tracked
      patch (`07278546764d`), tracked code (`225b819674f6`) and new fixture
      (`57c791b7c986`). The coordinator accepted EXP-0020, archived it
      and corrected the incoming plan link.

### Coverage to preserve

| Trigger and fixture | Boundary and surviving signal | Next action |
| --- | --- | --- |
| VF-0093, cooperative or held startup | Mounted Cancel with a real process client and simulated IPC. Check stopping, request-bound shutdown and the held verification timeout. | Recheck in Settings when required and play again. |
| CAF-R2.1, deferred cancellation and synthesis | After timeout and reset, the late rejection cannot shut down the replacement service. | Keep playing on the second instance. |
| RAF-14, Stop or simulated PCM failure | A completed synthesis can race cancellation. Late audio must be cleared after shutdown. | Start again or explicitly recover. |
| CLB-03/RAF-15, five injected failures | Start uses a request ID. Preparation and synthesis use a service ID. Verify stopped state, no retained audio and only one retry. | Recover once and reject a second attempt. |
| Synthetic EPUB blocks and corpus | Exercise the real locator index with the full test projection. Assert explicit event order, context, Unicode offsets, span resets, expected text, protections and idempotence. | Keep the next source position addressable. |
| Scanner, packer and prepared segments | Check break indices and nested metadata, block-local packing, limits and exact half-open ranges against the originating index. | Resume at the canonical endpoint without repeating speech. |
| SAF-13 normal, deadline and pending WebDriver creation | Real synthetic Windows process tree and unrelated sentinel. Finish work before cleanup, verify exit and remove safe scratch. | Start a new run without late work. |
| SAF-13 DELETE failure, uncertain ownership and termination failure | Preserve primary and cleanup errors, ownership checks, fixed codes and recoverable scratch. | Diagnose the failure without deleting recovery data. |

### Decisions and verification

- In the coordinator tests, `serviceControls` builds fresh start, prepare
  and shutdown messages for the ID at each response. Replaced three
  control/state/capabilities trios and the fourth group's state builder
  and literal replies. Each scenario owns its delays, failures, IDs and
  shutdown observations. All ten rows use the real client with mock IPC.
- Six EPUB test files use the [fixture builders](../../../packages/epub/test-support/narration-fixture.ts).
  This keeps synthetic books, projections and scanner setup separate from
  the [full reference traversal](../../../packages/epub/test-support/narration-source-reference.ts)
  and the frozen corpus. The reference and its event types still have
  consumers. Each suite keeps its own document ID and title. Prepared
  segments use the same index as their source leaves. The projection test
  now spells out the expected six blocks instead of computing the order
  with the fixture traversal. No product module imports the new support.
  The six files went from 108 named function declarations to 60 local
  and 17 shared, a net reduction of 31. This includes two new local
  helpers for repeated normalization and idempotence setup.
- In [normalization](../../../packages/epub/src/narration/narration-normalizer.test.ts),
  `assertSourceMapping` already checks the unit count on the same leaf
  and result, and each text unit's nonempty value before both calls to
  `assertNormalizedTextMatchesUnits`. Removed those two duplicate checks.
  Kept concatenation, expansion bounds and the separate Task 3.3 language
  setup. The 11 Task 3.1 rows identify failures individually and check
  the first result immediately. The all-corpus gate repeats normalization
  and checks reconstruction and expansion. Tasks 3.1 and 3.2 still run
  both idempotence assertions independently through the shared helper.
- Removed the native `cleanupNativeRun` wrapper. The only caller now
  passes the original startup observer's `settleObservations` closure to
  `cleanupSession` directly. Session code, operation deadlines, cleanup
  ordering, fault injection, resource ownership and CLI are unchanged.
  No equivalent browser or reader journey was identified.
- The 10 coordinator variants, all 334 discovered EPUB
  cases across the six consumers and all six SAF-13 variants remain.
  Deleted 0, merged 0, moved 0, newly skipped or excluded 0. Compared
  registration names, parameter tables, corpus filters and source order
  across the eight test files. Vitest discovered 248 coordinator and
  334 EPUB cases on both versions. Its filters left 238 and 318 outside
  these runs respectively. The CI selector, supported commands, platforms
  and packaged fake engine are unchanged. The existing rules classify
  the native tooling and archived plan paths as full CI.

Ran `pnpm.cmd --filter <package> exec vitest run <files> -t <cases>`
with specific files and names on both inputs. The coordinator selection
covered VF-0093, CAF-R2.1 coordinator timeout, RAF-14 restart and
CLB-03/RAF-15 real client. EPUB covered scanner breaks, context and corpus,
packer block separation and corpus, the named whitespace case, both
idempotence groups, origin spans, punctuation roles, lexical protection,
the full-corpus invariant, prepared ranges, projection order, Unicode
spans and structural resets. Each run passed 10 and 16 cases respectively.
The final EPUB run used the simplified iterative traversal.

On Windows, the focused Node check passed all six variants before and after. This checks real process cleanup
with synthetic children. These cases do not queue a live metrics sample.
The shared closure and settlement order were checked by inspection.
Both affected type checks passed. Scoped ESLint identified an unused
scanner import. Removed it and rechecked the affected files, EPUB test
types, Prettier and whitespace successfully. No full suite, WebView2,
model, installer or timing campaign ran. No CI speed claim is made.

<details>
<summary>Exact case filters on both revisions</summary>

```powershell
pnpm.cmd --filter @voxleaf/desktop exec vitest run src/tts/product-narration-coordinator.test.ts -t 'VF-0093 keeps Cancel truthful|CAF-R2\.1 coordinator timeout|RAF-14 permits explicit restart|CLB-03/RAF-15 real client' --reporter=verbose --hideSkippedTests
pnpm.cmd --filter @voxleaf/epub exec vitest run src/narration/narration-boundary-scanner.test.ts src/narration/narration-segment-packer.test.ts src/narration/narration-normalizer.test.ts src/narration/narration-prepared-segment.test.ts src/narration/narration-source-projector.test.ts src/narration/narration-source.test.ts -t 'uses semantic line breaks and language changes|preserves heading, quotation, list, and dialogue metadata|keeps all accepted corpus scans source-mapped|keeps short headings and paragraphs in separate block-local segments|packs the accepted corpus deterministically|covers every corpus category with one deterministic invariant gate|whitespace-ordinary-neutral|is deterministic and idempotent for accepted (narration text|punctuation and symbols)|retains every origin span through collapse|retains quotation, ellipsis, repeated-mark|keeps accepted lexical classes protected|emits deeply frozen sensitive text, exact half-open ranges|walks every semantic variant in locator order|maps every source position to an immutable code-point span|preserves structural event order while resetting spans per leaf' --reporter=verbose --hideSkippedTests
node --test --test-name-pattern="^SAF-13 .* settles owned work and cleans a real driver/app/worker tree$" apps/desktop/scripts/native-smoke.node-test.mjs
```

</details>
