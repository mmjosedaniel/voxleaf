# ADR-0043: Freeze verified official Chatterbox acquisition

## Status

Accepted on 2026-08-01 for the separation of model data and runtime
acquisition. The v2 release and its withheld state are historical.
[ADR-0050](ADR-0050-promote-ordinary-chatterbox-acquisition-and-retire-validation-overlay.md)
enabled downloads in earlier clients. [ADR-0079](ADR-0079-chatterbox-v9-distribution.md)
defines the v9 runtime and rollback. [ADR-0087](ADR-0087-prioritize-piper-for-the-first-stable-release.md)
retired downloads from the app.

## Context

The first native optional-profile lifecycle withheld end-user acquisition.
Its historical manifest assumed
one VoxLeaf-hosted archive containing runtime and model weights. Republishing
the approximately 3.21 GB approved model set is unnecessary because the public
official Hugging Face repository exposes the exact revision-pinned files.

Direct model download alone is insufficient. VoxLeaf still needs a reviewed,
bounded runtime that does not require system Python, `pip`, Git, administrator
rights, or remote code from the model repository. GitHub Releases permits
multiple assets below 2 GiB while local hashes can remain the integrity
authority.

## Decision

Acquire six verified model files from the pinned `ResembleAI/chatterbox`
revision `5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18`.
Acquire the VoxLeaf runtime separately as bounded, ordered release parts.
Native code owns the URLs, filenames, sizes, SHA-256 values, ceilings,
redirects, staging paths and complete installed identity.

The [original acquisition design](../chatterbox-official-acquisition-authority-v2.md)
used a withheld v2 manifest. Follow the
[archived acquisition boundary](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/docs/development/release-security-and-distribution.md#optional-chatterbox-acquisition-boundary)
for live checks, consent, verification and activation. Piper remains
independently releasable.

## Consequences

- VoxLeaf does not need to republish official Chatterbox model weights.
- Model provenance and runtime execution authority remain separate.
- The native implementation must support a verified runtime archive composed
  of bounded parts plus six independently verified model files.
- Signed CDN redirects are permitted only through a strict HTTPS host/count
  policy and never become integrity authority or persisted data.
- Runtime publication requires maintainer authorization and is a real release
  gate. Absence of published assets truthfully withholds Chatterbox rather than
  weakening the installer or requiring developer tools.
- Optional Chatterbox failure cannot block, replace, or mutate Piper core.

## Alternatives considered

- **Retain one VoxLeaf archive with model weights.** Rejected because it
  duplicates the official public model data and creates a needlessly large
  hosted artifact.
- **Install the runtime from PyPI on the user's computer.** Rejected because it
  would require installer-like package resolution/execution, broaden network
  trust, and risk depending on system tooling.
- **Download a Hugging Face repository snapshot.** Rejected because it admits
  unexpected and potentially executable repository content.
- **Use a mutable branch, tag, or latest release.** Rejected because it breaks
  result lineage and makes later substitution indistinguishable from the
  evaluated package.
- **Enable model download before a runtime exists.** Rejected because partial
  model data has no product value and creates storage/network behavior without
  an installable profile.
