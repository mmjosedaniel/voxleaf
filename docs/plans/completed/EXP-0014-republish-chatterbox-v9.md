# ExecPlan EXP-0014 — Republish the Chatterbox v9 runtime

**Completed on 2026-12-14. Public delivery and installed verification passed.**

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

The coordinator follows [project instructions](../../../AGENTS.md) and
[independent review](../../development/agentic-change-review.md). Obtain a
fresh plan review before edits. Use the same `regression_controller` on
the baseline and stable changes, one writer per worktree, `code_worker`
for implementation, fresh patch review and independent integrated review.
Recheck affected boundaries after corrections. Keep the coordinator
responsible for release decisions, documentation and acceptance.

[Git and release permissions](../../development/git-workflow.md) are separate.
This plan grants none. Keep credentials, local paths, source locations,
raw responses, redirect URLs, archives, user content and audio out of Git,
reports and chat. Work in private scratch outside the tracked tree. Record
only public identifiers, verified digests, outcomes and gaps.

## 1. Establish the baseline and verify the payload

- Confirm branch, base, local changes and the current
  [download assessment](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/docs/development/release-security-and-distribution.md#optional-chatterbox-acquisition-boundary).
  Compare the [manifest](../../../services/tts/release/optional/chatterbox/optional-package-manifest-v9.json),
  [native loader](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/apps/desktop/src-tauri/src/tts_optional_chatterbox.rs),
  existing client URLs and anonymous access. The manifest already names the
  public destination at the proposed base. Keep those URLs if confirmed.
  Inspect the destination tag, releases and drafts before any write.
  Recheck on resumption.
- Run `pnpm.cmd package:chatterbox-optional:v9:check-source` and
  `pnpm.cmd package:chatterbox-optional:v9:check-acquisition`. Preserve the
  [original receipt](../../../services/tts/release/optional/chatterbox/publication-v9.json)
  and [build evidence](../../../services/tts/release/optional/chatterbox/runtime-package-evidence-v9.json)
  at the reviewed base as independent comparison inputs.
- Use authorized originals or an exact verified local copy. Stream-check
  names, lengths and SHA-256 for `.part-001` through `.part-003` and their
  ordered concatenation (5,031,935,515 bytes). Verify the ZIP layout,
  runtime manifest, installed tree and [bundled assets and notices](../../architecture/decisions/ADR-0079-chatterbox-v9-distribution.md#bundled-dependency-assets).
  Exclude voice files and unexpected payloads. Stop publication on missing
  proof or drift. Changed bytes require a separately reviewed successor.

## 2. Separate build provenance from the new release

- The [v9 authority](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/src/voxleaf_tts/packaging/chatterbox_v9_authority.py)
  currently binds `target_commitish` and `runtimeBuildCommitSha` to one
  historical commit. Preserve the original build identity, frozen inputs,
  hashes and receipt history. Bind delivery separately to a reviewed
  preparation commit in the current public history. Verify the resolved
  tag commit independently of the release API's target field.
- Record the narrow provenance decision in a linked ADR covering
  [ADR-0079](../../architecture/decisions/ADR-0079-chatterbox-v9-distribution.md)
  and [ADR-0080](../../architecture/decisions/ADR-0080-standalone-source-provenance.md).
  Keep preparation verifiable before publication. Record the actual new
  IDs and time in a subsequent change, avoiding a self-referential commit.
- Preserve exact HTTPS destinations, redirect limits, order, sizes,
  digests, consent, host checks, containment and rollback. In the
  [authority tests](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/tests/test_chatterbox_v9_authority.py)
  select only cases for distinct valid identities, wrong target or tag,
  draft, swapped parts, wrong IDs or digests, and rollback without partial
  writes. Exercise native admission only where its inputs or behavior change.

## 3. Review and publish once authorized

- Review the exact preparation candidate, verified parts and notices.
  Satisfy the [distribution requirements](../../development/release-security-and-distribution.md#minimum-distributable-mvp),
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
  [authorized publication refresh](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/docs/development/dependencies.md#authorized-publication-refresh)
  and owning writers for acquisition, notices and inventory. Check the
  resulting diff against the original payload and recheck acquisition.
- The [Windows builder](../../../scripts/build-windows-release.ps1) pins
  [bundled records](../../../apps/desktop/src-tauri/tauri.release.conf.json).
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

Update the [README](../../../README.md), [user guide](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/docs/user/windows-release.md#optional-chatterbox-download),
[support matrix](../../architecture/tts-support-matrix-v2.md) and affected
release guidance to match observed availability. Require independent review
of the final patch and integrated journey. If delivery fails, withhold any
success claim, preserve verified installations and report the recovery
decision for authorization. Keep independent work moving where safe.

Record only essential [checks](../../development/testing.md) and sanitized
[evidence](../../development/evidence-retention.md). Keep blocked work open.
After acceptance [archive the plan](../../../.agents/PLANS.md), repair links
including EXP-0015 and record the PR and commit when merged.

- [x] Baseline, permissions for inspection, original bytes, notices and plan review.
- [x] Preparation commit, provenance decision, reviews and pre-publication gates.
- [x] Authorized public prerelease and independent metadata verification.
- [x] Refreshed records, anonymous delivery and installed-client results.
- [x] Final reviews, documentation, remaining limitations and acceptance.

### Execution log · 2026-12-14

- Started on `codex/exp-0014-republish-chatterbox-v9` at clean `7e1cd3c`.
  Only the two plans changed since `904885f`. Read-only Git inspection
  authorized. Independent plan review **APPROVE**. The regression controller
  recorded the receipt, manifest, evidence, transactional writer, native
  download and installed-client boundaries before edits.
- The public destination had no releases, drafts or matching tag. Anonymous
  HEAD returned 404 for each of the three pinned URLs. The original release,
  build, timestamp and three asset identities matched the historical receipt.
  The [receipt](../../../services/tts/release/optional/chatterbox/publication-v9.json)
  and [build evidence](../../../services/tts/release/optional/chatterbox/runtime-package-evidence-v9.json)
  matched the Git base byte for byte.
- Verified the three original parts once in private scratch. Streamed sizes
  and SHA-256 matched all three [part identities](../../../services/tts/release/optional/chatterbox/optional-package-manifest-v9.json).
  Ordered concatenation yielded 5,031,935,515 bytes and
  `84aeab013c82746531032f710a26c6993295f8bb16eb7118e97088815a8e7a62`.
  Checked the ZIP layout, CRCs, runtime manifest
  `dc3a35119b505b44e1ec640d9b2ae099b35cb1211b7760f247f6870dced51e76`,
  and all 13,139 listed files with `verify_package_tree`. The extracted
  tree including the manifest totaled 5,028,364,731 bytes. This was an
  authenticated original transfer and isolated extraction.
- All nine frozen modules, recipe, lock, notices and [three permitted
  resources](../../architecture/decisions/ADR-0079-chatterbox-v9-distribution.md#bundled-dependency-assets)
  matched. Compared resource lengths and hashes with the manifest and
  distribution `RECORD` rows, the two bundled licence texts with the
  distributions and the Resemble AI notice with both pinned upstream
  licences. No voice files or unexpected payloads. All four direct URL
  versions and origins agreed with their lock and inventory pins. No
  separate upstream wheel or source archive downloads were used.
- Both v9 checks in step 1 passed on Windows with Node 24.18.0, pnpm
  11.15.1 and locked uv 0.11.29. A synthetic distinct delivery target
  reproduced the original rejection. The preparation patch passed the
  acquisition check again, strict mypy on the three changed Python files,
  Ruff lint and format checks, and 17 selected v9 authority cases
  (14 deselected). [ADR-0085](../../architecture/decisions/ADR-0085-chatterbox-v9-delivery-provenance.md)
  separates build and delivery. The cases cover missing or incorrect
  tag proof, release and part drift, offline validation, rollback and retry.
  Native inputs and the acquisition manifest remain unchanged.
- The original build commit's Foundation run succeeded. Its Release audit
  failed on the then-selected **v7** graph. The original v9 lock matches
  the preserved v9 lock. The [Foundation](https://github.com/mmjosedaniel/voxleaf/actions/runs/49340156572)
  and [Release audit](https://github.com/mmjosedaniel/voxleaf/actions/runs/49340156509)
  results for `904885f` cover the earlier public base only. Require both
  full workflows on the reviewed preparation commit and reconcile the
  historical evidence before authorizing distribution.
- Independent preparation patch review **APPROVE**. The same regression
  controller found no static behavior regression and identified outdated
  availability wording in the [MVP](../../product/mvp.md#implementation-status).
  Aligned it with the public URL check. `pnpm.cmd check:evidence` passed.
  The preparation commit, normal branch push and two full CI runs are
  authorized. Tag creation, uploads and publication remain separate gates.
- Rechecked the correction and the 15-file preparation candidate with the
  same regression controller and patch reviewer. No outstanding findings.
  Independent integrated review **APPROVE** for preparation and **BLOCKED**
  for full acceptance. Committed and pushed [`0193d32`](https://github.com/mmjosedaniel/voxleaf/commit/0193d32fc0643fe3045db4fe9d3ac5fb6f1efd30).
  Verified the full SHA on both manual runs. [Release audit](https://github.com/mmjosedaniel/voxleaf/actions/runs/49346088712)
  passed including production graphs and inventory. [Foundation](https://github.com/mmjosedaniel/voxleaf/actions/runs/49346077519)
  passed all four jobs on the same commit, including Chromium and native
  WebView2. Authorization covers the isolated Windows
  checks and, only after the gates pass, a new draft, three verified parts,
  tag and non-latest prerelease at that exact commit.
- Verified all 911 source files in a short isolated Windows build directory.
  Reused the matching Piper archive and passed `package:piper-core:check`.
  The first frontend build lacked compiled workspace packages. Ran
  `pnpm.cmd build:packages`, then the Windows builder and
  `pnpm.cmd package:windows:check` successfully. The checksum, generated
  evidence and four build inputs matched the unsigned preparation installer
  `56365a5bb0e847b57a0827ca5d8103e9def2b9598382e229a451028a64539ad2`
  and executable `1efc9edcce4a543195d91bae37d74abb7926c6a4865b840722811ea816518e80`.
- The first lifecycle invocation exited before a receipt. Checked cleanup,
  registration and the host helper, then ran `scripts/test-windows-package-lifecycle.ps1`
  directly. The matched receipt passed installation, first start, repair,
  default uninstall, all six removal scenarios and restoration. Checked
  for surviving processes, registration and pending recovery before reuse.
- Used a separate prior-installation fixture made from the verified runtime
  and six separately hash-checked model files. The first probe compared
  the compiled and installed binary directly. The installed SHA-256
  `858572e5a65e8685b5674cefc0ed39a5d7daffee26666642a5f04daaf1f98686`
  matched the full predicted binary with only Tauri's NSIS bundle marker
  changed. Bundled resources matched. Session creation failed with
  EdgeDriver 155 against WebView2 158. Switched the test process to the
  matching Microsoft-signed driver. Both early exits preserved the fixture
  and restored the original data.
- Resolved the difference in audit scope for this delivery. The historical
  run checked v7 with filelock 4.2.1. The preparation run selected the
  unchanged v9 lock with filelock 4.3.0 and the same four reviewed direct
  URLs. Its SHA-256 `9e8384b06fe11075d463e5bd8058478648634cb66fff38111caebe40452843b1`
  matches the original build input and the copy inside the verified archive.
  The original v7 result remains a failure. The successful distribution
  checks cover the current commit delivering the preserved v9 bytes.
- With EdgeDriver 158 the installed preparation client admitted the
  existing fixture. Its Spanish `--adaptive-tts-exact-host` matrix passed
  with local offline inference, startup cancellation, Play, seeking and
  cleanup, 9 peak retained units, no stale playback, no persistent generated
  audio and no external WebView requests. Default uninstall preserved v9.
  The isolated profile was removed and the original data restored. This
  checks application-level offline behavior, without disconnecting Windows.
- Rechecked the public destination, workflow results and tag before creating
  one authorized draft. The first list read did not confirm the draft.
  Stopped and checked its returned ID directly, then confirmed a single
  matching draft, no assets and no tag before uploading. Locked the three
  originals against writes and rehashed their bytes in order. GitHub
  confirmed the first part's name, uploaded state, size and SHA-256.
  Kept the draft unpublished during the two remaining transfers.
- A second reviewed commit, normal branch push and both full workflows
  are authorized after verified publication and installed-client checks.
- All three uploads matched by name, state, size and digest. Rechecked
  the sole draft, empty tag slot, preparation SHA, both successful runs
  and repository identity before publishing the [non-latest prerelease](https://github.com/mmjosedaniel/voxleaf/releases/tag/chatterbox-runtime-v9).
  Anonymous release and tag reads confirmed the public repository, the
  original client URLs, lengths, hashes and flags. The tag resolved to
  `0193d32fc0643fe3045db4fe9d3ac5fb6f1efd30` independently of the
  release target. Release `482046135` at `2026-12-14T17:59:22Z` and
  ordered asset IDs `880909518`, `880938504`, `880970641` matched
  the publication response. No existing asset or tag was replaced.
- The implementation worker changed only the delivery selection and its
  comment. Automated approval blocked replacing the tracked records before
  the installed check. Generated the new records in the isolated Windows
  build copy instead. Verified the previous installer and lifecycle backup,
  then applied the delivery selection and bundled user guide to the checked
  preparation sources. No repository receipt was replaced at this stage.
- In that copy the [publication refresh](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/docs/development/dependencies.md#authorized-publication-refresh)
  and acquisition check passed. The receipt SHA-256 is
  `bf4caa7d1dfe7966971583288f7adc0211580e57730a60aefd4b3076e9549a68`.
  The runtime evidence SHA-256 is
  `ecc74d21ff28e949f121e29c450caade936d79975cc24ee59b3a25336e8958ff`.
  Compared both with the Git base and the anonymous readback. Only
  delivery metadata changed. The original build authority, measurements,
  source and acquisition manifests match. Regenerated licence evidence
  from the two verified interpreters and ran `inventory:release` and
  `inventory:release:check`. Both records were byte-identical. Reran the
  one authority case using the actual new receipt. Reproduction and tamper
  rejection passed. Reused the unchanged synthetic cases.
- Reused the verified Piper core and compiled workspace packages. Rebuilt
  with `scripts/build-windows-release.ps1`. The package check, checksum
  and four recorded input hashes passed. The new unsigned installer
  `ca73fc349ee7836592cee104e30328907dac268c8dcd3dd8d6fa95e4b159e797`
  contains the refreshed records and user guide. Its compiled application
  SHA-256 is `e9fcd7da1eeb531c57d54b30b50577f8dbbcfce54366fceaec07af0625c8fa7d`.
  The changed executable requires a fresh check of prior v9 compatibility.
  The matched Windows lifecycle receipt passed installation, first start,
  repair, default uninstall and six removal scenarios. Confirmed cleanup,
  registration removal and restoration of the pre-existing application data.
- The final installed binary matched
  `5eb53f1c69f36c41d6c7213157285e4df35953a051ed68bad3bff94142d30c68`
  with only the NSIS marker changed from the compiled binary. Verified
  the installed guide, inventory, notices, source, acquisition and runtime
  evidence against the build. With the original v9 fixture already present
  at startup, the final client detected it and passed the Spanish native
  offline matrix (8 peak retained units, no stale playback, no external
  WebView requests and zero persisted audio files). The default silent
  uninstall preserved v9 and the harness restored the original profile.
  Started the separate ordinary journey from a clean isolated profile.
- Ran the unmodified `ordinary-chatterbox-release-host.mjs --mode journey`
  on the final installer. Both clean and hostile development-environment
  sessions passed the release boundary and host checks. Confirmed an absent
  starting state, consent, cancellation during transfer, staging cleanup
  and retry. The installed client completed the anonymous 8,240,887,439-byte
  transfer (three public parts plus six separate model files), passed the
  native redirect, length, digest, archive and tree checks and reported v9
  installed. The Spanish session discovered the package.
- The downloaded installation passed the adaptive offline matrix for
  Spanish and English (8 and 9 peak retained units, respectively). Both
  runs selected the verified profile, exercised playback, cancellation and
  cleanup, and reported no stale playback, external WebView requests or
  persisted audio. Restart discovered v9. Removal succeeded and Piper
  played Spanish after removal.
- Piper also passed in English. Both Piper runs reported no stale playback,
  external requests or persisted audio, with 13 and 14 peak retained units
  for Spanish and English. The next fresh session failed at
  `journey-reinstall` with `review-tts-optional-profile-busy` before a
  second transfer. The diagnostic showed no download failure and confirmed
  absence at all six managed locations. Verified uninstallation, original
  data restoration and no open recovery. The prior receipt was unchanged.
  Withheld full acceptance and requested authorization for a new journey.
- The harness skips its startup host gate before the reinstall review.
  Concurrent native hardware probes can reject this request as busy. Check
  the proposed gate ordering independently before a scoped harness fix.
  Preserve the release lock, fresh native eligibility, consent, failure
  handling and the full matched receipt. Retain the published assets and
  the same installer. Do not infer a successful receipt from partial steps.
- Independent addendum review **APPROVE**. The same regression controller
  compared the initial and reinstall sessions before edits. The worker
  made the existing synthetic session reject selection until its own probe
  completed. Both delayed success and reinstall failure cases failed against
  the unchanged harness, reproducing the busy review. The worker then
  added one awaited `hostGate` after the reinstall release check. No
  retries of consent, selection or download. Both cases, denied review
  and the bounded probe retry test passed with Node 24.18.0. The pnpm
  formatting invocation exited before a result. The installed Prettier
  and ESLint binaries passed on the two harness files. These scripts do
  not ship in the installer. Reuse its hashes and lifecycle receipt.
- The same regression controller confirmed the session ordering, bounded
  guard, fresh consent and settlement behavior after the fix. Independent
  harness patch review **APPROVE**. Verified only the two host script
  changes against the isolated Windows copy, without rebuilding. The
  unchanged installer and its lifecycle evidence remain applicable.
- Independent integrated gap review **BLOCKED** for final acceptance.
  The ordinary harness requires a clean start, both acquisitions and
  verified teardown in one run. The first transfer remains valid evidence
  of anonymous delivery. There is no supported partial receipt or resume.
  Reuse the verified installer, lifecycle and prior installation results.
  Only a new full journey can produce the receipt for attachment.
- `pnpm.cmd check:evidence` and `git diff --check` passed on the interim
  changes. The public tag and three original assets remain in place.
  Awaiting approval for the additional installed journey (two full
  downloads and a cancelled start) and inclusion of the reviewed harness
  correction in the follow-up commit. Kept the new delivery selection
  together with the refreshed receipts in the isolated build. Verified
  this copy and kept the checkout's selection and records together at
  the preparation revision during the pause. After a successful journey,
  attach the evidence and reconcile the set together. Final reviews,
  the follow-up commit, push, exact-commit workflows and acceptance
  remain open.
- Resumed with authorization for two full transfers during the corrected
  journey and for the two reviewed host script changes in the follow-up
  commit and push. Rechecked the unchanged branch, clean index, pending
  edits, public prerelease, independent tag and anonymous readback.
  The prepared installer, resource hashes, lifecycle receipt, harness and
  prior cleanup matched. Reused that installer in a fresh isolated run.
- The corrected run passed both host gates, cancellation, staging cleanup,
  consent and retry. The installed client downloaded and verified all
  8,240,887,439 bytes again. Both Chatterbox sessions recognized the
  installed profile, with 8 peak retained units in Spanish and 9 in English.
  Both passed playback, cancellation and cleanup with no stale playback,
  external WebView requests or persisted audio. Restart and removal passed.
  A separate documentation-only commit and normal branch push are authorized
  for the execution record and plan links after final acceptance.
- Piper passed in Spanish and English after removal (13 and 14 peak
  retained units). Both runs reported zero external requests, persisted
  audio and stale playback. The fresh session passed the host gate and
  confirmed the reinstall. A second complete anonymous transfer verified
  and installed all nine files. The official journey passed all 17 steps,
  uninstalled the test application and restored the original data.
- Ran `pnpm.cmd package:windows:ordinary-chatterbox:evidence` against
  the same installer with its matched lifecycle and journey receipts.
  Confirmed the installed SHA-256 from the prior fixture check. The
  [journey receipt](../../../apps/desktop/src-tauri/release/ordinary-chatterbox-journey-evidence-v2.json)
  and [package record](../../../apps/desktop/src-tauri/release/windows-package-evidence-v3.json)
  match. Local gates passed. The installer remains unsigned and restricted
  to controlled evaluation. The checks covered one compatible Windows
  host with application-level offline inference and a connected OS.
- Compared the 911-file build copy with the preparation commit. The only
  differences were the delivery selection, bundled user guide, two
  host-side scripts and four generated records. Verified those eight
  files against the checkout and copied the reviewed selection and
  generated records together. The tracked acquisition check passed.
  Updated the release assessment, support matrix, diagrams and user
  guidance. No runtime binary, model, installer or private record is
  included. Final reviews and the full workflows on the follow-up commit
  remain pending.
- The regression controller matched the preserved inputs, installer
  identities and all four Windows authority digests. Reworded the general
  retry step in [troubleshooting](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/docs/development/troubleshooting.md#chatterbox-download-fails-with-http-404)
  to avoid implying a continuing outage. The bundled guide is unchanged.
  Independent delivery patch review **APPROVE**. Acquisition, evidence
  retention, privacy, links and whitespace checks passed.
- The same regression controller and the independent patch reviewer
  verified the retry wording and the stable 23-file patch. Independent
  integrated review **APPROVE** for the follow-up candidate. The public
  release body matched the reviewed notes on anonymous readback, including
  the PerTh watermark model, both s3tokenizer samples and their licence
  locations. The reviewed index contained only text and passed the
  evidence and whitespace checks.
- Committed and pushed [`f11e200`](https://github.com/mmjosedaniel/voxleaf/commit/f11e200de5793d8a0e1984913ec656714051a27f).
  Verified the same full SHA on [Foundation checks](https://github.com/mmjosedaniel/voxleaf/actions/runs/49374133895)
  and [Release dependency audit](https://github.com/mmjosedaniel/voxleaf/actions/runs/49374144169).
  Both full workflows were dispatched for this delivery candidate.
- Both workflows passed on that exact commit. All four Foundation jobs
  passed, including real Chromium and packaged WebView2. The Release
  audit passed the exact production graphs and component inventory.
  Coordinator acceptance **PASS** for the original-payload delivery,
  existing installation and the installed Windows journey. The tag
  stays at `0193d32`. No installer was published and no earlier
  distribution or tooling was retired.
- Archived the plan and repaired its links, including the dependency in
  EXP-0015. The documentation-only closeout does not change the tested
  candidate. [PR #33](https://github.com/mmjosedaniel/voxleaf/pull/33)
  subsequently merged as [`7780331`](https://github.com/mmjosedaniel/voxleaf/commit/778033193584dfef0b17c3b0df5decb3dfcc632f).
