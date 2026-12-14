# ADR-0005: Use pnpm and uv with a cross-language root check surface

## Status

Accepted. See [setup](../../development/setup.md) for pinned tools,
[testing](../../development/testing.md) for focused checks and
[dependencies](../../development/dependencies.md) for production locks.

## Context

VoxLeaf combines a React and TypeScript desktop app, framework-independent
TypeScript packages, a Rust Tauri shell and a Python TTS service.
Contributors need reproducible installs and access to native diagnostics.
Windows is the desktop target. WSL and Linux CI run portable checks with
their own dependencies and build outputs.

## Decision

### JavaScript and TypeScript workspace

- Use the pinned pnpm release from the root `package.json` and a root [`pnpm-workspace.yaml`](https://pnpm.io/workspaces).
- Include `apps/desktop`, `packages/shared`, and `packages/epub` as workspace members. The Python service is not a pnpm workspace member.
- Keep one root `pnpm-lock.yaml` as the only JavaScript dependency lockfile. The root workspace owns it; package-level npm, Yarn, Bun, or pnpm lockfiles are not allowed.
- Declare internal TypeScript dependencies with pnpm's [`workspace:` protocol](https://pnpm.io/workspaces#workspace-protocol-workspace) so a missing local package cannot silently resolve from a registry.
- Use [TypeScript project references](https://www.typescriptlang.org/docs/handbook/project-references) to preserve package boundaries and enable ordered builds. Each package owns its local compiler settings while extending shared strict defaults.
- pnpm recursive and filtered commands cover this workspace without a separate task orchestrator.

### Runtime declarations

- Keep `.nvmrc` and `package.json#engines` as the Node.js declarations and `packageManager` as the exact pnpm declaration.
- Keep `rust-toolchain.toml` as the exact Rust toolchain, component, and native-target declaration.
- Keep `.python-version` as the Python declaration used by contributors and uv.
- CI setup must read the committed declarations or use exactly matching values. It must not introduce independent floating runtime versions.

### TypeScript quality tools

Use these root development dependencies:

| Purpose | Selection | Boundary |
| --- | --- | --- |
| Compilation and type checking | TypeScript compiler with strict shared settings and project references | Development only |
| Linting | ESLint flat configuration with `typescript-eslint` | Development only |
| Formatting | Prettier | Development only |
| Unit and component tests | Vitest | Development only |

Vitest shares the desktop's Vite tooling and supports focused package tests.

Tool versions are resolved and committed through the root `pnpm-lock.yaml`. None of these tools may become a shipped application dependency.

### Python project and quality tools

- Manage `services/tts` as one [uv project](https://docs.astral.sh/uv/guides/projects/) with `pyproject.toml`, a service-local `.venv`, and a committed `services/tts/uv.lock`.
- Use `services/tts/pyproject.toml` for the service development environment.
  Benchmark candidates under `services/tts/benchmarks/candidates` have
  isolated locks. [ADR-0084](ADR-0084-close-experimental-records.md)
  distinguishes the two development projects from historical locks kept as data.
  The packaged Piper core uses `services/tts/release/core`.
  Optional Chatterbox builds use the reviewed release profile lock selected
  by [ADR-0079](ADR-0079-chatterbox-v9-distribution.md). Preserve the independent frozen inputs.
- Use `uv sync --locked` for reproducible environments and `uv run --locked` for project commands.
- Pin the uv executable itself to an exact version in setup documentation and CI because `uv.lock` does not manage uv. Do not install uv inside the project environment.
- Use [Ruff](https://docs.astral.sh/ruff/) for formatting, import ordering, and linting; [mypy](https://mypy.readthedocs.io/en/stable/) for static type checking; [pytest](https://docs.pytest.org/en/stable/) for deterministic tests; and [`uv_build`](https://docs.astral.sh/uv/concepts/build-backend/) with `uv build` for the initial pure-Python service package.
- Ruff, mypy and pytest belong to the development dependency group.
  Inference dependencies belong to their respective runtime environments.
- Compiled extensions may require a different build backend. Environment
  and lock ownership remain with uv unless a later decision supersedes it.

The Python lockfile is intentionally separate from `pnpm-lock.yaml`: each lockfile has one ecosystem and one owner. Neither environment is installed globally, and Windows and WSL use separate `.venv` directories.

### Rust quality tools and lock ownership

- Use `rustfmt`, Clippy with warnings denied, Cargo tests, and Cargo builds from the pinned toolchain.
- Keep the Tauri crate's committed `Cargo.lock` beside its Cargo workspace or manifest under `apps/desktop/src-tauri`. Do not create a second Rust lockfile unless a future independent Rust workspace requires and documents one.
- Retain direct Cargo commands with `--manifest-path` for focused diagnosis even when root commands wrap them.

### Root and focused command surfaces

The root `package.json` provides these validated cross-language commands:

- `format` for intentional formatting changes.
- `format:check` for non-mutating formatting validation.
- `lint` for ESLint, Ruff, and Clippy.
- `typecheck` for TypeScript and mypy.
- `test` for Vitest, Cargo tests, and pytest.
- `build` for TypeScript packages, the desktop production build, the Rust shell, and the Python distribution.
- `check` for the full Windows aggregate and `check:portable` for portable checks.

The package scripts set explicit working directories and preserve the first
failing exit code on Windows and POSIX shells.

Focused commands remain first-class:

- Use pnpm filters for one TypeScript workspace package.
- Use Cargo with the Tauri manifest path for Rust formatting, linting, tests, and builds.
- Use uv with `--project services/tts` for Python formatting, linting, typing, tests, and builds.

The root commands must call the same focused checks rather than define weaker duplicate checks.

### Continuous integration

The [CI workflow](../../../.github/workflows/foundation-checks.yml) originally
assigned `check` and the native production build to one Windows job.
[ADR-0081](ADR-0081-independent-windows-ci-jobs.md) supersedes that assignment
and describes the split between two Windows jobs. Ubuntu retains the portable
and native jobs. Desktop integration still requires Windows evidence.

- Pin actions to full commit SHAs and tools to exact releases. Keep changes
  to [runner images](https://docs.github.com/en/actions/concepts/runners/github-hosted-runners)
  separate from dependency upgrades.
- Use frozen installs. Key caches by operating system and applicable locks.
  Never share installed dependencies or native build outputs across systems.
- Deterministic pull-request checks require no GPU, weights, private data,
  external services, performance benchmarks or generated audio.

The Windows job moved from `windows-2025` to the explicit
`windows-2022` label when packaged WebView2 automation was introduced.
Repeated `windows-2025` runs with WebView2 `150.0.4078.65` built and launched
the host but never created EdgeDriver's `DevToolsActivePort`, including with a
runtime-matched, Microsoft-signed driver and Tauri's supported WebDriver bridge.
The `windows-2022` run used WebView2 `131.0.2903.86` and passed. Because the
runner image and WebView2 major version changed together, the evidence
establishes a known-good hosted image/runtime pair but does not isolate an
operating-system defect from a WebView2 150 or image/runtime interaction.
Server 2022 retains the same pinned repository toolchains and complete `check`
ownership.

## Dependency impact

- pnpm, uv, Rust, Cargo, and CI actions are development or build infrastructure, not shipped application libraries.
- TypeScript, ESLint, `typescript-eslint`, Prettier, and Vitest are root JavaScript development dependencies.
- Ruff, mypy, pytest, and `uv_build` are Python development or build dependencies; they are not TTS runtime dependencies.
- This decision adds no production dependency and makes no choice about React runtime packages, EPUB handling, TTS inference, local process transport, or audio playback.

## Consequences

- Contributors get one root command vocabulary while retaining direct ecosystem commands for diagnosis.
- JavaScript, Python, and Rust each have a clear dependency owner and committed lock boundary.
- The repository avoids an additional monorepo task runner and overlapping Python formatters or linters.
- Windows remains the source of truth for desktop behavior, while portable failures can be detected earlier on Linux.
- Root scripts must carefully preserve exit codes and equivalent behavior across PowerShell and POSIX shells.
- Two dependency ecosystems plus Cargo require separate install steps internally, even though root commands provide a common entry point.
- mypy may require explicit stubs or narrowly documented exclusions for future model libraries; missing types must not be hidden globally.

## Alternatives considered

- **npm or Yarn workspaces:** credible, but pnpm is already pinned, has native workspace support, supports one shared lockfile, and can require local resolution with `workspace:` dependencies.
- **Bun:** combines several tools but would add another runtime and has not been validated against the selected Tauri workflow.
- **Turborepo or Nx:** useful for large workspaces and remote caching, but unnecessary for three initial TypeScript packages and would add configuration and dependency cost.
- **Biome instead of ESLint and Prettier:** offers a smaller tool count, but ESLint's TypeScript and React ecosystem plus Prettier's narrow formatting role are the more conservative foundation choice. This can be revisited if configuration cost becomes material.
- **Jest instead of Vitest:** mature, but Vitest better matches the candidate Vite build pipeline and avoids a separate transformation configuration.
- **Poetry, PDM, pip-tools, or raw `venv` plus requirements files:** workable, but uv provides cross-platform locking, environment synchronization, command execution, and builds through one tool.
- **Black, isort, and Flake8 instead of Ruff:** established, but they overlap and require more dependencies and configuration than Ruff's formatter and linter.
- **Pyright instead of mypy:** strong and fast, but mypy can be installed, locked, and run entirely inside the Python project without adding another Node-managed tool boundary.
- **Windows-only CI:** simpler, but it would not catch accidental platform assumptions in framework-independent TypeScript and Python code.
- **Linux-first CI with occasional Windows builds:** cheaper for some checks, but cannot validate the product's canonical native target.
