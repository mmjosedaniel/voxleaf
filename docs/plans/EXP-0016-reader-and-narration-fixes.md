# ExecPlan EXP-0016 — Protect narration and EPUB replacement on failure

**Planned.** The four findings below come from static inspection of
`ffd7504`. None has a recorded runtime reproduction for this plan.

## Outcome and scope

Keep healthy playback running when a known storage failure rules out a
language change. Give the reader a safe next action after a failed EPUB
replacement. Show the actual Chatterbox package state and explain when
activation is unavailable. Keep the [reader and Settings contract](../product/reader-settings-and-playback-controls.md)
and [cleanup requirements](../product/mvp.md#reliability).

Work on `codex/exp-0016-reader-and-narration-fixes`. Exclude general
refactoring, removal of the manual close path, changes to native admission,
package distribution, storage formats and the playback protocol.

## How to proceed

Read [AGENTS.md](../../AGENTS.md) and the [review workflow](../development/agentic-change-review.md).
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

Trace [compatibility](../../apps/desktop/src/tts/hardware-profile-compatibility.ts),
[Settings actions](../../apps/desktop/src/settings/narration-settings-actions.ts),
[language controls](../../apps/desktop/src/tts/HardwareCompatibilityControls.tsx)
and the [write guard](../../apps/desktop/src/persistence/preference-envelope.ts).

1. With a healthy narrator, make reading the language preference return
   `unavailable`. Attempt to switch languages. Observe the stop, save and
   refresh calls and the language shown. Compare successful and failed
   hardware checks where they derive `canPersistLanguage`.
2. Reject a known unwritable change before starting cleanup. Explain the
   storage problem separately from oversized or newer preferences. Preserve
   independent profile eligibility. Check the shared reset control against
   [partial reset behavior](../product/reader-settings-and-playback-controls.md#preferences-and-reset).
   Distinguish a write that first fails after a valid selection.
3. Restore storage and recheck. The next valid change must verify cleanup,
   persist once and refresh the eligible voice for the current book.
   Closing Settings alone must not cancel it. Never start Play implicitly.

## F02 — Replacement after a failed publication close

Open A, inject a rejected close while replacing it with B, then try C.
Trace the [session](../../apps/desktop/src/publication/publication-session.ts),
[open flow](../../apps/desktop/src/publication/local-publication-open.ts),
[lifecycle](../../apps/desktop/src/publication/reader-lifecycle.ts) and
[App](../../apps/desktop/src/App.tsx). Distinguish publication cleanup
from narrator shutdown and ordinary failures reading B.

If the session retains a failed cleanup, surface the existing `close-failed`
message and block unsafe reopening. Never clear the failure simply to retry
or expose a private error. A superseded attempt must not replace newer state.
Show that an ordinary invalid file still permits opening a valid file and
that a fresh session can open a book. Label injected failures as such.

## F03 — Installed Chatterbox on an incompatible device

Compare [activation in Settings](../../apps/desktop/src/settings/ReaderSettingsDialog.tsx)
with `selectProfile` for an installed, inactive package on a device known
to be incompatible. Explain the block and provide a way to recheck.
A rejected activation must not stop playback, write preferences, contact
the selection backend or consume recovery. Preserve access to removal.

Keep activation separate from acquisition and [healthy continuation](../architecture/decisions/ADR-0065-validated-runtime-and-narration-boundaries.md#host-report-and-device-admission).
Preserve the [pending and busy behavior](completed/EXP-0004-narration-corrections.md#stage-3--n02).
An in-progress check alone does not establish incompatibility.
After a compatible recheck, allow explicit activation and a separate Play.
Recheck ownership and eligibility after asynchronous work.

## F04 — First Settings read

Delay the first native response to the [optional client](../../apps/desktop/src/tts/optional-chatterbox-client.ts)
and inspect the [rendered status](../../apps/desktop/src/tts/OptionalChatterboxControls.tsx).
If an unanswered request displays a release decision, show a neutral
pending state until the first result. Respect a real `withheld` response,
an available or installed package, and a failed check with retry. Preserve
valid status during later polls. A late read must not replace newer user
actions. Keep the native wire states and consent flow unchanged.

## Essential checks and acceptance

Use [focused checks](../development/testing.md#focused-test-commands).
Select affected cases with `pnpm.cmd --filter @voxleaf/desktop exec vitest run`
followed by the relevant paths below and a matching `-t` filter. Confirm the
intended cases actually ran. Reuse matching evidence across findings.

| Finding | Start with the smallest case that reaches the failure and next action |
| --- | --- |
| F01 | `src/settings/narration-settings-actions.test.ts` or `src/tts/hardware-profile-compatibility.test.ts`. Include the rendered storage message if changed. |
| F02 | `src/publication/local-publication-open.test.ts` with a real session and synthetic publication. Check the resulting Open control in `src/App.test.tsx` if needed. |
| F03 | `src/settings/ReaderSettingsDialog.test.tsx` with real eligibility data. Cover the action separately only if the dialog case stubs it. |
| F04 | `src/tts/OptionalChatterboxControls.test.tsx` with a deferred client response. Include client ordering only if changed. |

Add a regression assertion only for a gap. Compare the actual failing
case before and after, then check the nearest working alternative. Run
a targeted type or rendered integration check when the changed boundary
requires it. Skip broad suites, real voice downloads, GPU runs and
installer builds for these desktop paths. Diagnose failures before retrying.

Repeat the comparison with the same `regression_controller` on the stable
patch and after corrections. Obtain independent patch and integrated reviews
from a fresh `change_reviewer` and `final_reviewer`. The coordinator checks
the final diff, guidance and [evidence](../development/evidence-retention.md).
Follow [Git permissions](../development/git-workflow.md). After acceptance,
[archive](../../.agents/PLANS.md) only this plan and repair its links,
including the reference from [EXP-0017](EXP-0017-desktop-lifecycle-and-settings.md).

## Execution record

- [ ] Record the actual base, local work, plan review and regression baseline.
- [ ] F01 — Record evidence, disposition and recovery after a fresh read.
- [ ] F02 — Record failure classification and the next permitted open.
- [ ] F03 — Record the activation decision and recheck.
- [ ] F04 — Record the initial, resolved and retry states.
- [ ] Record essential commands, results, limits, review verdicts and acceptance.
