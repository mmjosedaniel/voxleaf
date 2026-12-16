# EXP-0027 — Reduce redundant Piper checks and reader work

**Completed locally on 2026-12-16.** Based on the integrated result of
[EXP-0026](EXP-0026-reader-narration-stability.md).

Reduce repeated profile verification and unnecessary table of contents
work where measurements justify a change. Simplify duplicated cleanup
without changing EPUB preparation behavior. Keep the existing architecture,
production dependencies, package contents, integrity checks and frozen inputs.
Runtime pruning, broad coordinator rewrites and new benchmark infrastructure
are outside this plan.

## Working agreements

Follow [AGENTS.md](../../../AGENTS.md), the [plan rules](../../../.agents/PLANS.md),
[refactoring guidance](../../development/agentic-refactoring.md) and
[review workflow](../../development/agentic-change-review.md). Check scope,
branch, HEAD and local changes. Preserve unrelated work. Use one writer
at a time and respect [Git authorization](../../development/git-workflow.md).
Use the same `regression_controller` before edits and on the stable patch
for state, cancellation and component interactions. Select independent
reviews by risk. Use synthetic data and keep local measurements free of
book content, private paths and generated audio.

## 1. Measure the two suspected costs

- [x] Trace a successful language change and a full settings reset from
  [settings actions](../../../apps/desktop/src/settings/narration-settings-actions.ts)
  through [compatibility controls](../../../apps/desktop/src/tts/controls/HardwareCompatibilityControls.tsx)
  and the [narrator](../../../apps/desktop/src/tts/product-narration-coordinator.ts).
  Count actual [profile requests](../../../apps/desktop/src/tts/transport/process-client.ts)
  per accepted action with an eligible voice and an open book. Distinguish
  hardware probes, availability, explicit rechecks and service startup.
  Determine whether both availability requests reach [package verification](../../../apps/desktop/src-tauri/src/tts_release_core.rs).
- [x] Measure elapsed time on a matching Windows packaged runtime if
  available. Record the build, voice, cache conditions and measurement
  window. Request counts alone cannot establish disk traffic or time saved.
  Keep any host limitation explicit.
