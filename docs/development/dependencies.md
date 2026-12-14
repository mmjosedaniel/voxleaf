# Dependencies and distribution inputs

Use the manifests for direct dependencies and the lockfiles for resolved
versions. The [component inventory](../../services/tts/release/component-inventory-v1.json)
records production components and licences. The
[release guide](release-security-and-distribution.md) distinguishes local
checks from distribution approval.

- To [run or build VoxLeaf](setup.md), start with the tool versions and
  workspace setup. You can skip the package rebuild instructions here.
- To change a dependency, [find its manifest and lockfile](#where-to-check-versions),
  then review the [production dependencies](#shipped-application-dependencies)
  or [development tools](#development-and-build-tools).
- For a [local Chatterbox build](#local-chatterbox-v9-preparation), keep
  rebuilding, testing and updating a publication separate.

## Where to check versions

| Scope | Direct declarations | Resolved graph |
| --- | --- | --- |
| WebView and TypeScript packages | [Desktop](../../apps/desktop/package.json), [EPUB](../../packages/epub/package.json), [shared](../../packages/shared/package.json), [workspace tools](../../package.json) | [pnpm lock](../../pnpm-lock.yaml) |
| Native shell and build | [Cargo manifest](../../apps/desktop/src-tauri/Cargo.toml) | [Cargo lock](../../apps/desktop/src-tauri/Cargo.lock) |
| Local Python service, build and development tools | [Service project](../../services/tts/pyproject.toml) | [Service lock](../../services/tts/uv.lock) |
| Qwen 1.7B development voices | [Qwen project](../../services/tts/benchmarks/candidates/qwen3_1_7b_customvoice_cuda/pyproject.toml) | [Qwen lock](../../services/tts/benchmarks/candidates/qwen3_1_7b_customvoice_cuda/uv.lock) |
| Chatterbox development voice | [Chatterbox project](../../services/tts/benchmarks/candidates/chatterbox_multilingual_v3_v4/pyproject.toml) | [Development lock](../../services/tts/benchmarks/candidates/chatterbox_multilingual_v3_v4/uv.lock) |
| Packaged Piper core | [Core project](../../services/tts/release/core/pyproject.toml) and [source manifest](../../services/tts/release/core/source-manifest-v1.json) | [Core lock](../../services/tts/release/core/uv.lock) |
| Optional Chatterbox runtime | [v9 requirements](../../services/tts/release/profiles/chatterbox-v9/requirements.in) and [source manifest](../../services/tts/release/optional/chatterbox/source-manifest-v9.json) | [v9 hashed lock](../../services/tts/release/profiles/chatterbox-v9/requirements.lock) |

The [native supervisor](../../apps/desktop/src-tauri/src/tts_service_supervisor.rs)
embeds the Qwen and Chatterbox development locks and the Piper core lock.
Both [Piper development voices](setup.md#piper-on-cpu) use that core.
The five candidate directories with only a lockfile preserve the identity
of [historical experiments](../../benchmarks/tts/README.md#source-provenance).
Leave those locks unchanged when updating a development environment.

Inspect direct dependencies from the repository root with the
[pinned tools](setup.md#select-the-pinned-tools).

```powershell
pnpm.cmd list --recursive --depth 0
uv tree --project services/tts --locked --depth 1
cargo tree --locked --manifest-path apps/desktop/src-tauri/Cargo.toml --depth 1
```

Explain the purpose and alternatives before adding a production dependency.
Declare packages imported by application code directly. Review the lock diff
for transitive code, native permissions, install scripts, licences, network
behavior and size. Update the rationale when the direct dependencies change.
Use the [inventory builder](../../scripts/release_inventory.py) for generated
records and run the applicable [release checks](release-security-and-distribution.md#minimum-distributable-mvp).

## Shipped application dependencies

### Reader and EPUB

| Dependency | Purpose and trade-off |
| --- | --- |
| `react`, `react-dom` | Render accessible application-owned elements in the WebView. A different UI framework would still need a native shell and a semantic renderer. |
| `@voxleaf/epub` | Owns ingestion, immutable documents, resources, locator resolution and bounded narration preparation. Using the public package preserves one source of semantic positions across reading and speech. |
| `@voxleaf/shared` | Supplies validated domain values, wire contracts and fixed errors. Direct workspace imports avoid duplicating decoders or relying on an indirect package dependency. |
| `@tauri-apps/api` | Provides typed invocation for narrow native commands and binary responses. A global bridge or shell plugin would expose a wider interface. |
| `@zip.js/zip.js` | Its in-memory core supports strict archive validation, streaming limits and cancellation. JSZip or fflate would require more custom handling of metadata, overlaps and integrity. |
| `saxes` | Provides namespace-aware XML events without an eager DOM or external resolver. A renderer-oriented EPUB library would give untrusted input a broader execution and resource-loading surface. |

The WebView supplies file input, `FileReader`, object URLs, image decoding,
DOM ranges, layout observers, Web Audio and local storage. The desktop
limits their use under the [reader](../architecture/decisions/ADR-0008-visual-reader-architecture.md),
[file](../architecture/decisions/ADR-0009-capability-free-local-file-ingress.md),
[raster](../architecture/decisions/ADR-0010-bounded-raster-image-decode.md)
and [storage](../architecture/decisions/ADR-0011-bounded-web-storage-reader-state.md)
decisions. Local raster images use manager-owned Blob URLs with a narrow
image CSP. Publisher URLs never become image sources.

### EPUB parser upgrade checks

Keep the [ingestion limits](../architecture/decisions/ADR-0007-secure-epub-ingestion-boundary.md)
and fixed error mapping when updating the parser libraries.

- ZIP reads use the pure JavaScript core without workers, native compression
  streams or network access. Check ambiguous headers, overlaps, appended
  data, unsafe names and sizes, encryption, unsigned CRC-32 validity,
  signature checks, expansion budgets and cancellation. Both declared
  and observed sizes matter. A failed read cannot publish partial bytes.
- The [XML adapter](../../packages/epub/src/xml/xml-event-reader.ts) accepts
  the inert HTML doctype for EPUB 3 XHTML and the exact XHTML 1.1 and NCX
  declarations in the [EPUB 2 profile](../architecture/decisions/ADR-0048-admit-bounded-epub2-and-ncx-compatibility.md).
  Container and package documents reject doctypes. The parser never loads
  DTDs, expands custom entities or resolves external resources. Preserve
  encoding checks, XML budgets and cancellation across chunk boundaries.

Use [focused EPUB checks](testing.md#focused-test-commands) for synthetic
archive and XML cases. For material bundle or startup changes, also check
the affected browser and native paths.

### Native shell

| Dependency | Purpose and trade-off |
| --- | --- |
| `tauri` | Hosts the local reader and supervises speech processes. A browser alone cannot own that child process. Electron would add its own runtime. |
| `serde`, `serde_json` | Decode typed native inputs and bounded control records. Keep the strict duplicate-key, non-finite number and unknown-field checks alongside the shared schemas. A second wire model would risk drift. |
| `sha2` | Verifies Piper and optional package files against the reviewed digests. File names, size and transport alone cannot establish identity. |
| `reqwest` | Acquires optional Chatterbox artifacts after consent and native compatibility checks. Keep the exact manifest HTTPS URLs, proxy and credential exclusions, bounded approved redirects, length checks and streamed hashes. Renderer HTTP access would widen that boundary. |
| `zip` | Extracts the verified optional archive in staging. Check the exact root and file set, reject traversal and links, enforce size limits and cancellation, then verify before promotion. An external tool would require a new process boundary. |
| `windows-sys` | Uses Windows Job Objects to contain the supervised process tree. Killing the immediate child alone can leave descendants running. |
| `windows` | Provides typed Windows storage, OS and GPU APIs for bounded hardware detection. General inventory commands expose more raw device information. |

The [local speech protocol](../architecture/tts-service-protocol-v1.md) and
[optional download policy](release-security-and-distribution.md#optional-chatterbox-acquisition-boundary)
describe the relevant process and network limits.

### Python service and voice packages

`jsonschema` and `referencing` are direct **runtime** dependencies of the
Python service. They validate control messages against the embedded
Draft 2020-12 schemas and resolve references offline. The same libraries
support fixture validation. Handwritten structural validators could drift
from the [shared contract](../architecture/decisions/ADR-0006-json-schema-contract-authority.md).

The Piper core adds `piper-tts` and `onnxruntime` for local CPU synthesis.
Keep the [notices](../../services/tts/release/core/THIRD-PARTY-NOTICES.md)
and [source fulfilment](../../services/tts/release/core/PIPER-SOURCE-FULFILLMENT.md)
with the core. The optional Chatterbox package has its own inference graph,
[notices](../../services/tts/release/optional/chatterbox/THIRD-PARTY-NOTICES.md)
and [frozen source policy](tts-service-organization.md#distribution-inclusion-policies).
Benchmark environments remain separate from both distributions.

## Development and build tools

- TypeScript and the Node and React type packages support strict builds.
  Check `typescript-eslint` compatibility before changing the compiler. The
  current parser range excludes TypeScript 7. Keep the version check enabled.
- ESLint uses `@eslint/js`, `globals`, `typescript-eslint` and the React
  Hooks and Refresh plugins. Prettier formats supported sources.
- `json-schema-to-typescript` generates wire types. Ajv compiles standalone
  validators offline. The desktop ships generated predicates without Ajv
  or runtime schema compilation. The shared package checks generated output
  and compares canonical and generated validation on the same fixtures.
- Vite and its React plugin build the frontend. Vitest, jsdom and Testing
  Library cover component behavior. Playwright checks real Chromium layout,
  focus, storage and network behavior. [Browser installation](testing.md#integration-checks)
  is separate from dependency installation.
- The Tauri CLI and `tauri-build` build the native shell. Cargo, Clippy and
  rustfmt come from the [Rust toolchain](../../rust-toolchain.toml).
  [Native smoke tests](setup.md#native-smoke-prerequisites) use `tauri-driver`
  and a matching signed EdgeDriver. The [native Windows job](../../.github/workflows/foundation-checks.yml)
  pins driver tooling and verifies the downloaded driver.
- The Python project declares Ruff, mypy, pytest and `types-jsonschema` for
  development. Its isolated build backend is `uv_build`. Check the
  [build-system requirements](../../services/tts/pyproject.toml) for its range.
- The [foundation](../../.github/workflows/foundation-checks.yml),
  [production audit](../../.github/workflows/release-audit.yml) and
  [Chatterbox update](../../.github/workflows/chatterbox-updates.yml) workflows
  pin actions by commit. Keep tool versions aligned with [setup](setup.md)
  and separate caches by operating system and dependency inputs.

## Local Chatterbox v9 preparation

For routine verification use the [source and acquisition checks](setup.md#check-the-optional-chatterbox-package).
Build locally only if you need the runtime files. To evaluate newer
dependencies, [prepare a separate proposal](#review-dependency-updates).

### Lock and build

For a local build, keep the committed lockfile and recipe. Use the
[pinned Windows tools](setup.md#prerequisite-version-matrix) from the
repository root. The audit calls `uvx.exe` directly. Check that
`uvx --version` reports `0.11.29`. Both the audit and build need network
access.

1. Choose a **new, short, absolute** output directory outside the checkout
   and installed runtimes. The builder manages the contents of its `v9`
   subdirectory. Set `$root` to that path in PowerShell.
2. Run each command separately. Stop on failure and review the audit
   including the four direct URL packages (Chatterbox, PerTh, torch and
   torchaudio) before building.

   ```powershell
   pnpm.cmd audit:chatterbox:v9
   pnpm.cmd package:chatterbox-optional:v9:check-source
   pnpm.cmd package:chatterbox-optional:v9 --output-root $root
   pnpm.cmd package:chatterbox-optional:v9:check-local --output-root $root
   ```

3. Look under `$root\v9` for the runtime, archive, parts and local build
   record. That record covers only this build.

### Runtime probes

Use a disposable PowerShell session on a [compatible Windows host](../architecture/tts-support-matrix-v2.md#chatterbox-admission).
Set `$root` to the same output directory, `$models` to an isolated copy of
the six verified model files and `$scratch` to an existing private temporary
directory outside the runtime. Use absolute paths.

First, select the **packaged Python** in this session. Check that the
printed path is the `python.exe` in the v9 runtime before continuing.

```powershell
$runtime = (Resolve-Path -LiteralPath "$root\v9\voxleaf-chatterbox-v9\runtime" -ErrorAction Stop).Path
$env:Path = "$runtime;$env:Path"
$env:PYTHONPATH = $null
$env:HF_HUB_OFFLINE = "1"
$env:TRANSFORMERS_OFFLINE = "1"
$env:PYTHONDONTWRITEBYTECODE = "1"
$env:NUMBA_CACHE_DIR = Join-Path $scratch "numba"
(Get-Command python -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
```

Run the security probes with synthetic inputs and blocked network
connections. The v9 probe requires the existing scratch directory.

```powershell
pnpm.cmd test:chatterbox:runtime-security
pnpm.cmd test:chatterbox:dependency-security
pnpm.cmd test:chatterbox:v9:security --temporary-root $scratch
pnpm.cmd test:chatterbox:msgpack-security
```

Then check Spanish and English synthesis, audio bounds and cancellation.
The smoke script requires `--package-version 9` and rejects other selections
before loading the engine. No audio is saved. Check the local package again
after both runs.

```powershell
pnpm.cmd test:chatterbox:runtime-smoke --package-version 9 --models $models --language es
pnpm.cmd test:chatterbox:runtime-smoke --package-version 9 --models $models --language en
pnpm.cmd package:chatterbox-optional:v9:check-local --output-root $root
```

Close the disposable shell to discard its environment changes. Live
acquisition and installer validation remain separate.

### Review dependency updates

Use the `chatterbox-proposal` artifact from the [weekly workflow](../../.github/workflows/chatterbox-updates.yml)
or run its [resolver](../../scripts/chatterbox-update-candidate.py) from the
repository root with network access. This PowerShell example lets the
resolver create a new directory under the system temporary folder.

```powershell
$proposal = Join-Path $env:TEMP "chatterbox-$([guid]::NewGuid())"
python scripts/chatterbox-update-candidate.py "$proposal"
$proposal
```

Review the proposed `requirements.in`, `requirements.lock` and `lock.diff`.
The resolver uses `--no-deps` because the Windows package lists its inference
dependencies explicitly. It keeps direct URLs fixed. Check Chatterbox,
PerTh, torch and torchaudio separately, including the PerTh archive revision.

Keep the published v9 inputs unchanged. The scripts
`package:chatterbox-optional:v9:lock` and `package:chatterbox-optional:v9:write-source`
overwrite tracked files. A change to the runtime requires a
[separately reviewed successor](../architecture/decisions/ADR-0079-chatterbox-v9-distribution.md#admission-and-rollback).
The publication procedure below applies only to the original v9 bytes.

### Authorized publication refresh

Verify the [bundled assets and notices](../architecture/decisions/ADR-0079-chatterbox-v9-distribution.md#bundled-dependency-assets)
before any prerelease. Follow [ADR-0085](../architecture/decisions/ADR-0085-chatterbox-v9-delivery-provenance.md)
for a new delivery of the original bytes. Keep the historical pins during
preparation. After publication, read the public release anonymously and
compare its repository, tag, flags, ID, timestamp and three asset IDs with
the publication result. Compare each name, URL, size and digest with the
original part in its assigned position.

Resolve `refs/tags/chatterbox-runtime-v9` independently without credentials.
Follow annotated tag objects to the commit. Stop unless that SHA and the
release's `target_commitish` both match the reviewed preparation commit.
Set `$resolvedTagCommit` to the resolved SHA. Save the anonymous release
response in private scratch outside the checkout and set `$publicReadback`
to its absolute path. Keep the response and redirects out of reports.

In a follow-up change, set `DELIVERY` in the [v9 authority](../../services/tts/src/voxleaf_tts/packaging/chatterbox_v9_authority.py)
to the reviewed commit, release ID, publication time and asset IDs in
part order. Preserve `ORIGINAL_DELIVERY`, the build and the part hashes.
Set `$corePython` and `$v9Python` to the exact absolute interpreter paths.
The write commands replace tracked acquisition, licence and inventory records.

```powershell
pnpm.cmd package:chatterbox-optional:v9:write-acquisition --publication $publicReadback --resolved-tag-commit $resolvedTagCommit
pnpm.cmd package:chatterbox-optional:v9:check-acquisition
uv run --project services/tts --locked python scripts/release_inventory.py --capture-python-licenses --python $corePython --python $v9Python
pnpm.cmd inventory:release
pnpm.cmd inventory:release:check
pnpm.cmd audit:release
```

Compare the generated files against the historical records. The v9 acquisition
manifest must remain byte-identical. Reconcile changed bundled resources with
the [Windows builder](setup.md#build-the-windows-package) before installed checks.
Use the [release requirements](release-security-and-distribution.md) for
the remaining distribution checks. A draft, local build or candidate
audit cannot establish delivery to installed clients.
