# ADR-0079. Chatterbox v9 distribution boundary

## Status

Accepted for the separately published Windows x64 runtime and its native
admission. This supersedes the ordinary v7 selection in [ADR-0064](ADR-0064-admit-msgpack-chatterbox-v7.md).
The [published v9 files](../../archive/multi-engine-narration.md#choose-a-snapshot)
remain available to older clients. [ADR-0087](ADR-0087-prioritize-piper-for-the-first-stable-release.md)
retired Chatterbox from the current app.

## Context

The filelock pin in the immutable v7 graph fails the production audit.
[ADR-0064](ADR-0064-admit-msgpack-chatterbox-v7.md) protects that publication.
[ADR-0078](ADR-0078-version-chatterbox-provider-loss.md) reserves v8 for a
separate protocol v2 candidate. V9 keeps the v1 entry point and eight frozen
v3 modules. The generated registry supplies the CCF-C05 identifier correction.
The [v9 lock](../../../services/tts/release/profiles/chatterbox-v9/requirements.lock)
updates only filelock to 4.3.0 and its hashes. The PerTh reference must
identify the revision actually used by the locked archive.

## Decision

The recipe names `mmjosedaniel/voxleaf` and `chatterbox-runtime-v9`.
The tag identifies the reviewed preparation commit. A local receipt establishes
the build only. A non-latest GitHub prerelease may distribute only the three
approved runtime parts. A draft, a mismatched asset or the earlier local-only
recipe cannot serve as the release authority. Preserve earlier assets.

### Bundled dependency assets

For v9 this decision supersedes the blanket statement about absence of weights
in the historical [acquisition authority](../chatterbox-official-acquisition-authority-v2.md#runtime-delivery).
All six Chatterbox voice model files remain separate official-source downloads.
Only the following upstream model and sample audio resources are authorized.

| Path under runtime site-packages | Purpose | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| `perth/perth_net/pretrained/implicit/perth_net_250000.pth.tar` | PerTh watermark model | 37,429,684 | `a15bce457ebc53ce5e6c9c3f11df78cf7ee2bf9cdab0a798902135b4c4027670` |
| `s3tokenizer/assets/BAC009S0764W0121.wav` | Tokenizer example | 134,570 | `46dbc998c9d1d48111267c40741dd3200f2e5bcf4075f8c4c97f4451160dce50` |
| `s3tokenizer/assets/BAC009S0764W0122.wav` | Tokenizer example | 131,724 | `5760c7ace0923a499f605d373011c7aaf658e304a0999a493c63669c756384e1` |

Verify each file against its distribution's `RECORD`, the runtime manifest and
the approved digest. The [PerTh notice](https://github.com/resemble-ai/Perth/blob/ce86c49d029f42272c1902eccb675556b9ed2330/LICENSE)
matches the [Chatterbox notice](https://github.com/resemble-ai/chatterbox/blob/5de7a54aa4e5e2baadb0182dde554908b48b85c2/LICENSE)
apart from a terminal newline. The archive includes this Resemble AI MIT
text at `notices/python/chatterbox_tts-0.1.7.dist-info/licenses/LICENSE` and
the tokenizer licence at `notices/python/s3tokenizer-0.3.0.dist-info/LICENSE`.
Identify these resources and notices in the release notes. No personal
recording, generated narration, book, installer or additional model file is
authorized. The upstream resources stay out of Git.

### Admission and rollback

The original `chatterbox-runtime-v9` prerelease used preparation commit
`1283448f9b9635a730cb86f9a2fd7948576786a6`.
[ADR-0085](ADR-0085-chatterbox-v9-delivery-provenance.md) preserves that
build identity when a new delivery uses a different tag commit. See the
[current release assessment](../../development/release-security-and-distribution.md#current-assessment)
for download availability.
Bind its three ordered parts to the reviewed archive and runtime manifest.
The [acquisition manifest](../../../services/tts/release/optional/chatterbox/optional-package-manifest-v9.json)
selects `cb/9`, protocol v1, the corrected PerTh revision and the original
six model identities. The desktop resources, production scanner, inventory
and weekly Windows candidate resolver select the same v9 graph. The separate
opt-in v8 candidate keeps its v7 lock, v8 receipt and protocol v2.

Require existing host checks, consent, containment, byte limits and integrity
before promotion. Discovery and cancellation leave retained v2/v3/v5/v6/v7
roots alone. Explicit removal includes the owned roots. Never execute or
migrate older installations. If verification fails, withhold admission and
prepare a separately reviewed successor. Never replace the published parts,
enable an automatic downgrade or hide an advisory.

## Consequences

Preserve the upstream watermarker and the full checked dependencies.
Removing selected files would alter the installed distributions. Reject
unexpected media or model files. Existing local inference, cancellation and
explicit download rules remain in force. Public metadata does not establish
full HTTP delivery or installed desktop acceptance.
