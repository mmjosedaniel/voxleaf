# PR #333 desktop regression review

**Result.** No PR-introduced defect, recurrence or new variant was identified. Independent change review `PR333-REGRESSION-CR-20261125-01` approved the submitted patch. The review compared all 42 findings from the preceding correction with the five responsibilities changed here and followed earlier cases for those responsibilities. [PR #333](https://github.com/mmjosedaniel/voxleaf/pull/333) · [November 23 correction ledger](../../../plans/completed/november-23-findings-corrections.md) · [Registry](../registry.md)

**Snapshot.** The clean PR worktree was on `codex/desktop-responsibility-refactors` at `aa292adbd27c45522da97194bceb7af06fbc669d`. Its sole parent was `main` at `c292f5c5b117b3ec599da96b6617a2b3663c3daf` (PR #332). The diff contained 13 implementation/test paths and 19 Markdown paths. A separate working copy on the parent already contained the PR changes. Before using its compiled Rust dependencies and Windows executable, the review verified every tracked path against the PR tree and checked all 19 additions by Git blob. The executable's SHA-256 matched the final package receipt, `3453006ec12965e6edcf2dd8676607de9c344db6ccd008590c36da7f82f382ed`. Audit bookkeeping is local to that separate copy.

## Historical comparison

The ranges in this table cover the 42 cases in the preceding correction. Scope was determined from each case's original trigger and owner. The [partial history import](../history-import.md), [November 23 deep validation](2026-11-23-deep-findings-validation.md), dated registry assessments and original implementation records supplied the comparison.

| Relationship to the PR | November 23 case IDs | What the patch could affect |
| --- | --- | --- |
| Direct change to the correction path (6) | VF-0093, VF-0136, VF-0143, VF-0150, VF-0154, VF-0168 | Native pending-start and exit ownership, trusted reader input, and delivery of appearance-save results |
| Changed input or reporting path for a fix (2) | VF-0138, VF-0165 | Refill duration still includes pending rate preparation. The stable-playback observer still requires a fresh minute on its own run even though the product counter spans runs. |
| Neighboring behavior (10) | VF-0142, VF-0151, VF-0153, VF-0156, VF-0157, VF-0159, VF-0163, VF-0164, VF-0166, VF-0169 | Placement, focus, checkpoints, speed feedback, host observation and optional removal share a component or caller. The original guards remained in place. Test coverage varies by case. |
| Correction owner outside the diff (24) | VF-0133–0135, VF-0137, VF-0139–0141, VF-0144–0149, VF-0152, VF-0155, VF-0158, VF-0160–0162, VF-0167, VF-0170–0173 | EPUB parsing and narration preparation, acquisition, WSOLA signal processing, release checks and benchmark tools. These owners were compared by scope. Their original reproductions were outside this pass. VF-0145's later approved hidden-label policy is already in the parent. [Policy and acceptance](../../../plans/completed/hidden-navigation-label-titles.md) |

| Changed responsibility | Behavioral comparison and observations |
| --- | --- |
| Appearance and saved position | App owns the appearance write across book replacement. A deferred failure reaches the current edit, three rapid edits coalesce, retry clears the warning, and accepted writes finish after real unmount without publishing to the closed UI. The removed per-book preference methods had no production callers. Position flush still waits for a successor write. Earlier controls include VF-0012, VF-0029, VF-0044 and VF-0074. [Reader correction evidence](../../../plans/evidence/november-23-findings/reader-execution.md) |
| Viewport input and checkpoints | A trusted PageDown on an inline link after Stop saves the new location on reopen. Wheel input facing a hard boundary leaves later restoration in control. Thumb release admits actual displacement before intent clears. Real Chromium input exercised the three modified-key recovery paths. Follow and checkpoint callers still distinguish a passive sample from measured movement. Earlier controls include VF-0003, VF-0017, VF-0034 and VF-0063. |
| Playback accounting | Two volume updates publish the same additional 100 ms of confirmed rendering. The tick and Stop retain that value. Replacing the player rebases its counters and preserves episode totals. Explicit reset clears the totals. The confirmed-frame lower bound at Stop in VF-0050 remains intentional. Controls included VF-0049, VF-0103, VF-0138 and RIA-03 at 100% and 75%. [Playback corrections](../../../plans/evidence/november-23-findings/playback-handoff-execution.md) |
| Native TTS startup and shutdown | The exact pending request, service instance and cancellation flag remain under one lock. Cancellation during verification keeps the start fenced until its owner releases admission. The exit fence prevents a subsequent spawn. A real replacement child survived a stale shutdown and responded to its own shutdown. An in-flight filesystem call can still delay cleanup. [Native correction evidence](../../../plans/evidence/november-23-findings/native-execution.md) |
| Historical adapter runner | Reordering the portfolio preserves the four required scenario objects, their order and their runner arguments. Missing or duplicated required pairs are rejected. The supported portfolio supplies four unique required pairs. The complete historical model campaign was outside the selector test. |

## Fresh host checks

All commands ran in normal local Windows PowerShell. Renderer, Chromium and Node checks used the clean PR worktree. Rust and packaged WebView2 used the source-matched working copy and the verified final executable described above.

| Check | Result |
| --- | --- |
| Seven Vitest files covering App, position saves, reader, tracker, coordinator, scheduler and PCM player | 582/582 passed |
| Selected Playwright cases | 14/14 passed, including persistence on reopen, appearance hydration, recovery after Stop, checked-profile metric continuity, and direct and WSOLA rendering |
| Native supervisor, default and release-locked | The six selected cases passed under each configuration. The separately invoked ignored F08 test ran once and passed with the real model-free child. |
| Packaged WebView2 with matching driver 158.0.4370.33 | Both invocations passed. The thumb probe observed trusted movement and release. The November probe observed trusted PageDown from a link, viewport movement, forced-colors skip, retained Auto-direction focus and checkpoint preservation after boundary-wheel input. |
| Node fixtures | Four adapter/portfolio cases and one fresh-run stability case passed. |

```powershell
corepack.cmd pnpm install --offline --frozen-lockfile
corepack.cmd pnpm --filter @voxleaf/epub --filter @voxleaf/shared build
corepack.cmd pnpm --filter @voxleaf/desktop exec vitest run src/App.test.tsx src/persistence/reader-position-save-coordinator.test.ts src/reader/ReaderPublication.test.tsx src/reader/active-visual-locator.test.ts src/tts/product-narration-coordinator.test.ts src/tts/adaptive-buffer-scheduler.test.ts src/tts/pcm-playback.test.ts
pnpm.cmd --% --filter @voxleaf/desktop exec playwright test tests/browser/reader-reflow-restoration.smoke.spec.ts tests/browser/reader-narration-bugfixes.smoke.spec.ts --grep "CFR-12|preserves one canonical passage|CAF-3|SAC-15|VF-0136|VF-0143|VF-0034|VF-0063|VF-0049|RIA-03|VF-0142|VF-0163|VF-0156"
node --test --test-name-pattern="freezes the six exact bilingual portfolio arms|builds .*Piper runner arguments|adapter layout arm selection" apps/desktop/scripts/bilingual-portfolio-host.node-test.mjs apps/desktop/scripts/tts-adapter-layout-host.node-test.mjs
node --test --test-name-pattern=VF-0165 apps/desktop/scripts/native-smoke.node-test.mjs
cargo test --locked --manifest-path apps/desktop/src-tauri/Cargo.toml -- nov23_busy_start_drains nov23_bounded_dispatch nov23_shutdown_before_start nov23_shutdown_fences nov23_application_exit_prevents_spawn nov17_cancel_retires_matching_start
cargo test --locked --manifest-path apps/desktop/src-tauri/Cargo.toml --features release-locked-runtime -- nov23_busy_start_drains nov23_bounded_dispatch nov23_shutdown_before_start nov23_shutdown_fences nov23_application_exit_prevents_spawn nov17_cancel_retires_matching_start
$releaseFile = (Resolve-Path apps/desktop/src-tauri/target/release/voxleaf-desktop.exe).Path
$env:VOXLEAF_NATIVE_MODEL_FREE_BINARY = $releaseFile
cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml tts_service_supervisor::tests::chat_audit_f08_old_pending_start_shutdown_cannot_kill_a_replacement -- --exact --ignored --nocapture --test-threads=1
# WebView2 probes used VOXLEAF_EDGE_DRIVER_PATH pointing to the matching driver.
node apps/desktop/scripts/native-startup-smoke.mjs --scrollbar-probe-only "--executable=$releaseFile"
node apps/desktop/scripts/native-startup-smoke.mjs --exercise-nov23-reader --operation-timeout-ms=120000 "--executable=$releaseFile"
```

The default pnpm shim selected 11.25.0 and failed the repository's engine check during setup. Corepack supplied the pinned 11.15.1, including for the Playwright web server. The first VF-0165 invocation began before its workspace exports were ready. The identical command passed after the build.

## Independent evidence and limits

Independent validation `PR333-EVIDENCE-FINAL-01` matched all 32 submitted file identities to the final manifest and seal, verified the 15 accepted receipt digests and their 176 recorded files, and checked the original results. The campaign recorded 115/115 Chromium cases and an offline English Piper run on the final executable. The original root check stopped at ESLint on three ignored scratch files. Its equivalent lint leaf and remaining checks passed separately. All four GitHub PR checks succeeded. [Package ledger](https://github.com/mmjosedaniel/voxleaf/blob/aa292adbd27c45522da97194bceb7af06fbc669d/docs/plans/evidence/desktop-responsibility-refactors/package-01.md) · [PR checks](https://github.com/mmjosedaniel/voxleaf/pull/333/checks)

Trusted touch, pointer cancellation and window blur during detachment were compared in source. The three modified-key recovery journeys ran in Chromium here. This review used the existing receipt for real-model playback. New candidates, statically supported regressions, reproduced failures attributable to the PR, reopened IDs and new variants each numbered zero.
