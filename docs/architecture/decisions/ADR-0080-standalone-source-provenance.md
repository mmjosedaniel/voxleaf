# ADR-0080. Preserve verified inputs across the source history boundary

## Status

Accepted for the standalone source distribution.

## Context

Some benchmark checks compared historical Git revisions. The optional speech
packager read exact Python modules from those revisions. A checkout starting
with one root cannot recover their objects. Importing the old repository would
bring back private working records and make the new project depend on its archive.

## Decision

The published source snapshot keeps the reviewed inputs themselves. Before
export, check each accepted historical relationship in the source repository.
Pin the historical profile inputs and result identities independently, verify
the archived benchmark data and authority hashes, and keep Git validation for
new evidence. A pinned relationship records the original check. It cannot
independently reconstruct a missing commit graph.

The archived Chatterbox packager used a set of ten original module payloads.
The [source identity check](../../../services/tts/tests/test_chatterbox_sources.py)
verifies their sizes and SHA-256 digests. Versions 2 and 3 share seven
modules. Version 3 also needs two generated files. Version 9 replaces only
the generated schema with the C05 correction. Never substitute files from
the development interpreter or unverified sources for these inputs.

## Consequences

Normal checks and builds use this checkout. Reproducing earlier experiment
lineage from scratch requires its historical repository. Keep those older
benchmarks separate from new measurements. Changes to the frozen inputs
require a new reviewed identity.

At export, the installed reader used the [v9 distribution](ADR-0079-chatterbox-v9-distribution.md)
for optional Chatterbox narration. [ADR-0087](ADR-0087-prioritize-piper-for-the-first-stable-release.md)
retired that integration from the [current release](../../development/release-security-and-distribution.md#current-assessment).
GitHub still hosts the [three published parts](../../archive/multi-engine-narration.md#choose-a-snapshot)
for older clients. Before moving or restricting that host, admit a new
distribution, verify the local manifest, native URLs and published parts,
and check installed clients. [ADR-0085](ADR-0085-chatterbox-v9-delivery-provenance.md)
defines how to verify a new delivery of the unchanged v9 parts.
No installer, model weights, or release assets are embedded in this repository.
