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

## Where to check versions

| Scope | Direct declarations | Resolved graph |
| --- | --- | --- |
| WebView and TypeScript packages | [Desktop](../../apps/desktop/package.json), [EPUB](../../packages/epub/package.json), [shared](../../packages/shared/package.json), [workspace tools](../../package.json) | [pnpm lock](../../pnpm-lock.yaml) |
| Native shell and build | [Cargo manifest](../../apps/desktop/src-tauri/Cargo.toml) | [Cargo lock](../../apps/desktop/src-tauri/Cargo.lock) |
| Local Python service, build and development tools | [Service project](../../services/tts/pyproject.toml) | [Service lock](../../services/tts/uv.lock) |
| Packaged Piper core | [Core project](../../services/tts/release/core/pyproject.toml) and [source manifest](../../services/tts/release/core/source-manifest-v1.json) | [Core lock](../../services/tts/release/core/uv.lock) |

The [native supervisor](../../apps/desktop/src-tauri/src/tts_service_supervisor.rs)
embeds the Piper core lock. Both [development voices](setup.md#piper-on-cpu) use that core.
The candidate directories with only a lockfile preserve the identity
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
Run `pnpm.cmd inventory:release` and `pnpm.cmd inventory:release:check` after
installing the locked workspace dependencies. Both commands use the same
workspace Prettier version as the formatting check.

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
| `sha2` | Verifies packaged Piper files against reviewed digests. File sizes alone cannot establish identity. |
| `windows-sys` | Uses Windows Job Objects to contain the supervised process tree. Killing the immediate child alone can leave descendants running. |
| `windows` | Provides bounded CPU, memory and volume measurements without a general device inventory. |

The [local speech protocol](../architecture/tts-service-protocol-v1.md) defines the process limits.

### Python service and voice packages

`jsonschema` and `referencing` are direct **runtime** dependencies of the
Python service. They validate control messages against the embedded
Draft 2020-12 schemas and resolve references offline. The same libraries
support fixture validation. Handwritten structural validators could drift
from the [shared contract](../architecture/decisions/ADR-0006-json-schema-contract-authority.md).

The Piper core adds `piper-tts` and `onnxruntime` for local CPU synthesis.
Keep the [notices](../../services/tts/release/core/THIRD-PARTY-NOTICES.md)
and [source fulfilment](../../services/tts/release/core/PIPER-SOURCE-FULFILLMENT.md)
with the core. Retain historical locks as [archive inputs](../archive/multi-engine-narration.md).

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
- The [foundation](../../.github/workflows/foundation-checks.yml) and
  [production audit](../../.github/workflows/release-audit.yml) workflows
  pin actions by commit. Keep tool versions aligned with [setup](setup.md).
