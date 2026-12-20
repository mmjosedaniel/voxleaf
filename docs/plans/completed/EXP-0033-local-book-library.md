# ExecPlan EXP-0033 — Return to a local book library

**Completed.** On `codex/exp-0033-local-book-library`
from `main` at `95b1829` after [EXP-0032](EXP-0032-offline-reader-fonts.md).
The reader wants an alphabetical list of opened books at startup, pagination
when necessary and a way back from an open book. The follow-up
includes a commit, a normal push to this branch and one draft PR against
`main`. No merge.

## Scope and decisions

- Keep the first-run welcome, Open a book and interface language. On subsequent
  starts show remembered titles and authors in the current profile. Sort the
  entire collection by title, author and exact book ID using the UI locale
  before taking pages of eight. Hide single-page navigation and keep the
  current page on return. Distinguish matching labels across pages.
- The reader requested a list. Use the previous prototype's metadata-only
  approach. Keep no EPUB copies, paths, file handles, prose or cover art.
  **Locate EPUB** uses the existing picker and checks exact content identity
  before showing the selected book. A changed file can open separately.
  Removing a listing needs confirmation and keeps the file and checkpoints.
  One-click file access would require a separate retention decision.
- Keep the [position repository](../../architecture/decisions/ADR-0011-bounded-web-storage-reader-state.md)
  and [audible checkpoints](../../architecture/decisions/ADR-0071-reader-checkpoint-and-image-lifetime.md)
  independent. Prior checkpoint records cannot supply titles. The catalog
  starts with successful opens in this version. Keep existing speech, file
  validation, offline fonts, privacy protections and CSP.

## Steps and acceptance

1. [x] Confirm the clean base and the [review workflow](../../development/agentic-change-review.md).
   Reuse the same regression controller before and after the work. The
   previous prototype was removed. Reuse only verified matching work and
   identify any gaps separately. Review privacy, persistence and lifecycle
   boundaries before changing the app.
2. [x] Give the desktop persistence owner a versioned IndexedDB catalog
   storing only an opaque ID and bounded display fields. Admit up to 4,096
   books atomically without evicting stored entries. Serialize initial load,
   successful opens and confirmed removals. A storage failure must not block
   reading. With 4,095 saved books and one temporary entry, a successful save
   after recovery must be visible immediately and after restart.
3. [x] Connect the publication lifecycle and App. Validate identity before
   activation, invalidate obsolete work, drain the accepted checkpoint,
   contain narration and close the publication on return. A failed close
   must keep opening blocked. Respect reset, replacement and picker cancel.
4. [x] Integrate the English and Spanish library and reader button, page and
   focus handling, empty and failure views, and removal confirmation.
   Keep one file input mounted and check keyboard access at 320 × 480 and
   normal size. Preserve language, appearance and focus mode.
5. [x] Update the reader and Windows guides, architecture and ADR-0092.
   Run focused unit and browser checks with synthetic books, including
   duplicates, sorting, storage recovery, aborted removal, a future database
   version, reselect, mismatch, cancellation, removal and the next open.
   Check return during narration, position and the next Play on Windows
   WebView2 across a process restart with the same isolated profile.
   Keep local demonstration evidence under `tmp/evidence/EXP-0033/`.
6. [x] Review the exact diff including new files, links and privacy. Obtain
   independent regression, patch and integrated reviews. Resolve findings,
   update this record and archive it only after acceptance.

## Coordination and evidence

The coordinator owns scope, integration, documentation and acceptance. Use
one writer at a time for persistence and presentation. Use the original
local open flow. The initial scope excluded installation.
Keep the follow-up on disposable data. No new dependencies, benchmarks or
unrelated test suites. Record actual host, checks, limits and any remaining work here.

- Baseline confirmed on resumption. The regression review identified the
  mixed temporary and saved capacity case in step 2 and the need for
  observable closure and checkpoint ordering in step 3.
- Independent plan review approved the approach. Cover failed deletion,
  future versions, the profile privacy notice and a native restart.

### Implementation and checks

