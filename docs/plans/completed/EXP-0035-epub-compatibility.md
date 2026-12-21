# ExecPlan EXP-0035 — Open more reflowable EPUB 2 and EPUB 3 books safely

**Completed locally on 2026-12-21.** Planned against `682a8bc`. Local execution started from
`80e42fa58b19c8d7408aa18e4eb2f9299ec68a56` on
`codex/exp-0035-epub-compatibility` with a clean worktree. First in the [Windows release sequence](../../README.md#execution-plans).

A reader should be able to open a book with harmless differences in its
navigation metadata, choose a chapter, listen from the right passage and
return to the same place. Preserve every current safety limit and the
meaning of an existing book's identity. Packaging belongs to EXP-0036.

## 1. Establish the compatibility boundary

- [x] Confirm the base, local changes and [review requirements](../../development/agentic-change-review.md).
  Review the plan and capture the regression baseline before editing.
- [x] Trace the [public opener](../../../packages/epub/src/public/open-epub-publication.ts)
  through ZIP and container selection, OPF metadata and spine, NCX or XHTML
  navigation, local references and XHTML projection. Follow failures through
  the [public result](../../../packages/epub/src/public/epub-result.ts) and
  [desktop opener](../../../apps/desktop/src/publication/local-publication-open.ts).
- [x] Compare [ADR-0007](../../architecture/decisions/ADR-0007-secure-epub-ingestion-boundary.md),
  [ADR-0048](../../architecture/decisions/ADR-0048-admit-bounded-epub2-and-ncx-compatibility.md),
  [OPF 2.0.1](https://idpf.org/epub/20/spec/OPF_2.0_latest.htm) and
  [EPUB 3 reading systems](https://www.w3.org/TR/epub-rs-33/).
  Record which examples already work, which fail unnecessarily and which
  remain unsupported, unsafe or unverified. Separate tolerance from conformance.

## 2. Reproduce and classify failures

- [x] Use the [synthetic fixture builder](../../../packages/epub/test-support/epub-fixture.ts)
  to isolate two suspected EPUB 2 failures, separately and together. Start
  with a valid local NCX, the accepted inert declaration and no `pageList`.
  Try empty `content=""` on `dtb:totalPageCount` and `dtb:maxPageNumber`,
  then a first `navPoint` with `playOrder="0"` followed by positive values.
  Trace each rejection through the public opener. Check for subsequent
  failures after each fix.
- [x] Audit existing fixtures and code for common export variations, older
  metadata, missing navigation, broken fragments, legacy XHTML, SVG covers,
  local images, CSS and embedded fonts. Distinguish a rejected book from a
  safely skipped decoration. Add a reproduction only for a credible gap.
- [x] If available, check the reported private input locally, read-only,
  with an isolated profile or the built public API. Record only the result
  category and functional outcome. Never retain the book, its text, title,
  identifiers, paths, hashes or screenshots in diagnostics or the repository.

## 3. Implement the smallest safe compatibility changes

- [x] For confirmed cases, confine tolerance to the
  [NCX parser](../../../packages/epub/src/navigation/ncx-navigation-parser.ts).
  Permit the two empty page statistics only without page navigation. Keep
  required attributes, other metadata and page-bearing cases validated.
  Allow a zero starting value on `navPoint` where safe. Preserve the existing
  rules for `pageTarget`, `navTarget` and invalid numeric values. Avoid
  sorting, renumbering or requiring consecutive values.
- [x] Keep document order for the contents tree and the OPF spine for
  reading. Preserve [primary start](../../architecture/decisions/ADR-0060-primary-publication-start.md),
  semantic locators, exact-byte identity and narration boundaries.
  Accept another variation only with a reproduced cause and equivalent
  safety. Record any need for generated navigation or a new renderer separately.
- [x] Preserve archive and XML limits, cancellation, namespace and ID checks,
  local target resolution and all-or-nothing failure. Keep external entities,
  resource fetching, script or CSS execution, DRM, fixed layouts and malformed
  XML outside this work. Avoid a permissive fallback parser.

## 4. Verify the affected journeys

- [x] Follow the [focused checks](../../development/testing.md#focused-test-commands).
  Update the existing zero-value rejection in
  [NCX tests](../../../packages/epub/src/navigation/ncx-navigation-parser.test.ts)
  if its contract changes. Retain a genuine invalid case and exercise the
  exclusions above. Run `pnpm.cmd --filter @voxleaf/epub exec vitest run src/navigation/ncx-navigation-parser.test.ts`.
- [x] Use the [integration matrix](../../../packages/epub/src/integration/ingestion-matrix.test.ts)
  selectively, including the EPUB 2 and EPUB 3 equivalence case. Show that
  the combined example opens, its contents reach the intended chapter,
  a locator resolves after reopening and narration starts at the intended
  text. Reuse existing checks where they cover those actions. Verify that
  rejection leaves the next valid open usable.
- [x] Refresh compiled packages before testing a consumer. Recheck the
  reported input if available and label synthetic and private outcomes
  separately. Run further checks only for affected boundaries.

## 5. Document and close

- [x] Update the compatibility decision, [support limits](../../product/mvp.md#implementation-status)
  and [opening help](../../user/windows-release.md#if-a-book-will-not-open) as
  warranted. Explain any remaining rejection in actionable, privacy-safe terms.
- [x] Record the exact scope, checks, limitations and reviews, including the
  same regression controller's comparison on the stable patch. Resolve
  findings before [archiving this plan](../../../.agents/PLANS.md) and update
  the index and relative links. Leave unmet acceptance cases open.

## Execution record

### Scope and diagnosis

On 2026-12-21, the coordinator confirmed the base and reviewed both diffs.
A fresh `change_reviewer` approved the plan. The `regression_controller`
recorded the baseline before edits. The coordinator was the only writer.

The public opener inventories the ZIP, selects the container rootfile and
checks the OPF manifest and spine. EPUB 2 selects NCX through `spine@toc`.
EPUB 3 selects its XHTML navigation item. Both paths validate local targets
before projecting XHTML and building locator and target indexes. On failure
the archive closes without returning a partial publication. The two NCX
rejections mapped to `malformed-package`, then `invalid-input` and finally
`invalid-epub` in the desktop flow.

Only [NCX validation](../../../packages/epub/src/navigation/ncx-navigation-parser.ts)
changed in production. The header check ran before the order check. Deferring
the empty-statistic decision until a possible page list and allowing the
initial zero resolved both failures. The [compatibility amendment](../../architecture/decisions/ADR-0048-admit-bounded-epub2-and-ncx-compatibility.md#ncx-compatibility-amendment-exp-0035)
preserves the OPF spine and document order. The OPF 2.0.1 and EPUB 3
reading-system references above informed the review. These tolerances
do not establish general conformance.

### Compatibility boundaries

Inspection of the existing parsers and fixtures found these distinctions.

- Direct and wrapped OPF 2 metadata, inert XHTML 1.1 declarations, and
  EPUB 3 legacy metadata already have bounded paths. A missing required
  contents document cannot be replaced by a guide. A missing fragment
  within an addressable spine document can recover to its first block.
- The projection skips inline SVG decoration, publisher styles and active
  content. It does not use publisher fonts. Supported local raster images
  have a separate bounded path. Missing local image references can fail
  opening. A required SVG spine item needs a supported XHTML fallback.
- Fixed-layout-only and protected books, unsafe paths, active DTDs,
  malformed XML and remote navigation targets remain outside the profile.
  No other compatibility gap was reproduced. This was a targeted review,
  not a survey of all exporters.

### Behavioral checks

Windows x64, Node 24.18.0, pnpm 11.15.1. Built the baseline using
`pnpm.cmd run build:packages` and refreshed the EPUB package with
`tsc --build packages/epub/tsconfig.json` after each production change.
Each probe used the compiled public opener.

| In-memory synthetic EPUB 2 with inert NCX declaration | Base | Page-statistic change alone | Both changes |
| --- | --- | --- | --- |
| Positive orders, no empty statistics | Opened | Opened | Opened |
| Empty total, empty maximum, or both, each without a page list | Rejected | Opened | Opened |
| Zero first, positive next | Rejected | Rejected | Opened |
| Both empty statistics and initial zero | Rejected | Rejected | Opened |

**Private input.** A unique local match was read without modifying the file
or opening a reader profile. The baseline and intermediate build returned
`malformed-package`. The final build opened it, resolved a later chapter,
closed, reopened the same bytes, resolved the saved locator exactly and
prepared one narration segment. No later opening failure was observed.
The result covers the public API only.

**Synthetic reader.** A single Playwright journey used the built Vite app
in an isolated headless Edge 159 session on loopback. A conflicting page
list was rejected. The same reader opened the combined example, focused
a nested contents target and saved its position. Reloading and opening the
same bytes restored that chapter. A different EPUB 3 then opened. The
request guard observed no external requests and the page reported no errors.

**Focused checks.** The NCX command above passed all 35 cases. The
following selection passed 14 cases, including the combined example's
exact fragment, reopened locator and first Piper preparation range.
Unselected cases were excluded from the result.

```powershell
pnpm.cmd --filter @voxleaf/epub exec vitest run src/integration/ingestion-matrix.test.ts src/integration/narration-preparation-matrix.test.ts src/public/open-epub-publication.test.ts src/xml/xml-event-reader.test.ts -t 'zero-based NCX|keeps EPUB 2 and EPUB 3|after malformed NCX|opens deterministic OPF 2|opens EPUB 3 with legacy|near-miss NCX|XHTML document with an internal DTD|remote navigation target|unsupported fixed-layout rendition|protected publication marker|unsafe archive traversal entry'
```

The EPUB test TypeScript project, ESLint and Prettier on the changed
TypeScript files passed. No full suite, native WebView2 session, installer,
audio synthesis or playback was run. No packaging or Store work was performed.

### Review and acceptance

The same `regression_controller` compared the stable patch with the initial
base and found no actionable regression. Independent plan and patch
reviewers each returned `APPROVE`. A separate `final_reviewer` returned
`APPROVE` after checking the integrated reader journey and evidence.
The coordinator verified the reviewed files before and after review,
accepted EXP-0035 locally and archived this record. The only subsequent
changes were the closure record, its relative links and the plan index.
EXP-0036 through EXP-0038 remain open.
