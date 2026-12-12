# PR 353 corrected local v9 observations

This record covers the correction requested in [P353-PKG-R1](package-review-r1.md).
Keep the [earlier measurements](local-package.md) for comparison.
The current [plan](../../active/pr-353-production-dependencies.md) covers
local preparation only. The ordinary release still uses v7.

## Reproduction and checks

The checks ran in normal Windows x64 PowerShell with Node 24.18.0, pnpm
11.15.1, uv 0.11.29 and Python 3.12.10. The following command reproduced
five failures and one passing control before the production edit. All six
passed after it.

```powershell
uv run --project services/tts --locked pytest services/tts/tests/test_chatterbox_v9_preparation.py services/tts/tests/test_chatterbox_v8_preparation.py -k "perth or own_layout or prepared_successor" -q --tb=short
```

The previous v9 recipe repeated the historical PerTh reference from v7.
The v9 lock, component inventory and installed package already used the
same archive. Only the new recipe needed a different source reference.
The new tests check that the sole approved archive agrees with the recipe
and reject stale provenance, a different revision and a different host even
when the stored lock digest is updated.

- `pnpm.cmd package:chatterbox-optional:v9:write-source` reproduced the new
  recipe SHA-256 `a4ac81ff9dedc4e44ac49b22aea771c21516f02769e2d34ad90017afa87f8e54`.
  The archive and source both identify `ce86c49d029f42272c1902eccb675556b9ed2330`.
  The lock still has SHA-256 `9e8384b06fe11075d463e5bd8058478648634cb66fff38111caebe40452843b1`.
- `pnpm.cmd package:chatterbox-optional:v7:check-source`,
  `pnpm.cmd package:chatterbox-optional:v7:check-acquisition`,
  `pnpm.cmd package:chatterbox-optional:v8:check-source`,
  `pnpm.cmd package:chatterbox-optional:v9:check-source` and
  `pnpm.cmd inventory:release:check` passed. V7 and v8 recipes are byte-identical
  to HEAD. The first C05 build failed `pnpm.cmd package:chatterbox-optional:v9:check-local --output-root $old`
  with `chatterbox-package-source-invalid` at the recipe comparison.
- `pnpm.cmd test:chatterbox:v9:preparation` passed 139 tests.
  `pnpm.cmd test:python` passed 1,323 with two skipped.
  `pnpm.cmd typecheck:python` passed on 198 files.
  `pnpm.cmd format:check:python` passed on 202 files after one line wrap
  was corrected. `pnpm.cmd lint:python` and `pnpm.cmd format:check:typescript`
  passed.
- `pnpm.cmd audit:chatterbox:v9` exited 0 with 75 packages scanned.
  The scanner still skips Chatterbox, PerTh, Torch and Torchaudio. Checking
  their URL hashes does not extend advisory coverage.
  `pnpm.cmd audit:chatterbox:v7` and `pnpm.cmd audit:release` exited 1 on
  the same 30 filelock 4.2.1 advisories. Node, Rust, base service and Piper
  passed. The earlier Rust formatting, lint, two test variants and graph
  results apply to unchanged native, inventory, scanner and toolchain inputs.
  This correction changed no dependency version or release selector.

## Rebuilt package

The preliminary assembly started before the one-line formatter change.
The Python syntax trees and non-whitespace bytes matched. For the final
checks, `pnpm.cmd package:chatterbox-optional:v9 --output-root $root`
ran again with the formatted authority and a fresh output directory.
`$root` is the absolute path of the ignored `tmp/p353f` directory.
The earlier C05 build used `$old` at `tmp/p353c`.

| Final local output | Bytes | SHA-256 |
| --- | ---: | --- |
| ZIP | 5031935484 | `0888dd7ecfa421210aba4f500a89bd5fd3bdad4d05363d27b1efc92a78052312` |
| Part 1 | 1900000000 | `80c3137959aed76fa21b8ffa806d3f2b0dfcb00ed126a78a364adebd1dbcecd8` |
| Part 2 | 1900000000 | `64ecedf0f57e9d7e278e124b1bcf030808ff921bb65e1158fc667e6b39ca0be1` |
| Part 3 | 1231935484 | `2234ad41f287cd5d458da2fb629b4745a476e1d307c314c8182d3020572171a9` |

The runtime manifest SHA-256 is `9ddfeadc292c04405188c1a68e1a1b54c8b793c0e37f71ce4233efdfd7692142`.
The tree contains 13,140 files and 5,028,364,700 bytes including that manifest.
All 79 installed versions, the four direct URLs and hashes, the MIT licence
for filelock 4.3.0 and the six isolated model copies matched. The local
receipt records `published: false` and `admitted: false`.

A comparison of all 13,139 file entries against the first C05 assembly found
a new recipe and 20 Python `RECORD` files with changes. The differing rows
matched the hashes and sizes of 25 wrappers in the two build environments.
Those wrappers are absent from both local archives.
All nine service files retain their C05 build hashes. Only the generated
schema differs from the first build that still had the identifier defect.

## Final interpreter

The [configured probes](../../../development/testing.md#local-chatterbox-v9-validation)
used isolated caches and verified copies of the models, with the new
embedded interpreter first on PATH, bytecode disabled and offline model
flags set. All requests were synthetic.

- `pnpm.cmd test:chatterbox:v9:identifiers` passed 52 checks across
  `requestId` and `segment.sessionId`. All 16 accepted values matched.
  All 36 invalid requests were rejected and their 36 ASCII retries passed.
  The original combined-field comparison also passed all 26 vectors.
  An isolated copy passed the same 52 checks, then failed before decoding
  when its manifest was given the pre-C05 schema hash. The original
  manifest stayed unchanged.
- `pnpm.cmd test:chatterbox:v9:security --temporary-root $scratch` passed
  contention, reacquisition and read/write lock checks with filelock 4.3.0
  and the setuptools 84.1.0 controls. `pnpm.cmd test:chatterbox:dependency-security`,
  `pnpm.cmd test:chatterbox:runtime-security` and
  `pnpm.cmd test:chatterbox:v7:security` passed, including the six
  msgpack 1.2.3 retained-byte checks.
- On an RTX 5060 Laptop GPU,
  `pnpm.cmd test:chatterbox:runtime-smoke --package-version 9 --models $models --language es`
  produced 418,560 finite PCM bytes and cancelled in 359 ms. The same
  command with `--language en` produced 368,640 bytes and cancelled in
  390 ms. Both runs passed on the first attempt for this archive, with
  zero observed network attempts or audio writes. The unexplained Windows
  exit `0xC0000005` during the first English attempt on the earlier C05
  build remains recorded. Its isolated retry and bilingual repeat passed.
  This evidence does not establish general reliability.

After both language checks,
`pnpm.cmd package:chatterbox-optional:v9:check-local --output-root $root`
returned `current-unpublished-unadmitted` for the same tree, archive, ordered
parts, recipe, lock and receipt. These checks cover local preparation.
They do not establish installed desktop behavior, publication or admission.
