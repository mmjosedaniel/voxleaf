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

The maintainer packager selects a closed set of ten original module payloads
in frozen sources. It
checks the original sizes and SHA-256 digests. Seven modules are shared by
v2 and v3. The latter also needs two generated files. V9 replaces only the
generated schema with the C05 correction. These are source inputs, never a
fallback to the current development interpreter or unverified code.

## Consequences

Normal checks and builds use this checkout. Reproducing earlier experiment
lineage from scratch requires its historical repository. Keep those older
benchmarks separate from new measurements. Changes to the frozen inputs
require a new reviewed identity.

The installed reader still uses the exact [v9 distribution](ADR-0079-chatterbox-v9-distribution.md).
At export, the three runtime parts were hosted on a public GitHub release.
See the [current release assessment](../../development/release-security-and-distribution.md#current-assessment)
for availability. Before moving or restricting that host, admit a new
distribution, verify the local manifest, native URLs and published parts,
and check installed clients. [ADR-0085](ADR-0085-chatterbox-v9-delivery-provenance.md)
defines how to verify a new delivery of the unchanged v9 parts.
No installer, model weights, or release assets are embedded in this repository.
