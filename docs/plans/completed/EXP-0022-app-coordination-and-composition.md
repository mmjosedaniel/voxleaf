# ExecPlan EXP-0022 — Verify reader feedback and simplify App.tsx

**Completed on 2026-12-14 against `02b72e7`.** [PR #42](https://github.com/mmjosedaniel/voxleaf/pull/42)
merged into `main` as [`b1002d4`](https://github.com/mmjosedaniel/voxleaf/commit/b1002d4a8ab7c6a70af7b0072aafa173cde202bd).
The static review of [App.tsx](../../../apps/desktop/src/App.tsx) raised two issues.
F01 was reproduced and fixed. F02 remained unconfirmed. The verified
Block A result served as the baseline for the four refactoring stages.

## Scope and safeguards

Keep App responsible for dependency setup, opening and replacing books,
resource lifetimes, coordination between the reader, persistence and
narration, and top-level composition. Make each decision easier to find
and remove duplication where callers allow it. Preserve the
[reader and playback controls](../../product/reader-settings-and-playback-controls.md),
keyboard focus, accessible feedback and the distinction between visible
position and heard progress. Exclude redesign, new dependencies, storage
format changes, native changes and unrelated playback work.

Follow [AGENTS.md](../../../AGENTS.md), [safe refactoring](../../development/agentic-refactoring.md)
and [independent review](../../development/agentic-change-review.md). Confirm
the branch, HEAD, index, worktree and untracked files. Preserve unrelated
work. Review the scope with a fresh `change_reviewer` and capture the
baseline with one `regression_controller` before edits. Use that same
controller at the boundary between blocks and on the stable result.
Keep one writer at a time. Consult [EXP-0005](EXP-0005-desktop-src-architecture.md)
and [EXP-0017](EXP-0017-desktop-lifecycle-and-settings.md) for
ownership decisions where relevant. Verify current callers and tests.

## Block A — Investigate and correct confirmed behavior

### 1. F01 — Appearance feedback after a failed save

Trace the [appearance writer](../../../apps/desktop/src/persistence/reader-appearance-writer.ts),
[preference presentation](../../../apps/desktop/src/settings/app-preference-effects.ts)
and [restoration notice](../../../apps/desktop/src/AppPresentation.tsx).
App currently uses a comparison with the defaults to choose the notice.
Check whether it can misidentify a failed write as an initial read failure.

Start with a successful read of a dark theme and otherwise default settings.
Use a settled position with no higher-priority warning. Change the theme
to System, fail that write and inspect Settings and the reader notice.
Check what happens on the next successful edit. Reuse the VF-0150 / CAF-R6.2
setup in [App tests](../../../apps/desktop/src/App.test.tsx).

**Accept when** the current appearance remains active, feedback accurately
describes the failure and a successful retry clears it. If reproduced,
prefer accurate existing wording or carry the operation through the
existing presentation type when needed. Preserve genuine read failures,
protected versions, notice precedence, replacement and write ordering.

### 2. F02 — A late restoration failure after a newer open

Compare the success and rejection paths in App with the
[restore coordinator](../../../apps/desktop/src/persistence/reader-position-restore-coordinator.ts),
[restoration identity](../../../apps/desktop/src/app-reader-restoration.ts)
and [reader lifecycle](../../../apps/desktop/src/publication/reader-lifecycle.ts).
Trace effect cleanup, request revision, publication identity and opening
sequence. Check which failures can actually reach `failRendering()`.
Ordinary repository rejections can become unavailable results.

Use a controlled pending restoration and replace or reopen the book.
Exercise the old completion after the newer opening takes ownership.
Distinguish a valid same-book reopen from an artificial reuse of the same
object. Avoid bypassing cancellation or forcing private state to prove a
failure. If a stale rejection can affect the new book, guard the failing
path with the relevant ownership checks.

**Accept when** stale work cannot fail, close or overwrite the current
publication, the newer reader remains usable and a genuine current
rendering failure still follows the existing cleanup and recovery path.

### Decision before refactoring

Record each finding separately. Fix only a demonstrated defect, then
repeat the failing case and verify the next action. If a hypothesis is
unconfirmed, record the path examined and its limits, leave behavior
unchanged and continue. Identify any missing required proof as blocked.
Review the functional diff and record a recoverable snapshot, including
new files, and the focused results. Compare Block B with this verified
state, or with the original input if neither issue reproduced.

## Block B — Simplify while preserving the verified behavior

### 3. Remove duplication and unnecessary forwarding

- Give the injected narration factory and its default one signature.
  Keep `AppProps` injection usable. Narrow the fallback start write status
  to its actual result type. Check the indexed file lookup before removing
  a redundant null check. Preserve input clearing and picker cancellation.
- Route Chatterbox activation through the existing profile selection path
  in [Settings](../../../apps/desktop/src/settings/ReaderSettingsDialog.tsx)
  if equivalent. Preserve eligibility, operation ownership, failure and
  recovery reset only on success. Check NSL-02 and dialog consumers before
  retiring `onActivateChatterbox`.
- Compare `handleNavigationSettlement` with the [reader fallback](../../../apps/desktop/src/reader/ReaderPublication.tsx).
  Remove forwarding only if production and injected readers can still
  report the result exactly once and propagate rejection. Preserve B04's
  protection against saving an old locator as a destination.

**Accept when** every removed path has an equivalent surviving owner.
Keep necessary adapters and explain their consumers. Preserve assertions
when adapting test doubles.

### 4. Simplify component composition

- Derive `ApplicationBar` readiness from its lifecycle. Reuse
  `ReaderPreferencePresentation` in the dialog for preferences, status
  and persistence eligibility. Remove duplicate status types where
  equivalent. Keep unrelated actions explicit.
- Move notice dismissal into [ReadyPublicationSection](../../../apps/desktop/src/ReadyPublicationSection.tsx)
  under the error boundary keyed by publication sequence. Compose the
  injected reader in App and pass the element if this removes the need
  for separate component and props contracts. Keep the loading state,
  controls and reader inside the correct boundary.
- Move narration handoff feedback into `AppPresentation.tsx`. Preserve
  the priority of pending shutdown, failure and delayed profile cleanup,
  including live-region roles.

**Accept when** Settings, appearance edits and dismissal preserve the
mounted reader, its local state and focus. A later opening can show its own
notice. The heading and Settings remain available during restoration.

### 5. Group related logic and clarify ownership

Group imports, types and helpers, then resources, lifecycle, preferences,
restoration, narration, persistence, events, settings actions and rendering
where dependencies permit. Keep related state and operations close.
Use precise names and sparse section comments. Preserve effect order,
dependencies, cleanup timing and callback identity where consumers rely
on them. Avoid renaming unrelated symbols.

Consolidate repeated publication checks and pure restoration transitions
in `app-reader-restoration.ts` when their conditions match. Keep preference
synchronization in `app-preference-effects.ts`. If appearance comparison
is still needed after F01, give it a typed home in
[reader preferences](../../../apps/desktop/src/reader/reader-preferences.ts).

**Accept when** the original owners still enforce the narration close
barrier, stale selection invalidation, StrictMode-safe cleanup, serialized
appearance writes, immediate preference edits, and both immediate exclusion
and reactive feedback during reset. Preserve reader error containment,
position saves, Stop and the next valid Play.

### 6. Reassess the remaining responsibilities

Review the resulting App and its callers. Consider a new hook, component
or file only for a specific remaining responsibility with clear inputs,
ownership and cleanup that existing modules cannot express as simply.
Record the decision even if nothing further changes. Avoid a generic
controller, broad props bags and line or hook count targets. Verify any
justified extraction against the same baseline.

## Essential verification and acceptance

Use [focused checks](../../development/testing.md#focused-test-commands).
Choose existing cases by changed behavior. Extend a case or add one only
for missing protection. Select from the following examples as applicable.

| Change | Evidence to select |
| --- | --- |
| Appearance and restoration | VF-0150, VF-0168, RAF-06, same-book replacement, notice priority or StrictMode cleanup |
| Profile and reader callbacks | NSL-02, B04 and the relevant [Settings test](../../../apps/desktop/src/settings/ReaderSettingsDialog.test.tsx) |
| Composition and lifetime | Reader DOM continuity, dismissal across openings, picker cancellation, failed handoff or reset during replacement |

From the repository root, use the relevant test names with
`pnpm.cmd --filter @voxleaf/desktop exec vitest run src/App.test.tsx -t '<name filter>'`.
Check desktop types when interfaces change. Compare affected paths before
and after refactoring. Use the smallest applicable [rendered or Windows check](../../development/testing.md#browser-and-windows-desktop)
for changed integration boundaries. Reuse matching results. Avoid full
suites, model downloads and installer builds for this work.

Have a fresh `change_reviewer` review the stable patch and a fresh
`final_reviewer` check the integrated result through the next user action.
Repeat affected checks and reviews after corrections. Record decisions,
actual removals versus moves, checks, limitations and verdicts in one
[evidence record](../../development/evidence-retention.md). Update affected
guidance. [Archive](../../../.agents/PLANS.md) and repair links only after
acceptance. Leave blocked work open.

## Execution record

- [x] Confirmed `codex/exp-0022-app-coordination-and-composition`, HEAD,
      local main and origin/main at `02b72e73c835b383eca3feba7eb53a1a632f29ee`.
      The index and tracked tree were clean. Preserved the sole new file,
      this plan (original SHA-256 prefix `83e26c351548`). Scope review
      APPROVE. The regression controller recorded both blocks before edits.
- [x] 1. F01 reproduced. With dark read successfully, changing only the
      theme to System and rejecting the save left System active but reported
      a read failure. The first test setup also restored an earlier position
      because both fixtures share an identity. Isolating position reads as
      missing kept the intended notice priority. VF-0150 passed and F01
      alone still failed. The latest accepted writer report now records a
      failed save in the appearance presentation. A successful write clears
      it. Removed the comparison with defaults. Both variants retained the
      in-memory choice and accurate feedback across replacement. The next
      edit cleared both notices and the repository returned the new value.
- [x] 2. F02 unconfirmed. A pending position read rejected after the same
      book reopened with a distinct handle. The new DOM and status survived,
      the flow did not close and Settings received focus. Repository errors
      become unavailable results and the cancelled revision returns before
      resolution. Production creates a fresh frozen handle per open and
      checks for a start locator before publishing it. This did not exercise
      a rejected restore promise in App. No artificial handle reuse or
      change to the catch. A separate current render failure removed private
      data, closed once and permitted the next successful open.
- [x] 3. The injected factory uses the default signature. The fallback
      write handler accepts its actual result status. Removed the redundant
      null check on indexed file access and kept picker clearing. Removed
      the Chatterbox forwarding callback, prop and separate test double.
      The dialog calls the existing profile action with the exact ID. It
      resets recovery only on success. Retained the settlement callback.
      B04's injected reader calls it directly and the real reader honors a
      false result before scheduling a save. Only an absent override uses
      the reader fallback.
- [x] 4. Removed the bar's duplicate ready flag. Replaced three dialog
      props with the existing appearance presentation and reused the
      narration status type. App composes the injected reader. The keyed
      section receives its element or null and owns dismissal. This retires
      the sequence comparison and two dismissal props. Moved handoff markup
      to AppPresentation with the same pending, failure and cleanup priority
      and live roles. Heading and Settings remain available while loading.
- [x] 5. Grouped resources, lifecycle, preferences, opening identity,
      narration, persistence, events, Settings actions and rendering.
      Moved the guarded restoration result into app-reader-restoration and
      the writer report into app-preference-effects. Compared effect order
      and dependencies against Block A. The close barrier, selection
      invalidation, immediate reset guard and visible pending state remain
      in App. Saver setup still precedes audible binding. Settlement keeps
      the original result reference. No remaining default comparison.
- [x] 6. Kept book replacement and resource cleanup in App. They share
      synchronous cancellation and the previous narrator's shutdown across
      openings. A new controller would need these same owners and callbacks.
      The existing modules now hold the independent transitions and view
      logic. No further extraction, new source files or dependencies.
      Extended VF-0150 and render recovery, added the late read case and
      migrated assertions to the surviving contracts. No tests removed.
- [x] Recorded the focused results, independent reviews and local acceptance below.

### Verification

Windows x64, Node 24.18.0, pnpm 11.15.1 via the local Corepack shim,
Vitest 5.0.5. Rebuilt workspace inputs with `pnpm.cmd build:packages`.
On the original production code, nine focused checks passed alongside
the two failures described above. Repeated only the two appearance cases
after isolating position. Reviewed the functional diff and the same
regression controller found no new regression. The recoverable Block A
copy under ignored `tmp/evidence/exp-0022/block-a/` includes the plan,
all changed files and tests, with paths and SHA-256 hashes against HEAD.
The source and test manifest hash starts with `8ef9adcac9eb`.

Block A passed 45 selected Vitest cases in four files, desktop typecheck,
two Chromium journeys and a focused WebView2 journey. The local no-bundle
build produced executable `d0683315ea76` and frontend `d01661fbf4b0`
(SHA-256 prefixes). These are the inputs for the Block B comparison.

The final eight desktop files have manifest prefix `d956a869228d`. Local
manifests hash the sorted pairs of relative path and file SHA-256 for
changed desktop inputs. The comparison used the same package outputs.

- Ran `pnpm.cmd --filter @voxleaf/desktop exec vitest run <files> -t <filter> --reporter=verbose --hideSkippedTests`.
  The exact final invocation is in `tmp/evidence/exp-0022/final-selection.txt`
  alongside `block-a.log`, `before-projection.log` and `block-b.log`.
  The 45 Block A cases and five additional hydration and unmount cases
  captured before changing the dialog props all passed on the final tree.
  Matched all 50 case names across App (40), reader restoration (3),
  Settings dialog (6) and product narration (1). Includes F01 and F02,
  VF-0150/0168, SAC-15, RAF-06, NSL-02, SAF-09, B04, DCR-20, CCF-C12,
  PN-02, picker continuity, new-book dismissal, StrictMode, stale settlement,
  recovery, audible progress and the next explicit Play.
- Desktop `typecheck`, Prettier, ESLint on the eight TypeScript files and
  `git diff --check` passed. Rechecked retired prop names and surviving callers.
- On both builds, `pnpm.cmd --filter @voxleaf/desktop exec playwright test tests/browser/reader-narration-bugfixes.smoke.spec.ts --grep 'NSL-01/02 absent-owner activation|CAF-3 over-limit Reset'`
  passed both Chromium journeys with simulated IPC. They cover protected
  preferences, failed appearance storage and stale activation followed by
  explicit retry. Each preview matched its build's frontend hash.
- `pnpm.cmd --filter @voxleaf/desktop tauri build --no-bundle` produced
  final executable `071fab1d9f9a` and frontend `cb9784e674a4`. Vite reported
  its large-chunk warning on both builds. Used the same isolated probe
  (`tmp/evidence/exp-0022/webview.mjs`, piped to `node --input-type=module -`
  at the root) with tauri-driver 2.0.6 and matching WebView2 and signed
  EdgeDriver 158.0.4370.61. Both passed at 480 × 720. Saved dark, forced
  only the appearance write to fail, verified System in memory and dark in
  storage, dismissed the notice, replaced the EPUB and saved light. Checked
  focus, dialog fit, reader continuity, picker identity, the new notice,
  both messages clearing, no autoplay and owned session cleanup.
- Used synthetic publications. No full suites, installer, download of
  voices, real synthesis, hardware admission or human screen reader test.
  The existing product guidance already requires reporting failed saves
  across book changes. No persisted format or product policy changed.

### Independent reviews and acceptance

The same regression controller compared the original inputs, the verified
Block A state and the final refactor. It found no unintended behavior change.
A fresh change reviewer approved the patch (APPROVE). A separate final
reviewer approved the integrated journeys through the next user action
(APPROVE). Both reviewed the code and recorded results. The coordinator
ran the checks and confirmed the same nine inputs before and after review
(`1899fffe34b1`, including the active plan).

The coordinator accepted all six stages locally on 2026-12-14. No blockers
remain for this scope. App.tsx went from 954 to 941 lines. Across all six
production files the net change was +31 lines, including the save result
and the moved presentation and restoration logic. The two test files grew
by 88 lines in total. Two cases were added and none were removed.

The eight desktop files in [`c8cb91f`](https://github.com/mmjosedaniel/voxleaf/commit/c8cb91f5310784f1239dc7414cfa3323b85dc33c)
match the locally reviewed manifest prefix `d956a869228d`. The figures and
checks above describe that candidate.

Before merge, [`6a8c501`](https://github.com/mmjosedaniel/voxleaf/commit/6a8c501ffba06e369d7a2c988a321e78609d6081)
changed only `App.test.tsx`. It clears storage before each case to isolate
late position writes. The file picker cancellation case now waits for a
successful open and verifies that the same book stays visible without a
second open or a close. The merged tree matches this follow-up.
