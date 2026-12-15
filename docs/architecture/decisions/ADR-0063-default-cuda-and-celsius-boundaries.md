# ADR-0063: Correct default CUDA admission and Celsius numeric boundaries

## Status

Accepted on 2026-10-26. The 2026-11-09 device rule replaces enumeration
of all CUDA ordinals. The language rules below include the November corrections.
The CUDA rule applies only to archived clients.
The [Celsius rules](#celsius-normalization) still apply to Piper.

## Default CUDA device

Windows validates CUDA initialization and the visible device count, then
queries `cuDeviceGet` only for ordinal 0. The native supervisor inherits CUDA
visibility and order. Qwen uses `cuda:0` and Chatterbox uses the default device.
Admission checks its capability, LUID mapping and free memory. A missing or
ambiguous mapping fails closed. Secondary devices cannot qualify a different
GPU or invalidate a valid default. DirectML ranking and thresholds are unchanged.
Synthetic tests of device order do not establish physical multi-GPU behavior.

See [host report and admission](ADR-0065-validated-runtime-and-narration-boundaries.md#host-report-and-device-admission)
and the [archived GPU requirements](../../archive/multi-engine-narration.md#requirements-for-archived-clients).

## Celsius normalization

| Input | Current ES narration | Current EN narration |
| --- | --- | --- |
| `20 °C` | `veinte grados Celsius` | `twenty degrees Celsius` |
| `(20 °C),` | `(veinte grados Celsius),` | `(twenty degrees Celsius),` |
| `1,20 °C` | unchanged | unchanged |
| `1.20 °C` | unchanged | unchanged |
| `120 °C` | unchanged | unchanged |
| `1/20 °C`, `1:20 °C`, `1-20 °C`, `+20 °C`, `−20 °C` | unchanged | unchanged |

Code and unsupported semantic languages remain unchanged. Only standalone
accepted Celsius forms expand. Reject matches attached to numeric punctuation
without introducing a general number parser. Route current `narration-piper-v2`
Spanish through the mutable bilingual normalizer as English and Chatterbox
already do. Preserve historical `narration-v1`, `narration-piper-v1`, frozen
normalizers, corpora and hashes byte-for-byte. The historical unconditional
Spanish equivalence statement is amended only for invalid Celsius suffix
matches; accepted corpus output must remain identical.

### Ranges and signs

The current mutable normalizer preserves both endpoints of unsupported Celsius
ranges, including `20 °C–25 °C`, `20 °C – 25 °C` and `20 °C - 20 °C`.
Compact ASCII ranges were already protected. This applies bounded same-prose
context on both sides; an editorial dash without another Celsius endpoint does
not itself prohibit an accepted standalone form. Existing language/code barriers,
source ranges, limits and frozen v1 normalizers remain unchanged.

The mutable normalizer preserves both endpoints when either uses an attached
sign or a comma or dot decimal, as in `20 °C – 25,5 °C` and `20 °C–−5 °C`.
The guard uses the existing bounded same-prose lookahead. Standalone Celsius
expansion, editorial dashes, locator mapping and the frozen v1 authority keep
their existing rules.

The mutable normalizer must preserve the whole shared-unit range, including
`18–20 °C`, `18 - 20 °C`, English `8 – 20 °C` and Spanish `21 - 20 °C`.
The first endpoint must not expand independently through a lexical number rule.
Bounded same-prose, same-language context distinguishes these ranges from a
standalone signed value or an editorial dash. Existing two-unit signed/decimal
range protection, displayed text, exact source mapping and frozen v1 authority
remain unchanged.

The mutable Celsius guard accepts spaced binary U+2212 as a range separator and
reads the complete preceding numeric endpoint within the existing same-prose
budget. A decimal endpoint keeps shared-unit range protection. A dotted
identifier followed by an editorial dash leaves the standalone Celsius form
eligible for expansion. The existing unary sign rules and source spans still
apply.

## Consequences

Display text, locators and packing limits stay unchanged. Keeping the device
probe aligned with inference avoids adding a GPU selector. The bilingual
normalizer owns these corrections so historical corpora remain reproducible.
