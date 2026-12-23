# ExecPlan EXP-0037 — Prepare privacy disclosures and the Microsoft Store listing

**Open.** Use the [unsigned packaging results](completed/EXP-0036-windows-versioning-and-msix.md#scope-decision-and-closure)
to prepare materials for a private Windows beta. Account changes,
publication and submissions require separate authorization.

## 1. Confirm product and publisher identity

- [ ] Identify the exact build, audiences, supported Windows versions and
  architecture. Review the plan and compare the MSIX manifest with approved
  Partner Center values for product name, package identity and publisher.
  Record whether name reservation and publisher verification are complete.
  Keep account details and private verification documents outside Git.
- [ ] Confirm the intended Store identity with the packaging owner and
  validate the candidate manifest against it. Keep unresolved ownership or
  access visible. [EXP-0038](EXP-0038-private-store-beta-and-updates.md)
  verifies the installed identity and update behavior.

## 2. Trace data and write the privacy policy

- [ ] Compare actual file access, [local library](../architecture/decisions/ADR-0092-local-book-library.md),
  protected file references, [saved progress](../architecture/decisions/ADR-0011-bounded-web-storage-reader-state.md),
  preferences, temporary speech buffers, logs and crash reporting with the
  [privacy promises](../product/mvp.md#privacy). Explain what removing a book
  retains. Distinguish documented Windows behavior from observations about
  VoxLeaf. Flag any retention claim that needs verification in the private beta.
- [ ] Draft a plain-language policy in English and Spanish covering what the
  app accesses, why, where it is stored, who receives it, how users can
  remove it and how to contact support. Distinguish VoxLeaf operations from
  Windows, WebView2 and Store traffic. Verify claims on the packaged build.
- [ ] Check [Store policy 10.5.1](https://learn.microsoft.com/en-us/windows/apps/publish/store-policies)
  for Win32 products. Prepare an accessible in-app link and a stable public
  HTTPS policy URL. Obtain approval before hosting anything. Verify the
  published page without an account and match the submission text to it.

## 3. Check redistribution and declarations

- [ ] Reconcile the actual MSIX with the [component inventory](../../services/tts/release/component-inventory-v1.json),
  [notices](../../services/tts/release/core/THIRD-PARTY-NOTICES.md),
  [Piper source materials](../../services/tts/release/core/PIPER-SOURCE-FULFILLMENT.md)
  and [font provenance](../../apps/desktop/public/fonts/provenance.json).
  Check VoxLeaf, native and frontend dependencies, Python, Piper, eSpeak NG,
  each voice's model card and license, eight font files and four OFL notices.
  Confirm recipients can access required source and attribution materials.
- [ ] Review distribution terms, rights to artwork, book samples and media,
  and any unresolved license obligations with the owner. Document the basis
  for each [product declaration](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/product-declarations).
  Assess local speech synthesis against current Store policy 11.16. If it
  applies, address disclosures, reporting and moderation requirements before
  submission. Escalate ambiguous obligations for qualified review.

## 4. Assemble the listing and certification notes

- [ ] Draft accurate English and Spanish descriptions, features, search terms,
  requirements, accessibility details, limitations, update notes, support
  and privacy links. Distinguish interface language, book language and voice.
  State the offline prerequisites and supported EPUB subset.
- [ ] Prepare the required logos, tiles and current Store image sizes. Capture
  the final build with the [synthetic sample](../portfolio/try-voxleaf.md#generate-only-the-sample-epub)
  in a clean profile. Aim for four useful views covering the library, reading,
  narration and settings. Check legibility, rights and private data.
- [ ] Prepare instructions for certification staff to open an approved sample,
  navigate and hear both voices. Explain full-trust desktop execution,
  WebView2, local file selection and the packaged child process. Request
  owner decisions on pricing, markets, age rating and the private audience.

## 5. Validate the handoff

- [ ] Compare every claim and asset with the candidate. Verify links, required
  declarations and packaged notices. Reuse matching checks. Apply the
  [review workflow](../development/agentic-change-review.md) to any behavioral
  change and the integrated privacy and release review.
- [ ] Record approvals, evidence and outstanding issues without storing account
  or tester data. [Close](../../.agents/PLANS.md) when the listing, production
  identity, policy and rights are ready for EXP-0038. Keep unresolved gates open.

## Execution record

Pending. No Store identity, policy publication or listing approval is assumed.
