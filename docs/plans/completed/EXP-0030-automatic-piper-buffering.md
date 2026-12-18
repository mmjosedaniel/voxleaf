# ExecPlan EXP-0030 — Start Piper automatically and keep a rolling audio reserve

**Completed · 2026-12-18.** [PR #55](https://github.com/mmjosedaniel/voxleaf/pull/55)
implements [ADR-0089](../../architecture/decisions/ADR-0089-automatic-piper-buffering.md).
See the [Windows measurements](#windows-observation) and
[final verification](#final-verification).

Branch `codex/exp-0030-automatic-piper-buffering` started at
[`6c7e31d`](https://github.com/mmjosedaniel/voxleaf/commit/6c7e31dc792dbf24bd251a8c52e2c9c1441a3e67)
after [EXP-0029](EXP-0029-simplify-reader-settings.md).

## Outcome and scope

Readers press Play without choosing how much audio to prepare. Start sooner,
limit work discarded on navigation and keep continuous speech on both local
Piper voices. Reuse the bounded FIFO, segmenter, player and scheduler. Keep
voice eligibility, the service protocol, packaging and dependencies unchanged.
Historical synthesis speeds motivate the change. Verify the result on desktop.

Follow the [project workflow](../../../AGENTS.md) and [review guide](../../development/agentic-change-review.md).
Before edits, confirm the checkout, trace Play through output and reset through
the next Play, and obtain a fresh plan review. Use the same `regression_controller`
before edits and on the stable patch. Agree on the scheduler snapshot and
settings interfaces. Hand off between `code_worker` for logic and
`presentation_worker` for UI with one writer at a time. The coordinator owns
integration, documentation, evidence and acceptance.

## Seven stages

### 1. Record the product decision

- [x] Add ADR-0089 to the [decision index](../../architecture/decisions/README.md).
  Identify the startup and refill rules it supersedes in
  [ADR-0004](../../architecture/decisions/ADR-0004-start-after-audio-lead.md)
  and [ADR-0015](../../architecture/decisions/ADR-0015-bounded-adaptive-qwen-demo-buffering.md).
  Retain the [complete-tail rule](../../architecture/decisions/ADR-0004-start-after-audio-lead.md#decision)
  and [capacity escape](../../architecture/decisions/ADR-0057-reader-acquisition-correctness.md#capacity-escape).
  Distinguish the new Piper policy from the [frozen demo](../../architecture/adaptive-buffer-authority-v1.md).
  Align the startup invariant in `AGENTS.md` without changing workflow rules.

### 2. Separate startup, background generation and recovery

- [x] In `apps/desktop/src/tts/`, update `adaptive-buffer-authority.ts`,
  `adaptive-buffer-scheduler.ts` and `adaptive-preparation.ts` together.
  The current `refillResumeMs` serves both production and recovery. Give
  each decision an explicit target and keep estimates consistent with it.
  Measure contiguous, unplayed audio for the active generation in
  [effective listening time](../../product/glossary.md#speech-and-audio).

| Event | Automatic policy |
| --- | --- |
| Play or a fresh start | Start as soon as at least 3 s are playable. Add no timer. Continue filling while playing. |
| Remaining lead below 15 s | Request the next whole unit when eligible. Reassess after each result and as audio plays. Stop requesting at or above 15 s or when text is exhausted. |
| Lead crosses down to 2 s or less | Warn only if more audio is needed. Keep playing without adding a delay. |
| Actual underrun | Resume automatically at 3 s. Keep voluntary Pause and Resume independent of this gate. |
| Complete shorter remainder | Satisfy the startup or recovery gate even below 3 s. Finish after the last unit. An empty pending queue alone cannot establish completion. |

- [x] At 1×, a 20 s unit needs another request just after 5 s of playback
  if more text exists. Allow the next complete unit to exceed the soft
  target. Never split or pad speech to hit it. Keep at most one synthesis in flight,
  existing frame, byte and count limits, bounded work during Pause and
  exactly-once release on consumption or invalidation. Preserve speed
  changes, semantic pauses, highlighting and heard-position persistence.
  Invalidate stale work before cancellation on Stop, Cancel start, seek,
  chapter, voice, book or session change.

### 3. Retire the startup preference end to end

- [x] Trace `AdaptiveBufferStartMode` through the coordinator, `App.tsx`,
  settings effects, fallback paths and `narration-settings-actions.ts`.
  Remove mode branches, targets by minute, selection state and the dedicated
  preference repository. Ignore the legacy `voxleaf.narration.start-preference`
  key without reading, overwriting or deleting it. Preserve shared storage.
- [x] Remove the obsolete reset step and its success and recovery conditions.
  Keep confirmation, safe stop, pending protection, partial failure handling
  and voice recheck. Reset restores English narration and 1× speed. Preserve
  unrelated preferences, protected values, positions and recovery limits.

### 4. Simplify Settings and the player

- [x] Remove `NarrationStartPreferenceControls`, its duration selector,
  startup labels in the player and obsolete reset copy in English and Spanish.
  Keep voice, speed, diagnostics, meaningful preparation and buffering feedback,
  Cancel start until confirmed output, Stop and actionable errors. Check
  keyboard focus, compact layouts and the reading-only browser preview.

### 5. Remove obsolete code and checks

- [x] Check consumers before removing unused styles, translations, fixtures,
  helpers and mode-only tests. Adapt shared assertions, browser journeys and
  `apps/desktop/scripts/native-smoke/tts-scenarios.mjs` where they rely on
  retired selectors or timing. Preserve independent coverage of cancellation,
  cleanup, reset and the next Play. Keep frozen benchmarks and provenance intact.

### 6. Align current guidance and diagrams

- [x] Reconcile the [MVP](../../product/mvp.md), glossary, [performance budget](../../architecture/performance-budget.md),
  [reader controls](../../product/reader-settings-and-playback-controls.md),
  Windows guide, walkthroughs, troubleshooting and affected diagrams or images.
  Explain ready audio separately from elapsed startup time. Check active
  references and links. Preserve completed plans and historical measurements.

### 7. Verify the change and show the result

- [x] Use only [essential checks](../../development/testing.md). Reuse existing
  cases and matching evidence. Select affected tests by file and case.
  Avoid full suites, installer builds and benchmark campaigns.

| Evidence | Outcomes to verify |
| --- | --- |
| Focused scheduler and coordinator cases | Verify the boundaries above, a whole-unit overshoot, a short ending, recovery after a forced empty queue, release and rejection of stale results followed by successful Play. |
| Focused settings or browser cases | A saved Prepared choice cannot delay Play. Startup choices and mode labels are gone. Cancelling reset preserves playback. Confirmed reset and partial failure keep the remaining preferences accurate. |
| One isolated [Windows walkthrough](../../development/setup.md#daily-launch) | Use a [synthetic EPUB](../../portfolio/try-voxleaf.md#generate-only-the-sample-epub) with Joe and Davefx at 1×. Capture cold and warm starts, several refills over at least one continuous minute, Pause and Resume, a navigation or Stop and the next Play. Record command-to-output time, initial lead, underruns and involuntary buffering against the 5 s per minute allowance. Separate measured output from listening or simulation. |

- [x] End the execution reply with embedded screenshots of Windows Settings
  without the selector, reset confirmation and the player during narration.
  Include a narrow view and cover both interface languages across the set.
  Label host, state and size. Keep evidence local under `tmp/evidence/EXP-0030/`.
  Exclude personal paths, private books, audio and unrelated windows.
- [x] Obtain independent patch and integrated reviews. Record results,
  limitations and verdicts below. Fix findings and recheck only affected
  paths. Keep blocked work open. After acceptance, follow the
  [plan lifecycle](../../../.agents/PLANS.md) and repair links after moving.
  [Git operations](../../development/git-workflow.md) require separate authorization.

## Execution record

Started at clean `23e5962`. Independent plan review approved the seven stages.
The regression controller traced Play through confirmed output and reset
through the next Play before implementation. The native smoke report and
its memory and refill observations also consume the retired modes.
[ADR-0089](../../architecture/decisions/ADR-0089-automatic-piper-buffering.md) separates
the 3 s output gate from the 15 s production target. Only the product
invariant changed in the project instructions.

### Implementation and targeted checks · 2026-12-18

The logic and presentation workers handed off one working tree in sequence.
The scheduler compares unrounded effective lead, including the committed
rate of the current unit. The reported millisecond values round down.
The coordinator retains one synthesis slot and invalidates work before
cancellation. The player shows the current gate or reserve and keeps the
output confirmation boundary for Cancel start. Settings and reset no
longer depend on startup storage. Updated the native smoke observations,
current guides and diagrams. Kept historical measurements and frozen inputs.

- Selected desktop `vitest run <files> -t <cases>` runs covered the scheduler,
  resource limits, estimates, PCM, rate changes, coordinator, hydration,
  reset, Settings, player and position bridge. Checked adjacent frames at
  3, 15 and 2 seconds, complete tails, capacity, forced starvation, release,
  stale results, cancellation and another Play. The first logic run exposed
  an 8 + 8 second fixture already above the reserve and two obsolete reset
  expectations. Corrected the inputs and checked all affected cases again.
  The 75% rate case now expects 126 ms for a 334 ms effective deficit at
  0.5 real-time factor. The low-audio assertion runs during playback.
  All selected cases passed after correction.
- Desktop `playwright test --grep` passed 16 targeted Chromium cases.
  These exercised the reading-only preview and simulated desktop, including
  a real audio worklet with synthetic input. Covered legacy ten-minute
  preference access traps, cancelled, successful and partial resets,
  protected values, rate changes, forced underrun and the next action.
  Two targeted `node --test --test-name-pattern` native report cases passed.
  Desktop `tsc --noEmit`, scoped ESLint and Prettier passed.
- Independent patch review requested removal of three retired fields in a
  position snapshot fixture. The original regression controller found the
  same gap. Removed them and rechecked three position persistence cases,
  types, lint and formatting. Patch re-review returned **APPROVE**.
  No runtime code changed in that correction.

### Windows observation

Ran `pnpm.cmd dev:desktop` with an isolated WebView2 profile, the local
Piper voices and an extended synthetic bilingual sample at 1×. The player
reported command-to-first-output time and initial playable lead separately.
Each row is one observation at 960 × 720. Stop terminates the service, so
the repeat Play used a warm application with a fresh Piper process.
Operating system caches were uncontrolled.

| Voice | First Play / lead | Repeat Play / lead | Rendered interval | Additional units | Underruns / involuntary wait |
| --- | --- | --- | --- | --- | --- |
| Joe | 6,002 / 4,295 ms | 3,005 / 3,645 ms | 61,154 ms | 16 | 0 / 0 ms |
| Davefx | 3,501 / 4,597 ms | 3,205 / 6,443 ms | 61,245 ms | 14 | 0 / 0 ms |

After replenishment the sampled reserve reached 20,932 and 21,048 ms,
respectively. Intentional transitions accounted for 7,350 and 6,450 ms
separately. Both windows stayed within the 5 s/min involuntary allowance.
Pause held progress still. Resume retained the same Piper instance and
showed advancing frames after 195 and 155 ms respectively, measured from
the click to the first observed change. Stop left no active instance.

At 320 × 480 Cancel had focus, Escape restored the reset trigger, and
confirmation restored English and 1× with the former preference intact.
Changed chapters, cancelled startup before output and played again with
highlighting (3,258 ms to output, 4,342 ms lead). The narrow player fit.
The application exited and the temporary test profile was removed.

WebView2 was muted. These observations establish rendered output and
progress only. They cannot establish perceptual quality or performance
on other machines. Recovery from exhaustion was forced in focused checks.
No natural underrun occurred in the Windows sample. No full suite,
installer or benchmark campaign ran. Local captures and observations are
under `tmp/evidence/EXP-0030/`, outside version control.

### Initial acceptance · 2026-12-18

The same regression controller compared the baseline with the corrected
patch and found no remaining regression. Independent plan, patch and
integrated reviews returned **APPROVE**. The coordinator accepted all
seven stages after checking the measurements, both interface languages,
the narrow confirmation and the active player captures. These are local
development results. The initial implementation was published as
[`0a2d19c`](https://github.com/mmjosedaniel/voxleaf/commit/0a2d19cb1643fde402cc0cd056ec03e1bd4591cd).

The candidate stayed unchanged through the final reviews. The tracked
binary diff against `23e5962`, excluding plan records, had SHA-256
`cc535762884044f021abb101802e598ccc0581eb09481ce388d26db3fd0b3079`.
The new ADR-0089 had Git blob ID `dcff10d38dc396ab40012039bc481bf4cb42bace`.
The plan moved to the completed directory with its relative links updated.

### Stage 5 follow-up · 2026-12-18

This follow-up starts from `0a2d19c` on [PR #55](https://github.com/mmjosedaniel/voxleaf/pull/55).
The original Windows measurements and Chromium results above belong to
that implementation and cover the unchanged playback and settings paths.

- Removed the historical 16,610 ms Qwen restart estimate. It affected the
  displayed estimate only. A stopped service now leaves the wait unknown.
  Ready and generating services use up to eight accepted timings from the
  current run, the selected speed and the remaining deficit. Starting a
  replacement run still clears the observations. Removed the unused
  playback state input from the estimator.
- The fixed 1× fields and experimental boundary wait had no runtime consumers.
  Removed their configuration and exclusive assertions. The six V3 rates,
  volume controls, semantic transition pauses and resource limits remain
  unchanged. Replaced the historical timing fixtures with service transitions
  and a synthetic producer supplying 250 ms of audio every 500 ms. After
  depletion, 2,750 ms stayed buffered and 3,000 ms allowed the next frame.
  The simulated refill took 6,000 ms. Frozen benchmarks were left intact.
- [Foundation checks on the original commit](https://github.com/mmjosedaniel/voxleaf/actions/runs/50331925183)
  failed VF-0053 and RAF-14 on Ubuntu and Windows. Both reproduced locally
  before the fixture changes. RAF-14 now uses a four-second unit so another
  synthesis can start below the reserve. VF-0053 waits for accepted successors.
  Its first retry exposed a fake client releasing a newer pending unit while
  retiring an older one. The fake now checks ownership like the production
  audio sink. Scene timing, late audio cleanup, recovery and next Play
  assertions remain in place.

Focused desktop Vitest checks covered the estimator, volume and rates,
scheduler traces, the calculating message, PCM transitions, RAF-05,
RAF-14 and VF-0053. The first selection passed 19 of 20 cases. After the
fake client fix, all 12 coordinator cases below passed, including all five
VF-0053 variants. The selections overlap. From `apps/desktop`, reproduce
the final coordinator check with

```powershell
node ../../node_modules/vitest/vitest.mjs run src/tts/product-narration-coordinator.test.ts -t "VF-0053 retains scene handoff|RAF-05 automatic refill|VAF H8 plays and releases|replays a failed audible segment from its start"
```

Desktop `tsc --noEmit`, scoped ESLint and Prettier passed. This follow-up
used synthetic tests. No new visual walkthrough, full local suite, benchmark
or installer build ran.

The same regression controller checked the baseline and the stable patch
with no outstanding findings. Independent patch and integrated reviews
returned **APPROVE**. The coordinator accepted the follow-up. The six-file
TTS diff against `0a2d19c` had SHA-256
`effef4e44e7971828890b80fdbc96d6c548471c5be4db39c7f647895bd9a071e`.
The stage 5 follow-up was published as
[`da85f5d`](https://github.com/mmjosedaniel/voxleaf/commit/da85f5d1a2c1e598f33c5bc996b6c94315a215cf).

### PR #55 browser follow-up · 2026-12-18

[Windows frontend on `da85f5d`](https://github.com/mmjosedaniel/voxleaf/actions/runs/50336376742/job/155277139052)
passed all 1,130 desktop Vitest checks, then failed three of 101 Chromium
cases. A local run of those three reproduced the first two failures.

- The timing line grew the compact player beyond its minimum height. At
  1600 × 900, Stop changed the reading viewport from 711 to 713 px. Reduced
  vertical padding to fit that line. The viewport now stays at 713 px
  through Pause, Resume, Stop and delayed scroll delivery.
- CHAT-AUDIT now uses four-second synthetic units. The first three leave
  room for a fourth request under the 15-second reserve. Both fallback
  spine entries and the active service recheck remain covered.
- The hosted trace showed the delayed image mounting, then returning to
  its placeholder as it left the loading range. Moved it three sentences
  into the same synthetic paragraph, above the seventh spoken segment.
  The image shrank, the heard offset stayed at 607 through resize and
  reopen, and manual movement saved a new location.

In `apps/desktop`, the focused Playwright run covered the three failures,
both CFR-17 scroll variants and the companion FSF-VF-0074 case. All six
passed in Chromium with simulated narration. Assertions and timeouts were
unchanged. Desktop type checking, scoped ESLint and Prettier passed.

```powershell
node node_modules/@playwright/test/cli.js test --trace on --grep 'five-pass 5.1 preserves the heard checkpoint when Stop precedes follow settlement|CHAT-AUDIT shared fallback|FSF-VF-0074 late image layout|CFR-17 arbitration before the second follow frame|FSF-VF-0074 bounded mounted Stop'
```

The same regression controller reviewed the baseline and corrected patch
with no open findings. Independent patch review returned **APPROVE**.
The coordinator verified the integrated Chromium journeys and traces.

## Final verification

All seven stages and both follow-ups are complete. The final code change
[`75841f3`](https://github.com/mmjosedaniel/voxleaf/commit/75841f30f506cbdd433f0d8a411ad3f0f7ba2686)
kept the reading area stable on Stop and corrected the two browser fixtures.
All five GitHub checks passed on that commit.

| Check | Evidence |
| --- | --- |
| [Windows frontend](https://github.com/mmjosedaniel/voxleaf/actions/runs/50362238537/job/155367002365) | 1,130 desktop Vitest cases and 101 Chromium cases passed, including the three previous failures. |
| [Windows native](https://github.com/mmjosedaniel/voxleaf/actions/runs/50362238537/job/155367002139) | The desktop build and WebView2 startup check passed. |
| [Ubuntu portable](https://github.com/mmjosedaniel/voxleaf/actions/runs/50362238537/job/155367001864) and [Ubuntu Rust](https://github.com/mmjosedaniel/voxleaf/actions/runs/50362238537/job/155367002363) | Both foundation jobs passed. |
| [Production dependency graphs](https://github.com/mmjosedaniel/voxleaf/actions/runs/50362238404/job/155367000867) | The release dependency audit passed. |

The [Windows walkthrough](#windows-observation) measured rendered progress
with both voices on one machine. Recovery after an empty queue was exercised
with synthetic audio. Listening quality and installer behavior remain outside
the scope of this verification.
