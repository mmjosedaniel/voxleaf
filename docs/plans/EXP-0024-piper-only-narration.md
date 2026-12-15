# ExecPlan EXP-0024 — Make Piper the only active narration engine

**Planned on 2026-12-15. Implementation has not started.** Work on
`codex/exp-0024-piper-only-narration`. The product baseline is
[`aa2e33d`](https://github.com/mmjosedaniel/voxleaf/commit/aa2e33da278b129ac767cd02af357b455016a743).
The preparation commit `fd98540` adds documentation only.

## Outcome

A Windows user opens an EPUB, selects Spanish or English and listens
locally with the bundled davefx or joe voice. Development and installed
builds offer only Piper. Neither requires a GPU, an optional voice download
or a Qwen3 or Chatterbox environment. Reading works even when speech is
unavailable. The browser remains a reading preview.

Follow [ADR-0087](../architecture/decisions/ADR-0087-prioritize-piper-for-the-first-stable-release.md).
Retire optional Chatterbox and development-only Qwen3 from the active app.
Keep the existing speech boundary. Exclude engine flags, plugins, new
voices, model tuning, unrelated redesigns, version changes and publication.
VoxLeaf remains in Alpha.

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
   [archive guide](../archive/multi-engine-narration.md) cover the choice,
   previous decisions, source recovery, limitations and reintroduction.

## 4. Plan and execution baseline

This file is the planning deliverable. Start a future execution here.
Reuse steps 1–3. Never recreate, move, delete or republish the tags.

- [ ] Read [AGENTS.md](../../AGENTS.md), the [review workflow](../development/agentic-change-review.md),
  [safe refactoring](../development/agentic-refactoring.md) and
  [glossary](../product/glossary.md). Check branch, HEAD, index, local
  changes and differences from the archived tree. Confirm the tag targets
  read-only. Resolve unexpected drift before removal.
- [ ] Have a fresh `change_reviewer` assess the plan, data retention and
  packaging risks. Use the same `regression_controller` before edits and
  against the stable patch. The coordinator owns scope and acceptance.
  Use `code_worker` and `presentation_worker` where appropriate with one
  writer at a time. Observe [Git permissions](../development/git-workflow.md).
- [ ] Trace each removal candidate through imports, dynamic dispatch, CLI
  strings, schemas, generated files, build inputs, CI, tests and guides.
  Identify the surviving owner and evidence for each shared behavior.
  Record decisions by group. Keep uncertain items until resolved.
  Establish the affected Piper baselines from step 6 before editing.

## 5. Remove the integrations in connected changes

### A. Reader, settings and saved state

- [ ] Trace `apps/desktop/src/App.tsx`, `settings/`, `persistence/` and
  `tts/` through the registry, matcher, compatibility checks and narration
  coordinator. Remove optional downloads, subscriptions, profile lists,
  development probes, GPU messages and related actions. Select the eligible
  Piper voice for the chosen language. Remove redundant controls while
  retaining keyboard access, status and retry.
- [ ] Preserve valid language and Piper preferences. Handle a stored
  retired ID without loading its runtime, writing over unrelated state,
  changing the language or starting playback. Keep the existing first-use
  language. An ineligible voice must leave the reader usable.
- [ ] In `packages/epub/src/narration/` keep bilingual preparation,
  Piper segmentation, source mapping and bounded work. Remove policies
  used only by retired engines after checking public exports and callers.

### B. Native host and local service

- [ ] In `apps/desktop/src-tauri/src/` trace `main.rs`, optional package
  startup, commands, diagnostics, hardware detection, `tts_service_supervisor.rs`
  and `tts_release_core.rs`. Retire optional staging, downloads, activation,
  GPU-only checks, Qwen3 launch paths and candidate builds. Reject requests
  for retired IDs before starting a process or network operation. Ignore
  retired environment settings so they cannot activate a voice or block
  Piper. Preserve the packaged runtime restriction, Piper CPU checks,
  verified paths, cancellation, process cleanup and content-safe errors.
- [ ] Follow `include_bytes!` and embedded scripts before removing candidate
  environments. In `services/tts/` inspect services, adapters, entry points,
  distribution allowlists and Python imports. Keep shared protocol and
  handoff behavior. Change `packages/shared/` only for demonstrated consumers.
  Regenerate affected outputs with their owners. Preserve frozen sources,
  benchmark identities and the [closed records](../architecture/decisions/ADR-0084-close-experimental-records.md).

### C. Installer, dependencies and maintenance

- [ ] Update Tauri resources, NSIS hooks and language files, the Windows
  build, validator and lifecycle scripts together. Remove requirements for
  the optional package, its download receipt and its uninstall choices.
  Preserve app identity, upgrade and repair behavior, reading positions,
  explicit preference removal, Piper integrity, notices and source fulfilment.
  Leave existing optional data untouched, including during silent uninstall.
  Check broad cleanup paths and old installer switches with isolated fixtures.
- [ ] Separate active package evidence from historical receipts. A Piper
  build must be verifiable on its own. Never recast a historical success
  as a result for the new installer. Preserve
  [frozen inputs](../architecture/decisions/ADR-0080-standalone-source-provenance.md),
  published identities and any validators still needed to read them.
- [ ] Trace root and desktop scripts, Cargo features, Python projects,
  locks, `scripts/release_inventory.py`, audit policy, Dependabot,
  `.github/workflows/chatterbox-updates.yml` and `scripts/ci-impact.mjs`.
  Remove only exclusive dependencies, jobs, fixtures and tests. Preserve
  coverage for shared failures and the next action. Keep active audits
  strict and distinguish historical inputs from shipped components.
  Regenerate changed locks and inventory. Check surviving commands and
  selectors. Count actual test deletions separately from moves or rewrites.
- [ ] Update the bundled `docs/user/windows-release.md` before building.
  Document how to use the previous app's explicit removal option before
  upgrading if desired. Never delete user data or run an old installer
  against the user's profile as part of this work.

## 6. Verify only the essential behavior

Use the [focused checks](../development/testing.md#focused-test-commands)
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
| Windows | Verify a fresh unsigned candidate with both bundled voices offline and no developer runtime. Check installation, first launch, repair and uninstall on an authorized isolated host. Confirm saved state, retained optional data and unrelated files survive where expected. Record the installer hash and scope. |

- [ ] Record the checks actually run and any unavailable baseline.
- [ ] Verify the installer with the [build guide](../development/setup.md#build-the-windows-package).

Run `node apps/desktop/scripts/windows-release.mjs check --for-installer`
early. The original checkout exceeded the NSIS limit by two characters.
Use a short isolated build path with the exact reviewed inputs if needed.
Run `pnpm.cmd package:windows` and `pnpm.cmd package:windows:check` once
for the final inputs. The [lifecycle check](../development/setup.md#check-the-installer-lifecycle)
performs real machine changes. If required host access, voices or isolation
are missing, continue independent work and leave that acceptance item open.

## 7. Update guidance and close

- [ ] Align the README, docs index, both system diagrams, MVP, support
  matrix, user and development guides, release assessment, portfolio
  walkthrough and affected ADR statuses. Distinguish the live product from
  archived work. Preserve historical results and repair links to retired
  paths using pinned snapshots. Recheck packaged documentation if it changes.
- [ ] Inspect the final diff, links, privacy and remaining references.
  Explain each retained group. Run `pnpm.cmd check:evidence`. Have the
  original controller compare the stable result, a fresh `change_reviewer`
  review the patch and a fresh `final_reviewer` check the integrated outcome.
  Resolve actionable findings and revisit affected evidence.
- [ ] Record decisions, checks, limitations and verdicts once under the
  [evidence policy](../development/evidence-retention.md). On interruption
  preserve unrelated work and recovery records. Resume from the last
  verified inputs. Keep blocked work open. After acceptance follow
  [the plan lifecycle](../../.agents/PLANS.md), move this file to
  `completed/`, fix links and record the PR and commit after merge.
