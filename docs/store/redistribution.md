# Redistribution review for the unsigned Windows candidate

**Review required before distribution.** This is an evidence map for the
[EXP-0037 package](../plans/EXP-0037-store-privacy-and-listing.md#execution-record).
A license label, a file inside an MSIX or a free price alone cannot
establish a right to distribute through the Store.

## Inventory and notices

The package contains the [306-entry inventory](../../services/tts/release/component-inventory-v1.json)
under `resources/release/`. Its three lock hashes match the checkout.
The [runtime manifest](../../services/tts/release/core/runtime-manifest-v1.json)
covers 2,019 files under `resources/tts/voxleaf-piper-core-v1/` (the core).
All 24 entries in the core inventory match their counterparts. Build and
lock entries can overestimate code delivered to readers.

| Scope | Evidence in this MSIX | Remaining work |
| --- | --- | --- |
| VoxLeaf | Both `resources/notices/VOXLEAF-MIT.txt` and the copy under core `notices/` match [LICENSE](../../LICENSE). | Keep this notice with copies of the app and original sample. |
| Native | 271 Cargo entries including VoxLeaf. 256 in the Windows normal/build graph and 15 retained outside it. | Identify distributed portions and preserve all applicable copyright, attribution, license and source notices. |
| Frontend | Seven npm entries. React, React DOM, scheduler and xmlchars use MIT, @tauri-apps/api offers Apache-2.0 or MIT, @zip.js/zip.js uses BSD-3-Clause and saxes uses ISC with inherited notices. | Include the complete applicable texts for the bundled frontend, including inherited terms. |
| Python | CPython 3.12.10 embedded license matches `runtime/LICENSE.txt`. All 14 installed distribution names and versions match the core inventory. | Review the actual license trees as well as the shorter [notices](../../services/tts/release/core/THIRD-PARTY-NOTICES.md). |
| Voices | Six files across two voices. Each has an ONNX model, configuration and model card matching the [source pins](../../services/tts/release/core/source-manifest-v1.json). | Confirm model and training rights separately below. |
| Fonts | Four entries in the [font record](../../apps/desktop/public/fonts/provenance.json). Literata, EB Garamond, Source Sans 3 and Atkinson Hyperlegible Next each have two original TTFs and one OFL notice. | Preserve `resources/notices/fonts/provenance.json` and all four family `OFL.txt` files. Keep [OFL 1.1](https://openfontlicense.org/open-font-license-official-text/) terms accessible. Georgia is supplied by the system. |

### Native and frontend follow-up

The inventory marks the 271 Cargo and seven npm entries pending M011
license/provenance fulfillment. The inventory is not a complete notice
collection. A local working archive gathers possible texts for review.
It does not change the package or clear those flags.

- Matched all 270 registry crate archives to Cargo checksums and the
  inventory. Found standard top-level license material in 260. For the
  others, checked the recorded revisions of
  [alloc-stdlib](https://github.com/dropbox/rust-alloc-no-stdlib/blob/ae42d22078b98549e987d2f03d12df7b984fde47/LICENSE),
  [four UNIC crates](https://github.com/open-i18n/rust-unic/blob/5878605364af97a3358368a6eaef02104af2e016/LICENSE-MIT),
  [unic-ucd-ident](https://github.com/open-i18n/rust-unic/blob/8a6ce83063d90b91ae2ce59eddb803edd393fca9/LICENSE-MIT),
  [webview2-com and sys](https://github.com/wravery/webview2-rs/blob/b74dc5e2b394044bea5191052868ce7a106c202c/LICENSE),
  [webview2-com-macros](https://github.com/wravery/webview2-rs/blob/dffa41a8a46d3f5565eefbff2de57d38d399f158/LICENSE)
  and the MPL headers in the selectors source.
- Matched npm names and versions locally and checked the recorded integrity
  values against the pnpm lock. Six installed packages had root notices.
  Preserve the complete [saxes 6.0.0 license](https://github.com/lddubeau/saxes/blob/v6.0.0/LICENSE).
  This comparison does not independently verify npm tarballs.
- Check compound terms for brotli, dpi and unicode-ident, Unicode data,
  bundled libraries and any required [Apache notices](https://www.apache.org/licenses/LICENSE-2.0).
  Review [MPL 2.0 section 3.2](https://www.mozilla.org/en-US/MPL/2.0/)
  for cssparser 0.36.0, cssparser-macros 0.6.1, dtoa-short 0.3.5,
  option-ext 0.2.0 and selectors 0.36.1. All five exact crate archives
  are in the local review copy. Identify changes and make applicable source
  available to recipients with clear directions.

### Speech runtime and sources

- Check the core's `notices/python/` alongside `runtime/Lib/site-packages/`.
  The latter contains ONNX Runtime's LICENSE and ThirdPartyNotices.txt
  and protobuf's LICENSE. NumPy carries multiple notices. FlatBuffers
  25.12.19 declares Apache 2.0 in METADATA without a separate license in
  its dist-info. An Apache text elsewhere does not resolve attribution on
  its own. Check notices and bundled native code for these and attrs,
  jsonschema, jsonschema-specifications, packaging, pathvalidate,
  referencing, rpds-py, typing-extensions and the VoxLeaf adapter.
- [Piper 1.8.0](https://pypi.org/project/piper-tts/1.8.0/) uses
  GPL-3.0-or-later. Check the [fulfillment note](../../services/tts/release/core/PIPER-SOURCE-FULFILLMENT.md)
  and both GPL texts under core `notices/`. The two archives under
  `sources/` match the pinned sizes and SHA-256 values. Piper
  `639388b6317fc4731e91d53da42aea68fd4166ff` includes Python source,
  the C bridge and CMake pin for eSpeak NG
  `724808c5a83f9ef95fdd0db886ba7ba537ff224a`. The eSpeak NG archive
  includes C source and build files. Both COPYING texts match the
  notices after line-ending normalization.
- Check [GPLv3 sections 5, 6 and 10](https://gcc.gnu.org/onlinedocs/libstdc%2B%2B/manual/appendix_gpl.html)
  with a qualified reviewer. Assess the combined work, local pipes,
  linked phonemizer, adapter, build scripts, installation information
  where relevant, corresponding source and possible Store restrictions.
  Process separation alone cannot settle these questions.
- Under `voices/en/` and `voices/es/`, Joe (en_US) and Davefx (es_ES)
  each use a 63,201,294-byte medium model, 22,050 Hz, one speaker.
  Compare each MODEL_CARD with the [pinned voice repository](https://huggingface.co/rhasspy/piper-voices/tree/0d907f158acc877ddeebcbf827659ee13bea8bcd)
  and its [MIT notice](../../services/tts/release/core/PIPER-VOICES-MIT.txt).
  Both cards cite CC0 datasets and fine-tuning from US English Lessac
  medium. Obtain confirmation for both sets of weights, the base model,
  speaker rights, marketing use, attribution and applicable markets.
  Do not imply an endorsement.

## Recipient access and artwork

A developer could read the extracted package and the separate review copy.
Access by an ordinary Store recipient remains **unverified**. Avoid asking
users to change WindowsApps permissions. Agree on a durable, versioned
way to supply complete notices and applicable sources alongside the binary
at no extra charge. Before distribution, ensure an ordinary recipient can
find the directions, open the notices, obtain both exact source archives
and any additional required source and rebuild information. Compare hashes
and test access under the same conditions as the release. Have the owner
approve the final delivery method and retention period. The internal
review ZIP is incomplete for this purpose and must stay private.

The [sample text](../portfolio/sample/) is original project material under
MIT per the [portfolio guide](../portfolio/try-voxleaf.md). The captures
show only that sample and the candidate UI. The [tile and artwork](listing.md#desktop-images-and-localized-captions)
use project artwork and original vector shapes, without third-party photos,
quotes, stock imagery or audio clips. Confirm brand, icon, font rendering,
screenshots, sample and promotional rights with the owner under
[Store policy 11.2](https://learn.microsoft.com/en-us/windows/apps/publish/store-policies#112-content-including-names-logos-original-and-third-party)
and applicable agreements. The [remaining declarations](README.md#product-declarations)
also apply to a free private build.
