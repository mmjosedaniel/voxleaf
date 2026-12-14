# ExecPlan EXP-0014 — Republish the Chatterbox v9 runtime

**Proposed on 2026-12-14 against `904885f`. Execution pending.**

## Outcome and scope

Restore the installed reader's anonymous download of the exact Chatterbox
v9 runtime from the current public VoxLeaf repository. Keep the existing
client URLs wherever possible, the three original parts, `cb/9`, protocol
v1, the six separate voice downloads and all admission checks. Preserve
working installations, local inference, Piper and user data.

Document v9 as the only ordinary distribution target. Classify older
packages using the [version table](EXP-0015-retire-obsolete-chatterbox-tooling.md#version-boundaries).
Leave their tooling for EXP-0015. Exclude rebuilding, changing runtime
bytes, publishing an installer, importing history, changing visibility,
altering the original release and migrating or downgrading installations.

## Owners and boundaries

The coordinator follows [project instructions](../../AGENTS.md) and
[independent review](../development/agentic-change-review.md). Obtain a
fresh plan review before edits. Use the same `regression_controller` on
the baseline and stable changes, one writer per worktree, `code_worker`
for implementation, fresh patch review and independent integrated review.
Recheck affected boundaries after corrections. Keep the coordinator
responsible for release decisions, documentation and acceptance.

[Git and release permissions](../development/git-workflow.md) are separate.
This plan grants none. Keep credentials, local paths, source locations,
raw responses, redirect URLs, archives, user content and audio out of Git,
reports and chat. Work in private scratch outside the tracked tree. Record
only public identifiers, verified digests, outcomes and gaps.

## 1. Establish the baseline and verify the payload

- Confirm branch, base, local changes and the current
  [download assessment](../development/release-security-and-distribution.md#optional-chatterbox-acquisition-boundary).
  Compare the [manifest](../../services/tts/release/optional/chatterbox/optional-package-manifest-v9.json),
  [native loader](../../apps/desktop/src-tauri/src/tts_optional_chatterbox.rs),
  existing client URLs and anonymous access. The manifest already names the
  public destination at the proposed base. Keep those URLs if confirmed.
  Inspect the destination tag, releases and drafts before any write.
  Recheck on resumption.
- Run `pnpm.cmd package:chatterbox-optional:v9:check-source` and
  `pnpm.cmd package:chatterbox-optional:v9:check-acquisition`. Preserve the
  [original receipt](../../services/tts/release/optional/chatterbox/publication-v9.json)
  and [build evidence](../../services/tts/release/optional/chatterbox/runtime-package-evidence-v9.json)
  at the reviewed base as independent comparison inputs.
- Use authorized originals or an exact verified local copy. Stream-check
  names, lengths and SHA-256 for `.part-001` through `.part-003` and their
  ordered concatenation (5,031,935,515 bytes). Verify the ZIP layout,
  runtime manifest, installed tree and [bundled assets and notices](../architecture/decisions/ADR-0079-chatterbox-v9-distribution.md#bundled-dependency-assets).
  Exclude voice files and unexpected payloads. Stop publication on missing
  proof or drift. Changed bytes require a separately reviewed successor.

## 2. Separate build provenance from the new release

- The [v9 authority](../../services/tts/src/voxleaf_tts/packaging/chatterbox_v9_authority.py)
  currently binds `target_commitish` and `runtimeBuildCommitSha` to one
  historical commit. Preserve the original build identity, frozen inputs,
  hashes and receipt history. Bind delivery separately to a reviewed
  preparation commit in the current public history. Verify the resolved
  tag commit independently of the release API's target field.
- Record the narrow provenance decision in a linked ADR covering
  [ADR-0079](../architecture/decisions/ADR-0079-chatterbox-v9-distribution.md)
  and [ADR-0080](../architecture/decisions/ADR-0080-standalone-source-provenance.md).
  Keep preparation verifiable before publication. Record the actual new
  IDs and time in a subsequent change, avoiding a self-referential commit.
- Preserve exact HTTPS destinations, redirect limits, order, sizes,
  digests, consent, host checks, containment and rollback. In the
  [authority tests](../../services/tts/tests/test_chatterbox_v9_authority.py)
  select only cases for distinct valid identities, wrong target or tag,
  draft, swapped parts, wrong IDs or digests, and rollback without partial
  writes. Exercise native admission only where its inputs or behavior change.

## 3. Review and publish once authorized

- Review the exact preparation candidate, verified parts and notices.
  Satisfy the [distribution requirements](../development/release-security-and-distribution.md#minimum-distributable-mvp),
  including full Foundation and Release audit evidence for the exact
  candidate. Reuse matching results. Resolve any gap between the original
  build and current preparation evidence before public exposure.
- Obtain explicit authorization for the destination, exact commit, tag,
  upload and publication. Existing clients may start downloading immediately.
  Stage only the three verified parts in a draft. Verify the uploaded
  assets before publishing a non-latest prerelease under
  `chatterbox-runtime-v9`. Identify the permitted bundled resources and
  notices in the release notes. Leave the original distribution intact.
- If an exact public prerelease already exists, verify it and resume at
  readback. Stop on a conflicting tag, unknown draft, partial upload or mismatch.
  Never replace assets, move a tag or retry publication blindly.

## 4. Verify delivery and reconcile the records

- Read back the public release without credentials. Verify repository,
  tag, resolved commit, flags and the three names, URLs, sizes and digests
  against the reviewed inputs. Cross-check the new release ID, asset IDs
  and publication time with the publication result. Pin only verified
  public metadata. Use the
  [authorized publication refresh](../development/dependencies.md#authorized-publication-refresh)
  and owning writers for acquisition, notices and inventory. Check the
  resulting diff against the original payload and recheck acquisition.
- The [Windows builder](../../scripts/build-windows-release.ps1) pins
  [bundled records](../../apps/desktop/src-tauri/tauri.release.conf.json).
  Reconcile changed inputs through their builders. Match installer and
  audit evidence to the final candidate before claiming installed success.
- On an authorized compatible Windows host, use the installed app with
  consent and an isolated profile. Verify anonymous transfers of all three
  parts through allowed redirects, full hashes, six separate model files,
  activation and offline playback of synthetic English and Spanish text.
  Check cancellation then retry, preservation of an existing verified v9
  installation and compatibility with existing client URLs. Reuse the
  same verified transfer where possible. A draft, HEAD request or local
  replay cannot prove delivery.

## Acceptance and execution record

Update the [README](../../README.md), [user guide](../user/windows-release.md#optional-chatterbox-download),
[support matrix](../architecture/tts-support-matrix-v2.md) and affected
release guidance to match observed availability. Require independent review
of the final patch and integrated journey. If delivery fails, withhold any
success claim, preserve verified installations and report the recovery
decision for authorization. Keep independent work moving where safe.

Record only essential [checks](../development/testing.md) and sanitized
[evidence](../development/evidence-retention.md). Keep blocked work open.
After acceptance [archive the plan](../../.agents/PLANS.md), repair links
including EXP-0015 and record the PR and commit when merged.

- [ ] Baseline, permissions, original bytes, notices and plan review.
- [ ] Preparation commit, provenance decision, reviews and release gates.
- [ ] Authorized public prerelease and independent metadata verification.
- [ ] Refreshed records, anonymous delivery and installed-client results.
- [ ] Final reviews, documentation, remaining limitations and acceptance.