- [x] For the [table of contents](../../../apps/desktop/src/reader/ReaderPublication.tsx),
  compare an ordinary synthetic book with a large valid navigation tree
  within [ingestion limits](../../../packages/epub/src/security/ingestion-policy.ts).
  Count hidden tree renders or node visits across the same visual locator
  updates. Measure opening and interaction cost as a control. Use the
  [reader measurement guidance](../../architecture/performance-budget.md#measuring-the-reader)
  and retain only a short before/after summary.

## 2. Give each successful settings action one availability check

- [x] If duplication is confirmed, coordinate `refreshSelectedProfile`
  and `resetRecoveryEpisode` at the existing settings boundary. For a
  successful, uninterrupted language change or full reset with an eligible
  voice, verify one availability request for the current selection.
  Preserve the explicit recovery reset and its attempt budget, containment
  before mutation, the separate device recheck and partial reset behavior.
- [x] Preserve cancellation and stale-result rejection across Stop, a
  newer selection, book replacement and close. Keep the independent
  pre-start check and [native launch validation](../../../apps/desktop/src-tauri/src/tts_service_supervisor.rs).
  Never cache a previous integrity result across actions or bypass file
  verification. Confirm the next Play uses the selected voice.
- [x] Reuse the [settings tests](../../../apps/desktop/src/settings/narration-settings-actions.test.ts)
  and [coordinator harness](../../../apps/desktop/src/tts/product-narration-coordinator.test.ts).
  Observe the call count across the actual UI and coordinator boundary,
  including the success callback. Select only affected rejection, partial
  reset or supersession cases to protect behavior that could change.

## 3. Avoid unnecessary rendering of a closed table of contents

- [x] Change the tree only if stage 1 shows meaningful repeated work.
  Check the stability of nodes, target availability and callbacks. Prefer
  the smallest effective change, such as memoizing the tree with stable
  inputs. Skip the optimization if the benefit is negligible or uncertain.
- [x] Repeat the same locator updates, then open the index, navigate and
  reopen it. Preserve keyboard focus, scroll position, unavailable targets,
  current book identity and navigation after replacement. Ensure the
  optimization does not merely move a delay to opening the index.

## 4. Simplify duplicated preparation cleanup

- [x] Inspect the [publication owner](../../../packages/epub/src/resource/opened-publication.ts)
  and [preparation terminology](../../product/glossary.md#narration-terminology).
  If the same five fields still clear on failure, cancellation and close,
  extract one private operation inside the existing owner. Keep its call
  sites and ordering, including invalidation before cancellation, abort
  disposal and release of the active operation. Keep valid continuation
  data across successful batches.
- [x] Reuse focused [public EPUB cases](../../../packages/epub/src/resource/opened-publication.test.ts)
  for continuation, interrupted work and closure. Compare the next valid
  preparation after a recoverable interruption and rejection after close.
  Preserve bilingual normalization, locator ranges and work bounds.
  Limit other simplification to duplication exposed by the preceding
  changes. Keep unrelated coordinator and service responsibilities intact.

## 5. Compare outcomes and close

- [x] Compare matching inputs on the original and final revisions. Record
  request counts, render work and measured timings separately. Revert only
  the experimental edits that failed to justify their cost. Remove temporary
  instrumentation. Explain decisions to keep existing behavior.
- [x] Follow [focused checks](../../development/testing.md#focused-test-commands).
  Select affected Vitest files and cases with `-t`, typecheck changed
  packages and refresh compiled package output before exercising consumers
  when necessary. Reuse matching evidence. Verify affected browser and
  Windows behavior without unrelated suites, installer lifecycle runs or
  a broad benchmark campaign.
- [x] Update affected guidance, verify links and review the final diff.
  Record applicable regression, patch and integrated reviews, commands,
  results and limits here. Resolve findings before acceptance. Keep
  blocked work open. On completion move the plan to `completed/`, update
  links and record the PR and commit once merged.

## Execution record

### Piper availability on Windows

Compared clean `main` at [a2991d8](https://github.com/mmjosedaniel/voxleaf/commit/a2991d8052323e5d35a29a3479f3dbe5b98a1d1c)
with the local patch on 2026-12-16. Both used Node 24.18.0, Corepack
pnpm 11.15.1, Windows build 26300, WebView2 159.0.4402.55 and
`pnpm.cmd --filter @voxleaf/desktop exec tauri build --no-bundle`.
The optimized executables had SHA-256 prefixes `8D4A44A59881` and
`6283B6CAB624`. The same packaged Piper core next to each executable
matched the trusted manifest (`EDD750E1C2D4`, 2,019 payload files).

With a synthetic book open, an eligible CPU voice and a disposable profile,
a temporary WebDriver probe counted native IPC requests and timed each click
through the final successful availability response. It waited for the selected
voice, enabled controls and completion of outstanding calls. Each run alternated
three switches to Spanish and three full resets to English. Timing began after a
successful opening check in English. OS caches were neither flushed nor
measured.

| Action | Availability requests per action | Elapsed ms before | Elapsed ms after | Median ms |
| --- | --- | --- | --- | --- |
| Spanish (davefx) | 2 → 1 | 1991, 1945, 1585 | 776, 776, 777 | 1945 → 776 |
| Reset to English (joe) | 2 → 1 | 2018, 1635, 2026 | 781, 772, 942 | 2018 → 781 |
| Manual device recheck (joe) | 1 → 1 | 874 | 790 | Single control |

Each settings action made one hardware probe. Each availability request
had its own reservation. No service started during these actions. Originally
the narration controls called `resetRecoveryEpisode` after the settings action
had already awaited `refreshSelectedProfile`. The successful native requests
go through `ExactRuntime::for_profile_cancellable` and `verify_package`, which
checks the trusted manifest and hashes the payload files. This trace and
the observed IPC counts establish repeated verification. They do not
measure physical disk reads or isolate the time spent hashing.

The settings action now finishes a current, successful change with the
same availability result. A partial reset can still refresh a restored
language while retaining the previous recovery budget. Manual device checks
remain independent. On both builds, Play reached `playing` with davefx
after the third switch. After Stop and the third reset, we ran the manual
device check and played with joe. Each start had a new hardware probe, one
fresh availability check and one service launch. Native launch validation
remains independent.
Both sessions stopped and cleaned up. The patched WebView2 session also
verified book replacement, an unavailable entry, focus, scroll retention
and navigation in the new book.

### Table of contents

In Chromium 160.0.8195.19 at 1280 × 720 with reduced motion, the production
build used an in-memory visit counter in `NavigationNodeElement`. Each
synthetic book had 120 headings and paragraphs and one unavailable target.
Twelve 250 px scroll steps each committed a new visual locator. Timings are
medians in milliseconds from the locator update to its React layout effect,
or from click to layout read across five open, select and reopen cycles.

| Entries | Hidden node visits | Update | Open | Select | Reopen |
| --- | --- | --- | --- | --- | --- |
| 16 | 192 → 0 | 0.35 → 0.25 | 1.9 → 1.0 | 1.9 → 1.7 | 3.3 → 0.9 |
| 3,000 | 36,000 → 0 | 1.90 → 0.15 | 39.6 → 33.0 | 13.2 → 6.0 | 46.2 → 33.7 |

The large tree justified memoizing its root. Nodes and target records
belong to the publication. The callback reads the mounted panel's visibility
at activation. Opening it still incurs layout cost. The same checks passed
for target focus, returning focus on close, retained scroll, the disabled
target and navigation in the replacement book. These samples do not measure
initial book opening or establish a general latency guarantee.

### EPUB preparation

The three sites cleared the same five fields. `clearNarrationCheckpoint`
now does that work after a failed result, in interrupted cleanup and on
close. The calls keep their positions relative to invalidation, abort,
signal disposal and ownership release. Successful batches retain their
continuation. The public cases cover bounded bilingual preparation,
continuation, an interrupted retry and refusal after close.

### Focused verification

From the repository root, run `pnpm.cmd build:packages` before testing the
reader. The original filters exercised six EPUB and 18 desktop cases on the
base. The patch passed the same selection with the extended recovery
case, plus three desktop cases for supersession, settings cleanup and
obsolete availability (21 desktop cases total). The last two alternatives
in the desktop filter select the extra coverage by title.

```powershell
pnpm.cmd --filter @voxleaf/epub exec vitest run src/resource/opened-publication.test.ts -t 'B02 cancels cold reconstruction|publishes frozen prepared batches|aborts and awaits active narration|returns closed content-free failures|combines bilingual English normalization'
pnpm.cmd --filter @voxleaf/desktop exec vitest run src/settings/narration-settings-actions.test.ts src/tts/product-narration-coordinator.test.ts src/reader/ReaderPublication.test.tsx -t 'language awaits stop, selection|reset awaits playback|reset aggregates start|propagates refresh rejection|NCC-02 keeps a spent|NLC-03 (settles a recheck|ignores a delayed)|rechecks native runtime configuration immediately|preserves TOC order|CAF-R2.5|R8-04 keyboard|N01 bounds (superseded|settings) cleanup|does not let an obsolete availability result replace the selected profile'
pnpm.cmd --filter @voxleaf/desktop exec playwright test reader-narration-bugfixes.smoke.spec.ts --grep 'SPM-01/02'
```

The extended Chromium case failed on both duplicate request counts before
the fix. It passed after the change, including a partial write failure,
recovery, a fresh preflight for both voices and Play immediately after reset.
The coordinator case also checks that superseded or obsolete settings
work leaves a spent recovery attempt unchanged.
`pnpm.cmd --filter @voxleaf/epub typecheck` and
`pnpm.cmd --filter @voxleaf/desktop typecheck` passed, as did scoped Prettier
and ESLint. Temporary probes, profiles and the matching test driver were
removed. No installer, full suite or benchmark campaign ran. Playback state
and voice identity were verified without evaluating audio quality.

### Acceptance

Independent plan, patch and integrated reviews approved the change. The
same regression controller compared the original interactions with the
stable patch and approved it. The eight source, test and product guidance
files retained the same SHA-256 aggregate (`4B83F0508718`) throughout patch
and integrated review. No findings remain open. Acceptance is local on
`main`. Record the PR and merge commit after integration.
