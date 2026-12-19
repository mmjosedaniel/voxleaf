# ADR-0091 · Offline book fonts and appearance v2

## Status

Accepted for the development reader. Extends [ADR-0011](ADR-0011-bounded-web-storage-reader-state.md)
and [ADR-0088](ADR-0088-reader-and-narration-controls.md).

## Context

Readers need a choice of typefaces without granting access to their system
font collection or contacting a font service. Font metrics change line breaks
and can displace the visible passage after a saved location has been restored.

## Decision

Offer **Font** before text size under **Settings → Reading**. Use the chosen
family for publication text, headings, quotations and links. Keep code
monospaced and leave controls, the player and Contents independent.

| Stored ID | Family | Source |
| --- | --- | --- |
| `georgia` | Georgia | System, then Times New Roman and generic serif |
| `literata` | Literata | Local variable faces, 200–900 |
| `eb-garamond` | EB Garamond | Local variable faces, 400–800 |
| `source-sans-3` | Source Sans 3 | Local variable faces, 200–900 |
| `atkinson-hyperlegible-next` | Atkinson Hyperlegible Next | Local variable faces, 200–800 |

Keep the original upright and italic TTFs and each full SIL OFL 1.1 notice
from [Google Fonts at the recorded revision](https://github.com/google/fonts/tree/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl).
The [manifest](../../../apps/desktop/public/fonts/provenance.json) records
paths, weights, sizes, hashes and copyright. Preserve Adobe's reserved
name “Source” and both the notice and embedded copyright. Neither convert
nor subset the files. Use [Georgia from the system](https://learn.microsoft.com/en-us/typography/fonts/font-faq).
Never redistribute Windows font files. Include the notices in the local
frontend and as readable Windows resources outside the Piper core.

Store the five IDs as a closed `fontFamily` field in the global
`voxleaf.reader.preferences` v2 envelope. Decode a valid v1 into memory
with Georgia and retain the four earlier values. Only an ordinary edit
writes v2. Preserve the 1,024 UTF-16 code unit bound, future-version
protection and memory-only recovery from storage failures. Keep the
position envelope and audible checkpoints unchanged.

Load the requested local faces on demand. Bound the wait and retain
readable fallback text on failure. Apply new metrics through the reader's
semantic reflow path. A delayed load must respect newer choices, user
scrolling, navigation, book identity and audible advancement. Reflow must
never seek, start or resume narration.

## Consequences

The original fonts add 4,743,684 uncompressed bytes plus notices and
metadata. They work without a CDN, a font installer or a CSP exception.
Preferences remain local to each app origin. No per-book profiles, custom
imports or system font enumeration are introduced.
