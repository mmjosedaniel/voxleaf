# VoxLeaf documentation

[Watch the desktop demo (1:32)](https://www.youtube.com/watch?v=4PdvfbRYiBI) · [Try the reader](portfolio/try-voxleaf.md) · [Read the case study](portfolio/case-study.md)

## Task reading routes

### Read and listen

| I want to… | Start here |
| --- | --- |
| Try the reader without installing VoxLeaf | [Run the browser preview](portfolio/try-voxleaf.md#run-the-reader-locally-and-generate-the-sample). You can read and navigate. Speech requires the Windows app. |
| Get the Windows app | [Build the installer](development/setup.md#build-the-windows-package) or [verify and install an existing package](user/windows-release.md#install). [Identify the right download](portfolio/try-voxleaf.md#which-downloads-are-the-application). |
| Find a book I opened earlier | [Reopen a book or locate a moved EPUB](product/reader-settings-and-playback-controls.md#library). |
| Open a book that another reader accepts | [Check the file and edition](user/windows-release.md#if-a-book-will-not-open) and [see which EPUBs VoxLeaf supports](product/mvp.md#implementation-status). |
| Change the book font | [Choose a font in Settings](product/reader-settings-and-playback-controls.md#book-font) or [find the bundled licenses on Windows](user/windows-release.md#choose-a-book-font). |
| Hear my first passage | [Choose the narration language](user/windows-release.md#listen-with-piper) and [try the bilingual sample](portfolio/try-voxleaf.md#desktop-narration-walkthrough). |
| Understand automatic narration startup and buffering | [Startup and buffering](product/reader-settings-and-playback-controls.md#startup-and-buffering) explains when playback starts, how VoxLeaf prepares speech ahead of you and how it resumes if the audio runs out. |
| Check whether I can install and listen offline | [WebView2 and the bundled voices](architecture/system-diagram.md#installation), [Windows setup](user/windows-release.md#install) and [what was verified in the Alpha](plans/completed/EXP-0024-piper-only-narration.md#evidence-for-offline-use) |
| Change where playback starts or resumes | [Reader controls](product/reader-settings-and-playback-controls.md#playback-actions) and [how progress is saved](product/glossary.md#reading-and-position) |
| Retry a voice check or understand a warning after Stop | [Windows troubleshooting](user/windows-release.md#troubleshooting) |

### Develop and verify

| Task | Start here | Details |
| --- | --- | --- |
| Understand the product | [Implemented features and limits](product/mvp.md#implementation-status) | [Acceptance criteria](product/mvp.md#target-acceptance-criteria), [terminology](product/glossary.md) |
| Run or debug the app | [Run from source](development/setup.md#run-the-reader-from-source) | [Port conflicts](development/troubleshooting.md#port-5173-is-already-in-use), [troubleshooting](development/troubleshooting.md) |
| Change a script or test fixture | [Where the tools live](development/testing.md#where-the-tools-live) | [Synthetic EPUBs and package boundaries](development/testing.md#synthetic-epubs-and-package-boundaries), [focused checks](development/testing.md#focused-test-commands), [CI selection](development/testing.md#ci-selection) |
| Trace a change | [Compact diagram](architecture/system-diagram-compact.md) | [Component owners](architecture/overview.md#component-boundaries), [trust boundaries](architecture/system-diagram.md#component-and-trust-boundary-map), [current decisions](architecture/decisions/README.md#current-decisions) |
| Work on speech | [Profiles and hardware](architecture/tts-support-matrix-v2.md) | [TTS service](development/tts-service-organization.md), [audio budget](product/mvp.md#performance) |
| Check Piper startup and buffering | [Automatic buffering policy](architecture/decisions/ADR-0089-automatic-piper-buffering.md) | [How to measure startup](architecture/performance-budget.md#startup-latency), [Windows measurements](plans/completed/EXP-0030-automatic-piper-buffering.md#windows-observation), [verification results](plans/completed/EXP-0030-automatic-piper-buffering.md#final-verification) |
| Maintain packaged speech | [Build the Piper core](development/setup.md#build-the-piper-core-payload) | [Dependency inputs](development/dependencies.md), [Windows checks](development/setup.md#check-the-installer-lifecycle) |
| Trace a speech request or error | [Service and adapter responsibilities](development/tts-service-organization.md#runtime-and-maintainer-tooling) | [Request IDs](architecture/tts-service-protocol-v1.md#identity-and-ordering), [error codes](architecture/tts-service-protocol-v1.md#failure-mapping), [focused checks](development/testing.md#speech-and-package-checks) |
| Trace Play, Stop or a book change | [Reader and narration in the WebView](architecture/system-diagram.md#inside-the-desktop-webview) | [Profile checks and service startup](architecture/overview.md#profile-and-process-ownership), [cancellation and recovery](architecture/overview.md#cancellation-and-recovery), [Windows verification](development/testing.md#browser-and-windows-desktop) |
| Diagnose unexpected playback after navigation | [Playing vs. paused](architecture/system-diagram.md#navigation-during-narration) | [Navigation and recovery](product/reader-settings-and-playback-controls.md#navigation-and-recovery), [Stop and scrolling checks](development/troubleshooting.md#unexpected-playback-after-stop-or-scrolling), [passage continuity](architecture/decisions/ADR-0073-passage-continuity-and-placement-outcomes.md) |
| Measure reader performance | [Chromium and WebView2 measurements](architecture/performance-budget.md#measuring-the-reader) | [What to report](architecture/performance-budget.md#benchmark-reporting) |
| Check a past speech experiment | [Find the result](../benchmarks/tts/README.md#find-an-experiment) | [Verify the archive](../benchmarks/tts/README.md#verify-the-archive), [interpret a failure](../benchmarks/tts/README.md#understand-a-failed-check), [recover an interrupted session](development/benchmark-safety-v1.md) |
| Review a release | [Release status and requirements](development/release-security-and-distribution.md#current-assessment) | [Windows installer record](../apps/desktop/src-tauri/release/windows-package-evidence-v4.json), [dependencies](development/dependencies.md), [security](../SECURITY.md) |
| Recover the multi-engine source | [Archived source and verification records](archive/multi-engine-narration.md) | [Decision to focus on Piper](architecture/decisions/ADR-0087-prioritize-piper-for-the-first-stable-release.md) |

## Execution plans

The [Windows Alpha](development/release-security-and-distribution.md#current-assessment)
uses a manual installer. [EXP-0035 · EPUB compatibility](plans/completed/EXP-0035-epub-compatibility.md)
was completed in the reader source. It covers two EPUB 2 navigation
variations and verifies reading and narration preparation across EPUB 2
and EPUB 3. The three plans below remain open.

| Plan | Outcome to verify |
| --- | --- |
| [EXP-0036 · Windows packaging](plans/EXP-0036-windows-versioning-and-msix.md) | [Build the local MSIX](development/setup.md#build-the-local-msix). Signing, installation and a real upgrade still require a disposable Windows guest. |
| [EXP-0037 · Store listing](plans/EXP-0037-store-privacy-and-listing.md) | Verify privacy disclosures, licenses, publisher identity and listing materials. |
| [EXP-0038 · Private beta](plans/EXP-0038-private-store-beta-and-updates.md) | Verify certification, Store delivery, automatic updates and recovery with a private audience. |

## Contributor workflow

- [Contributing](../CONTRIBUTING.md) · [Agent instructions](../AGENTS.md)
- [Writing execution plans](../.agents/PLANS.md) · [Plans and evidence](plans/) · [Completed plans](plans/completed/)
- [Change review](development/agentic-change-review.md) · [Refactoring](development/agentic-refactoring.md) · [Git workflow](development/git-workflow.md)
- [Source provenance](architecture/decisions/ADR-0080-standalone-source-provenance.md)
