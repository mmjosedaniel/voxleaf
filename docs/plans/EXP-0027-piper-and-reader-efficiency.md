# EXP-0027 — Reduce redundant Piper checks and reader work

**Planned.** Schedule separately after [EXP-0026](completed/EXP-0026-reader-narration-stability.md)
is integrated. The original observations came from [f3c7e41](https://github.com/mmjosedaniel/voxleaf/commit/f3c7e41887d1fdd443d1e54753e0fb4779726e1f).
Recheck them against the actual implementation base.

Reduce repeated profile verification and unnecessary table of contents
work where measurements justify a change. Simplify duplicated cleanup
without changing EPUB preparation behavior. Keep the existing architecture,
production dependencies, package contents, integrity checks and frozen inputs.
Runtime pruning, broad coordinator rewrites and new benchmark infrastructure
are outside this plan.

## Working agreements

Follow [AGENTS.md](../../AGENTS.md), the [plan rules](../../.agents/PLANS.md),
[refactoring guidance](../development/agentic-refactoring.md) and
[review workflow](../development/agentic-change-review.md). Check scope,
branch, HEAD and local changes. Preserve unrelated work. Use one writer
at a time and respect [Git authorization](../development/git-workflow.md).
Use the same `regression_controller` before edits and on the stable patch
for state, cancellation and component interactions. Select independent
reviews by risk. Use synthetic data and keep local measurements free of
book content, private paths and generated audio.

## 1. Measure the two suspected costs

- [ ] Trace a successful language change and a full settings reset from
  [settings actions](../../apps/desktop/src/settings/narration-settings-actions.ts)
  through [compatibility controls](../../apps/desktop/src/tts/controls/HardwareCompatibilityControls.tsx)
  and the [narrator](../../apps/desktop/src/tts/product-narration-coordinator.ts).
  Count actual [profile requests](../../apps/desktop/src/tts/transport/process-client.ts)
  per accepted action with an eligible voice and an open book. Distinguish
  hardware probes, availability, explicit rechecks and service startup.
  Determine whether both availability requests reach [package verification](../../apps/desktop/src-tauri/src/tts_release_core.rs).
- [ ] Measure elapsed time on a matching Windows packaged runtime if
  available. Record the build, voice, cache conditions and measurement
  window. Request counts alone cannot establish disk traffic or time saved.
  Keep any host limitation explicit.
- [ ] For the [table of contents](../../apps/desktop/src/reader/ReaderPublication.tsx),
  compare an ordinary synthetic book with a large valid navigation tree
  within [ingestion limits](../../packages/epub/src/security/ingestion-policy.ts).
  Count hidden tree renders or node visits across the same visual locator
  updates. Measure opening and interaction cost as a control. Use the
  [reader measurement guidance](../architecture/performance-budget.md#measuring-the-reader)
  and retain only a short before/after summary.

## 2. Give each successful settings action one availability check

- [ ] If duplication is confirmed, coordinate `refreshSelectedProfile`
  and `resetRecoveryEpisode` at the existing settings boundary. For a
  successful, uninterrupted language change or full reset with an eligible
  voice, verify one availability request for the current selection.
  Preserve the explicit recovery reset and its attempt budget, containment
  before mutation, the separate device recheck and partial reset behavior.
- [ ] Preserve cancellation and stale-result rejection across Stop, a
  newer selection, book replacement and close. Keep the independent
  pre-start check and [native launch validation](../../apps/desktop/src-tauri/src/tts_service_supervisor.rs).
  Never cache a previous integrity result across actions or bypass file
  verification. Confirm the next Play uses the selected voice.
- [ ] Reuse the [settings tests](../../apps/desktop/src/settings/narration-settings-actions.test.ts)
  and [coordinator harness](../../apps/desktop/src/tts/product-narration-coordinator.test.ts).
  Observe the call count across the actual UI and coordinator boundary,
  including the success callback. Select only affected rejection, partial
  reset or supersession cases to protect behavior that could change.

## 3. Avoid unnecessary rendering of a closed table of contents

- [ ] Change the tree only if stage 1 shows meaningful repeated work.
  Check the stability of nodes, target availability and callbacks. Prefer
  the smallest effective change, such as memoizing the tree with stable
  inputs. Skip the optimization if the benefit is negligible or uncertain.
- [ ] Repeat the same locator updates, then open the index, navigate and
  reopen it. Preserve keyboard focus, scroll position, unavailable targets,
  current book identity and navigation after replacement. Ensure the
  optimization does not merely move a delay to opening the index.

## 4. Simplify duplicated preparation cleanup

- [ ] Inspect the [publication owner](../../packages/epub/src/resource/opened-publication.ts)
  and [preparation terminology](../product/glossary.md#narration-terminology).
  If the same five fields still clear on failure, cancellation and close,
  extract one private operation inside the existing owner. Keep its call
  sites and ordering, including invalidation before cancellation, abort
  disposal and release of the active operation. Keep valid continuation
  data across successful batches.
- [ ] Reuse focused [public EPUB cases](../../packages/epub/src/resource/opened-publication.test.ts)
  for continuation, interrupted work and closure. Compare the next valid
  preparation after a recoverable interruption and rejection after close.
  Preserve bilingual normalization, locator ranges and work bounds.
  Limit other simplification to duplication exposed by the preceding
  changes. Keep unrelated coordinator and service responsibilities intact.

## 5. Compare outcomes and close

- [ ] Compare matching inputs on the original and final revisions. Record
  request counts, render work and measured timings separately. Revert only
  the experimental edits that failed to justify their cost. Remove temporary
  instrumentation. Explain decisions to keep existing behavior.
- [ ] Follow [focused checks](../development/testing.md#focused-test-commands).
  Select affected Vitest files and cases with `-t`, typecheck changed
  packages and refresh compiled package output before exercising consumers
  when necessary. Reuse matching evidence. Verify affected browser and
  Windows behavior without unrelated suites, installer lifecycle runs or
  a broad benchmark campaign.
- [ ] Update affected guidance, verify links and review the final diff.
  Record applicable regression, patch and integrated reviews, commands,
  results and limits here. Resolve findings before acceptance. Keep
  blocked work open. On completion move the plan to `completed/`, update
  links and record the PR and commit once merged.

## Execution record

Pending. The original code review supplied hypotheses only.
