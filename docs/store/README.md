# VoxLeaf private Store beta

**Local preparation only · 23 December 2026.** The owner wants VoxLeaf
to be **free**. No price has been configured. Prepare the Windows desktop
Alpha for a private audience. No Store submission, approval or invitation
is implied.

[Listing and screenshots](listing.md) · [Privacy policy in English and Spanish](privacy/index.html)
· [Certification notes](certification.md) · [Distribution rights](redistribution.md)
· [Build and check record](../plans/EXP-0037-store-privacy-and-listing.md#execution-record)

## Candidate and publisher

Compare the extracted `AppxManifest.xml` with the owner's approved public
values using the [Store readiness checklist](https://learn.microsoft.com/en-us/windows/apps/publish/store-readiness-checklist).
No approved Partner Center values were supplied. The [name reservation](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/reserve-your-apps-name?pivots=store-installer-msix)
and publisher verification are both **unconfirmed**. Keep credentials,
account records and proof of verification outside the repository.

| Field | Verified unsigned test candidate | Before submission |
| --- | --- | --- |
| Product and display names | VoxLeaf Alpha 0.1.0. Manifest and visual display names are `VoxLeaf Alpha Test`. | Confirm the reserved name and localized display names with the owner. |
| Identity/Name | `VoxLeaf.Alpha.Test` | Exact match to the assigned package name required. |
| Identity/Publisher | `CN=VoxLeaf Local Test` | Exact publisher string pending. |
| Properties/PublisherDisplayName | `VoxLeaf Local Test` | Exact public publisher name pending. |
| Version and target | `1.1.0.0`, Windows.Desktop x64, minimum 10.0.19041.0, SDK target 10.0.26100.0 | Confirm supported releases. These are manifest bounds and build inputs, not a tested OS matrix. |
| App and languages | `VoxLeaf`, `voxleaf-desktop.exe`, Windows.FullTrustApplication, en-US and es-ES | Recheck ID, entry point, languages and the sole restricted capability `runFullTrust` against the [justification](certification.md). |
| Profile | `com.voxleaf.desktop.msixtest` in the test build | Agree on a stable production identifier. Preserve standalone data. Verify actual installed isolation and retention in EXP-0038. |

Follow [ADR-0094](../architecture/decisions/ADR-0094-windows-version-and-test-package.md).
After approval, have the packaging owner make a candidate with the actual
identity, compare all three Partner Center fields exactly and repeat the
affected checks. A filename, local publisher or Microsoft account name
cannot establish the match.

## Policy and contact

[Store policy 10.5.1](https://learn.microsoft.com/en-us/windows/apps/publish/store-policies#105-personal-information)
(version 7.20) requires a maintained privacy policy and a Partner Center URL
for Win32 products, including this local reader. Propose **Yes** for access
to personal information. User-selected files, paths and history may identify
a person. This answer does not imply transmission. Microsoft's
[support form guidance](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/support-info)
also describes entering text directly. Follow the specific Win32 policy
and checklist for this release. A desktop support URL or email is
recommended. The reporting obligation below needs its own assessment.

1. Approve a monitored public support and privacy address or page, who
   receives reports, their retention period, deletion requests, and the
   hosting provider's logging and privacy terms. Replace the private
   handoff instructions in both languages. Update the policy to cover that
   channel before collecting reports. Publish no personal contact by default.
2. Use [the standalone page](privacy/index.html) as the only policy text.
   [The reader](../../apps/desktop/src/PrivacyPolicy.tsx) packages its text
   offline for welcome, Library and Settings. Keep each language in its
   own article with a title, headings and paragraphs. The UI extracts
   text only. Check both outputs after every change.
3. Reserve the stable path `/privacy/` under the approved HTTPS origin.
   No origin or live URL has been approved. After separate authorization,
   serve just the reviewed HTML there as UTF-8 without analytics,
   third-party assets, login or expiring links. Use the same canonical page
   for both locales. The page has `#en` and `#es` language targets.
4. From a signed-out session check the HTTPS certificate, final status
   200, both anchors, keyboard and narrow layouts, public support route
   and text parity with the release. Record the date and approved URL.
   Only then fill the submission fields. No anonymous live test is possible yet.

### What the Windows reader does

| Data | Access, storage and reader controls |
| --- | --- |
| EPUB and location | The [Windows picker](../../apps/desktop/src-tauri/src/library_epub.rs) handles one regular local EPUB up to 100 MiB. It requests exclusion from recent documents. The native side reads the path and can issue a Windows user-bound DPAPI token. The reader processes the selected bytes, text and images locally. It makes no library copy of the file. Selecting the same bytes permits restoring the same edition. |
| Library | [IndexedDB](../../apps/desktop/src/persistence/book-library.ts) stores up to 4,096 titles, authors, file fingerprints and optional protected references in the profile. People using that profile can see the list and reopen linked files. [Successful removal](../../apps/desktop/src/persistence/use-book-library.ts) forgets the row and reference. An error may leave the entry present or hide it for one session. Retry if warned. |
| Position and preferences | [Local storage](../../apps/desktop/src/persistence/reader-position-repository.ts) keeps up to 128 recent positions within 262,144 UTF-16 units. A [checkpoint](../architecture/decisions/ADR-0071-reader-checkpoint-and-image-lifetime.md#saved-checkpoints) uses identity and a structural locator. Reading and listening can change it. [Display, voice, speed](../../apps/desktop/src/persistence/) and [UI language](../../apps/desktop/src/UiProvider.tsx) persist separately. Removing a row leaves the EPUB, position and preferences. A changed file has a different fingerprint. |
| Speech | Device checks use local CPU, memory and disk information to assess voice availability. A [private process](../../apps/desktop/src-tauri/src/tts_service_supervisor.rs) receives narration inputs through pipes. Playback uses bounded in-memory audio. Stop cancels narration. No recording or raw hardware report is saved to the library. |
| Errors | [Recovery](../../apps/desktop/src/tts/operational-recovery.ts) keeps a bounded diagnostic history in memory. Child stderr is discarded. [Native startup and cleanup](../../apps/desktop/src-tauri/src/main.rs) distinguish explicitly requested diagnostics from the normal app and can report a fixed cleanup error code. No app analytics, automatic crash uploader or support attachment was identified. |
| Retention and other services | Data can remain until replaced, evicted or cleared. The [NSIS removal choice](../user/windows-release.md#uninstall) is specific to that installer. Browser preview uses separate site storage and file reselection. Store Reset, removal, backup, profile redirection and updates still require installed tests. |

[WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/data-privacy)
has required diagnostics and Windows-controlled optional reporting.
[Windows Error Reporting](https://learn.microsoft.com/en-us/windows/win32/wer/windows-error-reporting)
can process application faults. Dumps can include content. Microsoft
handles its own [Store, platform and service data](https://www.microsoft.com/en-us/privacy/privacystatement).
Independent file providers may sync originals. These platform statements
come from documentation. An observation of page requests cannot establish
all traffic from Windows or other processes.

**Privacy review required.** Only the location reference gets app-directed
DPAPI protection. The catalog and position history have no equivalent
application encryption. Evaluate 10.5.4, sensitive content and consent
under 10.5.5, children, shared profiles, backups, retention and deletion
for the chosen markets with a qualified reviewer. Resolve any necessary
protection or disclosure changes before distribution.

## Product declarations

Apply Microsoft's [MSIX declarations](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/product-declarations)
to the final candidate and inspect category-specific fields and defaults.
These are recommendations. No form has been changed.

| Field | Decision basis |
| --- | --- |
| Price and purchases | Owner intends free acquisition. There are no in-app purchases, checkout or alternative commerce. The external-purchases label and the guidance for apps without Microsoft Commerce differ. Confirm how to represent no purchases in the live form. |
| Accessibility | Leave the certification claim off. Keyboard controls, scaling, fonts and highlighting are useful features. Full Narrator, Magnifier, contrast, DPI and assistive input validation is outstanding. |
| Alternate installation drives | Propose disabling the default until installation and local runtime lookup there are verified. Reading an EPUB from removable media is separate. |
| Automatic OneDrive backup | Propose disabling the default for library history and device-bound tokens. Check actual behavior and align disclosures before enabling it. |
| Game clips, pen and ink | Game capture is inapplicable to this reader. No ink authoring or Windows Ink integration. |
| Generative AI | Propose declaring it and retaining both listing disclosures pending classification and the reporting decision below. |

### Local speech and policy 11.16

Piper uses a bundled model to produce a new waveform from text the reader
chooses. It follows book text without inventing a story. Microsoft explicitly
includes dynamic audio and built-in models in the declaration guidance.
[Policy 11.16](https://learn.microsoft.com/en-us/windows/apps/publish/store-policies#1116-live-generative-ai-content)
provides no express offline TTS exemption. Seek qualified interpretation
and clarification from Microsoft as needed. Private local books are not
an online user-sharing service under 11.12.

If covered, disclose live synthesis in the listing and submission, review
output against Store content rules and provide a working route to report
inappropriate output to the developer. The interim private instructions
alone cannot establish this. Before submission, assign a moderator and
backup, link or present the approved route from the app, and test it in
both languages. Request only version, voice and a made-up reproduction.
Restrict access, acknowledge reports, triage severity, investigate with
synthetic text, correct or suspend affected behavior as needed, notify the
reporter and delete reports on the approved schedule. Decide what proactive
controls are necessary. No moderation service or reporting backend exists.

## Owner decisions still needed

- Confirm the reservation, verification status, approved public identity
  values and packaging contact. Approve the policy, public support,
  reporting and HTTPS hosting choices above.
- Confirm markets, category (proposed Books & reference), eligible private
  group and intended ages. Choose [private visibility](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/visibility-options)
  for the first submission. Keep tester identities outside Git. Complete
  the [IARC questionnaire](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/age-ratings)
  with the actual content and features. No rating has been assigned here.
- Approve [redistribution and artwork](redistribution.md), declarations,
  the two localized listings and the reviewer package. Resolve specialist
  findings. Hosting, submission and invitations each require authorization.
  [EXP-0038](../plans/EXP-0038-private-store-beta-and-updates.md) owns
  installation, disconnected use, certification and real Store updates.
