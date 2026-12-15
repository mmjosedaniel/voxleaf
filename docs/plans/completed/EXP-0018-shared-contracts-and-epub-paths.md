# ExecPlan EXP-0018 — Consolidate shared contracts and EPUB path checks

**Completed on 2026-12-14 against `d2334ff`.** [PR #38](https://github.com/mmjosedaniel/voxleaf/pull/38)
merged into `main` as [`aaa1de5`](https://github.com/mmjosedaniel/voxleaf/commit/aaa1de50ffa134852d871e3b20ab5e87f0e55c30).
The original audit used `ffd7504`. This work is independent of the Settings UI.

## Outcome and scope

Give shared package exports, book identity comparison and common path
checks a single definition each. Preserve runtime and type imports,
locator semantics, persisted data and the [EPUB ingestion boundary](../../architecture/decisions/ADR-0007-secure-epub-ingestion-boundary.md).
Keep generated validators, schemas, package entry points and dependencies
unchanged. Avoid generic utility modules.

Follow [AGENTS.md](../../../AGENTS.md), [safe refactoring](../../development/agentic-refactoring.md)
and [review guidance](../../development/agentic-change-review.md). Establish
the baseline and obtain independent plan review for the public contracts
and ingestion boundary. Use the same `regression_controller` before edits
and on the stable change. Treat each step as independently reversible.

## 1. Simplify the shared export lists

Compare [the root](../../../packages/shared/src/index.ts) to the
[contracts](../../../packages/shared/src/contracts/index.ts) and
[primitives](../../../packages/shared/src/primitives/index.ts) indices.
The audit found 49 values and 71 types in both the root and the combined
lists. Compare names, export kinds, aliases and originating declarations
before and after this step. Preserve the separate
[testing entry point](../../../packages/shared/package.json).

Remove redundant lists only when the remaining public surface is deliberate.
Avoid exporting new internal names by accident or adding runtime cycles.
Keep the original surface if simplification would weaken the boundary.

## 2. Centralize book identity equality

Compare [desktop equality](../../../apps/desktop/src/publication/book-identity.ts),
[EPUB resolution](../../../packages/epub/src/locator/locator-resolver.ts)
and the shared locator, narration-segment and persisted-state contracts.
Use [book.ts](../../../packages/shared/src/contracts/book.ts) for a pure
comparison of `scheme`, `schemeVersion` and `value` where semantics match.
Expose the helper through the supported root API if required. Record that
intentional addition separately from step 1. Keep full locator equality,
wire validation and caller-specific errors with their existing owners.
Use independently constructed expected identities in tests.

## 3. Reuse only identical path checks

Compare [archive entries](../../../packages/epub/src/paths/archive-path.ts)
with [OCF references](../../../packages/epub/src/paths/ocf-reference.ts).
Reuse the existing import direction for identical Unicode and forbidden
code point checks. Preserve decoding order, relative resolution, fragments,
byte budgets and encoded-path restrictions. Preserve the distinction
between `unsafe-entry`, `broken-reference` and `resource-limit-exceeded`.
Do not merge the two parsers.

## Essential checks and completion

Use the [workspace build and focused checks](../../development/testing.md#focused-test-commands)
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
independent patch and integrated verdicts and [archive after acceptance](../../../.agents/PLANS.md).

## Execution record

- [x] Started on `codex/exp-0018-shared-contracts-and-epub-paths` at
      `d2334ff025001018bce978bae0a4dd0a323c14d4`, matching local and
      remote-tracking main with an empty index diff and clean checkout.
      The independent plan reviewer approved. The regression controller
      traced the original behavior before edits.
- [x] Built the workspace packages. The TypeScript checker found 49 values
      (12 also usable as types) and 71 type-only names at the shared root.
      The curated indices contribute 34/57 and 15/14 respectively. No
      collisions or renamed exports. Testing has 6 values and 13 type-only
      exports behind its own entry point. Source origins, declaration
      origins and runtime keys agree. The built EPUB consumer opened a
      synthetic publication, resolved an exact position, rejected a foreign
      one and resolved the original position again.
- [x] Found matching comparisons in three shared decoders, synthetic block
      lookup, EPUB resolution and desktop position handling. Keep full
      locator equality, narrower UI comparisons and the independent native
      test oracle separate. OCF already imports archive-path. Only their two
      character predicates match. The two parsers order byte and character
      checks differently.
- [x] Baseline passed 17 focused cases in eight files plus independent
      checks of four identity outcomes, relative Unicode resolution,
      forbidden fragments and competing byte and Unicode errors. An initial
      root Vitest command also collected three incomplete historical copies
      under ignored `tmp/`. Excluding that directory gave a clean baseline.
- [x] Step 1 (`dfd62aedfe31`, source diff). Replaced the duplicate root
      lists with forwards to the two explicit public indices. Rebuilt shared
      and repeated the comparison **before** adding the helper. All names,
      value and type roles, aliases, originating declarations, runtime
      bindings and entry points matched. The production graph has 19
      modules and no runtime cycles or testing imports. The built EPUB
      consumer passed again. Keep the curated leaf lists as the API boundary.
- [x] Step 2 (`c3439d92278a`). The sole intentional public addition is
      `sameBookIdentity(left: BookIdentityV1, right: BookIdentityV1): boolean`
      from `contracts/book.ts`. EPUB and desktop require the supported
      package root. It now exposes **50 values and 71 type-only names**.
      All previous declarations and runtime keys match, and testing remains
      separate. The desktop module re-exports the same binding so the six
      callers of that function keep their imports. Three decoders, synthetic block
      lookup and EPUB resolution call the same comparison. The fixture lookup
      supplies no expected values for the new test. No changes to wire checks,
      locator comparison, persistence, failure codes or recovery order.
      Rebuilt both packages. Seven existing identity cases and one new public
      test passed. As with the original desktop helper, distinct equal objects
      compared true and changing only scheme, version or value returned false.
- [x] Step 3 (`6c0065ae898f`). OCF imports the two unchanged predicates
      from archive-path. The public EPUB entry point still exposes only
      `openEpubPublication` at runtime. Its JS and declaration files matched
      byte for byte after the EPUB rebuild. Kept both parsers, their error
      construction, percent decoding, hazard checks and budgets in place.
      Four archive and six OCF cases passed before and after. Astral paths
      and fragments survived. Malformed Unicode and double-encoded traversal
      still gave `unsafe-entry` for archive names and `broken-reference` for
      references. Excessive path budgets gave `resource-limit-exceeded`.
      With malformed Unicode and a byte overflow together, archive names
      hit the limit first and OCF rejected the reference first.

### Verification

Windows, Node 24.18.0, pnpm 11.15.1, TypeScript 6.0.3 and Vitest 5.0.5.
The step identifiers above are SHA-256 prefixes of each disjoint set of
source changes. The combined source digest starts with `bb10f13b533b`
for `git diff --binary --no-ext-diff HEAD -- packages apps` on the base.

- Used `pnpm.cmd build:packages` at baseline and after step 2. Rebuilt
  shared alone at step 1 and EPUB alone at step 3. A Node check from the
  EPUB package resolved the built entry points, compared TypeScript exports
  and their resolved source and emitted declarations, checked binding
  identity against both indices and walked runtime imports for cycles.
  The original 120 names kept the same declaration fingerprint
  (`9a65581c6272`, SHA-256 prefix) through both shared builds. The testing
  fingerprint also stayed unchanged. No package export map changed.
- `pnpm.cmd exec vitest run --exclude 'tmp/**'` with file and name filters
  passed **17 existing cases before and after**, plus the new four-assertion
  public comparison case. The identity cases cover mismatched range,
  segment and persisted state, valid fixture lookup, malformed or foreign
  EPUB locator, and successful and foreign desktop restoration. The path
  cases cover EFC-05, strict UTF-8, nested encoding, NUL, malformed escapes,
  unpaired surrogates and limits. No tests removed.
- Independent Node assertions checked the built consumer through its next
  successful resolution, the desktop binding, a percent-encoded relative
  Unicode path with a fragment, a forbidden decoded fragment and error
  precedence. No book data was logged.
- Filtered `typecheck` passed for shared, EPUB and desktop. Prettier and
  ESLint passed on the twelve changed TypeScript files. No changes to
  schemas, generated contracts or validators, persisted formats, package
  entry points or dependencies. No full suites, UI, speech runtime, models
  or installer checks were needed.

### Acceptance

- [x] The same regression controller compared the original and stable
      sources and found no introduced regressions. Independent patch and
      integrated reviews returned APPROVE on the same candidate (SHA-256
      prefix `1cc31fcdf578` for the full binary diff before archival).
      No corrective changes were requested.
- [x] The coordinator verified the three steps, the sole intended API
      addition, the original error categories and the compiled consumer,
      then accepted and archived this plan. Updated the incoming link from
      [EXP-0019](EXP-0019-epub-preparation-and-reader-rendering.md).
