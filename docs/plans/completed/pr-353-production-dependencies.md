# Prepare the production dependency correction for PR 353

## Goal

Clear the native dependency findings and replace the vulnerable production
Chatterbox dependency graph with a verified, independently published v9.
Keep the corrected lock and CCF-C05 decoder on the PR 353 branch.

## User-visible outcome

The production audit must continue to describe what users can actually
download. A clean candidate audit alone cannot clear the published v7 failure.

## Current state

The local preparation, distribution and admission milestones are recorded
below. The [admission record](../evidence/pr-353-production-dependencies/admission.md)
distinguishes published assets and local checks from hosted checks on the
subsequent push. Approval depends on the terminal reports linked below.
[The post-push job](https://github.com/mmjosedaniel/voxleaf/actions/runs/48925245463/job/150474040053)
on `7f9cf81f13a0e1cd9d9c3fdc100fe09514bdd677` passed Node, Rust, the base
service, Piper and inventory. It still reported all 30 filelock findings on
v7. The [local closeout](../evidence/pr-353-production-dependencies/closeout.md)
binds the earlier approvals for local preparation only. The following
baseline describes the original work on `codex/agent-workflow-astra-63` at
`8dd4139afa9c94bdf09062a37fb444a1e71d8571`, with an initially clean tree.
The [failing job](https://github.com/mmjosedaniel/voxleaf/actions/runs/48914748841/job/150438806378)
and [another branch](https://github.com/mmjosedaniel/voxleaf/actions/runs/48911706157/job/150428466508)
share the production inputs from `6eca1a57cce56a8cdf5200e7fe6d4f8ecc15ef24`.
The live advisories changed independently of the contributor workflow patch.

## Scope and non-goals

On 2026-12-11, after seeing the remaining CI failure, the user delegated
the recommended course in response to the choice of prerelease publication
and integration, preparation alone, or remaining local. The selected course
extends the original scope below to prepare a distribution recipe, verify
the exact assets, commit and push the reviewed preparation on PR 353, publish
only its three runtime parts as a non-latest GitHub prerelease and integrate
that publication in the same PR with a separate reviewed commit and push.
No merge, change to v7, voice model upload, installer, signing, installation in
user data or weaker gate is included. Stop before publication for missing
approval, an unverified asset, a tag collision or changed ownership.
The user separately authorized the exact upstream PerTh watermark model
and two s3tokenizer examples described in
[ADR-0079](../../architecture/decisions/ADR-0079-chatterbox-v9-distribution.md).
Only these embedded resources are excepted from the package media exclusion.

### Original local scope

Update the exact native pins, generated
lock and shipping inventory. Prepare a filelock-only requirements pair and
repeatable lock and audit commands for v9. Keep v7 and local v8 unchanged.
Prepare v9 locally using the existing packaging owners and synthetic offline
probes. The user also authorized correcting CCF-C05 only in the local v9
candidate and rebuilding and rechecking the artifact. Exclude changes to
shipping runtimes, the current shared schema, release selection, audit rules,
exceptions, publication and Git operations. The user authorized an additional
read-only Codex review of the packaging sources. Keep private artifacts local.

## Relevant files and documentation

- `apps/desktop/src-tauri/Cargo.toml`, its lock, `scripts/release_inventory.py`
  and `services/tts/release/component-inventory-v1.json`.
- `services/tts/release/profiles/chatterbox-v7/` and sibling `chatterbox-v9/`,
  `package.json`, `scripts/chatterbox-update-candidate.py`, `scripts/release-audit.mjs`.
- [Dependency process](../../development/dependencies.md),
  [published v7](../../architecture/decisions/ADR-0064-admit-msgpack-chatterbox-v7.md)
  and [local v8](../../architecture/decisions/ADR-0078-version-chatterbox-provider-loss.md).
- `services/tts/src/voxleaf_tts/release_chatterbox.py`, the packaging integrity,
  authority and source resolver modules, their tests and the generated
  `services/tts/release/optional/chatterbox/source-manifest-v9.json`.
- `scripts/test-chatterbox-runtime-smoke.py`, `scripts/test-chatterbox-v6-security.py`
  and the configured maintainer probes. Preserve all historical default pins.
- [Identifier semantics](../../architecture/decisions/ADR-0006-json-schema-contract-authority.md#2026-11-04-explicit-current-identifier-whitespace-semantics),
  [CCF-C05 origin](../completed/confirmed-chat-findings-minimal-corrections.md#L77),
  [remaining handoff](../completed/epub-budget-cancellation-and-reflow-follow-up.md#scope-and-non-goals)
  and the shared v1 `ccf-identifier-vectors.json` and `valid-synthesize.json`.

## Architecture and constraints

### Local preparation baseline

The native shell uses serde_json to parse protocol values. Keep the existing
strict visitors and framing. Chatterbox v7 is immutable. V8 separately tests a
protocol change and shares v7's lock. Reserve v9 for a v7-based proposal,
preserving all 78 other pins and their allowed hashes, including four direct
URLs. Derive v9 from published v7 with its protocol v1 entry point, embedded
Python, six model identities and eight frozen v3 modules. For v9 only, source
`generated/protocol_schemas.py` from C05 commit
`426ec7df2aa5d67d0aacfd2654035547985cdccd` using verified raw Git bytes
(38,079 bytes, SHA-256 `bd6cf2e3b0c49b3ca2ba9877bf2ccd6ea83bac1630b086c0b8f65f538d7e64b5`).
Reject missing, corrupt or replaced sources before synchronization or output.
Use no checkout fallback and do not hand-edit generated code. The historical
registry also contains a host-profile schema update outside the control
reference graph. Prove that the only change reachable from any v1 control
is the canonical primitive identifier. Preserve all other modules.
Use a distinct local-only identity, output directory, runtime manifest, archive, ordered parts
and receipt. Reject unsynchronized builds, mismatched sources or lock hashes,
and acquisition or reconciliation before historical dispatch. No service, model,
protocol version, privacy, cancellation, playback, distribution or storage change.

## Milestones

### Release extension after local acceptance

3. Prepare the distribution recipe. Keep the v9 graph and C05 service bytes
   intact. Bind `runtimeRelease` to `mmjosedaniel/voxleaf` and
   `chatterbox-runtime-v9` in the v9 generator and loader, matching the
   v7 distribution shape. Reject stale local metadata and substituted tags
   or repositories. Keep v8 strictly local, previous versions byte-identical,
   acquisition unavailable and the v9 receipt unpublished and unadmitted.
   Regenerate with the v9 writer. Build once from stable formatted inputs
   in a fresh ignored output root. The previous local-only archive is
   ineligible for publication because its embedded recipe lacks a release
   target. Verify the entire distribution as specified below. Obtain
   fresh patch approval for the exact recipe, commit inputs and three parts.
4. Publish the verified parts. Check the preparation commit on the remote
   PR branch. Match names, SHA-256 digests and sizes with the local receipt
   and approved records. Create one draft prerelease at that explicit
   commit, upload only the three ordered parts and read the draft back by
   ID. Require the exact repository, tag, target commit, three unique
   uploaded assets, URLs, sizes and SHA-256 digests. Verify no private
   metadata entered the bundle or release text. Publish with latest disabled,
   verify the public tag and metadata, preserve the previous latest release,
   and keep content-safe readbacks in ignored storage. Recover an interrupted
   upload only after confirming the draft ID, target and uploaded subset.
   Never overwrite an asset or a published tag.
5. Integrate only after public readback. Follow [ADR-0064](../../architecture/decisions/ADR-0064-admit-msgpack-chatterbox-v7.md)
   and [ADR-0078](../../architecture/decisions/ADR-0078-version-chatterbox-provider-loss.md).
   Add a pinned v9 publication authority and acquisition commands with
   negative tests for mismatched metadata, assets, lock, protocol and layout.
   Require the corrected PerTh tree from the v9 recipe and archive in the
   acquisition record and native checks. Reject inherited historical
   provenance in v9 and keep all historical recipes unchanged.
   Derive the three acquisition records from real readback. Move the ordinary
   native identity, packaged resources, audit and inventory, weekly Windows
   update path, setup, lifecycle and support documentation to v9 together.
   Keep v8 opt-in on v2 and all earlier authorities reproducible. V9 runs
   protocol v1. Only verified cb/9 is current. Retained cb/7 joins the
   cleanup-only set. Preserve the original ownership, containment, cancellation,
   preflight, integrity, offline and explicit removal rules. No migration
   or fallback. Check the installed byte and download bounds against the
   verified inventory. Document the admission in an ADR and update the
   diagram. Require patch and fresh integrated acceptance and remote checks
   on the pushed revision.

Apply the same controller before and after each source milestone. Keep the
exclusive Astra High cross-process worker assignment under the code worker
instructions. Use two correction rounds per new milestone. Prior local
reviews do not cover distribution. The published v7 metadata and scanner
must keep describing v7 until the verified successor is admitted.

### Original local milestones

1. Configuration. Pin serde_json 1.0.157 and serde 1.0.230, update the coupled
   serde_core and serde_derive to 1.0.230 and the transitive pin-project-lite
   to 0.2.19. Limit Cargo changes to these five packages. Regenerate with Cargo and
   `pnpm.cmd inventory:release`. Prepare filelock 4.3.0 with uv 0.11.29,
   Windows x64, CPython 3.12 and a fixed 2026-12-04 UTC cutoff. Verify both
   graphs and the unchanged release boundary. The coordinator owns this
   configuration-only patch. See [the configuration review](../evidence/pr-353-production-dependencies/config-review-r1.md).
2. Local preparation in review. Extend only the maintainer packaging path for v9.
   Use the explicit Astra High worker assignment with the code worker's
   instructions for synchronization, frozen cross-process sources and CLI
   dispatch. The current desktop role list predates these definitions. Use
   the same named regression controller in the authorized fresh session
   before and after implementation. Require fresh patch and integrated
   reviews on the stable candidate. Publication and admission are separate.
   Keep the original local build as the C05 baseline. Include the separately
   authorized decoder correction in this same package before accepting it.

## Testing and benchmark strategy

### Extension checks

- Reproduce the local recipe rejection of a release target and prove a
  v7 positive and v8 local control. Run the configured v9 source writer,
  source and preparation tests, historical checks, format, lint, typing,
  Python tests and the candidate audit. Repeat the package checks below
  on the new artifact, including all 52 identifier checks, 36 continuations,
  both GPU languages and post-probe integrity. Compare all 79 versions, URL
  origins and hashes, model hashes and service bytes. Verify the archive
  excludes the separate voice models, unapproved media, books, credentials
  and private paths. Verify all three vendor resources against ADR-0079.
- Before admission confirm the active graph and ordinary selection still
  point to v7. Add v9 counterparts of the configured v7 acquisition,
  authority and exact local admission tests. Use the corrected graph and
  real readback. Check failure on wrong IDs, incomplete or altered assets,
  wrong hashes and retained-version execution. Preserve cancellation with
  subsequent download, rediscovery, explicit removal, rollback protection,
  NSIS consent and cleanup. Check both Rust modes, relevant Node suites,
  Python and inventory tests, weekly proposal coverage, licence capture
  with the exact core and v9 environments, `pnpm.cmd inventory:release`,
  `pnpm.cmd inventory:release:check` and `pnpm.cmd audit:release`. No new
  URL skips or scanner exceptions. Run relevant configured format, lint,
  typing, build and startup checks, plus the release-locked native replay
  with exact parts and six models in private scratch. Run both the v9
  admission-only replay for rediscovery, cleanup and retry and the v9
  exact local acquisition replay with inference enabled. Require Spanish and
  English PCM, cancellation, rediscovery and removal without disturbing
  legacy or unrelated files until explicit removal. Separate this evidence
  from live HTTP delivery, human listening and installer coverage. Verify
  the final four hosted checks on the new PR head.
- Exercise the separate Windows candidate using
  `cargo test --locked --manifest-path apps/desktop/src-tauri/Cargo.toml --features local-chatterbox-v8-candidate vf0114_local_candidate`.
  Verify v8 uses its own receipt, v7 lock and protocol v2, without download
  or removal. Neither ordinary Rust mode covers this feature.
- Preserve superseded approvals and failed attempts. Bind the terminal
  patch review, integrated review and narrow closeout to the same final
  input set. Keep the historical plan discoverable after archival.

### Local preparation checks

Use normal host PowerShell. Compare the current production audit and
`pnpm.cmd audit:chatterbox:v7` with the same commands after preparation.
Require `pnpm.cmd inventory:release:check`, `pnpm.cmd format:check:rust`,
`pnpm.cmd lint:rust`, `pnpm.cmd test:rust` in both configured variants,
the locked `services/tts/tests/test_release_dependency_graphs.py` tests and
`pnpm.cmd format:check:typescript`. Run `pnpm.cmd package:chatterbox-optional:v9:lock`
twice and compare bytes. Exercise the candidate workflow's empty-target
`uv pip install --dry-run --no-deps --require-hashes` with the same platform,
interpreter and cutoff. Run `pnpm.cmd audit:chatterbox:v9`, check skips against
policy, inspect the full pin/hash delta and require zero reported advisories.
Check `git diff --check`, scoped Markdown links and `pnpm.cmd check:evidence`.
For packaging, first demonstrate rejection of version 9 and passing v7/v8
controls. Include `services/tts/tests/test_release_chatterbox.py` in the
focused suite, move the unsupported layout check to version 10 and assert
the exact independent v9 output and lock paths. Use
`pnpm.cmd test:chatterbox:v9:preparation` for layout, authority
drift, mandatory hash sync, preserved neighbors, CLI isolation and receipt
checking. Run Python format, lint, typing and tests. Generate and verify the
source with `pnpm.cmd package:chatterbox-optional:v9:write-source` and
`pnpm.cmd package:chatterbox-optional:v9:check-source`. Build with
`pnpm.cmd package:chatterbox-optional:v9 --output-root <absolute-private-root>`.
With this package's Python, isolated caches and hash-verified model copies,
run the configured dependency, runtime and msgpack checks. Run
`pnpm.cmd test:chatterbox:v9:security --temporary-root <isolated-directory>`
on the assembled interpreter. Require filelock 4.3.0 and setuptools 84.1.0,
an excluded competing owner, release and successful reacquisition, read and
write locks and zero network attempts. Keep the original v6 and baseline
expectations unchanged and disallow a combined baseline and v9 request. Run
`pnpm.cmd test:chatterbox:runtime-smoke --package-version 9 --models <copy> --language <es|en>`.
Require bounded finite PCM, cancellation, no network attempts or audio
writes. Then run `pnpm.cmd package:chatterbox-optional:v9:check-local` with
the same output root. Add `pnpm.cmd test:chatterbox:v9:identifiers` with
the actual v9 interpreter and isolated import path. Require its local v9
origin, every existing valid and invalid vector at both request and session
positions, exact returned values and invalid-message rejection. Include an
ordinary ASCII follow-up after rejection. Demonstrate failure on the old
package before rebuilding. Check stale or absent source failure and verify
the entire v1 schema reference graph against its frozen and current inputs.
Rerun the package probes, local integrity, Python gates and relevant graph
checks on the new artifact. Recheck the real release audit and inventory. This
does not validate installed desktop delivery, latency or public availability.

## Risks and rollback

For the extension, stop on a partial release or failed readback. Keep
ordinary selection on v7 until verified. Preserve a published prerelease
if admission fails. Do not delete tags, change existing assets, relax
policy or claim a passing production audit without observing it.

Do not repoint production to an unpublished graph. Reject unrelated lock or
inventory churn, new skips and any changed historical authority. Revert the
configuration and maintainer-only v9 support together if needed. Obtain
separate authority before publishing exact verified assets. Admission would
need matching metadata, selectors, inventory, licence evidence, regression
and integrated review, and a passing real production audit.

## Progress log

- The distribution reviewer approved `P353-DIST-R1`. Rechecked all 152
  identities and both terminal files and pushed preparation commit
  `1283448f9b9635a730cb86f9a2fd7948576786a6`. GitHub published the
  [three verified parts](https://github.com/mmjosedaniel/voxleaf/releases/tag/chatterbox-runtime-v9)
  on 2026-12-12 at 04:17:25 UTC. The existing v2 latest release and v7
  prerelease remain intact. The public tag, asset hashes and anonymous
  range samples matched before native admission.
- The same regression controller compared the clean preparation commit,
  with separate coverage for v8's v7-derived receipt, the native manifest
  bound and VF-0175. The coordinator assigned Astra High under the code
  worker instructions for the coupled Python, Rust and Windows changes.
  The [admission evidence](../evidence/pr-353-production-dependencies/admission.md)
  records the implementation, original failure and preservation cases.

- 2026-12-11. Rechecked the current PR head, clean checkout and hosted log.
  Both Ubuntu jobs passed. Windows remained in progress at inspection.
  The repository is public. No v9 tag or release existed. V7 was a
  prerelease and v2 the latest release. Readiness review is next.
- The independent readiness review cleared preparation and publication
  planning. It requested the PerTh, v8 and dual native replay cases for
  admission, now included above. The same regression controller inspected
  the three clean packaging paths at `7f9cf81` before source edits. Keep
  historical release targets, C05, PerTh and all pre-publication guards.
- The readiness reviewer cleared the revised milestone 5. The distribution
  controller found only the expected recipe and loader difference after
  editing. The upstream PerTh and tokenizer assets identified while
  inspecting the prior assembly require the explicit scope recorded above.
  This discovery affects disclosure and package verification only.

- 2026-12-11. Reproduced the baseline on the host. The release inventory
  matched. The Rust audit reported RUSTSEC-2026-0649, 0650 and 0659 on
  serde_json 1.0.154. The separate v7 audit found 30 advisories on filelock
  4.2.1, with 29 listing 4.3.0 and one listing 4.2.12 as the fix.
- Plan readiness. A fresh `change_reviewer` returned READY for this bounded
  configuration milestone before dependency edits.
- The first correction cleared all three vulnerabilities. Then the release
  audit failed reading an absent advisory ID. `cargo audit --file
  apps/desktop/src-tauri/Cargo.lock --json` showed four additional yanked
  packages without an advisory, serde, serde_core and serde_derive 1.0.229
  plus pin-project-lite 0.2.17. Revision 2 replaces these withdrawn versions.
  Rerun all native checks and verify exactly the original warning tuples.
  Leave the scanner strict. The candidate lock and audit are independent.
- A fresh `change_reviewer` returned READY for revision 2 before replacing
  the withdrawn versions.
- Revision 3. The user authorized review in an additional Codex session to
  prepare a local artifact. The named controller compared HEAD plus ten
  recoverable configuration inputs in ignored
  `tmp/evidence/pr353-dependency-refresh/config-r2/`. The snapshot SHA-256
  is `d4b4ceafbb8bb4307aa0a59490663a6d067e9eabafbc1d383a1d5b0a1978a21d`.
  The CLI and layout rejected v9. Preserve v2 defaults, published v7 and
  opt-in v8's v7 lock, v2 entry point and independent native selection.
- Readiness requested explicit filelock operation checks in the assembled
  interpreter and the existing layout rejection test. Both are now required
  above. The same controller completed the added pre-edit comparison.
  Keep default smoke v5, historical pins, the native observer and invalid
  argument rejection intact. The reviewer returned READY on revision 3.
  Host CLI `check-source` exited 2 for unsupported v9 and 0 for v7 and v8.
- The focused baseline yielded 14 failures and seven passing controls.
  The writer corrected a whitespace mistake in the new hash comparison
  without changing the expected hashes, then exercised the receipt and part
  failure paths. The same controller found no regression in the packaging
  sources and tests against the original controls. The recoverable 21-path
  snapshot in ignored `tmp/evidence/pr353-dependency-refresh/packaging-r1/`
  has SHA-256 `880853ae584df684c110957555ab400fe962523686983aa75fe11e575377d51a`.
  The separate C05 authorization followed that comparison.
- The initial dependency-only candidate preserved all nine frozen v3 files,
  so current-checkout decoder tests could not detect the old regex inside
  that package. Running the 26 shared vectors with its embedded interpreter
  passed 21 and disagreed on leading and trailing NEL, leading and trailing
  BOM and interior paragraph separator before trailing BOM. This is the
  deferred CCF-C05 trigger on that package, not a new finding or evidence
  about a changed v7. Preserve the original CCF history and v7 limitation.
- Revision 4. The user authorized a candidate-only C05 correction and a new
  local build. A static raw-blob comparison of the v3 and C05 registries
  found the same nine transitively referenced v1 schemas. Only the identifier
  differs in this graph and the corrected primitive equals current authority.
  No public schema, transport or admission change is needed.
- A fresh readiness reviewer returned READY. The same regression controller
  traced the C05 correction against the recoverable packaging inputs before
  edits and confirmed the isolated change. Require all 26 cases separately
  at each identifier position and an ASCII control after rejection.
- The candidate-specific command on the original package returned exit 1
  with mismatches on cases 4, 5, 7, 8 and 12 independently at each position.
  The resolver now checks the version-specific generated source before any
  synchronization. The change is confined to the local v9 assembler and tests.
  The published v7 decoder remains unchanged. See the
  [packaged check](../../development/testing.md#local-chatterbox-v9-validation).
- Correction round 1. [P353-PKG-R1](../evidence/pr-353-production-dependencies/package-review-r1.md)
  requested a v9-only fix for inherited PerTh provenance. Both the v7 recipe
  and the first v9 recipe reported `ce86c2b567491eef3108ed3c137bd7bf1ddda52e`.
  The lock, inventory and actual package instead use
  `ce86c49d029f42272c1902eccb675556b9ed2330`. The first comparison checked
  the direct URL against inventory and checked the recipe separately. It
  missed the disagreement between the two references. Preserve every
  dependency and hash. Require the correct PerTh tree and its matching
  archive URL when generating and loading v9. Leave all historical recipes
  intact. Rebuild in a fresh directory and repeat the packaged checks.
- The same regression controller verified the 26-path pre-edit copy at
  `tmp/evidence/pr353-dependency-refresh/packaging-perth/snapshot.json`
  (SHA-256 `776811c38aa8f11a0a2c25cc29f91f499c090bd4842e25391d4f022041ee193d`).
  Its post-edit comparison found only the v9 authority, regenerated recipe
  and preparation test changed. It found no regression in the C05 pin,
  hashed synchronization, local-only guards or previous versions.

## Discoveries and decisions

Use the existing exact-lock commands for a single security update. The weekly
proposal relaxes all registry pins. Its seven-day age constraint and Windows
installation check also apply to this narrower proposal. Keep all advisory
checks and blind spots visible. Keep previous reports for their original scopes.

## Final validation results

### Production admission

See [publication and host results](../evidence/pr-353-production-dependencies/admission.md),
[patch verdict](../evidence/pr-353-production-dependencies/admission-review-r2.md),
[integrated verdict](../evidence/pr-353-production-dependencies/admission-integrated-r2.md)
and [final identity checks](../evidence/pr-353-production-dependencies/admission-closeout.md).
Verify the hosted runs on the exact pushed revision separately.

The [first patch review](../evidence/pr-353-production-dependencies/admission-review-r1.md)
approved the implementation. The [first integrated review](../evidence/pr-353-production-dependencies/admission-integrated-r1.md)
found a stale v7 example in the shared runtime probes. The
[corrected guidance](../../development/dependencies.md#shared-chatterbox-runtime-probes)
uses the same explicit v9 Spanish and English commands already exercised
on the exact distribution and keeps the historical v7 selection separate.
The correction changes documentation only. The runtime, probe implementation,
test inputs and prior host receipts are unchanged.

### Distribution preparation

The [distribution results](../evidence/pr-353-production-dependencies/distribution.md)
identify the new recipe, installed file closure, host tests, content scan,
three ordered parts and exact approved scope. The
[preparation review](../evidence/pr-353-production-dependencies/distribution-review-r1.md)
and [identity checks](../evidence/pr-353-production-dependencies/distribution-closeout.md)
govern this milestone. Publication and desktop admission require their
own evidence. An earlier local check cannot authorize their outcomes.

### Initial local preparation

Configuration checks ran in local PowerShell with Node 24.18.0, pnpm 11.15.1,
Rust 1.97.1 and uv 0.11.29. Rust passed 208 default and 207 release-locked
tests with 9 and 10 ignored respectively, both Clippy modes and formatting.
The generated inventory matched. All 30 graph tests passed with a cache
write warning. Both v7 authority checks and the v8 source check passed.
The candidate lock reproduced byte-for-byte. The dry run resolved all 79
entries and preserved every other pin and hash. V9 had zero findings with
the same four skips. The release audit passed Node, Rust (nine informational,
five Windows-reachable), base service and Piper. It still failed on the
30 filelock advisories in the published v7 package, as did its own scan.

On the packaging patch the host reran the Rust, inventory, source and audit
checks above with the same outcomes. `pnpm.cmd test:chatterbox:v9:preparation`
passed 130 tests before C05 and 135 afterward. `pnpm.cmd test:python`
passed 1,314 tests before C05 and 1,319 afterward. Both runs used an
isolated cache and skipped two tests. `pnpm.cmd format:check:python`, `pnpm.cmd lint:python`,
`pnpm.cmd typecheck:python` and `pnpm.cmd format:check:typescript` passed.
The v9 source generator and source check passed. Local build and probes are
recorded in the [first host results](../evidence/pr-353-production-dependencies/local-package.md).
The [corrected package results](../evidence/pr-353-production-dependencies/local-package-r2.md)
govern the subsequent PerTh correction.

During the rebuild, free space fell below the published profile's
20,000,000,000-byte threshold. A concurrent native run reported download
test failures and the pre-header cancellation test remained in the local
listener wait. The affected process was stopped. The download path checks
free space before transfer. The observed failure is consistent with that
gate, though free bytes at the exact branch were not recorded. After
removing the verified obsolete ZIP and its three parts,
`pnpm.cmd test:rust` ran unchanged with 27,637,248,000 bytes free at start.
All 208 default and 207 release-locked tests passed. No timeout or disk
threshold changed.

The following records govern the original local acceptance only.

- [Packaging patch review](../evidence/pr-353-production-dependencies/package-review-r2.md)
- [Integrated review](../evidence/pr-353-production-dependencies/integrated-review-r2.md)
- [Final identity checks](../evidence/pr-353-production-dependencies/closeout.md)
