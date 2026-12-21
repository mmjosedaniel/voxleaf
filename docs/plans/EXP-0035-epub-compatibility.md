# ExecPlan EXP-0035 — Open more reflowable EPUB 2 and EPUB 3 books safely

**Open.** Planned against `682a8bc`. First in the [Windows release sequence](../README.md#execution-plans).

A reader should be able to open a book with harmless differences in its
navigation metadata, choose a chapter, listen from the right passage and
return to the same place. Preserve every current safety limit and the
meaning of an existing book's identity. Packaging belongs to EXP-0036.

## 1. Establish the compatibility boundary

- [ ] Confirm the base, local changes and [review requirements](../development/agentic-change-review.md).
  Review the plan and capture the regression baseline before editing.
- [ ] Trace the [public opener](../../packages/epub/src/public/open-epub-publication.ts)
  through ZIP and container selection, OPF metadata and spine, NCX or XHTML
  navigation, local references and XHTML projection. Follow failures through
  the [public result](../../packages/epub/src/public/epub-result.ts) and
  [desktop opener](../../apps/desktop/src/publication/local-publication-open.ts).
- [ ] Compare [ADR-0007](../architecture/decisions/ADR-0007-secure-epub-ingestion-boundary.md),
  [ADR-0048](../architecture/decisions/ADR-0048-admit-bounded-epub2-and-ncx-compatibility.md),
  [OPF 2.0.1](https://idpf.org/epub/20/spec/OPF_2.0_latest.htm) and
  [EPUB 3 reading systems](https://www.w3.org/TR/epub-rs-33/).
  Record which examples already work, which fail unnecessarily and which
  remain unsupported, unsafe or unverified. Separate tolerance from conformance.

## 2. Reproduce and classify failures

- [ ] Use the [synthetic fixture builder](../../packages/epub/test-support/epub-fixture.ts)
  to isolate two suspected EPUB 2 failures, separately and together. Start
  with a valid local NCX, the accepted inert declaration and no `pageList`.
  Try empty `content=""` on `dtb:totalPageCount` and `dtb:maxPageNumber`,
  then a first `navPoint` with `playOrder="0"` followed by positive values.
  Trace each rejection through the public opener. Check for subsequent
  failures after each fix.
- [ ] Audit existing fixtures and code for common export variations, older
  metadata, missing navigation, broken fragments, legacy XHTML, SVG covers,
  local images, CSS and embedded fonts. Distinguish a rejected book from a
  safely skipped decoration. Add a reproduction only for a credible gap.
- [ ] If available, check the reported private input locally, read-only,
  with an isolated profile or the built public API. Record only the result
  category and functional outcome. Never retain the book, its text, title,
  identifiers, paths, hashes or screenshots in diagnostics or the repository.

## 3. Implement the smallest safe compatibility changes

- [ ] For confirmed cases, confine tolerance to the
  [NCX parser](../../packages/epub/src/navigation/ncx-navigation-parser.ts).
  Permit the two empty page statistics only without page navigation. Keep
  required attributes, other metadata and page-bearing cases validated.
  Allow a zero starting value on `navPoint` where safe. Preserve the existing
  rules for `pageTarget`, `navTarget` and invalid numeric values. Avoid
  sorting, renumbering or requiring consecutive values.
- [ ] Keep document order for the contents tree and the OPF spine for
  reading. Preserve [primary start](../architecture/decisions/ADR-0060-primary-publication-start.md),
  semantic locators, exact-byte identity and narration boundaries.
  Accept another variation only with a reproduced cause and equivalent
  safety. Record any need for generated navigation or a new renderer separately.
- [ ] Preserve archive and XML limits, cancellation, namespace and ID checks,
  local target resolution and all-or-nothing failure. Keep external entities,
  resource fetching, script or CSS execution, DRM, fixed layouts and malformed
  XML outside this work. Avoid a permissive fallback parser.

## 4. Verify the affected journeys

- [ ] Follow the [focused checks](../development/testing.md#focused-test-commands).
  Update the existing zero-value rejection in
  [NCX tests](../../packages/epub/src/navigation/ncx-navigation-parser.test.ts)
  if its contract changes. Retain a genuine invalid case and exercise the
  exclusions above. Run `pnpm.cmd --filter @voxleaf/epub exec vitest run src/navigation/ncx-navigation-parser.test.ts`.
- [ ] Use the [integration matrix](../../packages/epub/src/integration/ingestion-matrix.test.ts)
  selectively, including the EPUB 2 and EPUB 3 equivalence case. Show that
  the combined example opens, its contents reach the intended chapter,
  a locator resolves after reopening and narration starts at the intended
  text. Reuse existing checks where they cover those actions. Verify that
  rejection leaves the next valid open usable.
- [ ] Refresh compiled packages before testing a consumer. Recheck the
  reported input if available and label synthetic and private outcomes
  separately. Run further checks only for affected boundaries.

## 5. Document and close

- [ ] Update the compatibility decision, [support limits](../product/mvp.md#implementation-status)
  and [opening help](../user/windows-release.md#if-a-book-will-not-open) as
  warranted. Explain any remaining rejection in actionable, privacy-safe terms.
- [ ] Record the exact scope, checks, limitations and reviews, including the
  same regression controller's comparison on the stable patch. Resolve
  findings before [archiving this plan](../../.agents/PLANS.md) and update
  the index and relative links. Leave unmet acceptance cases open.

## Execution record

Pending. No compatibility change or successful opening is claimed yet.
