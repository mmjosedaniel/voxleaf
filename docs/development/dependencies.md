# Dependency inventory

## Scope and ownership

Native admission, release audit and inventory select Chatterbox v9 under
[ADR-0079](../architecture/decisions/ADR-0079-chatterbox-v9-distribution.md).
The package runs Chatterbox 0.1.7 with filelock 4.3.0 and msgpack 1.2.3.
It retains the stable profile ID, six model identities and eight frozen v3
service modules. Follow the [maintainer workflow](#local-chatterbox-v9-preparation)
and [packaged validation](testing.md#local-chatterbox-v9-validation).

This inventory covers every dependency declared directly by the repository and explains how transitive dependencies are controlled. The Milestone 1 foundation established the initial inventory; ADR-0006 added a development-time schema-to-TypeScript generator, Milestone 2 Task 2.1 added Ajv for the first real decoder, Milestone 4 Task 2.5 moved Ajv to generation/test-only use after introducing standalone validators, Task 5.5 added test-only Python schema validation plus Node declarations for cross-language fixture conformance, and Milestone 3 Task 1.2 selected the low-level ZIP and XML primitives proven below. M007 Milestone 3 promotes the minimal Rust JSON surface and Windows Job Object bindings needed by the accepted native supervisor. M010 Milestone 2 promotes the already locked official `windows` projection to a direct target-specific dependency for reviewed host-detection APIs. M010 Milestone 6 integrates the separately locked admitted Piper environment without moving it into the base Python graph. M011 Milestone 4 adds native-only `reqwest` and `zip` for a separately gated optional-profile archive; its checked-in manifest authorizes download only after renderer and native live compatibility gates pass. This inventory does not approve future bundled TTS-model, persistence, installer, updater, telemetry, or renderer-framework dependencies.

Dependency declarations and resolved versions have one owner per ecosystem:

| Ecosystem                    | Direct declarations                                                            | Resolved transitive graph                   |
| ---------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------- |
| JavaScript and TypeScript    | Root and package `package.json` files                                          | Root `pnpm-lock.yaml`                       |
| Python production foundation | `services/tts/pyproject.toml`                                                  | `services/tts/uv.lock`                      |
| Python TTS benchmarks        | One project per admitted candidate under `services/tts/benchmarks/candidates/` | The `uv.lock` beside that candidate project |
| Rust                         | `apps/desktop/src-tauri/Cargo.toml`                                            | `apps/desktop/src-tauri/Cargo.lock`         |
| GitHub Actions               | `.github/workflows/foundation-checks.yml`                                      | Full commit SHA on each `uses` entry        |

Generated dependency directories and environments are ignored. Windows and Linux or WSL installations must remain separate.

M010 Milestone 5 adds an evaluation-only isolated Piper project at
`services/tts/benchmarks/candidates/piper_1_4_2_cpu`. It locks
`piper-tts==1.4.2` and its ONNX Runtime graph without changing the production
Python lock. Piper and its bundled phonemizer are GPL-3.0-or-later; the
`es_ES-davefx-medium` voice card identifies CC0 source data. A later product
package may use this candidate only as a separately identified local process
with the license, notice, corresponding-source or written-offer, and model
provenance obligations frozen in
[`tts-feasibility-profile-v6.md`](../architecture/tts-feasibility-profile-v6.md).

M010 originally used that isolated interpreter for local Piper integration;
the [completed M010 plan](../plans/completed/M010-hardware-profiles-fallback-and-operational-resilience.md)
retains the candidate-lock checks and evidence. Current execution instead uses
the release core described below. M011 fulfills the Piper GPL/CC0 notices,
corresponding sources and model provenance, with representative-host
local/portfolio acceptance. Trusted public signing remains externally pending.

The current Piper runtime refresh is defined by
[ADR-0055](../architecture/decisions/ADR-0055-onnx-131-offline-runtime.md),
building on ADR-0053/0054: `services/tts/release/core` pins Piper `1.8.0` and ONNX
Runtime `1.31.0` for both packaged and native development execution. Their uv
resolution cutoffs are respectively `2026-09-05T00:00:00Z` and
`2026-10-10T00:00:00Z`; every other package keeps its pin and original cutoff.
The adapter forces `ORT_DISABLE_TELEMETRY=1` before importing ONNX, suppressing
1DS initialization in the service process, then calls the public telemetry
disable API before loading Piper to cover the published Windows ETW backend.
The historical v6/v8 candidate projects and results still identify Piper
`1.4.2` and ONNX Runtime `1.27.0`. They are not current-runtime acceptance evidence.
Exact interpreter, version, CPU provider, voice hashes and offline checks remain
mandatory; no general version range is accepted by the production adapter.

M010 Milestone 7 added no dependency or distribution edge. Its historical
[`tts-support-matrix-v1`](../architecture/tts-support-matrix-v1.md) confirms
then-admitted isolated Piper and Qwen graphs, licences and offline boundaries.
Use the [current matrix](../architecture/tts-support-matrix-v2.md) for the
subsequent bilingual support and release decisions.

M010.1 Milestone 1 adds two evaluation-only isolated projects without changing
the base Python or shipped application graphs:

- `chatterbox_multilingual_v3` locks `chatterbox-tts==0.1.7` and its complete
  transitive graph for the exact Chatterbox Multilingual V3 bounded screen.
- `moss_tts_nano_100m_onnx_cpu` locks MOSS-TTS-Nano source revision
  `cc7bdf19c7639c0870dab22045a33b442760f6be` and its complete transitive graph
  for the exact CPU ONNX bounded screen.

The existing isolated Piper 1.4.2 project supplies the separately frozen
English `en_US-joe-medium` baseline lock. Exact model, codec, tokenizer,
conditioning, and voice artifacts remain outside Git; their repository
revisions, byte sizes, hashes, licenses, offline rules, and native audio
conversion are frozen in
[`candidates-v7.json`](../../benchmarks/tts/candidates-v7.json). CosyVoice
receives no project or lock because the v7 intake found no exact non-personal
default-voice path to authorize. These locks are evaluation inputs only: they
are not imported by product code, installed by default checks, bundled,
redistributed, or evidence that a candidate passes.

M010.1 Milestone 1A adds no dependency, project, lock, model artifact, or
runtime graph. The superseding
[`candidates-v8.json`](../../benchmarks/tts/candidates-v8.json) reuses the
existing exact `qwen3_1_7b_customvoice_cuda` lock and local 1.7B CustomVoice
snapshot for two independent evaluation identities: Serena/Spanish and
Aiden/English. Shared weights and environment establish only artifact
identity; they do not share language/voice results. Alibaba Cloud remote TTS,
Ryan, Base voice cloning, and VoiceDesign add no graph and remain outside v8.

## M011 release dependency boundary

The completed
[`M011 ExecPlan`](../plans/completed/M011-package-validate-and-release-mvp.md)
does not approve copying an evaluation environment into an installer. M011
Milestone 2 closes both production graphs, and Milestone 3 packages the exact
Piper graph as the standalone core payload. Milestones 4A-4B implement the
native multi-artifact lifecycle and deterministic runtime-only builder for the
separate Chatterbox graph. The measured parts are published, but its ordinary
release manifest is compatibility-gated as a separate channel state. Its
baseline Windows x64 payload uses the two measured Piper voices and derives
the smallest locked production service/profile graph from actual adapter and
runtime needs. Chatterbox Spanish/English remains a separate optional GPU
download with its own minimal production lock, audit, inventory, manifest, and
release decision; Qwen remains a development environment outside the first
distributable product. Under ADR-0049 and release authority v2, renewed
Milestone 7 records Piper local/portfolio GO, compatible-host Chatterbox runtime
and optional-package GO, and gated ordinary Download GO.
Signed public publication remains pending external authorization. These
decisions do not change the already closed dependency graphs.

The measured Chatterbox developer state is approximately 5.03 GiB for its
isolated environment and 2.99 GiB for model artifacts. Its installed package
metadata hard-declares Gradio even though the VoxLeaf adapter imports only the
local Chatterbox inference path and starts no Gradio/Starlette server. The
exact optional lock now contains 79 packages and excludes Gradio, Starlette,
FastAPI, Uvicorn, pre-commit, Matplotlib, TensorBoard, pandas, pykakasi, and
pyloudnorm. A hash-locked smoke environment occupied about 4.83 GiB and
completed exact local English and Spanish generation. Milestone 4B replaces
those planning sizes with reproducible runtime-only and exact model
measurements. They remain package evidence; ordinary Download availability is a
separate manifest/channel result.

The 2026-07-31 pre-M011 planning audit found no known vulnerability at the
selected audit level in the locked production Node graph, base Python service,
or exact Piper environment. It found known advisories in Qwen's
`transformers` and in Chatterbox's `diffusers`, `gradio`, `starlette`, and
`transformers`. Gradio and Starlette are not used by the exact local adapter,
but that does not justify shipping dormant vulnerable web packages. CUDA Torch
and Torchaudio builds plus the local VoxLeaf package were not identified by the
advisory service; this is an audit limitation, not a clean result.

Milestone 2 adds repository-owned checks for the exact production Node, Rust,
base Python, Piper-core, and optional Chatterbox locks. The 2026-08-01 run
reported no known vulnerabilities in packages understood by the selected
tools. RustSec separately reports 17 informational notices: five unmaintained
Unicode crates remain in the Windows build graph and twelve GTK/proc-macro
notices are not Windows-target reachable. The exact Chatterbox source archives
and CUDA Torch/Torchaudio wheels remain four explicit advisory blind spots;
their revision/origin/SHA-256 evidence is frozen and they are not described as
clean. `diffusers` is updated to `0.38.0`, `transformers` to `5.5.0`, and the
dormant web/UI packages are absent.

Dependabot proposes Node, Rust, base/core uv and GitHub Actions updates. The
TypeScript 7 proposal is deferred while the parser lacks support. On Mondays
the Chatterbox dependency candidates workflow resolves the published v9 registry
pins against Windows x64/Python 3.12, with a seven-day eligibility delay. It
keeps URL wheels and sources exact, then verifies that uv can plan the locked
Windows installation in an empty target. Its seven-day artifact contains proposed
requirements, a hash-locked graph and the lock diff for a maintainer to assess
as a possible successor. Candidate discovery does not admit or publish a
release. A maintainer can dispatch the workflow or run
`python scripts/chatterbox-update-candidate.py <new-scratch-directory>`
on the configured Windows host. The deterministic
[`component-inventory-v1.json`](../../services/tts/release/component-inventory-v1.json)
contains 421 exact core/optional/not-shipped records and is regenerated from
the ecosystem locks plus reviewed licence metadata. Repository-owned JSON was
selected instead of adding several SBOM generators because one cross-ecosystem
record must retain release scope, Windows reachability, process/cleanup owner,
profile state, audit blind spots, and packaging state. The standalone Piper
runtime/archive, final installer, and optional-package hashes and sizes are now
recorded by their checked-in M011 evidence. The current audit still declares
four advisory-service blind spots for URL-pinned Chatterbox/PerTh and CUDA
Torch/Torchaudio rather than calling them clean. No known high or critical
reachable core or optional package vulnerability may be silently accepted. See
[`release-security-and-distribution.md`](release-security-and-distribution.md).

Core Python inventory retains an explicit source-distribution artifact as source
provenance. When only wheels are available, selection targets Windows x64 and
CPython 3.12, including compatible stable-ABI and universal tags, independently
of lockfile order or the generator's host. Distinct equally preferred artifacts
or no compatible registry artifact fail explicitly; local project provenance
remains separate. This bounded fixed-target selector uses the standard library
and adds no dependency. Installed runtime validation and generated package
checks remain separate from inventory artifact selection.

On 2026-10-06, the release audit policy was reconciled with RustSec's withdrawal
of `RUSTSEC-2024-0411` through `RUSTSEC-2024-0420` on 2026-08-14. The GTK3
bindings resumed maintenance; see the upstream
[GTK advisory](https://rustsec.org/advisories/RUSTSEC-2024-0415.html) and
[withdrawal records](https://github.com/RustSec/advisory-db/tree/ef6173cbc5c50ec8166f9a5b28f07834144373ee/crates).
The exact locked graph now reports seven informational notices: the same five
Windows-build-reachable Unicode notices and two non-Windows notices for
`proc-macro-error` and `glib`. The policy removes only those ten withdrawn
entries. It still rejects new or changed notices, reachability changes and any
known Rust vulnerability. That policy-only correction left dependencies,
lockfiles and the four Python advisory blind spots unchanged; the earlier
17-notice checkpoint remains historical.
The same local audit then passed Node, Rust, base Python and Piper core, but
failed the optional Chatterbox graph: `transformers==5.5.0` reports
`PYSEC-2026-3929` and `PYSEC-2026-4174`; `urllib3==2.7.0` reports
`PYSEC-2026-4175`, `PYSEC-2026-4176` and `PYSEC-2026-4177`. These findings were
previously hidden by the earlier Rust policy mismatch. That historical checkpoint
did not advance the passing audit date. The subsequent bounded v3 update below
resolves those findings without advisory suppression.

On 2026-11-12, the VoxLeaf release dependency/audit-policy maintainer reviewed
[RUSTSEC-2026-0486](https://rustsec.org/advisories/RUSTSEC-2026-0486.html), an
informational unsoundness notice for locked `rustix 1.1.4`. The package is absent
from the locked `x86_64-pc-windows-msvc` normal/build dependency graph. The policy
records that exact tuple as non-Windows-reachable; this is not a safety claim
for Unix or development/test graphs. The complete production audit passes with
eight informational notices, five Windows-reachable, and the same four Python
advisory blind spots. New notices or changed reachability still fail the gate.
Dependencies and locks are unchanged. The policy's `auditDate: 2026-10-27`
remains the existing packaged component-inventory checkpoint, not the date of
this scan. See the dated [CI follow-up](../plans/evidence/five-pass-audit/ci-follow-up.md)
for current evidence and the separate native-harness correction.

On 2026-11-17 the native `zip` pin moved from 9.0.4 to 9.5.1. The update
addresses the RustSec finding and includes later fixes to `ZipArchive::new`,
which VoxLeaf uses to read the verified Chatterbox archive by index.
[RustSec advisory](https://rustsec.org/advisories/RUSTSEC-2026-0548.html) ·
[Upstream reader advisory](https://github.com/zip-rs/zip2/security/advisories/GHSA-wjr6-mhvj-cjvm)

The regenerated Windows inventory contains 421 components. The release audit
records nine Rust informational notices, five reachable on the Windows build.
The additional notice identifies locked `chrono` 0.4.45 as unmaintained. Cargo
places it outside the Windows target's active runtime and build dependencies.
[Chrono advisory](https://rustsec.org/advisories/RUSTSEC-2026-0543.html) ·
[CI correction review](../plans/evidence/codex-model-rollout/ci-audit-review.md)

The inventory generator also checks the locked Windows x64 normal and build
dependency graph with the ordinary release features enabled. It retains
licences and provenance for Cargo entries outside that graph and marks their
reachability explicitly. The graph describes build inputs. Installer identity
and contents have separate package evidence.

The [security refresh plan](../plans/completed/chatterbox-security-dependency-refresh.md)
adds a separate `chatterbox-v3` graph with Transformers `5.17.0`, Tokenizers
`0.23.1` and urllib3 `2.8.0`; the other 76 packages retain their exact pins.
The complete candidate audit reports zero known findings and the same four
blind spots. Version `5.10.4` was rejected despite its empty advisory result:
its custom-generation implementation still downloaded executable code before
checking trust. The chosen upstream version includes that ordering repair;
the real-library security probe tests it and tokenizer template containment.
That accepted checkpoint selected v3 for native admission and audit/inventory. The complete
production audit passed on 2026-10-06 before updating its recorded date; four
URL-package blind spots remain explicit. Published v2 assets remain unchanged
and installed v2 roots are cleanup-only. Installed v3 acceptance is tracked in
the plan and [ADR-0052](../architecture/decisions/ADR-0052-admit-security-refreshed-chatterbox-v3.md).

Historical v3 maintainer commands remain explicit:
`pnpm.cmd package:chatterbox-optional:v3:write-source`,
`pnpm.cmd package:chatterbox-optional:v3:check-source` and
`pnpm.cmd package:chatterbox-optional:v3`. Unversioned aliases retain the CLI's
v2 default. For historical v3 builds, use a
short Windows checkout path: nested
dependency paths can still exceed conventional Windows path limits. The host
validation uses an isolated short mirror of the exact reviewed source inputs.
V3 output/environment lives in the builder's separate `dist/v3` directory.

The completed [certifi/Pillow refresh](../plans/completed/chatterbox-certifi-pillow-security-refresh.md)
uses the separately published v5 runtime with certifi `2026.10.19` and Pillow
`13.0.0`. All other 77 package versions, model bytes and frozen v3 runtime
modules remain unchanged. The live 2026-10-20 audit rejects the old v3
graph; historical passing dates above do not describe its current audit state.
At that checkpoint, desktop, audit, inventory and monitoring selected v5. Installed
acceptance, independent review and fresh PR CI pass for integration commit
`194846a`. The complete `pnpm.cmd audit:release` passed again on 2026-10-21;
the production graph and inventory also pass in GitHub Actions.
Its focused audit is `pnpm.cmd audit:chatterbox:v5`; no exception is added.

The [completed v6 filelock/setuptools refresh](../plans/completed/chatterbox-filelock-setuptools-security-refresh.md)
changes only filelock to 4.2.1 and setuptools to 84.1.0 in its own 79-package
hashed lock, retaining frozen service and model identities. Its exact local
admission and installed-runtime evidence include reviewed reuse. Two live
delivery attempts timed out. The published v5 bytes remain immutable and the
v6 audit applies to the separate successor graph.

### Historical Chatterbox v7 maintainer workflow

On 2026-10-27, CI and the local v6 audit reported
[GHSA-j586-36cw-2gc2](https://github.com/advisories/GHSA-j586-36cw-2gc2)
for msgpack 1.2.1. The [v7 preparation](../plans/completed/chatterbox-msgpack-security-refresh.md)
adds a separate 79-package hashed graph with only msgpack changed to 1.2.3;
the other 78 pins, frozen service, Python/Torch/CUDA and six models are retained.
For authorized v7 preparation, generate the lock and recipe with
`pnpm.cmd package:chatterbox-optional:v7:lock` and
`pnpm.cmd package:chatterbox-optional:v7:write-source`. Verify the recipe with
`pnpm.cmd package:chatterbox-optional:v7:check-source`. Build and verify with
`pnpm.cmd package:chatterbox-optional:v7` and
`pnpm.cmd package:chatterbox-optional:v7:check-local`. Both accept
`--output-root <absolute-directory>` for short temporary Windows paths; each
version has its own `vN` child below that root. Use the same root for build and
verification. The default output paths are unchanged. A temporary drive alias
can refer to an isolated build workspace when long paths are disabled; remove
the alias after the command finishes. With an alias such as V:, pass the
uniform extended form `--output-root //?/V:/build` to avoid mixed canonical
Windows prefixes and shell backslash escaping. Never target an installed user
runtime. If a Windows command runner escapes the extended path prefix, invoke
the same configured `uv run --directory services/tts --locked python -m
voxleaf_tts.release_chatterbox` entry point with `build` or `check-local`,
`--package-version 7` and the same `--output-root`. Keep all integrity and
containment checks enabled.
V5, v6 and v7 reject `--no-sync` through both CLI and Python API. Use a fresh isolated
output root so its dependency environment is always installed from the hashed
version-specific lock. The v7 builder also rejects historical reconciliation.

Run `pnpm.cmd audit:chatterbox:v7` for the focused audit, which retains the
four URL/CUDA blind spots without advisory exceptions. The v7 integration
record distinguishes the 2026-10-27 local production audit from hosted CI.
For authorized acquisition authority generation, use
`pnpm.cmd package:chatterbox-optional:v7:write-acquisition --publication <actual-public-readback>`
and then `pnpm.cmd package:chatterbox-optional:v7:check-acquisition`. The writer
requires exact non-draft prerelease and asset metadata. See the
[setup procedure](setup.md#check-the-m011-optional-chatterbox-package-source-authority)
for write and recovery semantics. These steps preserve historical authority.

The current licence capture uses the v9 interpreter as described below.

### Local Chatterbox v9 preparation

V7 still ships filelock 4.2.1. The separate v9 requirements replace it with
4.3.0 and retain the other 78 pins and their hashes. V8 is reserved for the
[local provider-loss candidate](../architecture/decisions/ADR-0078-version-chatterbox-provider-loss.md).
Reproduce the lock with `pnpm.cmd package:chatterbox-optional:v9:lock`
using uv 0.11.29. Its Windows Python 3.12 cutoff is 2026-12-04 00:00 UTC.
Run `pnpm.cmd audit:chatterbox:v9` for the focused graph. The four direct
URL packages still need manual provenance checks. The production audit,
inventory and weekly Windows resolver all select the v9 lock.

Use `pnpm.cmd package:chatterbox-optional:v9:write-source` to generate the
recipe and `pnpm.cmd package:chatterbox-optional:v9:check-source` to verify
it. V9 uses its own hashed lock and the v7 service entry point. Its PerTh
source reference must match the revision in the locked archive URL. V7
and v8 retain their historical source references. The v9
[source resolver](tts-service-organization.md#pending-runtime-maintenance)
also requires the CCF-C05 commit in full Git history to read the corrected
generated schema. With a short private absolute path for local builds,
run the following commands from PowerShell. Set `$root` to a fresh output
directory outside any installed runtime.

```powershell
pnpm.cmd package:chatterbox-optional:v9 --output-root $root
pnpm.cmd package:chatterbox-optional:v9:check-local --output-root $root
```

The local build writes the tree, archive, parts and receipt to `$root/v9`.
It requires hash-checked synchronization. The distribution recipe names
the repository and tag. The local receipt attests only to the measured build.
V9 rejects historical reconciliation. Acquisition requires separate public
release evidence.
Before any authorized prerelease, verify the
[bundled assets and notices](../architecture/decisions/ADR-0079-chatterbox-v9-distribution.md#bundled-dependency-assets).
The six Chatterbox model files stay separate. Follow the
[packaged validation steps](testing.md#local-chatterbox-v9-validation)
and recheck the package after the probes.

For an authorized refresh, verify the public release ID, preparation commit,
three asset IDs, names, URLs, sizes and SHA-256 digests. Generate the three
tracked records from the GitHub release API response in private scratch.

```powershell
pnpm.cmd package:chatterbox-optional:v9:write-acquisition --publication $publicReadback
pnpm.cmd package:chatterbox-optional:v9:check-acquisition
uv run --project services/tts --locked python scripts/release_inventory.py --capture-python-licenses --python $corePython --python $v9Python
pnpm.cmd inventory:release
pnpm.cmd inventory:release:check
pnpm.cmd audit:release
```

Use absolute paths for the readback and the two exact release interpreters.
Keep the previous publications intact. A local receipt, a draft or a
successful candidate scan cannot establish production admission.

### Shared Chatterbox runtime probes

Select the matching package's `runtime/python.exe` on PATH, clear
`PYTHONPATH`, set `HF_HUB_OFFLINE=1` and `TRANSFORMERS_OFFLINE=1`, and
disable bytecode writes with `PYTHONDONTWRITEBYTECODE=1`.
Set `NUMBA_CACHE_DIR` to an isolated cache outside the runtime, matching the
native supervisor. Python's bytecode flag does not disable Numba's own cache.

For [current v9 validation](testing.md#local-chatterbox-v9-validation),
use the v9 interpreter and set `$models` to the isolated copy of the six
verified model files.

```powershell
pnpm.cmd test:chatterbox:runtime-security
pnpm.cmd test:chatterbox:runtime-smoke --package-version 9 --models $models --language es
pnpm.cmd test:chatterbox:runtime-smoke --package-version 9 --models $models --language en
```

The smoke command checks filelock 4.3.0 for v9. Use `--package-version 7`
only with the [historical v7 interpreter](testing.md#historical-chatterbox-v7-validation)
and its filelock 4.2.1.

The security probe checks the
removed compromised root, cyclic PDF page trees and legitimate PNG/PDF inputs.
The smoke probe exercises synthetic ES/EN narration, finite bounded PCM and
cancellation without writing audio. These candidate probes do not replace
publication readback or the installed desktop acceptance gates. The smoke
CLI defaults to v5, so select the package version explicitly for each run.

Run `scripts/test-chatterbox-dependency-security.py` with the newly assembled
package's `runtime/python.exe`, without `PYTHONPATH`, and with
`HF_HUB_OFFLINE=1`, `TRANSFORMERS_OFFLINE=1` and
`PYTHONDONTWRITEBYTECODE=1`. The pnpm security-probe alias uses `python` on
PATH, so it requires that same interpreter to be selected explicitly. It adds
no pytest dependency to the runtime. The probe uses synthetic inputs, refuses
socket connections and verifies the three exact successor versions. See
[v7 validation](testing.md#historical-chatterbox-v7-validation) for both the
v7-specific security probe and the existing v6-named probe retained for v7.

### Historical Chatterbox package maintenance

The v6 preparation commands are `pnpm.cmd package:chatterbox-optional:v6:lock`,
`pnpm.cmd package:chatterbox-optional:v6:write-source`,
`pnpm.cmd package:chatterbox-optional:v6` and
`pnpm.cmd package:chatterbox-optional:v6:check-local`. The historical builder and
local checker accept the same `--output-root` isolation rules as v7.
V6 acquisition authority generation uses
`pnpm.cmd package:chatterbox-optional:v6:write-acquisition --publication <receipt>`
from the actual GitHub REST publication readback. It validates the fixed release
ID, preparation commit, tag, non-draft prerelease status and all three uploaded
assets before producing `publication-v6.json`, `optional-package-manifest-v6.json`
and `runtime-package-evidence-v6.json`. Run
`pnpm.cmd package:chatterbox-optional:v6:check-acquisition` to verify them.
Drafts, mismatched or incomplete assets cannot generate desktop admission.
The explicit v5 commands retain their historical authority and outputs.

The historical `pnpm.cmd package:chatterbox-optional:v3:check-acquisition` validates the generated
v3 acquisition manifest and runtime evidence v4. The explicit maintainer command
`pnpm.cmd package:chatterbox-optional:v3:write-acquisition --publication <receipt>`
requires the actual GitHub publication readback with exact commit, tag, three
names, sizes, digests and URLs. It cannot replace already published assets or
establish admission for a successor. The separate local v4 builder keeps the v3 lock
and remains unpublished/unadmitted; see the
[historical tooling guide](tts-service-organization.md#historical-v2v3-checks-and-local-v4-campaign-tooling).

## Shipped application dependencies

These are the only direct libraries that can participate in the current application's runtime output.

| Dependency         | Version           | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Alternatives and justification                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------ | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@tauri-apps/api`  | `2.12.4`          | Supplies the typed frontend `invoke` boundary used by M007's narrow model-free protocol probe and production-shaped process client. It exposes no shell/process plugin and adds no network listener or capability.                                                                                                                                                                                                                                                                                                                        | Enabling the global Tauri object or calling undocumented internals would create a broader, less typed frontend surface. ADR-0016 accepts the optimized binary response path.                                                                                                                                                                                                                                                                                                       |
| `@voxleaf/epub`    | workspace `0.0.0` | Gives the desktop the public in-memory opener, immutable publication/semantic/navigation/raster types, package-owned locator and semantic-target resolution, lazy bounded resource reads, and fixed EPUB failure contract used by the publication session, reader, and persistence coordinators. It adds no external package or capability beyond the EPUB package's already inventoried dependencies.                                                                                                                                    | Relative source imports would bypass package exports and composite build boundaries; duplicating ingestion, semantic, navigation, resource, locator, or lifecycle contracts in the desktop would create a second authority.                                                                                                                                                                                                                                                        |
| `@voxleaf/shared`  | workspace `0.0.0` | Gives the desktop direct access to canonical locator/index/state types, domain constructors, the strict persisted-reading-state decoder, and fixed operational errors used by the publication, reader-range, save, restore, and repository boundaries.                                                                                                                                                                                                                                                                                    | Reconstructing serialized/domain contracts locally would violate ADR-0006. Relying on the transitive EPUB edge would make the desktop's direct contract use undeclared.                                                                                                                                                                                                                                                                                                            |
| `react`            | `19.3.1`          | Defines the desktop shell's component and accessibility structure.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Preact, Vue, Svelte, or a fully native UI were credible. React was selected with TypeScript because it matches the intended webview architecture and maintainer experience; changing UI framework would not remove the need for a native shell.                                                                                                                                                                                                                                    |
| `react-dom`        | `19.3.1`          | Mounts React into the Tauri webview DOM.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | A different renderer or framework would require replacing React as well. `react-dom` is the standard browser renderer for the selected React UI and adds no network service.                                                                                                                                                                                                                                                                                                       |
| `@zip.js/zip.js`   | `2.23.0`          | Supplies narrowly wrapped, in-memory ZIP metadata iteration, deterministic test-fixture writing, and bounded entry decompression for implemented EPUB ingestion. VoxLeaf selects the pure-JavaScript core subpath, disables workers and native compression streams, enables strict ambiguity, overlap, and signature checks, and never instantiates its HTTP, Blob, or filesystem-oriented APIs.                                                                                                                                          | JSZip and fflate were credible low-level alternatives, but adopting either would require more repository-owned ZIP metadata, overlap, integrity, streaming, and cancellation machinery. A renderer-oriented EPUB framework is prohibited by ADR-0007. The initial selection, version `2.8.30`, was the first release with the required strict canonical archive selection and had crossed the workspace's seven-day release-age gate; `2.8.31` through `2.8.33` had not.                                    |
| `saxes`            | `6.0.0`           | Supplies strict, namespace-aware, non-validating streaming XML events without creating a DOM. The wrapper registers no resolver, accepts only the inert HTML doctype in XHTML content/navigation, rejects every other doctype and all DTD/entity processing, accepts only XML 1.0, and maps parser failures to fixed content-free codes.                                                                                                                                                                                                  | Browser `DOMParser` is not an ingestion security boundary. Object-building parsers such as fast-xml-parser would add an eager intermediate representation, while the older `sax` package offers a less precise namespace/type surface. `saxes` keeps XML policy in a narrow event adapter.                                                                                                                                                                                         |
| `tauri` Rust crate | `2.11.5`          | Creates the native Windows application, embeds the local webview, owns M007's persistent child supervisor, and exposes only fixed lifecycle/synthesis/cancellation commands plus optimized binary responses. The shell registers no plugin and grants no capability.                                                                                                                                                                                                                                                                      | Electron was rejected for its expected runtime footprint; browser-only deployment cannot satisfy local process requirements; a renderer-accessible shell plugin would be broader than the application-owned commands selected by ADR-0016.                                                                                                                                                                                                                                         |
| `serde`            | `1.0.230`         | Derives the closed native cancellation input shape at the Tauri trust boundary. All other protocol payloads remain canonical JSON values validated before use.                                                                                                                                                                                                                                                                                                                                                                            | Hand-parsing command arguments would weaken unknown-field rejection. A broader generated Rust protocol model is not justified while canonical shared schemas and explicit semantic checks already own the wire authority.                                                                                                                                                                                                                                                          |
| `serde_json`       | `1.0.157`         | Parses and writes bounded protocol control values, rejects duplicate/non-finite control input through the repository strict visitor, and validates shared fixtures in native tests.                                                                                                                                                                                                                                                                                                                                                       | A second JSON implementation or handwritten string parser would add more trust-boundary risk. This crate was already resolved transitively and used in tests; direct runtime ownership makes the supervisor's actual use explicit.                                                                                                                                                                                                                                                 |
| `sha2`             | `0.11.1`          | Computes SHA-256 for every file in the fixed Piper core manifest before the native supervisor accepts the packaged interpreter, service, or voice. It receives only installer-owned fixed paths and exposes no renderer command.                                                                                                                                                                                                                                                                                                          | Trusting filenames, sizes, HTTPS, or installer placement alone would not detect substituted runtime bytes. The direct verifier uses 0.11.1 alongside the 0.10.9 version retained by Tauri/WebView2. A shared native encoder preserves the existing 64-character lowercase SHA-256 representation for core and optional-package verification; known-value and same-size substitution tests protect that boundary.                                                                                                                                                                                                  |
| `reqwest`          | `0.13.5`          | Provides M011's native-only optional-Chatterbox HTTPS client after explicit user confirmation and a second native host gate. It accepts only exact manifest URLs, HTTPS, no proxy/credentials, and at most two redirects into the frozen GitHub Release or official Hugging Face content-addressed host sets. Every response needs exact content length, streamed byte ceiling, and SHA-256 verification in application-owned staging. The renderer supplies no request data. The current v9 acquisition can proceed only after both gates pass. | A renderer HTTP/plugin path would widen WebView authority; browser download would expose artifacts to uncontrolled handling; shelling out would add command/path injection and system-tool dependence. Disabling all redirects would make the official Hugging Face file service unusable; an open redirect client would permit source substitution. The bounded native policy is the narrow accepted middle.                                                                      |
| `zip`              | `9.5.1`           | Reads only the already size-and-digest-verified optional archive in native code. The wrapper requires the exact root, rejects absolute/traversal/link entries, bounds extraction, verifies the exact runtime file set, and promotes atomically only after verification.                                                                                                                                                                                                                                                                   | Invoking an installed archive tool would introduce a shell/tool dependency. A general archive abstraction or handwritten ZIP parser would create a broader or less-reviewed parser surface. The core Piper package does not use this optional-path dependency at runtime. The native manifest enables only `deflate`. Cargo records the compression and path dependencies in the lockfile. Extraction compatibility covers stored/deflated entries, exact total-byte limits, unsafe paths, symbolic links, corrupt/truncated archives, and cancellation.                                                                                                                                                                                                          |
| `windows-sys`      | `0.61.2`          | Uses only Foundation, Security, JobObjects, and Threading bindings to place the supervised child and descendants in a kill-on-close Windows Job Object. It is target-specific and exposes no renderer API.                                                                                                                                                                                                                                                                                                                                | Killing only the immediate child can leave model descendants alive. A general process-management crate or Tauri shell plugin would add a broader surface than the four reviewed Win32 feature groups. Non-Windows builds use the standard child-kill fallback until platform-specific containment is implemented and validated.                                                                                                                                                    |
| `windows`          | `0.62.2`          | Supplies target-specific typed bindings for M010's direct Windows OS, storage, DXGI, D3D12, DirectML, and loader APIs. The native probe loads only the system CUDA driver library from `System32`, requests fixed symbols, uses adapter LUIDs transiently for joins, and serializes only the bounded identity-free compatibility report. It adds no Tauri plugin, renderer permission, shell, network request, model load, or persistence. Licensed MIT OR Apache-2.0.                                                                    | Handwritten COM/vtable and FFI declarations would duplicate ABI-sensitive generated bindings. PowerShell, WMI, `wmic`, `nvidia-smi`, registry enumeration, a Tauri OS/shell plugin, and broad hardware-inventory crates expose larger identity/raw-output surfaces. M010 initially adopted the transitively present 0.61.3 bindings. The direct dependency now uses 0.62.2 alongside the 0.61.3 bindings retained by Tauri and WebView2; their Rust types stay within their respective consumers. Rollback removes the detector module and this direct edge. |
| `jsonschema`       | `4.26.0`          | Validates model-free Python service control messages against the canonical Draft 2020-12 protocol schemas embedded by the deterministic shared generator. It performs no network retrieval.                                                                                                                                                                                                                                                                                                                                               | A handwritten second structural validator would create divergent protocol authority. The package was already locked for conformance tests; Milestone 2 promotes the same version to the base service runtime graph.                                                                                                                                                                                                                                                                |
| `referencing`      | `0.37.0`          | Builds the closed offline schema registry consumed by `jsonschema`, including every shared protocol reference.                                                                                                                                                                                                                                                                                                                                                                                                                            | URI fetching is prohibited and copying referenced shapes into one Python-owned schema would duplicate the shared authority. This package was already transitively locked and is now an explicit runtime dependency because production protocol validation imports it directly.                                                                                                                                                                                                     |

The production Python foundation now has exactly the two schema-validation
runtime dependencies above. Its generated registry is committed, drift
checked, included in the wheel, and performs no schema or network lookup at
runtime. `apps/desktop` depends directly on the two local workspace packages
for publication lifecycle and shared contracts plus the official Tauri
frontend API for the narrow model-free probe. `@voxleaf/epub` depends on the
local `@voxleaf/shared` contract boundary plus the two low-level ingestion
libraries above. `@voxleaf/shared` has no third-party production dependency:
its TypeScript schema validators are committed self-contained generated code.
The Rust native shell directly owns `serde`, `serde_json`, `sha2`, the Windows-only
`windows-sys` features above for the model-free supervisor, and the
Windows-only `windows` features for the privacy-safe host detector.
No EPUB renderer, TTS engine, model runtime, audio library, or persistence
library participates in the application runtime.

### Milestone 6 benchmark-only candidate environments

The [candidate manifest](../../benchmarks/tts/candidates-v1.json) admitted two
evaluation profiles. ADR-0013 now rejects both exact profiles:

| Candidate project                                    | Direct benchmark dependencies                                      | Role and isolation                                                                                                                                                                             |
| ---------------------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `services/tts/benchmarks/candidates/qwen3_0_6b_cuda` | `qwen-tts==0.1.1`, `torch==2.9.1+cu128`, `torchaudio==2.9.1+cu128` | Rejected exact balanced profile. It failed startup, throughput, zero-failure, cancellation, and complete-quality gates. Its PyTorch wheels come only from the explicit official `cu128` index. |
| `services/tts/benchmarks/candidates/supertonic3_cpu` | `supertonic==1.3.1`                                                | Rejected exact compatibility profile. It failed first-audio, zero-failure, cancellation, and complete-quality gates. Server and playback extras remain excluded.                               |

Each candidate owns a separate uv lock and environment. Candidate setup is
never part of `pnpm.cmd install`, `pnpm.cmd check`, `pnpm check:portable`,
default `uv sync --project services/tts --locked`, or CI. Model and voice
acquisition is an explicit reproduction command and targets only the ignored
`benchmarks/results/raw/` tree. Official runs must use verified local artifacts
with network access disabled.

The candidate locks are evaluation inputs, not production approvals. Delete a
rejected candidate's directory under `services/tts/benchmarks/candidates/` to
remove its packages and environment; remove its uv environment/cache with
ordinary uv cache management outside the repository. Retain only its
content-free manifest/report rationale. Neither rejected lock may enter the
production graph. A future candidate must pass a newly frozen complete
evaluation, including the license, security, offline, native-binary,
install-hook, artifact-size, and packaging audit, before any later milestone
may propose a product dependency.
Both projects set uv's `exclude-newer` cutoff to `2026-07-18T00:00:00Z`, seven
days before the intake review, so regenerating either lock cannot silently
admit a just-published dependency.

The completed
[Milestone 6.1 blocker-resolution plan](../plans/completed/M006-001-local-tts-profile-blocker-resolution.md)
freezes Qwen3-TTS 12Hz 1.7B CustomVoice as the exact development candidate.
Its isolated project pins `qwen-tts==0.1.1`,
`torch==2.9.1`, and `torchaudio==2.9.1`; the PyTorch packages resolve from the
CUDA 12.8 index and the exact transitive graph is retained in that project's
`uv.lock`. The model revision and major artifact hashes are frozen separately
in `benchmarks/tts/candidates-v2.json`. The bounded intake screen selected
Serena, and `benchmarks/tts/profile-v3.json` now freezes that complete
development-evaluation identity. The development prototype subsequently
passed using only that isolated lock and existing standard-library benchmark
code; it added no production dependency or lock edge. The official `v3`
performance matrix then failed the frozen startup, throughput, and
mid-generation cancellation gates. ADR-0015 supersedes ADR-0014's scheduling
and buffering details and permits the exact profile only as one GPU worker for
a future bounded adaptive development demo; it does not add the candidate to
the production graph or approve distribution. The content-free
`benchmarks/tts/selection-v3.md` record preserves both conclusions and adds no
dependency or lock edge.

The completed
[Milestone 6.2 batch-feasibility plan](../plans/completed/M006-002-qwen-short-segment-batch-feasibility.md)
has frozen its v4 authority, implemented the candidate-neutral batch mechanics,
Qwen list-call adapter, and reviewed commands, and completed the full-GPU plus
targeted speech-tokenizer CPU hardware arms without adding a dependency or
changing a lock. Both arms stopped on the frozen shared-memory boundary before
media. The evaluation uses the existing isolated candidate graph. That
graph already resolves
`accelerate==1.12.0` transitively, but VoxLeaf source must not import or rely on
that transitive package without a separately reviewed direct declaration.
The conditional targeted speech-tokenizer/audio-decoder CPU placement remains
an evaluation-only surface. Its failed result is not a production dependency,
approved fallback, packaging choice, or claim that generic CPU offload
improves performance.

The frozen `v5` authority in the same ExecPlan specified a second complete
Qwen process loaded CPU-only beside the existing GPU-primary process. It reuses
the unchanged isolated candidate graph. Milestone 7 of that completed plan adds only benchmark-local
adapter, controller, worker-process, playback, and command code, so it adds no
dependency or lock edge. Its CPU adapter hides CUDA before importing Torch,
requires CPU float32 placement, and fixes the reviewed thread policy; its GPU
adapter retains the frozen CUDA placement. These are evaluation-only
mechanics. They do not approve a production dependency, two-model packaging,
or establish that the second installed instance fits safely in RAM or
improves aggregate throughput. The completed hardware evidence now answers
those questions: CPU-only generation is too slow for the selected role, the
official concurrent arm reached a resource stop, and a low-load diagnostic
provided only about 2.6% aggregate improvement while substantially slowing the
GPU worker. `selection-v5` therefore rejects the dual-worker product topology.
ADR-0015 and M008 add no dependency. Milestone 5 connects the unchanged
isolated candidate to the existing Web Audio platform API and M007 client only
for the exact one-GPU development demo; it adds no package, plugin, model
artifact, install script, or production runtime dependency. Milestone 6 retains
the same graph while closing defaults and validation; it does not move the
candidate into the base Python lock or approve redistribution.

M007 Milestone 1 introduced `@tauri-apps/api`, now pinned to `2.12.4`, for the typed
frontend invoke and optimized binary-response boundary. The Rust prototype
uses only the existing standard library and `tauri` crate; it adds no Tauri
plugin, capability, listener, Python dependency, model runtime, or audio
library. ADR-0016 is accepted after packaged WebView evidence passed. The
frozen Qwen candidate remains in its isolated development environment; M007
does not approve moving it into the base service graph, bundling it, or
redistributing it.

M007 Milestone 2 promotes the already locked `jsonschema` and `referencing`
packages into the base Python runtime solely for offline canonical control
validation. It adds no model, Torch, CUDA, server, audio-device, or network
dependency. The model-free service communicates only over supplied binary
standard streams and emits deterministic synthetic PCM in tests.

M007 Milestone 4 adds no manifest or lockfile edge. The exact adapter remains
service-owned code, while `qwen-tts`, PyTorch, Torchaudio, NumPy, CUDA, and
their native graph remain exclusively in the unchanged isolated
`qwen3_1_7b_customvoice_cuda` environment. The native exact-development child
adds only the separately locked base service's schema-validation packages to
its private import path; before load, the adapter verifies that Qwen, Torch,
and Torchaudio resolve from the candidate environment. This arrangement is a
development-only bridge, not production dependency promotion, bundling, or
redistribution approval.

M007 Milestone 6 reviewed the complete manifest and lockfile delta from the
pre-M007 baseline. The only direct dependency decisions are the documented
`@tauri-apps/api`, `serde`, `serde_json`, Windows Job Object `windows-sys`,
`jsonschema`, and `referencing` edges above. Milestones 4-5 add no dependency
or lockfile change, and the exact candidate lock remains byte-identical.
There is still no shell plugin, listener/server library, audio-device/player
library, bundled model runtime, installer dependency, or production Qwen
dependency.

Base voice cloning remains outside the MVP. Whisper is excluded from the
production graph and from `v3`; VAD/energy analysis is also excluded from
`v3` so neither auxiliary runtime can affect timed synthesis or selection.
The completed audit records Apache-2.0 candidate/model licensing and an exact
9,747,862,094-byte isolated candidate footprint. Native-runtime integration,
offline enforcement in the shipped application, packaging, removal, and a
passing or explicitly revised production authority remain unresolved before
any production profile can be selected.

The disposable quality workflow adds no manifest or lockfile edge. It uses the
Python standard library for WAV/container, randomization, JSON, HTML, and
cleanup work, and uses the NumPy runtime already locked transitively inside
each isolated candidate environment solely to apply one identical bounded
float-to-PCM16 conversion. NumPy is not imported by the production service or
default model-free tests, and the temporary PCM format is benchmark evidence,
not a selected product audio dependency or contract.

### Milestone 5 dependency gate

The implemented [Milestone 5 narration-preparation boundary](../plans/completed/M005-narration-text-preparation.md) and [ADR-0012](../architecture/decisions/ADR-0012-bounded-narration-preparation.md) add no dependency, manifest entry, lockfile edge, install script, or runtime capability. Repository-owned TypeScript modules perform exhaustive semantic projection, Unicode-code-point source mapping, deterministic neutral/Spanish normalization, boundary scanning, bounded packing, canonical locator-range construction, public batch coordination, and numeric-only resource observation over the existing safe semantic model, locator index, and shared decoders. The test-only corpus, EPUB fixture, integration matrix, and resource-bound suite also use existing repository tooling. Any proposed production dependency requires an amended or superseding ADR documenting a concrete unmet requirement, deterministic Node/WebView behavior, source-range support, Spanish evidence, exact version/release pinning, license, package size, transitive graph, install scripts, runtime capabilities, maintenance, alternatives, manifest/lock changes, and this inventory update. `Intl.Segmenter` is not a production segmentation authority and may appear only in a non-authoritative test-only investigation. No segmentation library, language detector, model tokenizer, pronunciation package, or model-specific preprocessor is selected or approved.

### Browser platform APIs

Milestone 4 uses the WebView's built-in HTML file input, `FileReader`, `AbortController`, `ArrayBuffer`, and `Uint8Array` APIs for ADR-0009's local-file ingress; `Blob`, object URLs, `HTMLImageElement.decode()`, and `IntersectionObserver` for ADR-0010's bounded lazy raster lifecycle; DOM `Range`, caret geometry, `ResizeObserver`, and animation frames for semantic mapping, visual-position tracking, and reflow settlement; and `window.localStorage`, `visibilitychange`, and `pagehide` behind ADR-0011's asynchronous bounded repository/save boundary. These are platform APIs, not package dependencies. The raster boundary adds only `img-src 'self' blob:` to CSP; the complete reader adds no JavaScript or Rust runtime dependency, Tauri plugin/command/capability, host-path contract, network origin, or lockfile change. Official Tauri dialog/filesystem/store plugins, repository-owned Rust file/image/storage commands, third-party raster decoders, and renderer-oriented EPUB frameworks remain rejected alternatives unless a future demonstrated requirement cannot be satisfied by the current WebView boundary.

### EPUB archive/XML selection evidence

Milestone 3 Task 1.2 selected the ZIP and XML primitives with package-internal executable probes; Tasks 2.2 through 2.4 built the production archive and XML security adapters over them. Those bootstrap-only probes have been retired. The retained `archive-inventory.test.ts`, `archive-reader.test.ts`, `xml-event-reader.test.ts`, and complete public ingestion matrix now cover the following behavior with synthetic in-memory input, including namespace-aware XML with a built-in entity split across the 64-KiB input boundary:

| Concern            | Evidence and accepted boundary                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ESM and TypeScript | Both package imports compile under the repository's strict ESM composite project and execute under Vitest. The public `@voxleaf/epub` runtime surface exposes only `openEpubPublication`; archive/XML adapters and dependency objects remain internal.                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ZIP integrity      | `strictness: "strict"` rejects appended data and ambiguous/local-header interpretations, `checkSignature` rejects modified entry bytes, and `checkOverlappingEntry` rejects central-directory entries redirected onto an earlier local entry regardless of read order. Encrypted input is rejected by the wrapper. The [upstream `2.8.26...2.8.30` changes](https://github.com/gildas-lormeau/zip.js/compare/v2.8.26...v2.8.30) are security-relevant: `2.8.28` corrected overlap-order handling and `2.8.30` added bounded canonical archive selection.                                                                                                                           |
| ZIP cancellation   | `AbortSignal` is checked by the wrapper and passed into zip.js entry reads; an already-aborted operation returns only the fixed `cancelled` code.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ZIP capabilities   | The wrapper imports `@zip.js/zip.js/lib/zip-core-native.js`, where `native` means the package's pure-JavaScript codec variant. It uses only `Uint8ArrayReader`, `Uint8ArrayWriter`, and `ZipReader`; sets `useWebWorkers`, `useCompressionStream`, and `transferStreams` to `false`; and performs no disk extraction. Runtime spies prove compressed extraction does not construct a worker or call `fetch`.                                                                                                                                                                                                                                                                       |
| XML security       | `saxes` parses fixed byte chunks with `xmlns: true`, forced XML 1.0, no DOM, and no resolver callback. The production adapter strictly decodes matching UTF-8/UTF-16 signatures and declarations, emits only immutable namespace-URI/local-name events, counts and discards only the inert `html` doctype in content documents, and rejects package/container doctypes, non-HTML names, public/system identifiers, internal subsets, custom entities, XInclude, unsupported or mismatched encodings, and external-resource processing instructions with only `malformed-xml`; network, worker, and DOM spies remain untouched. Built-in XML character references remain supported. |
| XML cancellation   | The synchronous parser receives policy-bounded bytes in fixed chunks, checks the shared `AbortSignal` and injected monotonic deadline before and after decode writes and at event/text-counting boundaries, and enforces document-size, depth, per-element attribute, per-document node, and ingestion-lifetime UTF-8-equivalent text limits.                                                                                                                                                                                                                                                                                                                                      |
| Error privacy      | Dependency messages, source strings, entry names, URLs, causes, and raw values do not cross the production archive/XML wrappers; tests use canary values to verify fixed codes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

`@zip.js/zip.js` is BSD-3-Clause licensed, declares no runtime transitive dependencies, has no install lifecycle hook, and reports 8,702,275 unpacked bytes for the complete multi-runtime `2.23.0` package. Production EPUB ingestion imports only its narrow pure-JavaScript core. The desktop now reaches it only through the public `@voxleaf/epub` opener; production Vite/Tauri builds, browser/native startup matrices, and reader performance/resource benchmarks cover the resulting application boundary. The Vite chunk-size advisory remains informational rather than an accepted failed gate, and future material bundle/startup changes require remeasurement.

The `2.23.0` ZIP adapter uses the canonical `crc32` metadata field and rejects missing, fractional, non-finite, negative, or above-uint32 values before reading entry data. Upstream unsafe-filename and unsafe-ZIP64-integer errors retain the fixed `unsafe-entry` and `resource-limit-exceeded` classifications. The codec now rejects output beyond a falsified declared size before the bounded writer receives it; these malformed archives return `invalid-container`, with no partial data. Independent writer tests retain coverage of per-entry size and compression-ratio enforcement, alongside the real stored/deflated corruption fixtures. The test ZIP64 mutator resolves the ZIP64 end record when the legacy end record contains sentinel values. Workers, native compression streams, network access, CRC verification, and ingestion budgets keep their existing configuration.

`saxes` is ISC licensed and reports 163,774 unpacked bytes. Its only runtime transitive is MIT-licensed `xmlchars@2.2.0`, which has no dependencies and reports 58,957 unpacked bytes. Neither package declares an install lifecycle hook. The exact production edges and integrity hashes are committed in `pnpm-lock.yaml`.

## JavaScript and TypeScript development dependencies

| Dependency                    | Version   | Purpose                                                                                                                                                                                                                                                                                                                 |
| ----------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@eslint/js`                  | `10.0.1`  | Supplies ESLint's core recommended JavaScript rules.                                                                                                                                                                                                                                                                    |
| `eslint`                      | `10.13.0`  | Runs static lint checks across TypeScript and React sources.                                                                                                                                                                                                                                                            |
| `eslint-plugin-react-hooks`   | `7.1.1`   | Checks React Hook usage and dependency rules.                                                                                                                                                                                                                                                                           |
| `eslint-plugin-react-refresh` | `0.5.7`   | Protects component exports needed for reliable Vite fast refresh.                                                                                                                                                                                                                                                       |
| `globals`                     | `17.13.0`  | Provides explicit browser and tool global definitions to ESLint.                                                                                                                                                                                                                                                        |
| `ajv`                         | `8.20.0`  | Compiles the canonical Draft 2020-12 schemas into deterministic standalone TypeScript validator artifacts during generation and independently validates the serialized fixture corpus during tests. It performs no network access; no Ajv module or runtime compiler path is included in the production desktop bundle. |
| `json-schema-to-typescript`   | `16.0.0`  | Deterministically generates reviewable TypeScript wire DTOs from the canonical JSON Schema contracts selected by ADR-0006.                                                                                                                                                                                              |
| `prettier`                    | `3.9.10`   | Enforces deterministic formatting for supported web and configuration files.                                                                                                                                                                                                                                            |
| `typescript`                  | `6.0.3`   | Compiles and type-checks the strict composite projects.                                                                                                                                                                                                                                                                 |
| `typescript-eslint`           | `8.71.2`  | Parses TypeScript for ESLint and supplies TypeScript-aware rules.                                                                                                                                                                                                                                                       |
| `vitest`                      | `5.0.5`  | Runs deterministic package and React smoke tests.                                                                                                                                                                                                                                                                       |
| `@tauri-apps/cli`             | `2.12.3`  | Drives native Tauri development and production builds.                                                                                                                                                                                                                                                                  |
| `@playwright/test`            | `1.64.1`  | Runs deterministic Chromium layout and browser-boundary smoke tests against the built Vite application.                                                                                                                                                                                                                 |
| `@testing-library/dom`        | `10.4.2`  | Supplies DOM queries centered on observable accessible behavior.                                                                                                                                                                                                                                                        |
| `@testing-library/jest-dom`   | `7.0.1`   | Adds readable DOM assertions to Vitest.                                                                                                                                                                                                                                                                                 |
| `@testing-library/react`      | `16.3.3`  | Renders React components for the shell smoke test.                                                                                                                                                                                                                                                                      |
| `@types/react`                | `19.3.0` | Provides React's TypeScript declarations.                                                                                                                                                                                                                                                                               |
| `@types/react-dom`            | `19.3.0`  | Provides React DOM's TypeScript declarations.                                                                                                                                                                                                                                                                           |
| `@types/node`                 | `26.6.5`  | Types the test-only Node filesystem and path APIs that load the shared serialized conformance corpus.                                                                                                                                                                                                                   |
| `@vitejs/plugin-react`        | `6.1.2`   | Integrates React transforms and fast refresh with Vite.                                                                                                                                                                                                                                                                 |
| `jsdom`                       | `30.1.3`  | Supplies an in-process browser-like DOM for component tests.                                                                                                                                                                                                                                                            |
| `vite`                        | `8.3.4`   | Runs the focused browser development server and builds webview assets.                                                                                                                                                                                                                                                  |

TypeScript remains exactly pinned to `6.0.3`. The development-toolchain update deliberately defers TypeScript `7.0.2`: `typescript-eslint@8.71.2` requires `>=4.8.4 <6.1.0` and rejects TS 7 at startup. Retaining TS 6 keeps the existing strict compiler and ESLint gates operational; do not suppress the version check or relax rules to admit TS 7. Reconsider that upgrade only with a supported parser/compiler pair and passing repository checks.

These packages are development-only. ESLint with `typescript-eslint`, Prettier, Vitest, Testing Library, jsdom, and Playwright were selected as a compact stack aligned with React and Vite. Biome could combine formatting and linting, Jest could replace Vitest, and Vitest browser mode was a credible alternative to Playwright; Playwright was selected because it supplies a direct, version-coupled Chromium runner and first-class viewport, storage, focus, accessibility-role, network, and trace controls without replacing the fast jsdom component layer. The separate Tauri/WebDriver harness supplies packaged WebView2 evidence that Chromium cannot prove. A monorepo task runner such as Nx or Turborepo remains unjustified for three TypeScript projects.

Playwright `1.64.1` selects Chrome for Testing `156.0.8078.4` / Chromium revision `1248` on Windows, plus its matching headless-shell and support binaries. `pnpm.cmd install --frozen-lockfile` installs only the package graph; CI also sets `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` for that step. Browser acquisition is a separate, explicit `pnpm.cmd test:browser:install` operation. Playwright stores the acquired binaries in its default per-user cache and ordinary `pnpm.cmd test:browser` execution neither downloads nor updates them. CI does not restore a browser cache: the authoritative Windows job performs the explicit matching install before the offline smoke test. Playwright and its browser binaries are test-only and are not included in the desktop production bundle.

The native startup smoke uses test-only `tauri-driver` `2.0.6`, installed from crates.io with its locked graph, and `msedgedriver-tool` `0.2.2` at Git revision `8c4b34f51b45f5cf08013366d703de464ab871d1`. Both tools are MIT/Apache-2.0 licensed. The pinned tool downloads Microsoft's signed EdgeDriver for the exact installed Evergreen WebView2 version into a disposable CI directory. A small repository-owned Node client uses only built-in `fetch` to issue the narrow W3C WebDriver and Microsoft CDP commands required by the smoke. Selenium would add an unnecessary package abstraction; WebdriverIO's embedded Tauri provider would also add production Rust plugins and automation capabilities. None of the selected tools or the downloaded driver enters a package manifest, lockfile, application bundle, installer, or production process.

`json-schema-to-typescript` is preferred over handwritten TypeScript wire DTOs because generated DTOs cannot silently become an independent contract authority. TypeScript-first runtime-schema libraries were rejected because the cross-language schema should not be generated from a language-specific executable source. Ajv remains the pinned Draft 2020-12 compiler and independent TypeScript conformance validator, but Task 2.5 makes it development-only: `generate:check` owns validator drift, the fixture suite compares standalone results with freshly compiled canonical-schema results, and the desktop production build rejects every Ajv module plus runtime `eval`/`Function` construction. The generated validators are derived artifacts, not another contract authority.

## Rust build dependency

| Dependency    | Version | Purpose                                                                                               |
| ------------- | ------- | ----------------------------------------------------------------------------------------------------- |
| `tauri-build` | `2.6.3` | Generates the build metadata and platform resources required by the Tauri crate's Cargo build script. |

Rustfmt, Clippy, Cargo test, and Cargo build come from the pinned Rust toolchain rather than Cargo package dependencies.

## Python development and build dependencies

| Dependency         | Resolved version                                   | Purpose                                                                                                                                                        |
| ------------------ | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ruff`             | `0.16.10`                                          | Formats and lints the Python package.                                                                                                                          |
| `mypy`             | `2.3.0`                                            | Performs strict static type checking.                                                                                                                          |
| `pytest`           | `9.1.1`                                            | Runs deterministic Python smoke and cross-language contract-conformance tests.                                                                                 |
| `jsonschema`       | `4.26.0`                                           | Validates the shared serialized fixture corpus against the canonical Draft 2020-12 schemas entirely offline during Python tests.                               |
| `referencing`      | `0.37.0`                                           | Registers the retained v1 benchmark schema as an offline resource while validating the v2 summary schema without duplicating its unchanged closed definitions. |
| `types-jsonschema` | `4.26.0.20260518`                                  | Supplies mypy declarations for the test-only `jsonschema` API.                                                                                                 |
| `uv_build`         | `>=0.11.29,<0.13` selected by the build frontend | Builds the pure-Python source distribution and wheel; it is an isolated build-system requirement, not a service runtime dependency.                            |

Ruff replaces the overlapping Black, isort, and Flake8 toolchain. Mypy and pytest are established focused tools for typing and tests. Python's `jsonschema` validator was selected instead of a handwritten structural model so Python checks the language-neutral canonical schemas rather than creating a second contract authority. Its existing `referencing` dependency is now direct because the benchmark v2 schema deliberately reuses v1's unchanged closed definitions through an offline registry; neither package is a service runtime dependency. `uv_build` is appropriate for the current pure-Python package; a compiled-extension requirement could justify a different backend later without replacing uv's environment and lock ownership.

## Continuous-integration actions

| Action                 | Release represented by pinned SHA | Purpose                                                                   |
| ---------------------- | --------------------------------- | ------------------------------------------------------------------------- |
| `actions/checkout`     | `7.0.1`                           | Checks out the exact repository revision without persisting credentials.  |
| `actions/setup-node`   | `7.1.0`                           | Installs Node.js from `.nvmrc`; package-manager caching is disabled.      |
| `actions/setup-python` | `7.0.0`                           | Installs Python from `.python-version`.                                   |
| `astral-sh/setup-uv`   | `10.3.0`                          | Installs exact uv `0.11.29` and maintains an OS-separated download cache. |
| `actions/upload-artifact` | `7.0.2` | Retains synthetic Chromium failure evidence for three days and Chatterbox dependency proposals for seven days. |

Each workflow reference is pinned to a full commit SHA to avoid a mutable tag changing executable CI code. The workflow uses no third-party service, secret, model, book, generated audio, or GPU.

`setup-uv` uses its default `prune-cache: false`, introduced in v9, so it no
longer prunes the uv cache before saving it. This reduces repeated downloads
but can increase GitHub Actions cache storage. The workflows explicitly enable
caching and retain the existing lockfile-based cache keys and uv `0.11.29` pin.

## Transitive dependencies

Transitive packages are implementation details of the direct dependencies above, not independent architecture choices. Their concrete names, versions, integrity hashes, and dependency edges are committed in the three ecosystem lockfiles. They exist only to support the documented direct parent that brings them into the graph; application code must not import an undeclared transitive package.

Review the resolved top-level graphs from the repository root with:

```powershell
pnpm.cmd list --recursive --depth 0
uv tree --project services/tts --locked --depth 1
cargo tree --manifest-path apps/desktop/src-tauri/Cargo.toml --depth 1
```

When a direct dependency or lockfile changes, review the lock diff for unexpected production code, native capabilities, lifecycle scripts, licensing concerns, network behavior, or large artifacts. Update this inventory when adding or removing a direct dependency. A transitive package must become a declared direct dependency before VoxLeaf source code relies on it.
