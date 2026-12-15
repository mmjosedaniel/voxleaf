# ADR-0050: Promote ordinary Chatterbox acquisition and retire validation overlay

## Status

Accepted on 2026-08-04.
[ADR-0087](ADR-0087-prioritize-piper-for-the-first-stable-release.md)
ends ordinary acquisition while preserving the published v9 files.

## Context

ADR-0045 authorized a separately identified, unsigned validation build while
the ordinary manifest remained withheld. That limited channel made it possible
to validate acquisition on the only available compatible host, but it was not
the intended ongoing product topology.

The ordinary release path now has hash-bound representative compatible-host
evidence for install, cancellation, complete verified acquisition, Spanish and
English offline Chatterbox narration, restart, removal, Piper Spanish and
English narration, reacquisition, and uninstall.
The ordinary manifest is `downloadable` only after the renderer presents a
compatible profile and native code repeats the published host gate before
confirmation or network activity. The release-locked runtime compiles out
repository and environment fallbacks.

## Decision

[ADR-0045](ADR-0045-enable-local-chatterbox-acquisition-validation-build.md) records the historical validation build. This decision replaces
only its acquisition channel and validation overlay. The ordinary release
excludes the overlay configuration, script and separate build identity.
Trust, lifecycle and support requirements remain in force.

The ordinary release may acquire Chatterbox only after both live gates pass.
It must accept only the packaged Piper core or a verified installed Chatterbox
profile. A failed gate must reject before confirmation or network activity.

Runtime evidence v3 recorded the transition. See [ADR-0079](ADR-0079-chatterbox-v9-distribution.md)
for the later v9 distribution and the [archived matrix](../../archive/multi-engine-narration.md#requirements-for-archived-clients)
for its host requirements.
The ordinary Windows package evidence remains unsigned-local, with
`publicPublicationAllowed: false`; this decision grants neither a signature nor
general public publication authority.

## Consequences

- The current ordinary acquisition path is a compatible-host feature, not a
  universal hardware or performance claim.
- The optional package remains unbundled, consented, integrity-verified,
  bounded, removable, and locally executed.
- Piper remains usable whenever Chatterbox is absent, declined, cancelled,
  rejected, removed, or otherwise unavailable.
- Future signed public publication still requires separate external
  authorization and signature verification.
