# ExecPlan EXP-0033 — Return to a local book library

**Completed.** On `codex/exp-0033-local-book-library`
from `main` at `95b1829` after [EXP-0032](EXP-0032-offline-reader-fonts.md).
The reader wants an alphabetical list of opened books at startup, pagination
when necessary and a way back from an open book. The follow-up
includes a commit, a normal push to this branch and one draft PR against
`main`. No merge.

## Initial scope and decisions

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

## Follow-up — Open a book in one click

The user approved local file locations, recovery actions and a commit and
normal push on the existing draft [PR #58](https://github.com/mmjosedaniel/voxleaf/pull/58).
The follow-up started from `a0c6bde` on the same branch.
This supersedes the initial prohibition on retaining a file
reference only for an EPUB chosen on Windows. The original regression
controller traced the lifecycle, bounded reader, catalog and removal before
editing. In an isolated WebView2 159 release profile, a synthetic file
handle saved to IndexedDB lost its read permission across process restart.
Permission returned to prompt and reading without it failed. A browser
handle alone cannot guarantee one-click access on this host.

1. [x] Independently review the access and consent boundary. Keep the
   ordinary mounted input and the browser preview's manual file choice.
   On Windows let the system picker issue an opaque, per-user protected
   reference for one local EPUB. Read only that file on demand through
   narrowly scoped commands with the installed Windows bindings. Never
   accept a renderer-supplied path. No filesystem plugin, directory
   grant, scanning, network paths, copied books, filenames in the UI,
   extra stores, personal profiles or dependency additions.
2. [x] Keep bounded input, cancellation, stale-result rejection and the
   existing EPUB validator. Store the optional reference in the existing
   catalog row after successful admission. Keep old rows usable. Remove
   references with their listings and through the existing explicit
   Windows cleanup. Keep exact identity and checkpoints independent.
3. [x] Open linked rows in one click. For a missing, moved, revoked or
   unreadable source offer Locate file, Remove with confirmation or Cancel.
   On mismatch compare both books before activation. Offer Try again,
   Open as another book or Cancel. Never retarget the original or transfer
   its progress. Confirm the same candidate, reuse its own entry and
   checkpoint, and prevent late completions after a new intent or cleanup.
   Keep keyboard focus, both languages, narrow windows and narration.
4. [x] Use one writer at a time for native logic, integration and UI.
   Check only affected contracts and recovery paths, including a real
   Windows restart with synthetic books, a changed file, cancel, removal,
   next Play and Stop, plus relevant browser coverage. Update decisions
   and guides. Review the exact candidate, privacy and integration before
   committing and pushing to the same PR. Record limits accurately.

### Implementation and evidence

- [ADR-0093](../../architecture/decisions/ADR-0093-windows-library-file-access.md)
  records the Windows picker, per-user Data Protection reference and
  limits. A successful admission links the row by exact content ID.
  Old rows still work and can be linked once. The browser uses manual
  selection. Removing a row forgets the reference without touching the
  EPUB or its position. The original cleanup evidence above covers the
  unchanged catalog store. No new data directory or uninstall command.
- An unreadable saved file can have several causes. The dialog avoids
  claiming it was deleted. A different valid EPUB stays inactive in
  the existing open flow until confirmed. Confirm the exact session
  that was compared and keep its position separate. The
  [reader guide](../../product/reader-settings-and-playback-controls.md)
  describes reselecting, cancelling and opening a different edition.
- In an isolated Windows release build without an installer, WebView2
  159 and synthetic EPUBs, the system picker created a protected link.
  After a process restart one click restored the recorded locator
  (anchor 8, offset 132). Play produced a visible narration highlight.
  Stop and return released the service. Playback was muted. No listening
  quality claim. Moving the file led to recovery. Escape restored row
  focus. Choosing another book compared both titles and authors in
  Spanish. Cancelling the retry picker retained the comparison. Opening
  separately preserved the first checkpoint and started the second at
  its own beginning. Locating the renamed original restored it without
  duplication and another process restart retained the new location.
- With the second file removed from the disposable directory, checked
  recovery, comparison, cancellation and confirmed removal in English
  at 320 × 480 emulated inside WebView2. All actions fit. Reload kept
  the first row and both saved positions. Standard runs used 960 × 720.
  No personal files or profiles, installer, upgrade, full suite or
  benchmark. The previous compiled cleanup test was not repeated.
- Ten selected Vitest cases covered file ingress, drain before the next
  open, confirmation, stale completions, replacement and return.
  Corrected the new cancellation mock assertion to inspect the invoke
  payload independently of optional transport arguments and reran that
  case. Two focused Chromium cases passed for the manual library and
  storage recovery, including retry, keyboard focus and comparison.
  Desktop typecheck, changed frontend formatting and lint, Rust format,
  Clippy, release inventory, links, evidence retention and whitespace
  checks passed. The existing Vite chunk-size warning remains.

### Review of one-click access

- Independent plan review approved the scoped approach. A native logic
  writer and presentation writer handed off in turn to the coordinator.
  The original regression controller and independent patch reviewer
  identified issues on `D77F2CCB`. A real legacy row in WebView2 had
  lost focus after selection. A forced first write abort also produced
  misleading text about a previous location. Fixed focus transfer and
  made the bilingual warning accurate for both first links and retries.
- Verify the normalized DOS destination of the open handle before reading
  and honor cancellation even before the async read takes its slot.
  Both focused Rust tests passed, including an unexpected destination,
  early and active cancellation followed by another read, invalid
  references, moved and linked files, replacement and the size limit.
- Rebuilt the Windows release executable without bundling. Cancelling the
  picker kept focus on the legacy row. Selection moved it to the mounted
  input. Injecting one IndexedDB transaction abort preserved the row and
  showed the corrected warning. Retrying cleared it. A manual input open
  and reload retained both links. Replacing the contents at a remembered
  path led to comparison before reader activation. Cancelling preserved the entire
  catalog and position store. Restoring the original allowed one-click
  reading again. No external page requests or page errors were observed.
- The same regression controller found no remaining issues on `1A560D02`
  and independent patch review approved it. The fingerprint covers
  changed and new files except this live record on `a0c6bde`.
- Integrated review identified a potential test portability issue. With
  TEMP and TMP set to an actual 8.3 alias of the isolated directory,
  the native file test failed because the normalized handle path was
  longer. Canonicalize the temporary root when creating the fixture.
  Both normal Rust cases and the affected short-path case then passed.
  Rust formatting and Clippy passed again. The production checks and
  test assertions are unchanged. Removed the disposable profiles and
  test directory. Kept local screenshots outside version control.
- The regression controller found no open issues and both independent
  patch and integrated reviewers approved `EE354EBE`. The only delta
  from `1A560D02` outside this record is the fixture setup. Coordinator
  accepted the 31-file follow-up. All 30 added relative links resolved.
  Publication and hosted check results are reported separately.

### Focused commands for this follow-up

From the repository root on Windows with the project toolchain installed,
use the following filters to reproduce the automated behavior checks.
Use a disposable WebView2 profile and synthetic books for the Windows
journey described above. The build command produces only an executable.

```powershell
pnpm.cmd --filter @voxleaf/desktop exec vitest run src/publication/local-publication-open.test.ts src/publication/reader-lifecycle.test.ts src/App.test.tsx -t "library|stops before Reset|preserves the picker node|keeps the current ready state when the picker|blocks replacement after|drops prior metadata|connects the default browser read"
pnpm.cmd --filter @voxleaf/desktop exec playwright test foundation.smoke.spec.ts -g "remembers a library|library recovery"
cargo test --locked --offline --manifest-path apps/desktop/src-tauri/Cargo.toml library_epub
pnpm.cmd --filter @voxleaf/desktop exec tauri build --no-bundle
```
