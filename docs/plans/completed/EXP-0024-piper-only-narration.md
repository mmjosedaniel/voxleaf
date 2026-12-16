# ExecPlan EXP-0024 — Make Piper the only active narration engine

**Completed for Alpha on 2026-12-15.** [PR #48](https://github.com/mmjosedaniel/voxleaf/pull/48)
merged `codex/exp-0024-piper-only-narration` into `main` as
[`fcabd8f`](https://github.com/mmjosedaniel/voxleaf/commit/fcabd8fb0397863afd6cefdf3d91bd3fd3258b16).
The product baseline is
[`aa2e33d`](https://github.com/mmjosedaniel/voxleaf/commit/aa2e33da278b129ac767cd02af357b455016a743).
The preparation commit `fd98540` added documentation only. The last
implementation and evidence checkpoint before this documentation update
was [`1846270`](https://github.com/mmjosedaniel/voxleaf/commit/1846270c1a2d6e14e1428018e52ede7bb593f893).

## Outcome

A Windows user opens an EPUB, selects Spanish or English and listens
locally with the bundled davefx or joe voice. Development and installed
builds offer only Piper. Neither requires a GPU, an optional voice download
or a Qwen3 or Chatterbox environment. Reading works even when speech is
unavailable. The browser remains a reading preview.

[ADR-0087](../../architecture/decisions/ADR-0087-prioritize-piper-for-the-first-stable-release.md)
is implemented. Optional Chatterbox and development-only Qwen3 are retired
from the active app. The speech boundary and app version are unchanged.
The [Alpha scope](#approved-alpha-scope) and [offline evidence](#evidence-for-offline-use)
below describe what was accepted. Public distribution remains separate.

## Preparation completed before implementation

1. **Publish the archives — done.** Only these annotated Git tags were
   pushed. Preserve them and the independent [v9 distribution](https://github.com/mmjosedaniel/voxleaf/releases/tag/chatterbox-runtime-v9)
   at `0193d32`, including its three original parts.

   | Source tag | Tag object | Target commit |
   | --- | --- | --- |
   | `archive/chatterbox-v9-verified` | `71650fc6c0efd17a260b28bac999f9dd60132cad` | `f11e200de5793d8a0e1984913ec656714051a27f` |
   | `archive/multi-engine-final` | `b9a6da98ec63d9529a1ed9fe2d5ef358d4e045d2` | `aa2e33da278b129ac767cd02af357b455016a743` |

2. **Verify recovery — done.** A fresh bare fetch from GitHub passed
   `git fsck`. Both tag objects, commits, trees and archived records matched.
   The 17-step Windows result belongs to the EXP-0014 installer. The last
   multi-engine tree carries that historical record. No new model or
   installer run took place. Qwen3 remained development-only.
3. **Record the decision and recovery procedure — done.** ADR-0087 and the
   [archive guide](../../archive/multi-engine-narration.md) cover the choice,
   previous decisions, source recovery, limitations and reintroduction.

## 4. Plan and execution baseline

Execution started at ab03165.
Reuse steps 1–3. Never recreate, move, delete or republish the tags.

- [x] Read [AGENTS.md](../../../AGENTS.md), the [review workflow](../../development/agentic-change-review.md),
  [safe refactoring](../../development/agentic-refactoring.md) and
  [glossary](../../product/glossary.md). Check branch, HEAD, index, local
  changes and differences from the archived tree. Confirm the tag targets
  read-only. Resolve unexpected drift before removal.
- [x] Have a fresh `change_reviewer` assess the plan, data retention and
  packaging risks. Use the same `regression_controller` before edits and
  against the stable patch. The coordinator owns scope and acceptance.
  Use `code_worker` and `presentation_worker` where appropriate with one
  writer at a time. Observe [Git permissions](../../development/git-workflow.md).
- [x] Trace each removal candidate through imports, dynamic dispatch, CLI
  strings, schemas, generated files, build inputs, CI, tests and guides.
  Identify the surviving owner and evidence for each shared behavior.
  Record decisions by group. Keep uncertain items until resolved.
  Establish the affected Piper baselines from step 6 before editing.

## 5. Remove the integrations in connected changes

### A. Reader, settings and saved state

- [x] Trace `apps/desktop/src/App.tsx`, `settings/`, `persistence/` and
  `tts/` through the registry, matcher, compatibility checks and narration
  coordinator. Remove optional downloads, subscriptions, profile lists,
  development probes, GPU messages and related actions. Select the eligible
  Piper voice for the chosen language. Remove redundant controls while
  retaining keyboard access, status and retry.
- [x] Preserve valid language and Piper preferences. Handle a stored
  retired ID without loading its runtime, writing over unrelated state,
  changing the language or starting playback. Keep the existing first-use
  language. An ineligible voice must leave the reader usable.
- [x] In `packages/epub/src/narration/` keep bilingual preparation,
  Piper segmentation, source mapping and bounded work. Remove policies
  used only by retired engines after checking public exports and callers.

### B. Native host and local service

- [x] In `apps/desktop/src-tauri/src/` trace `main.rs`, optional package
  startup, commands, diagnostics, hardware detection, `tts_service_supervisor.rs`
  and `tts_release_core.rs`. Retire optional staging, downloads, activation,
  GPU-only checks, Qwen3 launch paths and candidate builds. Reject requests
  for retired IDs before starting a process or network operation. Ignore
  retired environment settings so they cannot activate a voice or block
  Piper. Preserve the packaged runtime restriction, Piper CPU checks,
  verified paths, cancellation, process cleanup and content-safe errors.
- [x] Follow `include_bytes!` and embedded scripts before removing candidate
  environments. In `services/tts/` inspect services, adapters, entry points,
  distribution allowlists and Python imports. Keep shared protocol and
  handoff behavior. Change `packages/shared/` only for demonstrated consumers.
  Regenerate affected outputs with their owners. Preserve frozen sources,
  benchmark identities and the [closed records](../../architecture/decisions/ADR-0084-close-experimental-records.md).

### C. Installer, dependencies and maintenance

- [x] Update Tauri resources, NSIS hooks and language files, the Windows
  build, validator and lifecycle scripts together. Remove requirements for
  the optional package, its download receipt and its uninstall choices.
  Preserve app identity, upgrade and repair behavior, reading positions,
  explicit preference removal, Piper integrity, notices and source fulfilment.
  Leave existing optional data untouched, including during silent uninstall.
  Check broad cleanup paths and old installer switches with isolated fixtures.
- [x] Separate active package evidence from historical receipts. A Piper
  build must be verifiable on its own. Never recast a historical success
  as a result for the new installer. Preserve
  [frozen inputs](../../architecture/decisions/ADR-0080-standalone-source-provenance.md),
  published identities and any validators still needed to read them.
- [x] Trace root and desktop scripts, Cargo features, Python projects,
  locks, `scripts/release_inventory.py`, audit policy, Dependabot,
  `.github/workflows/chatterbox-updates.yml` and `scripts/ci-impact.mjs`.
  Remove only exclusive dependencies, jobs, fixtures and tests. Preserve
  coverage for shared failures and the next action. Keep active audits
  strict and distinguish historical inputs from shipped components.
  Regenerate changed locks and inventory. Check surviving commands and
  selectors. Count actual test deletions separately from moves or rewrites.
- [x] Update the bundled `docs/user/windows-release.md` before building.
  Document how to use the previous app's explicit removal option before
  upgrading if desired. Never delete user data or run an old installer
  against the user's profile as part of this work.

## 6. Verify only the essential behavior

Use the [focused checks](../../development/testing.md#focused-test-commands)
that reach the changed paths. Reuse matching results. Prefer individual
cases and one combined installed journey. Repeat only affected cases after
corrections. Avoid full local suites, unrelated benchmarks and downloads
of retired engines. Keep normal CI and release requirements intact.

Select cases by behavior in `hardware-profile-compatibility.test.ts`,
`ReaderSettingsDialog.test.tsx`, `product-narration-coordinator.test.ts`,
`tts_release_core/tests.rs` and `test_piper_adapter.py` as applicable.
Use a filtered browser or WebView2 check for UI behavior and real Piper for
speech. Add a case only for an uncovered risk. If a test uses a retired
engine to expose a shared failure, preserve that assertion with Piper or
an existing test double before removing the old fixture.

| Boundary | Minimum evidence |
| --- | --- |
| Selection and persistence | Cover first use, a saved retired ID, a language change, an unavailable Piper voice and successful retry. Check Settings and keyboard access. Reopen the EPUB and verify the audible checkpoint. |
| Playback and preparation | Use a synthetic bilingual EPUB. Check Piper segmentation and highlighting, passive scroll, Pause/Resume, Stop during pending work, seek or chapter change and book replacement. Verify the next Play and absence of stale audio. Preserve Quick start, Prepared, the complete-tail rule and queue bounds. |
| Process and package | Focus Rust cases on admission and cleanup in development and `release-locked-runtime`. Reject a retired profile and a tampered Piper payload. Exercise the affected Python adapter or protocol cases. Confirm that retired services and downloads are unreachable. |
| Build and CI | Check affected types and generated contracts. Verify the changed inventory with `pnpm.cmd inventory:release:check` and changed production graphs with `pnpm.cmd audit:release`. Exercise affected CI routing and installer resource checks only. |
| Windows | Check the unsigned candidate in temporary standard Windows profiles with WebView2 and the bundled runtime. Verify installation, first launch, repair, uninstall, saved state and retained data. Confirm both voices by listening in the installed app and verify local operation through the packaged core check and runtime inspection. Record the installer hash and scope. |

### Approved Alpha scope

The owner approved these changes to the original acceptance criteria.

- Use a fresh standard user profile on the existing Windows host. Defer
  clean Windows validation to preparation for public distribution.
- Accept the separate evidence for installed listening and local synthesis.
  The owner removed the requirement to disconnect the host for first launch
  and playback. That end-to-end case was not run.
- Test a higher-version upgrade at the next version increase. Exclude
  replacement of v3 with v4 from this plan because both receipts identify
  version `0.1.0`. Reinstalling v4 covers same-build repair only.

None of the deferred or excluded cases counts as a pass. The [public
distribution requirements](../../development/release-security-and-distribution.md#public-windows-installer)
remain in force.

- [x] Record the checks actually run and any unavailable baseline.
- [x] Verify the installer with the [build guide](../../development/setup.md#build-the-windows-package)
  within the approved Alpha scope.

The installer preflight and [lifecycle check](../../development/setup.md#check-the-installer-lifecycle)
are recorded below. The lifecycle check performs real machine changes.

## 7. Update guidance and close

- [x] Align the README, docs index, both system diagrams, MVP, support
  matrix, user and development guides, release assessment, portfolio
  walkthrough and affected ADR statuses. Distinguish the live product from
  archived work. Preserve historical results and repair links to retired
  paths using pinned snapshots. Recheck packaged documentation if it changes.
- [x] Inspect the final diff, links, privacy and remaining references.
  Explain each retained group. Run `pnpm.cmd check:evidence`. Have the
  original controller compare the stable result, a fresh `change_reviewer`
  review the patch and a fresh `final_reviewer` check the integrated outcome.
  Resolve actionable findings and revisit affected evidence.
- [x] Record decisions, checks, limitations and verdicts under the
  [evidence policy](../../development/evidence-retention.md). Archive the
  accepted plan and update links under [the plan lifecycle](../../../.agents/PLANS.md).
  Record the merge commit only after merge.

## Execution record

- Clean branch and index at ab03165. Only documentation changed from aa2e33d.
  Both annotated objects and all three targets match the recovery guide.
  Plan review APPROVE. The regression controller recorded language, cancellation,
  checkpoint, package and uninstall invariants. Independent source snapshots
  isolate worker drafts for serial integration by the coordinator.
- Baseline passed 18 filtered desktop cases (compatibility, Settings and
  coordinator), 35 Piper adapter cases and the Rust substituted payload case.
  The installer preflight reported 261 characters against 259. Both pinned
  Piper voice directories were absent. All six downloaded files match SHA-256.
- Keep historical candidate and package lock bytes referenced by frozen
  manifests. Remove their runnable projects and delivery tools. Handoff v2
  inherits a Qwen-specific v1 identity. Retain offline validation and Git
  checks without relabelling Piper as that candidate. The active service
  needs only v1 framing. The native host report retains its shared shape.

- Native admission retains the shared v1 CPU, RAM and application-volume
  checks. Integration review caught an omitted storage reading before the
  build. Restored the probe and its tests. Retired CUDA probes, optional
  commands, acquisition, package writes and the direct reqwest and zip edges.
  The uninstaller suppresses broad cleanup, ignores both retired switches
  and retains explicit preference removal with path guards.
- Regenerated 17 contract outputs/checks, the packaged core manifest and
  evidence, Python licences and the 302-component inventory (previously 427).
  Rustix left the graph. Removed its stale informational entry after the
  first strict audit detected the mismatch. The new audit passed for Node,
  Rust (eight informational, five reachable) and both Python graphs without
  blind spots. Inventory check and three focused CI routing cases passed.
  Generated core smoke produced 244088 Spanish and 227368 English payload
  bytes. No listening or installed result inferred.
- Settings and the coordinator now derive davefx or joe from language.
  English remains the first-use default. Existing language and position
  stores retain their formats. Legacy profile values remain inert and
  untouched. Piper owns segmentation for both languages. The reader keeps
  retry, keyboard access, cancellation and the audible progress boundary.
- Removed exclusive workflow, acquisition and candidate scripts, six
  Chatterbox requirements inputs and two candidate Python projects.
  The active Python notice set fell from 85 to 14. No new production
  dependency. Generic CI routing and Dependabot still cover the live graphs.
  Remaining references identify frozen sources, locks, versioned evidence,
  historical decisions and measurements, compatibility or rejection cases,
  and old data markers checked for retention. Historical links use aa2e33d.
- Counted source test declarations against ab03165, excluding parameter
  rows. Retired 451 (129 desktop, 2 EPUB, 130 Rust, 150 Python, 40 Node).
  Of those, 324 were in deleted files. Added four covering legacy preference
  isolation, native refusal, frozen identities and language selection.
  Net decrease 447. Rewrites, relocated preflight checks and the silent
  prefix case ported to Piper are outside the deletion count. No new skips.
- Focused checks passed. These included 45 desktop cases, a separate
  43-case selection for coordination and scheduling, highlighting, eight
  EPUB cases, 59 Python cases, frozen identity and cancellation checks,
  and Rust development and locked selections (21 and 15), storage,
  tamper detection and both host environment cases. Reused matching
  results across overlapping selections. Affected type, lint, generated
  contract, adapter, native script and Windows resource checks passed.
  NSIS fixture and simulated lifecycle checks covered old switches,
  retention, repair and explicit preference removal.
- Seven filtered Chromium scenarios passed with synthetic service input,
  including language, replacement, Busy recovery, focus, passive motion,
  cancellation, worklet completion and next Play. A temporary bilingual
  variant of five-pass 5.1 also restored the exact heard locator after
  Stop and reopen, then restored the subsequent manual position.
- Used a short path with byte-compared inputs and a frozen install of
  build dependencies. The first package run built NSIS but the copy
  lacked the evidence directory. Native preparation failed for both
  voices even though direct synthesis passed. Restoring HF_HUB_OFFLINE=1
  in both launchers fixed that discrepancy. Rebuilt with the identical
  verified core via package:windows:verified-core and restored the receipt
  directory. package:windows:check passed. Both development and release
  diagnostics synthesized Spanish and English, cancelled and reloaded.
  The release run had only System32 on PATH and refused both retired IDs.
  The core smoke blocked sockets. These checks do not measure listening
  quality or establish installed offline playback.
- [Unsigned Windows receipt](../../../apps/desktop/src-tauri/release/windows-package-evidence-v4.json)
  matches the binary, installer, checksum and build authority. Current-user
  x64 NSIS installer SHA-256
  `e837a0ed400c2ab1fe38a6e0a2fcd597ae55f58828068ffa883298ade95124b2`.
  The same regression controller found no actionable change to protected
  behavior. Independent patch and receipt reviews both returned APPROVE.
- Initial final review returned APPROVE for the integrated patch and
  BLOCKED for installed acceptance because no isolated host was available.
  Local Markdown link, diff, privacy, evidence retention and package checks
  passed. The later installation results and approved Alpha criteria
  resolve that blocker for this plan. No antivirus, SmartScreen, signing
  or publication result is claimed.

### PR #48 follow-up

- Reproduced the [CI failures on f2b1a21](https://github.com/mmjosedaniel/voxleaf/actions/runs/49601689281).
  Prettier corrected the audit policy layout with identical JSON values.
  The core copy test expected four fictional modules outside the explicit
  runtime list. It now checks all ten permitted modules by path and bytes,
  excludes those four and an unrelated unknown module, and retains the
  retired engine and maintainer exclusions. The targeted pytest case and
  Prettier check passed. Independent patch review returned APPROVE.
- Reused v4 after comparing the build copy, checksum, installer, binary,
  authority and current package inputs. Only the plan, audit formatting
  and test differed at this point.
- The [next run on 30adee9](https://github.com/mmjosedaniel/voxleaf/actions/runs/49605527774)
  passed formatting and the native Rust and Python check. Both frontend
  hosts then reached an obsolete Settings assertion. Reproduced it locally
  and verified the corrected case with Vitest and Prettier. The assertion
  checks both the Windows uninstall path and the choice to remove preferences
  and reading positions. Only the test and this record changed in this step.

### Local installation follow-up

- All five PR checks passed on 0c5412b. Reused the unsigned v4 installer
  above on Windows 11 x64 under an explicitly authorized temporary standard
  account. This isolated the user profile on an existing host. It did not
  provide a clean VM or a disconnected network.
- `scripts/test-windows-package-lifecycle.ps1` passed installation, first
  launch, same-build repair, default uninstall and all six silent scenarios.
  Only explicit preference removal cleared the synthetic preference store.
  Legacy markers, unrelated files and the synthetic sentinel survived as
  expected. Attached the receipt with the Windows evidence builder.
- A separate playback harness initially compared the installed executable
  with the pre-bundle digest. Verified the exact installed SHA-256 by
  accounting for Tauri's NSIS bundle marker. The installed application
  played both voices and restored the exact saved locator after Stop,
  close and reopen of a synthetic bilingual EPUB. During listening checks
  the harness initially checked the radio button before language selection
  completed. Waiting for the committed language resolved that check.
  A listener confirmed English and Spanish in separate samples.
- Uninstalled the application, removed the disposable profile and verified
  the original data against its backup. A default network route remained
  available during listening. The lifecycle receipt alone cannot establish
  offline playback.

### Evidence for offline use

All five CI jobs passed on `1846270` in [Foundation](https://github.com/mmjosedaniel/voxleaf/actions/runs/49618641225)
and the [release audit](https://github.com/mmjosedaniel/voxleaf/actions/runs/49618641181).
Rechecked the v4 installer and application digests, checksum, build authority and packaged inputs.
The differences from the build copy cover tests, audit formatting,
this record and generated evidence. The prior installation, repair,
uninstall, listening and position results still apply to this candidate.

Before changing the listening criterion, the coordinator verified the
local reading and speech paths for this installer.

- The [desktop configuration](../../../apps/desktop/src-tauri/tauri.conf.json)
  uses built frontend assets. The production entry point references local
  JavaScript and CSS. The [reader](../../../apps/desktop/src/publication/local-publication-open.ts)
  opens a user-selected file. No remote service is required for these steps.
- All 2,019 files listed in the [runtime manifest](../../../services/tts/release/core/runtime-manifest-v1.json)
  matched their sizes and SHA-256 digests in the build payload. The v4 and
  core receipts identify the same manifest. The payload includes Python,
  Piper, both ONNX voices and their configurations.
- The [native supervisor](../../../apps/desktop/src-tauri/src/tts_service_supervisor.rs)
  launches the verified private runtime with offline mode enabled and
  communicates through local pipes. The [adapter](../../../services/tts/src/voxleaf_tts/adapters/piper.py)
  loads the voice files from disk. The [core check](../../../services/tts/release/core/core-package-evidence-v1.json)
  produced audio for both languages while the [builder](../../../services/tts/src/voxleaf_tts/release_core.py)
  blocked Python socket creation and connections in the synthesis process.

These checks support offline reading and narration with WebView2 installed
and an EPUB available locally. The [installer configuration](../../../apps/desktop/src-tauri/tauri.release.conf.json)
embeds a bootstrapper that may need Internet access to obtain WebView2
when it is missing. The installed listening check had a network route.
The proposed disconnected run ended before account creation or installation.
The temporary files were removed and the original data matched the backup
byte for byte. The generated receipts remain unchanged.
