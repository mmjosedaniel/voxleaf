# ExecPlan EXP-0016 — Protect narration and EPUB replacement on failure

**Completed on 2026-12-14 against `bf48ceb`.** [PR #36](https://github.com/mmjosedaniel/voxleaf/pull/36)
merged into `main` as [`975c4ad`](https://github.com/mmjosedaniel/voxleaf/commit/975c4ad0ef20a984a7627e63e985b9b8c66979a7).
The four findings came from static inspection of `ffd7504`. The execution
record separates reproduction from verification.

## Outcome and scope

Keep healthy playback running when a known storage failure rules out a
language change. Give the reader a safe next action after a failed EPUB
replacement. Show the actual Chatterbox package state and explain when
activation is unavailable. Keep the [reader and Settings contract](../../product/reader-settings-and-playback-controls.md)
and [cleanup requirements](../../product/mvp.md#reliability).

Work on `codex/exp-0016-reader-and-narration-fixes`. Exclude general
refactoring, removal of the manual close path, changes to native admission,
package distribution, storage formats and the playback protocol.

## How to proceed

Read [AGENTS.md](../../../AGENTS.md) and the [review workflow](../../development/agentic-change-review.md).
Confirm the branch, actual base and local edits. Keep a recoverable baseline
including any existing work. Obtain a fresh `change_reviewer` plan review
and a `regression_controller` comparison before implementation. Keep one
writer at a time. Separate state and persistence work from UI changes.

For each finding, reproduce the user action on the original behavior with
the smallest relevant case. Prefer an existing test and synthetic inputs.
Record the expected and observed result. Change only confirmed defects.
If the contract already holds, record the counterexample and leave the
code alone. Distinguish a missing prerequisite from a disproved finding.
Continue independent cases and keep unresolved required work open.

## F01 — Language preference unavailable during playback

Trace [compatibility](../../../apps/desktop/src/tts/hardware-profile-compatibility.ts),
[Settings actions](../../../apps/desktop/src/settings/narration-settings-actions.ts),
[language controls](../../../apps/desktop/src/tts/controls/HardwareCompatibilityControls.tsx)
and the [write guard](../../../apps/desktop/src/persistence/preference-envelope.ts).

1. With a healthy narrator, make reading the language preference return
   `unavailable`. Attempt to switch languages. Observe the stop, save and
   refresh calls and the language shown. Compare successful and failed
   hardware checks where they derive `canPersistLanguage`.
2. Reject a known unwritable change before starting cleanup. Explain the
   storage problem separately from oversized or newer preferences. Preserve
   independent profile eligibility. Check the shared reset control against
   [partial reset behavior](../../product/reader-settings-and-playback-controls.md#preferences-and-reset).
   Distinguish a write that first fails after a valid selection.
3. Restore storage and recheck. The next valid change must verify cleanup,
   persist once and refresh the eligible voice for the current book.
   Closing Settings alone must not cancel it. Never start Play implicitly.

## F02 — Replacement after a failed publication close

Open A, inject a rejected close while replacing it with B, then try C.
Trace the [session](../../../apps/desktop/src/publication/publication-session.ts),
[open flow](../../../apps/desktop/src/publication/local-publication-open.ts),
[lifecycle](../../../apps/desktop/src/publication/reader-lifecycle.ts) and
[App](../../../apps/desktop/src/App.tsx). Distinguish publication cleanup
from narrator shutdown and ordinary failures reading B.

If the session retains a failed cleanup, surface the existing `close-failed`
message and block unsafe reopening. Never clear the failure simply to retry
or expose a private error. A superseded attempt must not replace newer state.
Show that an ordinary invalid file still permits opening a valid file and
that a fresh session can open a book. Label injected failures as such.

## F03 — Installed Chatterbox on an incompatible device

Compare [activation in Settings](../../../apps/desktop/src/settings/ReaderSettingsDialog.tsx)
with `selectProfile` for an installed, inactive package on a device known
to be incompatible. Explain the block and provide a way to recheck.
A rejected activation must not stop playback, write preferences, contact
the selection backend or consume recovery. Preserve access to removal.

Keep activation separate from acquisition and [healthy continuation](../../architecture/decisions/ADR-0065-validated-runtime-and-narration-boundaries.md#host-report-and-device-admission).
Preserve the [pending and busy behavior](EXP-0004-narration-corrections.md#stage-3--n02).
An in-progress check alone does not establish incompatibility.
After a compatible recheck, allow explicit activation and a separate Play.
Recheck ownership and eligibility after asynchronous work.

## F04 — First Settings read

Delay the first native response to the [optional client](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/apps/desktop/src/tts/transport/optional-chatterbox-client.ts)
and inspect the [rendered status](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/apps/desktop/src/tts/controls/OptionalChatterboxControls.tsx).
If an unanswered request displays a release decision, show a neutral
pending state until the first result. Respect a real `withheld` response,
an available or installed package, and a failed check with retry. Preserve
valid status during later polls. A late read must not replace newer user
actions. Keep the native wire states and consent flow unchanged.

## Essential checks and acceptance

Use [focused checks](../../development/testing.md#focused-test-commands).
Select affected cases with `pnpm.cmd --filter @voxleaf/desktop exec vitest run`
followed by the relevant paths below and a matching `-t` filter. Confirm the
intended cases actually ran. Reuse matching evidence across findings.

| Finding | Start with the smallest case that reaches the failure and next action |
| --- | --- |
| F01 | `src/settings/narration-settings-actions.test.ts` or `src/tts/hardware-profile-compatibility.test.ts`. Include the rendered storage message if changed. |
| F02 | `src/publication/local-publication-open.test.ts` with a real session and synthetic publication. Check the resulting Open control in `src/App.test.tsx` if needed. |
| F03 | `src/settings/ReaderSettingsDialog.test.tsx` with real eligibility data. Cover the action separately only if the dialog case stubs it. |
| F04 | `src/tts/controls/OptionalChatterboxControls.test.tsx` with a deferred client response. Include client ordering only if changed. |

Add a regression assertion only for a gap. Compare the actual failing
case before and after, then check the nearest working alternative. Run
a targeted type or rendered integration check when the changed boundary
requires it. Skip broad suites, real voice downloads, GPU runs and
installer builds for these desktop paths. Diagnose failures before retrying.

Repeat the comparison with the same `regression_controller` on the stable
patch and after corrections. Obtain independent patch and integrated reviews
from a fresh `change_reviewer` and `final_reviewer`. The coordinator checks
the final diff, guidance and [evidence](../../development/evidence-retention.md).
Follow [Git permissions](../../development/git-workflow.md). After acceptance,
[archive](../../../.agents/PLANS.md) only this plan and repair its links,
including the reference from [EXP-0017](EXP-0017-desktop-lifecycle-and-settings.md).

## Execution record

- [x] Started on the specified branch at `bf48ceb89eb3` with a clean index
      and worktree. Independent plan review APPROVE. The regression controller
      traced both preference reads, retained close failure, admission during
      recheck and first status publication. Preserve partial reset, stale
      intent guards, healthy continuation and request ordering.
- [x] F01 confirmed and fixed.
      Reproduced before production edits. With the language read unavailable
      and English Piper eligible, selecting Spanish began configuration,
      called Stop and attempted a write. Nothing was saved or refreshed.
      A failed detector also reported language storage as writable.
      Both paths now reject the change before cleanup. The independent
      profile and shared partial reset remain usable. Restoring storage
      and rechecking allowed Stop, one save and a Spanish voice refresh
      in order. A failure first discovered while writing still occurs after
      Stop and preserves the selected language.
- [x] F02 confirmed and fixed.
      Reproduced with a real session and an injected rejection closing A.
      Replacing A with B showed a generic internal failure, left Open enabled
      and read C on a late picker event. A fresh session rejected an invalid
      publication and could open C. The failure was in publication cleanup.
      Current close failures now require restart. The picker and late
      change handler both reject C. Obsolete reads stay cancelled.
- [x] F03 confirmed and fixed.
      Reproduced in mounted Settings. A synthetic report admitted Piper
      and rejected Chatterbox. Activate was enabled. The existing action
      rejected the incompatible choice without native selection, Stop or
      preference writes. Settings now uses the same admission decision and
      explains the recheck. Remove stays available. A pending probe retains
      compatible facts while Busy blocks activation. Healthy continuation,
      acquisition and the hardware thresholds are unchanged.
- [x] F04 confirmed and fixed.
      Reproduced by holding the first snapshot request. The release
      restriction appeared before native code supplied a decision.
      Only the renderer shows checking until the client publishes a result.
      A real withheld response survives a later pending poll, an installed
      result replaces it and a failed first check can retry to absent.
      Existing request ordering, explicit cleanup retry and consent remain.

### Verification

Windows, Node 24.18.0, pnpm 11.15.1, Vitest 5.0.5. All four findings
were reproduced before production edits. With the focused command above,
`-t 'EXP-0016 F0[12]'` on actions and App produced two failures. The three mounted
cases failed for the expected language, activation and first-read states.
Seven adjacent UI cases and twelve additional preservation cases passed.

- `pnpm.cmd --filter @voxleaf/desktop exec vitest run` on the eight
  affected test files passed 26 selected cases, including all five prior
  failures. The filter covered EXP-0016, VF-0127, partial reset, Settings
  closure, replacement, failed Stop, obsolete and failed reads, NSL-01,
  RAF-08, activation recovery, VF-0166, older refresh, SFA-03 and SAF-09.
  After simplifying the dialog fixture import, all six affected cases and
  the NSL-02 narrator attachment case passed. **27 distinct passing cases.**
- `pnpm.cmd --filter @voxleaf/desktop typecheck` and `pnpm.cmd exec eslint`
  on the changed sources passed. The same regression controller found
  no introduced regressions on source diff `565eec96709b` or after the
  fixture change on `53357dd38736` (SHA-256 of the binary Git diff for
  `apps/desktop/src` relative to the base).
- `pnpm.cmd --filter @voxleaf/desktop tauri build --no-bundle` built the
  executable (SHA-256 prefix `c4d2fca138fb`). Focused `node --input-type=module -`
  checks used this build and its frontend. Local inputs are retained in
  ignored `tmp/evidence/exp-0016/rendered-checks.md`.
- Chromium 156 used the existing synthetic service at 480 × 720. A delayed
  first read showed checking. At 4,096 MiB total and free, activation
  stayed blocked while Piper continued and Remove was enabled. With
  6,144 MiB total, 4,667 MiB free failed and 4,668 MiB passed. Recheck
  did not activate. Explicit activation preceded a separate simulated
  Play. Focus returned to Settings and the dialog fit its width.
- WebView2 and signed EdgeDriver 158.0.4370.61 with tauri-driver 2.0.6
  passed invalid then valid synthetic EPUB, narrow dialog, focus, injected
  language read failure, recovery and closing Settings immediately after
  selecting Spanish. Reopening showed Spanish without autoplay. The App
  test with Stop held (`close only`) verified closing during an outstanding
  change. In WebView2 the package check resolved to failed.
  A separate read confirmed native `tts-optional-profile-unavailable`
  with a visible retry. Neither run modified the package. Owned processes
  and temporary profiles were cleaned up.
- These checks establish renderer behavior and handling of native status.
  No installer, model download, real synthesis, GPU capacity measurement
  or physical 4 GB device test was performed.

### Acceptance

- [x] Independent patch review and integrated review both returned APPROVE
      for the same 16-file candidate (`ae92e5e35d7f`, SHA-256 of the
      binary Git diff before archival). No corrective requests remained.
      The coordinator verified the source, tests, frontend, executable,
      product guidance and evidence. The native timing claim above is
      limited to the observed sequence. Prettier, ESLint and Git whitespace
      checks passed on the affected inputs.
- [x] Accepted F01–F04 and archived this plan on 2026-12-14. Updated the
      link from [EXP-0017](EXP-0017-desktop-lifecycle-and-settings.md).
