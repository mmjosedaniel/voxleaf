# PR 353 local package observations

Local PowerShell, Windows x64, CPython 3.12.10, uv 0.11.29, Node 24.18.0,
pnpm 11.15.1 and RTX 5060 Laptop GPU. All paths below are relative to the
repository except where the commands require absolute paths. `$root` is the
absolute path to the ignored `tmp/p353c` workspace. No books, user installations
or remote publication were used. See the [preparation plan](../../active/pr-353-production-dependencies.md).

## Inputs

- The production graph uses the [v7 lock](../../../../services/tts/release/profiles/chatterbox-v7/requirements.lock)
  at `f9f3f707ae6ccb5d4a93919fad4265be70ed69dc2d93064f2384ba4f78565aed`.
  `pnpm.cmd package:chatterbox-optional:v9:lock` reproduced
  `9e8384b06fe11075d463e5bd8058478648634cb66fff38111caebe40452843b1`.
  Only filelock 4.2.1 became 4.3.0. The other 78 hash sets and pins match.
- `pnpm.cmd package:chatterbox-optional:v9:write-source` produced
  [the local recipe](../../../../services/tts/release/optional/chatterbox/source-manifest-v9.json)
  at `ba9429dfcd3e6cd9cd6e006ad7257df4d153c909353c27072a2b4b484d8ad1d1`.
  `pnpm.cmd package:chatterbox-optional:v9:check-source` passed. The entry
  point is `voxleaf_tts.chatterbox_service`.
- `pnpm.cmd audit:chatterbox:v9` returned zero findings among 75 scanned
  packages. Chatterbox, PerTh, Torch and Torchaudio are URL requirements.
  Their exact sources and SHA-256 digests agree with v7 and its inventory.
  This comparison cannot provide advisory coverage for those packages.
- `pnpm.cmd audit:release` and `pnpm.cmd audit:chatterbox:v7` still exit 1
  on 30 filelock advisories. Production still selects v7. No waiver or
  alternate release selector was used.

## Local artifact

The initial filelock-only build used `tmp/p353`. Its ZIP SHA-256 was
`2135dae1d1ee6beeab911e3aa82b9753c84d8514d7833b95fdcca3a80df0ffee`.
The package passed its original check, dependency probes and both language
smokes. The old schema disagreed with 5 of 26 common CCF-C05 vectors.
`pnpm.cmd test:chatterbox:v9:identifiers` reproduced the same five mismatches
independently at each field on that interpreter (10 of 52, exit 1). Its 34
post-rejection ASCII controls passed. After the resolver change, the new
`check-local` rejected that tree with `chatterbox-package-source-invalid`.
The superseded ZIP and parts were discarded after digest checks.

`pnpm.cmd package:chatterbox-optional:v9 --output-root $root` exited 0 in a
fresh output directory. The receipt records `published: false` and
`admitted: false`. Direct inspection of the new tree confirmed all 79 installed
versions, the filelock 4.3.0 MIT notice and the six model sizes and hashes
in the isolated test directory. The recipe and dependency lock matched the
initial build. Only `generated/protocol_schemas.py` changed among the nine
service modules. The other eight retain the original v3 hashes.

| Rebuilt output | Bytes | SHA-256 |
| --- | ---: | --- |
| ZIP | 5031935484 | `dbbd6bb0bc787a00e718d3ce278ac72792b6fc09bf504012148cbabe6349c155` |
| Part 1 | 1900000000 | `273eed90e1341ff97c9f4357f9a4c8efd61099d896e99300738e35275d803943` |
| Part 2 | 1900000000 | `64ecedf0f57e9d7e278e124b1bcf030808ff921bb65e1158fc667e6b39ca0be1` |
| Part 3 | 1231935484 | `50ad7131a705abf91a5a66b2779aa195bda053075558bec38230fcdee42706f7` |

The tree contains 13,140 files and 5,028,364,700 bytes. The runtime manifest
SHA-256 is `3bb3157f4aa7bcf789291c8fd85f3e1fd27b66574afb73eb856aa65862aa2f12`.
All parts belong to this local assembly only.

## Verification with the assembled interpreter

The [configured validation commands](../../../development/testing.md#local-chatterbox-v9-validation)
ran in PowerShell with the embedded interpreter first on PATH, no
`PYTHONPATH`, offline model flags, disabled bytecode and isolated caches.
The original six model files stayed in place. The probes used verified copies.

- `pnpm.cmd test:chatterbox:v9:identifiers` passed all 52 checks against
  the two identifier positions. The decoder accepted 16 and rejected 36
  with the expected reason. All 36 ordinary ASCII retries passed. The
  original combined-position comparison also passed all 26 vectors.
- As a separate negative control, a disposable copy of the interpreter and
  decoder passed the same 52 checks with its own runtime manifest. Replacing
  only that copy's manifest with the previous v9 manifest caused exit 1
  before decoding. Neither package was edited.
- `pnpm.cmd test:chatterbox:v9:security --temporary-root $scratch` passed
  the competing-owner, release, reacquisition and read/write controls on
  filelock 4.3.0 and the existing wheel checks on setuptools 84.1.0.
  The lock owners were in the same process.
- `pnpm.cmd test:chatterbox:dependency-security`,
  `pnpm.cmd test:chatterbox:runtime-security` and
  `pnpm.cmd test:chatterbox:v7:security` passed, including the retained
  msgpack 1.2.3 controls.

### CCF-C05 scope

The v9 resolver pins the original generated module at
`426ec7df2aa5d67d0aacfd2654035547985cdccd`. An offline comparison found nine
schemas reachable from the v1 control root in both registries. Only the
identifier pattern and its comment differ inside that graph. The host-profile
change in the same registry is outside it. No ordinary v7 decoder or v8
candidate selection is modified.

## Runtime observations

For each run, `pnpm.cmd test:chatterbox:runtime-smoke --package-version 9 --models $models --language <es|en>`
used a separate embedded Python process. No audio or model files are part
of these records.

| Attempt | Result | PCM bytes | Cancellation | Observed network attempts | Audio files written |
| --- | --- | ---: | ---: | ---: | ---: |
| Spanish | Pass | 418,560 | 406 ms | 0 | 0 |
| English | Process exited before reporting | Unknown | Unknown | Unknown | Unknown |
| English, isolated retry | Pass | 314,880 | 406 ms | 0 | 0 |
| Spanish, full repeat | Pass | 387,840 | 343 ms | 0 | 0 |
| English, full repeat | Pass | 322,560 | 343 ms | 0 | 0 |

The first English process exited with Windows status `0xC0000005` before
producing its observation. No matching Windows event established a cause.
The same command and inputs passed in isolation and then after Spanish,
without changing code, dependencies or model files. The complete first
integrity recheck passed after the isolated retry. The initial failure
remains unexplained. These synthetic observations establish neither a
reliability guarantee nor an installed desktop or performance result.

After the full repeat, `pnpm.cmd package:chatterbox-optional:v9:check-local --output-root $root`
again exited 0. It checked the same tree, source modules, recipe, lock, archive,
ordered parts and local receipt. The result was `current-unpublished-unadmitted`.
The production gate remains blocked. Publishing or admitting any artifact
requires a separate decision.
