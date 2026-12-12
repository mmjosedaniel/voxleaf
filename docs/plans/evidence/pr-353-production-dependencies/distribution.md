# PR 353 distribution recipe and artifact

Review input for `P353-DIST-R1` on top of `7f9cf81f13a0e1cd9d9c3fdc100fe09514bdd677`.
This record covers the archive built for the proposed prerelease. The
[earlier local ZIP](local-package-r2.md) is ineligible for distribution.
See [ADR-0079](../../../architecture/decisions/ADR-0079-chatterbox-v9-distribution.md).

## Host and recipe

Windows x64, Node 24.18.0, pnpm 11.15.1, uv 0.11.29, CPython 3.12.10,
RTX 5060 Laptop GPU. The active branch was clean at entry. The plan was
the only coordinator edit before the pre-edit comparison. The same
controller found only the expected release field change in the recipe,
matching authority and tests. Git, service modules, model and publication
boundaries were checked separately.

The host ran
`uv run --project services/tts --locked pytest services/tts/tests/test_chatterbox_v9_preparation.py -k "release or own_layout or acquisition_dispatch or local_receipt" -q --tb=short`.
Two cases failed and eight passed before the edit. All ten then passed.
The loader rejects the local-only shape, a different tag or repository,
and false publication claims. V7 retains its tag and v8 its local recipe.
V9 acquisition and reconciliation stay unavailable at this checkpoint.

- `pnpm.cmd package:chatterbox-optional:v9:write-source` changed only
  `runtimeRelease`. Its exact repository is `mmjosedaniel/voxleaf` and tag
  `chatterbox-runtime-v9`. Recipe SHA-256 is `5e288f37ba638aadd67921664307cdf312f01d8269506a439ae03a31e3d0fdb3`.
  The dependency lock retains SHA-256 `9e8384b06fe11075d463e5bd8058478648634cb66fff38111caebe40452843b1`.
- Source checks `pnpm.cmd package:chatterbox-optional:v7:check-source`,
  `pnpm.cmd package:chatterbox-optional:v8:check-source`,
  `pnpm.cmd package:chatterbox-optional:v9:check-source` and
  `pnpm.cmd package:chatterbox-optional:v7:check-acquisition` passed.
- `pnpm.cmd test:chatterbox:v9:preparation` passed 143 tests.
  `pnpm.cmd test:python` passed 1,327 with two skipped.
  `pnpm.cmd format:check:python`, `pnpm.cmd lint:python`,
  `pnpm.cmd typecheck:python` (198 files) and
  `pnpm.cmd format:check:typescript` passed.
- `pnpm.cmd audit:chatterbox:v9` passed with 75 scanned and the same
  four URL skips. The active graph still points to v7 at this checkpoint.

## Exact local build

`pnpm.cmd package:chatterbox-optional:v9 --output-root $root` passed using
the fresh ignored `tmp/p353s` root as an absolute path. The three parts
below are the only release assets in scope. Neither local receipt flag
claims publication or admission.

| Output | Bytes | SHA-256 |
| --- | ---: | --- |
| Joined ZIP | 5031935515 | `84aeab013c82746531032f710a26c6993295f8bb16eb7118e97088815a8e7a62` |
| `voxleaf-chatterbox-runtime-v9.zip.part-001` | 1900000000 | `ec0610db3462fe28434eb0e2f6d9605fe3ca0e5a5a1f751f128640bf2de3e421` |
| `voxleaf-chatterbox-runtime-v9.zip.part-002` | 1900000000 | `64ecedf0f57e9d7e278e124b1bcf030808ff921bb65e1158fc667e6b39ca0be1` |
| `voxleaf-chatterbox-runtime-v9.zip.part-003` | 1231935515 | `31df176b90870e740e6ac240b7101580c2b37397f34ddb3d2d66a62cbb55612c` |

Runtime manifest SHA-256 `dc3a35119b505b44e1ec640d9b2ae099b35cb1211b7760f247f6870dced51e76`.
The installed runtime has 13,140 files and 5,028,364,731 bytes. All 79 installed
versions, four direct URL and hash pairs, PerTh reference, six separate
model copies, nine service sources and C05 identity matched. Comparing the
13,139 manifest entries with the approved local build found only the
distribution recipe and 20 `RECORD` files for 25 verified build-environment
wrappers excluded from the archive.

## Content and execution

The private ZIP inspection checked membership, sizes, model names and
digests, media extensions, local profile markers and credential patterns in
files under 8 MiB. The three authorized upstream assets matched both the
manifest and the installed dependency records. Both upstream MIT licence
blobs matched the included notice with the documented newline difference.
The tokenizer licence was present. The initial scan stopped on four possible
matches. A targeted check accounted for each. Two were the public repository
owner in the tracked licence and recipe. Two were substrings in Pillow's
embedded font and a SciPy HiGHS symbol. The installed wheel records matched.
No user material was identified. This check does not certify all third-party
code or turn the four audit skips into scanner coverage.

The embedded interpreter ran with isolated caches, offline flags, no bytecode
writes and verified model copies. The following checks exited 0.

- `pnpm.cmd test:chatterbox:v9:identifiers` passed all 52 cases, with 16
  exact acceptances, 36 expected rejections and 36 ordinary continuations.
  The combined-field comparison passed all 26 vectors.
- `pnpm.cmd test:chatterbox:v9:security --temporary-root $scratch`,
  `pnpm.cmd test:chatterbox:dependency-security`,
  `pnpm.cmd test:chatterbox:runtime-security` and
  `pnpm.cmd test:chatterbox:v7:security` passed, including the real lock
  and retained msgpack controls.
- `pnpm.cmd test:chatterbox:runtime-smoke --package-version 9 --models $models --language es`
  produced 403,200 PCM bytes and cancelled in 344 ms. With `--language en`
  it produced 307,200 bytes and cancelled in 266 ms. Both synthetic runs
  passed on the first attempt. Neither observed network attempts or audio
  writes. The earlier English failure on a different archive remains
  unexplained. These checks do not establish installed delivery.
- `pnpm.cmd package:chatterbox-optional:v9:check-local --output-root $root`
  verified the tree, source, lock, archive and ordered parts after both probes.
  The local result was `current-unpublished-unadmitted`.
