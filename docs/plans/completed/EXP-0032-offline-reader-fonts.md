# ExecPlan EXP-0032 — Choose a book font offline

**Completed.** [PR #57](https://github.com/mmjosedaniel/voxleaf/pull/57)
uses branch `codex/exp-0032-offline-reader-fonts` starting at
[`2e08129`](https://github.com/mmjosedaniel/voxleaf/commit/2e08129556c85745191375bbe53e8e1afc06a413)
after [EXP-0031](EXP-0031-simplify-reader-interface.md).

See the [reader guide](../../product/reader-settings-and-playback-controls.md#book-font),
[packaged font checks](#packaged-fonts) and [final verification](#final-verification).

## Outcome and scope

Choose **Font** under **Settings → Reading** and see the open book change
immediately. Keep Georgia as the default. Offer Literata, EB Garamond,
Source Sans 3 and Atkinson Hyperlegible Next offline in Windows and the
browser preview. Remember the choice across books and restarts within each
app origin. Preserve the passage, reading controls, highlight and playback.

Keep UI typography, Piper, EPUB parsing and shared contracts unchanged.
Exclude custom font imports, installed font enumeration, remote font services,
per-book profiles and new production dependencies.

## Implementation

Follow [AGENTS.md](../../../AGENTS.md) and the [review workflow](../../development/agentic-change-review.md).
The coordinator owns acceptance and documentation. Use one writer at a time.
Have `code_worker` cover persistence, reflow and packaging, and
`presentation_worker` cover the selector, styles and interaction. Agree on
the preference values and layout handoff first. Update progress as work lands.

### 1. Establish the baseline and decision

- [x] Review the plan and affected contracts. Use the same `regression_controller`
  before edits and on the stable patch. Trace preference hydration, saved
  offsets, reflow, playing and paused behavior, and the next navigation action.
- [x] Record the font set, distribution and preference migration in ADR-0091.
  Link it from the [decision index](../../architecture/decisions/README.md) and
  [ADR-0011](../../architecture/decisions/ADR-0011-bounded-web-storage-reader-state.md).
  Preserve the historical v1 definitions and frozen evidence.

### 2. Source four redistributable families

- [x] Pin a reviewed revision of [Google Fonts](https://github.com/google/fonts/tree/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl).
  Use the original upright and italic variable TTFs and matching `OFL.txt`
  for each of `literata`, `ebgaramond`, `sourcesans3` and
  `atkinsonhyperlegiblenext`. Verify family, weight ranges, English and
  Spanish coverage, copyright, license and file hashes. Keep one directory
  per family and record the exact upstream paths and revision.
- [x] Preserve the [SIL OFL 1.1](https://openfontlicense.org/open-font-license-official-text/)
  and notices with each distribution. Keep original files and names, including
  Adobe's reserved name “Source”. Avoid conversion, subsetting and synthetic
  styles. Reference [Georgia through Windows](https://learn.microsoft.com/en-us/typography/fonts/font-faq)
  with the existing fallback stack. Never copy or ship Windows font files.

### 3. Migrate global appearance safely

- [x] Extend `reader/reader-preferences.ts` with a closed set of five stable
  IDs. In `persistence/reader-position-repository.ts`, strictly decode valid
  v1 settings and migrate them in memory to v2 with Georgia, retaining size,
  spacing, width and theme. Validate v2 before an ordinary atomic save to
  `voxleaf.reader.preferences` within 1,024 UTF-16 units. Keep positions
  separate. Never persist arbitrary CSS, paths or book data.
- [x] Preserve malformed-data recovery, unknown-version write protection,
  nonfatal storage errors and latest-choice precedence through hydration
  and `ReaderAppearanceWriter`. Resetting narration must leave the font intact.

### 4. Add the selector and book styles

- [x] Reuse `PreferenceSelect` in `ReaderPreferences.tsx` before text size.
  Translate **Font / Fuente** in the existing UI catalog. Keep family names
  intact, show the selected value and apply changes without confirmation.
  Preserve keyboard operation, focus return and usable narrow layouts.
- [x] Load local faces with `@font-face` through the desktop frontend build.
  Map IDs to fixed styles on `.semantic-document` in `styles/reader.css`.
  Keep headings, quotations, real bold and italic combinations, links,
  highlights and both themes legible. Keep controls and menus independent.
  Prefer loading the selected family on demand. Preserve the existing CSP.

### 5. Preserve the passage during font loading

- [x] Include the font in `reader-navigation.ts` preference detection,
  `ReaderPublication.tsx` rendering and paragraph action geometry. Reuse
  `reader-reflow-restoration.ts` to preserve the semantic locator on change
  and first open. Handle delayed faces before accepting final geometry.
  Bound waits and retain readable fallback text if a face fails.
- [x] A late completion must never override a newer selection, scroll,
  navigation, book replacement or closure. Keep precise saved offsets and
  heard progress. Changing fonts must not seek, restart synthesis, resume
  paused playback or break highlighting, Resume or Stop.

### 6. Deliver assets and guidance together

- [x] Check the production frontend includes the faces and ships each full
  notice offline. Map readable licenses into the Windows package under
  `resources/notices/` and align `tauri.release.conf.json` with the exact
  resource checks in `apps/desktop/scripts/windows-release.mjs`. Track
  shipped font provenance through `scripts/release_inventory.py` and
  regenerate its output. Keep font assets independent of the Piper payload.
- [x] Update the [controls guide](../../product/reader-settings-and-playback-controls.md),
  including its exclusions, the [installed guide](../../user/windows-release.md)
  and relevant [release guidance](../../development/release-security-and-distribution.md).
  Explain selection, fallback, persistence and where to find the licenses.

### 7. Verify only the affected journeys and close

- [x] Reuse matching results. Run the desktop type check and focused cases
  for migration, round-trip, protected writes and stale reflow. Extend
  existing coverage only for missing risks. Avoid full suites and benchmarks.
- [x] In a focused reader journey with synthetic content, verify actual
  rendered faces across the five choices, emphasis and accented text,
  unchanged UI, keyboard access, rapid switching, reopening and a second
  book. Check a delayed or failed load and the next scroll. Combine narrow
  Spanish and regular English views with light and dark themes.
- [x] Check the production build, inventory and exact release resources.
  Verify local face loading without external requests in Windows WebView2
  and check a change while playing and paused through Resume and Stop.
  Distinguish simulated speech, built assets, package inspection and actual
  installation. Use an authorized isolated host for any installer lifecycle.
- [x] Review the stable diff including binaries, licenses and generated files.
  Obtain independent patch and integrated reviews. Record commands, inputs,
  outcomes, verdicts and gaps here. Keep private data and raw captures out of
  Git per the [evidence policy](../../development/evidence-retention.md).
  Follow [plan closure](../../../.agents/PLANS.md) after acceptance. Keep blocked
  work open and respect separate [Git permissions](../../development/git-workflow.md).

## Execution record

Started from the clean plan commit `ad33d14`. Independent plan review
returned APPROVE. Regression review identified the two-frame settlement
limit, late manual intent and the separate initial and audible position
owners. Preserve these across the font handoff. Check the new first Tab,
v2 migration, future versions and the exact inventory separately.

Pinned Google Fonts `ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9`.
Compared eight variable fonts, four notices and upstream metadata with
the directory API's blob IDs and lengths. An isolated FontTools 4.59.2
check verified names, weight axes, upright and italic variants, English
and Spanish glyphs, and copyright. The manifest retains both Adobe notices.
The original OFL files include trailing spaces and Adobe uses CRLF. Keep
these bytes unchanged across checkouts. See [ADR-0091](../../architecture/decisions/ADR-0091-offline-reader-fonts.md).

### Initial implementation and verification

The logic and presentation owners handed off sequentially. The coordinator
integrated the browser coverage, guide updates, verification and fixes.
Appearance v2 keeps the same key. A strict v1 decodes with Georgia, without
a write until an edit. A future version remains protected. The selected
family and the currently displayed metrics can differ while both faces are
loading. A three-second load limit and an optional wait of at most 30
animation frames for input keep the book readable. A superseded load cannot
publish. Paragraph actions use the same layout revision as the reader.

- Built the production frontend with Vite through the focused Playwright
  configuration. The existing chunk-size warning remained. Compared all 13
  files in `dist/fonts` with the source directory by bytes, including the
  manifest and all 12 upstream SHA-256 values. Checked the five loose
  notice inputs and destinations in the release config. The exact Windows
  checks (`node apps/desktop/scripts/windows-release.mjs check --require-core`
  and the selected resource-closure test) passed. The later
  [package check](#packaged-fonts) covered the extracted executable.
- Regenerated with `pnpm.cmd inventory:release`. Its `:check` command and
  `test_release_component_inventory_is_complete_and_content_safe` passed.
  Compared the full previous inventory with the new one excluding the four
  reader entries. All 302 prior components and metadata were unchanged.
  The new entries use `reader-fonts` and remain outside the Piper core.
- Chromium served the production output over loopback. Checked the five
  actual rendered families with platform glyph inspection, upright, italic,
  bold and combined styles, headings, quotations, links, accents, unchanged
  Settings typography, keyboard focus, reopening, a second synthetic book
  and a failed pair followed by another selection. Both normal English and
  320 × 480 dark Spanish fit the longest name. No external requests.
- Windows used `pnpm.cmd dev:desktop`, a temporary WebView2 profile, a
  dedicated build target, loopback and synthetic EPUBs at 960 × 900.
  Inspected the same five rendered families, all eight same-origin TTFs
  (HTTP 200), and unchanged UI. Local Tauri IPC was accounted for separately.
  Joe played through a keyboard change to Literata with a visible highlight.
  Paused changes to EB Garamond, Source Sans 3 and Atkinson Hyperlegible Next
  retained 1,013 ms of played audio and the same service instance. Resume
  advanced playback. Stop released the service, the paragraph action started
  a new passage, and the next Stop released it again. Reopening restored
  Atkinson and allowed another Play and Stop. This was real muted playback
  observed through state and geometry. No listening or packaged launch.
- Regression review identified the interval between applying a cold font and
  settling the restored offset. A held-frame Chromium reproduction returned
  to paragraph index 19 after a new wheel movement to index 5. The correction
  kept index 5 and accepted the next scroll. The trusted wheel test now checks
  delayed selection, interrupted restoration, persistence and the next
  scroll. Production preview checks also forced the load timeout and
  reversed two completions. Georgia stayed readable after expiry and the
  newest selection won.
  Local screenshots and reproduction helpers remain under the ignored
  `tmp/evidence/EXP-0032/` directory.

### Corrections and review

The first patch review requested changes. Reproduced three further cases
with synthetic content in Chromium, controlling frame delivery and font
responses only in the test harness. The corrections preserve the existing
explicit navigation and narration owners.

- During recovered placement, the earlier repair write could overwrite a
  newer manual position (stored anchor 21). Report the saved placement as
  superseded and settle playback separately. Now the new anchor 7 persists
  and the book reopens at paragraph index 5. In the final Windows journey,
  a deliberately invalid offset and held frames also yielded to a single
  wheel movement. Verified the new stored anchor, Play with visible highlight,
  Pause, a switch to Source Sans 3, Resume and Stop on real Piper.
- Missing viewport height on the first manual sample left the reader busy.
  Retain the measurement for up to three frames, then release with unavailable
  placement if geometry still fails. A transient loss now preserves index 5
  and the next scroll works. Forcing a zero client height on an otherwise
  visible viewport through all three attempts released the busy state and
  allowed scrolling after geometry returned. The first view then
  showed the last measurable saved passage. This artificial case does not demonstrate recovery of an
  unmeasurable manual position.
- A stationary grip should retain index 19. A subsequent drag before alignment
  used to jump from 23 back to 19. Rebase the live gesture across adjustments.
  The held-frame run now keeps 19 while stationary and 23 after dragging.

Checks were scoped to the changes. `tsc --project apps/desktop/tsconfig.json
--noEmit`, ESLint and Prettier on changed frontend files, Ruff on both
Python files, `git diff --check` and the evidence check passed. Desktop
`vitest run` used name filters for appearance, strict migration, protected
writes, delayed placement, navigation and controls (40 initial cases,
6 after the system-font adjustment and 10 after the final scroll fixes).
Playwright ran the selected browser boundary, keyboard, canonical passage,
delayed font, R7-04, NSL-03, SAC-15 and R8-06 cases (8), then affected
subsets (5, 6, 5) including the two CFR-12 orders, VF-0034 and VF-0143.
These are overlapping executions. Browser tests used synthetic EPUBs and simulated
speech for desktop-only playback scenarios. No full suites or benchmarks ran.

The same regression reviewer found no remaining actionable regression.
Independent patch re-review returned APPROVE on
`04604403c4d15f960778a23dbeec2d1ea715da8396589a490ae1c25e349a5bf8`.
This SHA-256 covers `git diff --binary HEAD` followed by sorted untracked
paths and file bytes, excluding the execution plan directory. The plan and
its review record are separate from this identity.

### Integrated review follow-up

The integrated reviewer requested one CSS correction. The image placeholder,
chapter capacity warning and reading-section status are application messages
inside the article. A new assertion in DCR-15/SAF-15 first reproduced
Literata leaking into the unavailable-image message. These messages now
retain the original Georgia stack. The same case passed on the production
build with Literata in the prose and the unchanged family on the message.
TypeScript, ESLint, Prettier, the 13-file build comparison and diff checks
passed again. This last change affected only those CSS selectors and the
assertion. The earlier native, screenshot and reader journey evidence applies
to the unchanged book, settings and player surfaces.

Additional production preview checks verified that an internal jump remained
visible during a delayed face load and that replacing the book and selecting
Georgia defeated the previous pending selection. Local captures include
`windows-font-960x900.png`, `windows-literata-960x900.png`,
`windows-garamond-960x900.png`, `windows-sans-960x900.png`,
`windows-paused-960x900.png`, `preview-fuente-320x480.png` and
`preview-lectura-320x480.png`. The isolated instance was closed and the
temporary profile, Rust target and Vite cache removed.

### Initial acceptance

The same regression reviewer confirmed the CSS follow-up and the independent
patch and integrated reviewers both returned APPROVE for the final candidate
`1961e17bb6e868344ca7f504bcfabc5b1b2672cd6b6a288ef4273cbd580f0f9e`.
The coordinator accepted the local implementation on the plan commit
`ad33d14812c441898f2ed267b628868469b77036`. The book's code spans keep
their monospace typeface. An application image placeholder uses Georgia even
when nested in a code span. Initial acceptance preceded the implementation
commit and the pull request.

### Follow-up to [PR #57](https://github.com/mmjosedaniel/voxleaf/pull/57)

The initial implementation was published as
[`b9cf260`](https://github.com/mmjosedaniel/voxleaf/commit/b9cf260468090f0a7cef9736a215382514abc2fe).
The follow-up started on the same branch with a clean tree and index.
Independent plan review approved the scope. The original
regression reviewer traced the font attempt, active publication, placement,
reader ranges and playback before editing.

1. Converge the inventory builder and pinned formatter. Both Ubuntu portable
   and Windows frontend stopped at Prettier 3.10.2 in [run 50536107911](https://github.com/mmjosedaniel/voxleaf/actions/runs/50536107911).
   Reproduced locally. Only four weight arrays differ, with identical JSON
   values. Keep all existing inputs and regenerate with the owning builder.
2. Preserve selectable whitespace at internal links. With the same synthetic
   EPUB, both a build of `2e08129` and the PR rendered the projected U+0020
   inside the button with zero width and zero selected characters. The
   issue predates the font change. Keep the projection and offsets intact.
3. Report a failed or expired font attempt next to Font, scoped to the
   current reader and choice. Retain the preference and verify recovery.
4. Build once with the verified Piper core in a short isolated copy.
   The original checkout exceeds the NSIS path limit (261 vs 259).
   Keep its historical package receipt intact. Inspect the private artifact,
   distinguish installation from extraction, then verify the published
   commit and hosted checks. Run only checks relevant to these changes.

#### Follow-up results

- Generation and byte comparison now share the workspace's pinned Prettier
  through the existing inventory builder. Regenerated with
  `pnpm.cmd inventory:release`. Its check, Python lint and format, and
  Prettier 3.10.2 passed. Parsed inventory equality against `b9cf260`
  confirmed all 306 records and their values. Only the layout of the four
  weight ranges changed. No dependency, font, license, hash or formatter
  exclusion changed.
- The projector already emits a word separator. A native HTML button
  collapses it at the start of its own line. The renderer now places only
  that initial projected space immediately before an actionable link.
  The same synthetic passage in Chromium went from zero to 4.59 CSS px
  with Georgia and 3.81 with Literata. Selection returned one space and
  Enter navigated to the target. The range test round-tripped every
  semantic offset including an emoji, nested direction and emphasis,
  code, adjacent punctuation and a nonbreaking space. The EPUB, position,
  highlighting and narration inputs are unchanged.
- The active reader reports the effective fallback from its existing
  two-face load. A new attempt retires old results, including a return to
  the same choice. The [Font control](../../product/reader-settings-and-playback-controls.md#book-font)
  keeps its accessible name and value and describes the fallback in the
  interface language. The [Windows guide](../../user/windows-release.md#choose-a-book-font)
  explains how to keep reading or choose another family. No alert during
  a normal pending load or on Georgia. No new load on opening Settings.
- Three selected Vitest cases passed (range mapping, cold placement and
  timeout with late completion after reselecting). Four targeted Chromium
  cases passed (inline link spacing and activation, block links, delayed
  font with manual scrolling and reopening, and failed font recovery).
  The new failure case uses a blocked font request at 320 × 480, checks
  EN/ES, focus, saved choice, system fallback, a successful switch and
  Escape. Its initial exact-label lookup timed out. It passed after using
  the accessible combobox role and name. TypeScript, ESLint and formatting
  passed for the affected frontend. Earlier native narration evidence above
  covers unchanged playback paths. No new listening test, full local suite
  or benchmark.

#### Packaged fonts

- A single `pnpm.cmd package:windows:verified-core` build succeeded in
  a short isolated copy, using the checked Piper tree and archive. The
  application and resource inputs matched before and after packaging.
  The local unsigned NSIS artifact was 205,476,117 bytes, SHA-256
  `849a11099073f443ba6cd80e87135fd17be61ca7a40683273ab218c93266ceae`.
  Its checksum and build record matched. Extraction yielded the four
  readable OFLs, provenance, Windows guide, inventory, app notice and
  core manifest, all matching their source bytes. The extracted binary
  differed from the build output only at Tauri's three-byte NSIS bundle
  marker (`UNK` to `NSS`), verified against the local Tauri platform code.
- Ran the extracted app with an isolated WebView2 159.0.4402.55 profile,
  960 × 720, and a synthetic book. Rendered glyphs confirmed Georgia and
  each bundled family, including bold, italic and bold italic. Settings
  kept Segoe UI. The internal link had a selectable 5.33 px separator
  and activated with Enter. The eight local TTF responses returned 200
  and matched the pinned hashes. No external HTTP(S) request was observed
  on the app page during the check. A private helper initially counted the
  four OFL files as additional font requests and failed its final count.
  A separate check of the same session confirmed exactly eight expected
  local assets and eight loaded faces. All four OFL hashes matched on disk.
  The test instance was closed. Private receipts remain outside Git.
- No isolated installation host was available. This was an extraction
  and packaged runtime check. Setup, uninstall, network disconnection,
  machine-wide traffic, signing and antivirus validation were outside it.
  No system network settings, personal profile or historical release
  records were changed.

#### Follow-up acceptance

The same regression reviewer found no regressions before and after the
change. Independent patch and integrated reviews both returned APPROVE.
The coordinator accepted the candidate over `b9cf260` with SHA-256
`6f74eba2c9a26ba9dd6f875dc4ca87309f936a3a1d0abf890ba364c1cc25229d`
for the binary Git diff excluding the plan record. Local evidence retention,
links, privacy and whitespace checks passed. The isolated build copy and
test profile were removed. The historical release receipt remains intact.

## Final verification

[`818d55a`](https://github.com/mmjosedaniel/voxleaf/commit/818d55a8682566c50706df8169b02bd7a97bab90)
fixed inventory formatting, preserved selectable spaces before internal
links and added the English and Spanish font fallback notice. All five
checks passed on that commit. The four [Foundation jobs](https://github.com/mmjosedaniel/voxleaf/actions/runs/50541745561)
included [105 passing Windows browser tests](https://github.com/mmjosedaniel/voxleaf/actions/runs/50541745561/job/155950937415).
The [production dependency audit](https://github.com/mmjosedaniel/voxleaf/actions/runs/50541745600)
also passed. See [PR checks](https://github.com/mmjosedaniel/voxleaf/pull/57/checks)
for the latest revision.

The browser check covered switching to a working family after a failed load.
The same-family check used a simulated timeout. Recovery of the same family
after a failed request remains unverified. The [Windows release checklist](../../development/release-security-and-distribution.md#minimum-distributable-mvp)
covers installation, repair and removal before distribution.
