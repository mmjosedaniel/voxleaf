# ADR-0085. Keep the v9 build identity across a new delivery

## Status

Accepted. The [release assessment](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/docs/development/release-security-and-distribution.md#optional-chatterbox-acquisition-boundary)
records the new delivery and the checks on the installed client.

## Context

The original release and build shared commit
`1283448f9b9635a730cb86f9a2fd7948576786a6`. The standalone repository
preserves the [frozen inputs](ADR-0080-standalone-source-provenance.md)
without that history. Existing clients still request the three URLs in
the [v9 manifest](../../../services/tts/release/optional/chatterbox/optional-package-manifest-v9.json).
The same URLs can serve the original bytes from a new release.

## Decision

Keep the original build commit, preparation review, source and lock digests,
runtime manifest, archive, file count and ordered part identities.
Use `publication-v9.json` and `runtime-package-evidence-v9.json` from
`7e1cd3c` as the original comparison inputs. A change in any runtime byte requires a
separately reviewed successor under [ADR-0079](ADR-0079-chatterbox-v9-distribution.md).

The new tag must resolve to the reviewed preparation commit in the public
history. Before publication the [v9 authority](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/src/voxleaf_tts/packaging/chatterbox_v9_authority.py)
still checks the complete historical receipt. Only that identity predates
independent tag evidence. After authorized publication, compare the public
release with the publication result and resolve the tag separately.
Record the reviewed delivery commit, release ID, timestamp and three asset
IDs in part order in a subsequent change. Require both the API target and
resolved tag to match that commit. The [refresh](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/docs/development/dependencies.md#authorized-publication-refresh)
records the resolved commit for offline verification and leaves
`runtimeBuildCommitSha` and its review unchanged.

## Consequences

No client update, migration, new host or fallback is required for identical
parts at the pinned URLs. Preserve protocol v1, `cb/9`, separate model
downloads, consent, verification and rollback. A draft, a conflicting tag,
an incomplete set or a mismatch stops distribution. Preserve verified
installations and the original release. Keep actual availability in the
[release assessment](../../development/release-security-and-distribution.md#current-assessment).
