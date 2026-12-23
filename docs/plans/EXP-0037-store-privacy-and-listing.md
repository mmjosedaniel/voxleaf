# ExecPlan EXP-0037 — Prepare privacy disclosures and the Microsoft Store listing

**Open.** The [private beta materials](../store/README.md) build on the
[unsigned packaging results](completed/EXP-0036-windows-versioning-and-msix.md#scope-decision-and-closure).
The owner intends free distribution. Identity, policy hosting, rights and
listing approval remain open. Account changes, publication and submissions
require separate authorization.

## 1. Confirm product and publisher identity

- [x] Identify the [local candidate](../store/README.md#candidate-and-publisher),
  intended audience, architecture and Windows manifest floor. Review the
  plan and record the evidence available for reservation and verification.
- [ ] Confirm Windows coverage and compare the MSIX manifest with approved
  Partner Center values for product name, package identity and publisher.
  Record whether name reservation and publisher verification are complete.
  Keep account details and private verification documents outside Git.
- [ ] Confirm the intended Store identity with the packaging owner and
  validate the candidate manifest against it. Keep unresolved ownership or
  access visible. [EXP-0038](EXP-0038-private-store-beta-and-updates.md)
  verifies the installed identity and update behavior.

## 2. Trace data and write the privacy policy

- [x] Compare actual file access, [local library](../architecture/decisions/ADR-0092-local-book-library.md),
  protected file references, [saved progress](../architecture/decisions/ADR-0011-bounded-web-storage-reader-state.md),
  preferences, temporary speech buffers, logs and crash reporting with the
  [privacy promises](../product/mvp.md#privacy). Explain what removing a book
  retains. Distinguish documented Windows behavior from observations about
  VoxLeaf. Flag any retention claim that needs verification in the private beta.
- [x] Draft a [plain-language policy in English and Spanish](../store/privacy/index.html) covering what the
  app accesses, why, where it is stored, who receives it, how users can
  remove it and how to contact support. Distinguish VoxLeaf operations from
  Windows, WebView2 and Store traffic. Check the extracted app within the
  scope recorded below.
- [x] Check [Store policy 10.5.1](https://learn.microsoft.com/en-us/windows/apps/publish/store-policies)
  for Win32 products. Prepare keyboard-accessible offline entry points.
- [ ] Approve public contact and reporting details and a stable public
  HTTPS policy URL. Obtain approval before hosting anything. Verify the
  published page without an account and match the submission text to it.

## 3. Check redistribution and declarations

- [x] Reconcile the actual MSIX with the [component inventory](../../services/tts/release/component-inventory-v1.json),
  [notices](../../services/tts/release/core/THIRD-PARTY-NOTICES.md),
  [Piper source materials](../../services/tts/release/core/PIPER-SOURCE-FULFILLMENT.md)
  and [font provenance](../../apps/desktop/public/fonts/provenance.json).
  Check VoxLeaf, native and frontend dependencies, Python, Piper, eSpeak NG,
  each voice's model card and license, eight font files and four OFL notices.
- [ ] Resolve [outstanding notice and source obligations](../store/redistribution.md).
  Confirm recipients can access required source and attribution materials.
- [x] Prepare a [declaration assessment](../store/README.md#product-declarations)
  including local speech synthesis and Store policy 11.16.
- [ ] Review distribution terms, rights to artwork, book samples and media,
  and any unresolved license obligations with the owner. Document the basis
  for each [product declaration](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/product-declarations).
  Assess local speech synthesis against current Store policy 11.16. If it
  applies, address disclosures, reporting and moderation requirements before
  submission. Escalate ambiguous obligations for qualified review.

## 4. Assemble the listing and certification notes

- [x] Draft [English and Spanish descriptions](../store/listing.md), features, search terms,
  requirements, accessibility details, limitations, update notes, support
  and privacy access instructions. Distinguish interface language, book language and voice.
  State the offline prerequisites and supported EPUB subset.
- [x] Verify package logos and current image sizes. Prepare the tile, hero
  and [eight provisional screenshots](../store/listing.md#desktop-images-and-localized-captions).
- [ ] Approve the public support and privacy links and final images. Check
  the final build with the [synthetic sample](../portfolio/try-voxleaf.md#generate-only-the-sample-epub)
  in a clean profile. Aim for four useful views covering the library, reading,
  narration and settings. Check legibility, rights and private data.
- [x] Prepare [instructions for certification staff](../store/certification.md) to open an approved sample,
  navigate and hear both voices. Explain full-trust desktop execution,
  WebView2, local file selection and the packaged child process. Request
  owner decisions on pricing, markets, age rating and the private audience.

## 5. Validate the handoff

- [x] Compare the drafts with the unsigned candidate. Check local links,
  field lengths, source records, declarations and graphics.
- [ ] Compare every claim and asset with the approved candidate. Verify links, required
  declarations and packaged notices. Reuse matching checks. Apply the
  [review workflow](../development/agentic-change-review.md) to any behavioral
  change and the integrated privacy and release review.
- [ ] Record approvals, evidence and outstanding issues without storing account
  or tester data. [Close](../../.agents/PLANS.md) when the listing, production
  identity, policy and rights are ready for EXP-0038. Keep unresolved gates open.

## Execution record

### Scope and evidence

23 December 2026. Started clean at `c0a8c41d27b5ea767e7f275addf2558f801d987d`
on `codex/exp-0037-store-privacy-and-listing`. Checked HEAD, worktree and
index before edits. Windows x64 build 26300, WebView2 159.0.4402.78, SDK
10.0.26100.0. One writer. The independent plan reviewer approved local
work. The regression controller recorded the existing language, book,
focus, voice, removal and restoration behavior and the absence of a full
policy before opening a book or within Settings.

1. **Identity.** Ran `pnpm.cmd package:msix:check` on the 221,426,443-byte
   EXP-0036 baseline (SHA-256
   `dd0cb0c3686ae9429bd6ee6743e0e10eb1ffe4fba77a96c123a276de62c85d32`).
   Built with `pnpm.cmd package:msix`, then verified the new package with
   the same check and SDK MakeAppx unpack. Unsigned
   `1.1.0.0-3d904e258a0b16b48f8a/VoxLeaf.Alpha.Test_1.1.0.0_x64.msix`
   is 221,429,284 bytes, SHA-256
   `4ffe328993eb81d7568fa6d2c20e5aa5cc545a419c0d402164ad967e3a484ccb`.
   Executable SHA-256
   `bfd9f4d73f0636ea65a563a2ec08303fb9ee60f0068d7f544dcbbedbb396ee47`.
   Of 2,033 package inputs (319,275,915 bytes), only the executable
   changed. The block map changed and content type declarations reordered.
   All 2,034 SDK-extracted files, including the block map, matched their
   package entries. Partner Center comparison is pending.
2. **Privacy and next action.** Reviewed the [data flows](../store/README.md#what-the-windows-reader-does).
   Bundled one bilingual HTML source as text with no new capability or
   remote navigation. The first focused run exposed extra headings in a
   collapsed Settings section. Render its contents only when expanded.
   Reran the eight selected language, Settings, About and focus tests in
   `src/App.test.tsx` and `src/settings/ReaderSettingsDialog.test.tsx`
   with `pnpm.cmd --filter @voxleaf/desktop exec vitest run`. All eight
   passed. Desktop typecheck, targeted ESLint and Prettier passed.
   In the extracted app, compared both languages with the standalone text
   on welcome, in Library and in Settings. Checked Enter, Tab, reverse Tab,
   Escape, scrolling and focus return, including a 320-pixel welcome view.
   Local standalone language targets and narrow layout passed. No unexpected
   page request was observed during the instrumented journey. This was
   neither a traffic audit nor a public URL check.
3. **Redistribution.** Compared the SDK extraction, locks, inventory, core
   manifest, source archives, installed Python metadata, models, notices,
   logos and font files. All eight TTF responses loaded by WebView2 matched
   their pins. Recorded [gaps and source access](../store/redistribution.md).
   The local review ZIP has 576 verified entries, SHA-256
   `779124454a828d34c3f8d7b574e42670626758b72d002326bc7e8f5fd5134b8a`.
   It is an internal working copy. Recipient access and legal clearance
   remain unverified.
4. **Listing.** Used the portfolio builder's original bilingual sample,
   fresh isolated WebView2 data and the extracted executable. Captured
   four views per language with Playwright. Play reached an active
   highlight with each voice, Stop succeeded, and reopening restored
   the Spanish chapter and voice. Audio was muted. A second fresh profile
   verified removal and reopening (catalog count 1 → 0 → 1, local storage
   unchanged on removal, saved chapter and voice restored). Automated
   file input bypassed the Windows picker and protected reference. Both
   runs exited cleanly. No installed, disconnected or audible result is
   claimed. Reviewed all provisional views for legibility and private data.
5. **Handoff.** Checked [current Microsoft guidance and open decisions](../store/README.md),
   localized field limits, captions, PNG sizes and metadata, local links,
   `node scripts/check-evidence.mjs` and `git diff --check`. Kept logs,
   check scripts, sample, SDK extraction and `notices-review.zip` under
   ignored `tmp/evidence/exp37/`. No personal books, accounts, publication,
   signing, installation, update trial or Git writes.

### Review and outstanding decisions

The first regression comparison approved the local change. Independent
patch review requested two corrections. Reproduced the outdated Tab order
in the Playwright case `VAF device recheck reconciles the loaded profile
and traps keyboard focus while pending`. Updated its forward and reverse
assertions to include Privacy policy between the theme and About, retaining
focus wrapping and playback checks. This single case then passed on the
same built frontend with headless Edge and the synthetic service
(`playwright test --config ../../tmp/evidence/exp37/focus.config.ts
reader-narration-bugfixes.smoke.spec.ts --grep "VAF device recheck reconciles"`
from the desktop package). The local override uses the installed browser
and existing build. Typecheck and targeted formatting and lint passed.
Updated both certification instructions to distinguish the product version
in About from the MSIX manifest version. These corrections changed no
application input. Removed the two disposable WebView2 profiles.

**Local review accepted, distribution pending.** A separate plan reviewer
returned APPROVE. After the corrections, the same regression controller,
the independent patch reviewer and the final integration reviewer each
returned APPROVE for local preparation. Verified their 27-file candidate
before and after review (SHA-256
`6E599B3CFB0CA049685CC2D5205DA17C78B245F2A86E7676FD55E1D7280577FE`,
sorted Git paths with uppercase file hashes, one space and path per
line, UTF-8 joined with LF). Only this record changed afterward.
The ignored evidence folder includes `launch-record.txt` with the retained
commands and a later transcription of process outcomes. The optional
`VoxLeaf-preview.html` renders the listing locally with embedded images.
Both languages and all eight views worked at 320 and 1,160 pixels with
no external resource requests. It is a review aid, separate from the app
and the Store.

The owner confirmed the intended free price. Production identity, reservation,
publisher verification, contact, reporting, approved HTTPS hosting, privacy
and license review, recipient access, markets, private group, age rating and
final listing approval remain open. Keep installed identity, offline use,
automatic updates and retention in [EXP-0038](EXP-0038-private-store-beta-and-updates.md).
