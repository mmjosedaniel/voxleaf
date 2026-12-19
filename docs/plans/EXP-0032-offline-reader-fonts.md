# ExecPlan EXP-0032 — Choose a book font offline

**Planned.** Branch `codex/exp-0032-offline-reader-fonts` starts at
[`2e08129`](https://github.com/mmjosedaniel/voxleaf/commit/2e08129556c85745191375bbe53e8e1afc06a413)
after [EXP-0031](completed/EXP-0031-simplify-reader-interface.md).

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

Follow [AGENTS.md](../../AGENTS.md) and the [review workflow](../development/agentic-change-review.md).
The coordinator owns acceptance and documentation. Use one writer at a time.
Have `code_worker` cover persistence, reflow and packaging, and
`presentation_worker` cover the selector, styles and interaction. Agree on
the preference values and layout handoff first. Update progress as work lands.

### 1. Establish the baseline and decision

- [ ] Review the plan and affected contracts. Use the same `regression_controller`
  before edits and on the stable patch. Trace preference hydration, saved
  offsets, reflow, playing and paused behavior, and the next navigation action.
- [ ] Record the font set, distribution and preference migration in ADR-0091.
  Link it from the [decision index](../architecture/decisions/README.md) and
  [ADR-0011](../architecture/decisions/ADR-0011-bounded-web-storage-reader-state.md).
  Preserve the historical v1 definitions and frozen evidence.

### 2. Source four redistributable families

- [ ] Pin a reviewed revision of [Google Fonts](https://github.com/google/fonts/tree/main/ofl).
  Use the original upright and italic variable TTFs and matching `OFL.txt`
  for each of `literata`, `ebgaramond`, `sourcesans3` and
  `atkinsonhyperlegiblenext`. Verify family, weight ranges, English and
  Spanish coverage, copyright, license and file hashes. Keep one directory
  per family and record the exact upstream paths and revision.
- [ ] Preserve the [SIL OFL 1.1](https://openfontlicense.org/open-font-license-official-text/)
  and notices with each distribution. Keep original files and names, including
  Adobe's reserved name “Source”. Avoid conversion, subsetting and synthetic
  styles. Reference [Georgia through Windows](https://learn.microsoft.com/en-us/typography/fonts/font-faq)
  with the existing fallback stack. Never copy or ship Windows font files.

### 3. Migrate global appearance safely

- [ ] Extend `reader/reader-preferences.ts` with a closed set of five stable
  IDs. In `persistence/reader-position-repository.ts`, strictly decode valid
  v1 settings and migrate them in memory to v2 with Georgia, retaining size,
  spacing, width and theme. Validate v2 before an ordinary atomic save to
  `voxleaf.reader.preferences` within 1,024 UTF-16 units. Keep positions
  separate. Never persist arbitrary CSS, paths or book data.
- [ ] Preserve malformed-data recovery, unknown-version write protection,
  nonfatal storage errors and latest-choice precedence through hydration
  and `ReaderAppearanceWriter`. Resetting narration must leave the font intact.

### 4. Add the selector and book styles

- [ ] Reuse `PreferenceSelect` in `ReaderPreferences.tsx` before text size.
  Translate **Font / Fuente** in the existing UI catalog. Keep family names
  intact, show the selected value and apply changes without confirmation.
  Preserve keyboard operation, focus return and usable narrow layouts.
- [ ] Load local faces with `@font-face` through the desktop frontend build.
  Map IDs to fixed styles on `.semantic-document` in `styles/reader.css`.
  Keep headings, quotations, real bold and italic combinations, links,
  highlights and both themes legible. Keep controls and menus independent.
  Prefer loading the selected family on demand. Preserve the existing CSP.

### 5. Preserve the passage during font loading

- [ ] Include the font in `reader-navigation.ts` preference detection,
  `ReaderPublication.tsx` rendering and paragraph action geometry. Reuse
  `reader-reflow-restoration.ts` to preserve the semantic locator on change
  and first open. Handle delayed faces before accepting final geometry.
  Bound waits and retain readable fallback text if a face fails.
- [ ] A late completion must never override a newer selection, scroll,
  navigation, book replacement or closure. Keep precise saved offsets and
  heard progress. Changing fonts must not seek, restart synthesis, resume
  paused playback or break highlighting, Resume or Stop.

### 6. Deliver assets and guidance together

- [ ] Check the production frontend includes the faces and ships each full
  notice offline. Map readable licenses into the Windows package under
  `resources/notices/` and align `tauri.release.conf.json` with the exact
  resource checks in `apps/desktop/scripts/windows-release.mjs`. Track
  shipped font provenance through `scripts/release_inventory.py` and
  regenerate its output. Keep font assets independent of the Piper payload.
- [ ] Update the [controls guide](../product/reader-settings-and-playback-controls.md),
  including its exclusions, the [installed guide](../user/windows-release.md)
  and relevant [release guidance](../development/release-security-and-distribution.md).
  Explain selection, fallback, persistence and where to find the licenses.

### 7. Verify only the affected journeys and close

- [ ] Reuse matching results. Run the desktop type check and focused cases
  for migration, round-trip, protected writes and stale reflow. Extend
  existing coverage only for missing risks. Avoid full suites and benchmarks.
- [ ] In a focused reader journey with synthetic content, verify actual
  rendered faces across the five choices, emphasis and accented text,
  unchanged UI, keyboard access, rapid switching, reopening and a second
  book. Check a delayed or failed load and the next scroll. Combine narrow
  Spanish and regular English views with light and dark themes.
- [ ] Check the production build, inventory and exact release resources.
  Verify local face loading without external requests in Windows WebView2
  and check a change while playing and paused through Resume and Stop.
  Distinguish simulated speech, built assets, package inspection and actual
  installation. Use an authorized isolated host for any installer lifecycle.
- [ ] Review the stable diff including binaries, licenses and generated files.
  Obtain independent patch and integrated reviews. Record commands, inputs,
  outcomes, verdicts and gaps here. Keep private data and raw captures out of
  Git per the [evidence policy](../development/evidence-retention.md).
  Follow [plan closure](../../.agents/PLANS.md) after acceptance. Keep blocked
  work open and respect separate [Git permissions](../development/git-workflow.md).

## Execution record

Pending implementation and verification.