- The persistence and presentation contributors worked in sequence. Reapplied
  the prototype to the clean base, verified the tracked diff against the
  original, then corrected the mixed capacity case. The coordinator integrated
  the app, tests and guides. See [ADR-0092](../../architecture/decisions/ADR-0092-local-book-library.md)
  and the [reader guide](../../product/reader-settings-and-playback-controls.md#library).
- The regression review found another recovery case. After a failed catalog
  read and save, removing a temporary row after storage recovered originally
  left a saved copy behind. Playwright reproduced one stored row instead of
  zero. Removal now tries the database for every row. A failed removal of
  a known stored book remains retryable. If an entry can only be removed
  for this session the library says so in both languages.
- Focused Vitest runs passed 2 catalog cases and 14 cases from App and the
  publication lifecycle. They covered numeric and localized order, bounded
  display metadata, identity mismatch, close failure, late work, picker
  stability, reset and the pending heard-position write on return.
- Chromium 160 passed three library cases in `foundation.smoke.spec.ts`
  and the existing browser boundary case. The boundary case preceded the
  removal and metadata follow-ups. Separate isolated checks verified the
  three stored fields, checkpoint independence, removal abort and retry, mixed capacity,
  no silent eviction, and an untouched future v2 database. The failures
  were injected in the test profile. At 320 × 480 the keyboard could
  leave focus mode, return, cancel removal, locate the original book and
  return again. The toolbar fit from 320 to 960 px.
- Windows, Tauri development build via `pnpm.cmd dev:desktop`, WebView2
  159, 960 × 720. A new isolated profile started with the welcome screen.
  Opened ten synthetic EPUBs. Selected Spanish and dark mode. Returned
  during startup and after pausing Piper and scrolling away. The stored
  anchor and offset stayed at (10, 0). A second process with the same
  profile displayed ten books on two pages before file selection. The
  original EPUB restored the checkpoint and scroll position. Observed
  playback and highlight, returned during playback, then played and stopped
  a different book. Confirmed service shutdown. This run preceded the
  removal recovery and control-character fixes exercised in Chromium.
  The native walkthrough used ordinary titles and the unchanged success path.
- No personal books or profiles. No listening assessment, installer,
  packaged restart, multi-window synchronization check or full suites.
  WebView2 output was muted. Browser and desktop storage are separate.
  Local screenshots and temporary diagnostics are excluded from Git.
- Desktop typecheck, Prettier and ESLint on changed frontend files,
  added local links, evidence hygiene and `git diff --check` passed.
  Vite reported a large production chunk during the browser build.

### Independent review

- The plan review approved the scope and requested additional checks for
  a native restart, privacy and storage failures. The same regression
  controller checked the baseline and each corrected version. The last
  comparison found no outstanding issue with the original journeys.
- The patch review caught a valid OPF control character (U+0085) that made
  otherwise readable books disappear on restart, and a test that could
  reload before catalog writes completed. With the character in the author
  field, the browser displayed nine temporary books and none after reload.
  Normalize controls for the catalog display only. The corrected test waits
  for the nine rows to be admitted and confirms all nine after reload,
  including the title and author. The focused browser and catalog checks
  passed again.
- The independent patch reviewer approved the corrected candidate. The
  independent integrated reviewer also approved it without outstanding
  findings. The coordinator accepted the local implementation on `95b1829`.
  The reviewed files excluding this record had fingerprint `735A7DB1`
  (SHA-256 prefix of sorted paths and their content hashes). The initial
  scope ended with local changes. Temporary build and isolated
  WebView2 profile directories were removed.

## Follow-up — Catalog recovery, file identity and uninstall

Resume from the local implementation above. Reuse the earlier narration and
navigation evidence where inputs match. Keep the original file picker and
local metadata policy. The same regression controller confirmed the previous
candidate and traced the affected storage and installer callers.

1. [x] Reproduce stale warnings and inspect the physical catalog in an
   isolated release WebView2 profile at the packaged origin. Review the
   cleanup plan independently before changing production code.
2. [x] Reconcile confirmed durable rows with pending session entries in
   the existing serialized operations. Never clear the warning on an
   unverified write alone. Retain specific errors, capacity and privacy.
   Bound recovery attempts to user actions. Verify transient read/write
   failures, a subsequent open or removal and no unintended resurrection.
3. [x] Check cancelled, unreadable, relocated and changed files. A missing
   file cannot be inferred from a listing. Keep the saved place and row on
   failed selection. Validate identical bytes anywhere and allow a different
   edition only as a separate open. No disk scans or persistent file access.
4. [x] Extend the existing explicit Windows consent to the observed library
   store. Preserve default, repair and update behavior and unrelated data.
   Restrict recursive deletion to verified owned paths. Reject unsafe
   ancestors, nested links and incomplete cleanup. Report failure in both
   languages. Align release validation and lifecycle fixtures without
   changing historical evidence. Verify compiled hooks and a real disposable
   catalog. Never run the user's uninstaller or access their personal profile.
5. [x] Update the guides and ADR. Review regression, privacy, patch and
   integration. Record host limits separately from synthetic checks.

After acceptance, publish only EXP-0033 and verify the remote SHA, draft
PR and available CI status. Record the merge reference only after merge.

### Follow-up evidence

- Independent plan review approved the scope and requested separate checks
  for each store, update, passive mode, consent and retry. The original
  regression controller reviewed `735A7DB1` before edits. The persistence
  contributor handed off the hook and browser cases before the coordinator
  integrated the reader, Windows changes and documentation.
- Reproduced the warning in isolated Chromium. After a failed initial read
  and a later successful save, two rows were committed but only one was
  visible. The warning remained. With reconciliation both rows appeared
  and the warning cleared. Four focused Playwright library cases passed,
  including two temporary entries, a session-only removal, recovered
  storage, the next save and restart. The warning stayed until the last
  temporary entry was saved. A separate capacity check preserved saved
  rows at 4,096, exercised a failed removal and retry, and left a future
  version 2 database untouched. Failures were injected in a test profile.
- Keep **Locate EPUB**. In Chromium a simulated unreadable selection and
  a different EPUB kept the original checkpoint. A separate open of the
  changed file started at (0, 0). After restart the renamed original
  resumed at (8, 132) with two entries and independent saved positions.
  Checked English and Spanish guidance. The OS does not tell this list
  whether a file has been deleted. See the [library guide](../../product/reader-settings-and-playback-controls.md#library).
- Windows release executable built with `release-locked-runtime` and
  `--no-bundle` before the warning and message changes. WebView2 159 used
  a disposable user data folder and the production `http://tauri.localhost`
  origin. A synthetic EPUB created one real catalog row and a saved
  position. Confirmed the catalog marker in the origin's LevelDB directory
  described in [ADR-0092](../../architecture/decisions/ADR-0092-local-book-library.md#windows-retention).
  The old compiled silent removal cleared Local Storage and left the
  catalog intact. The new compiled hook removed that remaining catalog
  even when Local Storage was absent.
- Recreated both stores. Default, passive, unchecked and update cases
  preserved the files byte for byte. Reopening showed the book and
  checkpoint. With the checkbox selected, cleanup removed both stores.
  Reopening showed an empty library and no saved position. Another
  IndexedDB origin and the synthetic EPUB survived. The fixture redirected
  only the product root to the disposable profile. It supplied the checkbox
  and passive states programmatically. The [uninstall guide](../../user/windows-release.md#uninstall)
  explains incomplete cleanup and retry.
- Seven targeted Node checks passed, including compiled NSIS, nested
  junctions, access restrictions, locked files and retry, release
  configuration, a simulated lifecycle and receipt validation. Require
  both markers for future lifecycle receipts. No previous receipt was
  regenerated or used as proof of the expanded cleanup.
- Desktop typecheck, changed-file Prettier and ESLint, links, evidence
  hygiene and whitespace passed. Reused the original narration and
  position checks above. Vite still reports the large chunk warning.
  No personal profiles, books or installation were used. No full
  installer, real confirmation page, in-place repair or upgrade was run.
  The compiled fixture and the application shared real disposable data.
  A full installed-product walkthrough remains unverified.

### Follow-up review

- The independent patch review caught a consent conflict in `A8C3D04B`.
  A compiled regression case reproduced the deletion of a marker when
  the interactive checkbox was unchecked and the removal switch was set.
  Give the reader's final checkbox choice precedence on that page.
  The switch applies in silent and passive modes. Update always preserves
  the data. Shortened both labels to reduce wrapping in the control.
- Recompiled and repeated the three affected NSIS and release checks.
  They passed, including explicit passive removal. The redirected hook
  preserved both real stores byte for byte with the switch present and
  the checkbox unchecked. Selecting the checkbox removed both. WebView2
  reopened with zero entries and no position data.
- The same regression controller reviewed the corrected candidate.
  Independent patch review approved `64965DC0` with no open findings.
- Integrated review requested one clarification. The NSIS launcher can
  exit before the process that reports cleanup failure. The Windows guide
  now distinguishes their exit codes and explains how to verify both
  targets before reopening. The only change from `64965DC0` outside this
  record was that paragraph. Both the independent patch and integrated
  reviewers approved `A050A846` with no outstanding findings. All 35
  added relative links resolved. Removed the isolated WebView2 release
  profile and the redirected hook fixture.
- Coordinator accepted the 34-file scope on `95b1829` for the authorized
  branch and draft PR. The fingerprint excludes this record as above.
  Publication and CI results are reported separately. No merge is assumed.
