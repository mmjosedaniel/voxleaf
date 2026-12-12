# Chatterbox v9 admission and release audit review

## Scope and snapshot

On 2026-12-11 the user requested a source review before further testing.
The checkout was `codex/agent-workflow-astra-63` at
`1283448f9b9635a730cb86f9a2fd7948576786a6` with an empty index. The
[admission record](../../../plans/evidence/pr-353-production-dependencies/admission.md)
identifies the recoverable 43-path working patch, including six new files.
The private snapshot manifest SHA-256 was
`e166a0f0fc4f7846ce3d2474a63df996c5de62cf00ad9bde09a9229f4552a9df`.
All 43 paths still matched at the end of inspection. This pass started
no tests, builds or installations. A previously running local admission
check finished separately. The next replay was held until after inspection.

Read the [registry](../registry.md), [partial import](../history-import.md),
[November 25 CI audit](2026-11-25-continuous-integration-review.md),
[probe history](2026-11-17-repository-logic-audit.md) and
[original transaction evidence](../../../plans/evidence/five-pass-audit/u14-case-4.3.md).
The import does not cover all earlier maintenance work. Novelty is scoped
to the owners and variants inspected here.

## Coverage

| Path | Inspected sequence and limits |
| --- | --- |
| Production graphs | [Policy](../../../../services/tts/release/audit-policy.json#L89), [audit runner](../../../../scripts/release-audit.mjs#L127), [inventory](../../../../scripts/release_inventory.py#L377) and [Windows proposal](../../../../scripts/chatterbox-update-candidate.py#L13) select the v9 graph. Its filelock pin is 4.3.0. The four direct URL skips are unchanged. The old Linux wheel intake in [VF-0175](../registry.md#vf-0175) is absent on this Windows path. |
| Publication | [Receipt validation](../../../../services/tts/src/voxleaf_tts/packaging/chatterbox_v9_authority.py#L102) pins the target and all three assets. Followed staging, replace, rollback and subsequent retry in both versions. See VF-0187. |
| Native acquisition | [Native owner](../../../../apps/desktop/src-tauri/src/tts_optional_chatterbox.rs#L461) checks selection, exact model files, part origin, byte bounds, confirmation and owned removal. Only `cb/9` is current. Cancellation and rediscovery preserve `cb/7`. [V8](../../../../apps/desktop/src-tauri/src/tts_optional_chatterbox/exact_local_successor.rs#L111) retains its own receipt, v7 lock and protocol v2. The inspected selectors preserve the previously guarded retry and stale-confirmation cases. No new live HTTP observation. |
| Windows | [Tauri resources](../../../../apps/desktop/src-tauri/tauri.release.conf.json#L16), [NSIS](../../../../apps/desktop/src-tauri/windows/nsis-hooks.nsh#L284), release scripts, compiled fixture sources and the [local replay](../../../../apps/desktop/src-tauri/src/tts_optional_chatterbox/tests/exact_local.rs) agree on v9. The probe receipt path remains separate from native admission logic. No installer lifecycle claim. |

## Findings

- [VF-0186](../registry.md#vf-0186), P2, high confidence from source.
  [Argument parsing](../../../../apps/desktop/scripts/ordinary-chatterbox-release-host.mjs#L155)
  defaults both modes to the tracked full-journey receipt. A completed
  bounded probe [writes its different result](../../../../apps/desktop/scripts/ordinary-chatterbox-release-host.mjs#L1701)
  before checking `passed`. A later [attachment](../../../../apps/desktop/scripts/windows-release.mjs#L417)
  requires the full schema. Probe fixtures use explicit private paths or
  check the diagnostic payload. Neither protects this default. Use an
  explicit ignored `--receipt` for probes. A correction should separate
  defaults and verify full receipt bytes after passing and failing probes.
- [VF-0187](../registry.md#vf-0187), P3, source-supported Windows
  contention case. A readable existing JSON file can deny replacement.
  The [transaction](../../../../services/tts/src/voxleaf_tts/packaging/chatterbox_publication.py#L53)
  records an attempt before moving the staged file. A failure before the
  move leaves the original intact. The [restore helper](../../../../services/tts/src/voxleaf_tts/packaging/chatterbox_publication.py#L14)
  tries another replacement anyway. A continuing lock yields an unnecessary
  recovery report and retained scratch. The older before-move test only
  blocks candidate writes. Check a blocked destination through both attempts,
  preservation of earlier peers, genuine post-move failure and a later retry.
  This is distinct from the original partial-set failure. No data corruption
  or observed frequency is asserted.

Both mechanisms predate the v9 switch. Neither explains the filelock report.
There are two static candidates, no newly reproduced failures and no confirmed
recurrence. No change to the signed-off distribution parts was inferred.

## Remaining questions

- The Python audit compares findings, exit status and skip names. It does
  not independently reconcile all scanner rows with the lock. No partial
  successful response was observed. The [weekly workflow](../../../../.github/workflows/chatterbox-updates.yml#L7)
  runs on a schedule, dispatch or a change to its workflow or script. A
  profile-only PR need not run the proposal. This PR changes the script.
- The [bundled notice](../../../../services/tts/release/optional/chatterbox/THIRD-PARTY-NOTICES.md#L9)
  describes the original v2 publication gate. V2 already passed that
  gate. The reference is historical and can confuse readers of current
  packages. Current selection follows the v9 manifest and ADR-0079.
- Full network delivery, unexamined historical variants and real lock
  contention remain outside this static pass. Other acceptance evidence
  belongs to the separate implementation record.
