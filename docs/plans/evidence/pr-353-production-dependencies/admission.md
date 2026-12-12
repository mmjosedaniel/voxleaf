# Chatterbox v9 publication and admission

## Original failure and scope

The [preparation commit](https://github.com/mmjosedaniel/voxleaf/commit/1283448f9b9635a730cb86f9a2fd7948576786a6)
still selected v7. Its [production audit](https://github.com/mmjosedaniel/voxleaf/actions/runs/48927701587/job/150482118949)
reported 30 filelock 4.2.1 advisories. The scanner follows the graph a
desktop can install. Scanning the candidate separately could not repair
that failure. [ADR-0079](../../../architecture/decisions/ADR-0079-chatterbox-v9-distribution.md)
keeps the v7 publication immutable. V9 updates filelock to 4.3.0, preserves
78 other dependency pins and takes the C05 identifier correction on protocol
v1. No voice model, installer or signing change is part of admission.

## Distribution

[P353-DIST-R1](distribution-review-r1.md) covered the preparation recipe,
three [vendor assets and notices](../../../architecture/decisions/ADR-0079-chatterbox-v9-distribution.md#bundled-dependency-assets)
and [exact assembly](distribution.md#exact-local-build). The watermark
model and tokenizer examples are embedded upstream resources. All six
Chatterbox voice model files remain separate.

All three SHA-256 digests and sizes matched the preparation receipt before
upload. GitHub assigned release ID `479138658`
to the draft. The first list query immediately after creation did not return
a unique draft. Reading back the existing draft by ID established the target
and zero assets. No other draft was created. After each upload, the GitHub
digest, name, state and size matched. Draft URLs used GitHub's temporary
path. Publication used `draft=false`, `prerelease=true` and `make_latest=false`.
The [published prerelease](https://github.com/mmjosedaniel/voxleaf/releases/tag/chatterbox-runtime-v9)
is dated `2026-12-12T04:17:25Z`. The tag and public API point to
`1283448f9b9635a730cb86f9a2fd7948576786a6`. Latest remained v2.

| Part | Asset ID | Bytes | SHA-256 |
| --- | ---: | ---: | --- |
| 001 | 868484503 | 1,900,000,000 | `ec0610db3462fe28434eb0e2f6d9605fe3ca0e5a5a1f751f128640bf2de3e421` |
| 002 | 868506292 | 1,900,000,000 | `64ecedf0f57e9d7e278e124b1bcf030808ff921bb65e1158fc667e6b39ca0be1` |
| 003 | 868531523 | 1,231,935,515 | `31df176b90870e740e6ac240b7101580c2b37397f34ddb3d2d66a62cbb55612c` |

The command `gh api repos/mmjosedaniel/voxleaf/releases/tags/chatterbox-runtime-v9`
returned the expected public URLs, IDs and digests. The remote Git tag matched.
The anonymous release API and the first and last 4,096 bytes of each public
asset matched. All six HTTPS responses were 206 with exact content ranges.
The first sample run used an unsupported PowerShell output option after
comparison. Repeating with `Out-File -NoClobber` preserved the six successful
results. Raw API responses, generated binaries and model files stay out of
Git. These samples establish public access only. Full live HTTP download,
listening quality and an installed v9 desktop journey remain unverified.

## Reproduction and change

At the preparation commit, `pnpm.cmd package:chatterbox-optional:v7:check-acquisition`
returned 0. `pnpm.cmd package:chatterbox-optional:v9:check-acquisition` returned
2 because v9 still had no admission authority. The same controller inspected
the clean commit and its callers before editing. The worker generated the
three records with
`pnpm.cmd package:chatterbox-optional:v9:write-acquisition --publication $publicReadback`
using the absolute path to the verified public response. Both acquisition
checks then returned 0. The v9 writer pins the IDs, preparation commit,
timestamp, digests, source, lock and PerTh revision. It shares the existing
three-file staging and rollback mechanism with the v7 writer.

Only `cb/9` is current in the ordinary desktop. The new manifest is
2,671,690 bytes. The previous 2,662,009-byte ceiling would have refused
it. The local v8 candidate still has its own bound, v7 lock and protocol
v2. V9 uses protocol v1. The six model files account for 3,208,951,924
bytes. The [manifest](../../../../services/tts/release/optional/chatterbox/optional-package-manifest-v9.json)
and [measurements](../../../../services/tts/release/optional/chatterbox/runtime-package-evidence-v9.json)
pin 8,240,887,439 download bytes, 8,237,316,655 installed bytes and
13,272,822,954 peak temporary bytes. Free space must meet the unchanged
20,000,000,000-byte threshold. Retained v7 joins v2/v3/v5/v6 for explicit
removal. No migration or fallback.

## Windows host checks

Local PowerShell used Node 24.18.0, pnpm 11.15.1, Rust 1.97.1 and uv
0.11.29. The [distribution probes](distribution.md) apply to the same
runtime and source recipe. Packaging CLI and publication changes did not
alter the locked archive, its interpreter, C05 registry or service files.
The earlier local-only build, the v7 publication and the v8 opt-in package
supply separate controls.

### Graph, licences and Windows proposal

- `pnpm.cmd package:chatterbox-optional:v9:check-source` and
  `pnpm.cmd package:chatterbox-optional:v8:check-source` passed.
- `uv run --project services/tts --locked python scripts/release_inventory.py --capture-python-licenses --python $corePython --python $v9Python`
  used the exact assembled Piper and v9 runtime interpreters. Only the
  filelock version changed in the licence evidence.
  `pnpm.cmd inventory:release` and `pnpm.cmd inventory:release:check` passed.
- `pnpm.cmd audit:release` returned 0 for Node, Rust, base Python, Piper
  and the shipping Chatterbox v9 graph. Rust retained nine informational
  notices, five Windows-reachable. The four direct URL gaps remain
  chatterbox-tts, resemble-perth, torch and torchaudio. The graph selection
  changed without adding scanner exceptions.
- VF-0175. `python scripts/chatterbox-update-candidate.py tmp/evidence/pr353-release/m5-weekly`
  resolved and planned 79 Windows x64 CPython 3.12 packages, preserving
  the exact Torch and torchaudio CUDA wheels. It proposed upgrades including
  filelock 4.3.3. This scratch proposal does not change the shipping pins.
  The negative control used the exact Linux CPython 3.12 msgpack wheel
  and SHA-256 in the
  [benchmark lock](../../../../services/tts/benchmarks/candidates/chatterbox_multilingual_v3_v2/uv.lock).
  `uv pip install --dry-run --no-deps --require-hashes --python-version 3.12 --python-platform windows --target $emptyTarget --requirements $control --exclude-newer 2026-12-05T00:00:00Z`
  resolved the wheel and rejected the incompatible platform with exit 2.
  A wrapper initially expected no directory entries. Inspection found
  only uv's zero-byte `.lock` and confirmed the tag rejection.

### Desktop, service and package

- `pnpm.cmd package:windows:check` passed against the available core.
  The two focused Node suites passed 12 cases including compiled NSIS
  ownership and cleanup fixtures. No new installer was distributed.
- `pnpm.cmd format:check:rust`, `pnpm.cmd lint:rust` and
  `pnpm.cmd test:rust` passed. The default suite passed 209 tests with
  nine ignored. The release-locked suite passed 208 with ten ignored.
  `cargo test --locked --manifest-path apps/desktop/src-tauri/Cargo.toml --features local-chatterbox-v8-candidate vf0114_local_candidate`
  passed all four opt-in selection, containment and removal checks.
- The first focused Python run passed 108 cases with 30 inventory-dependent
  cases deferred and a cache write warning. `pnpm.cmd check:portable`
  passed evidence checks, 34 retention tests, formatting, ESLint, Ruff
  and TypeScript types. It stopped on a mypy error in the new test.
  The test now imports the hash helper from its defining module. All
  assertions remain. Focused Ruff formatting and lint passed. The resumed
  `pnpm.cmd typecheck:python` passed 201 files. The remaining steps ran
  separately with a private pytest cache.
- `pnpm.cmd test:python` passed 1,361 cases with two skipped, including
  all 32 release graph cases. `pnpm.cmd test:typescript` passed 212 shared,
  1,146 EPUB, 1,436 desktop, 297 desktop Node and four root Node cases.
  `pnpm.cmd build:portable` passed. The earlier aggregate exit remains
  recorded separately from these successful continuation steps.

### Regression comparison

The same controller compared the original commit with the full 43-path
source, test, release and guidance snapshot
`e166a0f0fc4f7846ce3d2474a63df996c5de62cf00ad9bde09a9229f4552a9df`,
including six untracked files, before the plan and evidence closeout.
The comparison found the intended selector and authority changes and
no new static regression. It traced stale metadata rejection, partial-write
recovery, protocol separation, retained-root controls, NSIS and the
weekly planner. The Windows planner results above and the native evidence
below address the runtime questions left by that inspection.

### Native replay

The release-locked tests took local copies through the actual native
verifier, join, extraction, staging and promotion code. The hook supplied
the three published parts and six exact model files from private absolute
`VOXLEAF_V9_PARTS` and `VOXLEAF_V9_MODELS` paths. Each run used a clean
temporary profile. They exercise cancellation of a partial transfer and
explicit confirmation before retry.

- `pnpm.cmd test:chatterbox:v9:local-admission` passed one selected case
  in 902.74 seconds. All nine files verified. VF-0038 and VF-0043 exercised
  a locked cleanup file, failed Check, repair and retry without a second
  acquisition. Rediscovery, protocol v1 integrity and explicit removal
  passed. The retained v7 sentinel survived cancellation and acquisition
  until removal. The unrelated sentinel survived removal.
- At the user's request the command sequence stopped before its second
  test. A reserved log path prevented that launch. The first test had
  returned 0. The [source review](../../../development/findings/audits/2026-12-11-chatterbox-v9-admission.md)
  records two maintenance candidates. The bounded probe's default output
  path and recovery reporting under destination contention are separate
  from the native replay. Neither affected the public receipt.
- `pnpm.cmd test:chatterbox:v9:local-acquisition` then passed one selected
  case in 734.39 seconds. The admitted interpreter reported filelock 4.3.0.
  Spanish and English produced 4.08 and 3.60 seconds of bounded PCM.
  Cancellation took 312 and 250 ms respectively. Both probes reported
  zero network attempts and zero audio files written. Post-inference
  integrity and owned removal passed. The receipt is
  `m5-integrated-acquisition.log` in private scratch.
- `pnpm.cmd test:chatterbox:v9:native-loader` passed one selected case.
  The private loader verified all 13,139 manifest entries, loaded the
  expected Torch 2.9.1+cu128 and private DLLs without initializing CUDA,
  and rejected missing and invalid DLL controls.
- `pnpm.cmd test:chatterbox:v9:native-startup` passed one selected case.
  The production supervisor prepared both languages sequentially and
  delivered 487,680 and 495,360 PCM bytes. Cancellation took 230 and
  235 ms. Both observations showed zero network attempts and zero
  audio writes. Final runtime integrity passed. These two commands used
  the exact distribution directory as `VOXLEAF_V9_RUNTIME`, a disposable
  `VOXLEAF_V9_SCRATCH` and the same six local model files where required.

These are synthetic checks on one Windows host. They do not establish
general performance, full live delivery or human audio quality. The
[earlier English process exit](local-package-r2.md) remains unexplained.
The hosted checks on the admission commit follow its authorized push.
