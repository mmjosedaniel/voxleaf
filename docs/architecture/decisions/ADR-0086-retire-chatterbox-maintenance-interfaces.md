# ADR-0086. Retire obsolete Chatterbox maintenance interfaces

## Status

Accepted on 2026-12-14 for [EXP-0015](../../plans/completed/EXP-0015-retire-obsolete-chatterbox-tooling.md).
This supersedes preservation of historical generators in
[ADR-0062](ADR-0062-admit-filelock-setuptools-chatterbox-v6.md) and
[ADR-0064](ADR-0064-admit-msgpack-chatterbox-v7.md) only for retired tooling.
Publication identities and historical evidence remain immutable.
[ADR-0087](ADR-0087-prioritize-piper-for-the-first-stable-release.md)
later retired the remaining Chatterbox tooling. The commands below
describe the [archived source](../../archive/multi-engine-narration.md#choose-a-snapshot).

## Context

The ordinary release at the time used [v9](ADR-0079-chatterbox-v9-distribution.md).
Before this change, unversioned package commands selected v2 and the smoke
probe defaulted to v5. Both defaults could exercise the wrong dependency
graph. The maintainer wheel exposed the historical builders, even though
packaged services excluded them. The earlier [export review](../../plans/completed/EXP-0011-tts-maintainer-simplification.md)
kept those interfaces pending an explicit decision.

## Decision

Retire the v2, v3, v5, v6 and v7 maintenance commands, release generators,
exclusive Python exports and unversioned package aliases. Retire the historical
dependency reproduction modes. Require an explicit supported package version
before building or checking a local package. Require explicit v9 for the smoke
probe. A missing or retired choice must fail before changing any output.

Keep v4 for adapter layout checks and [v8](ADR-0078-version-chatterbox-provider-loss.md)
for the opt-in protocol v2 candidate. Only v9 has an active acquisition writer.
Retain inherited source and lock checks, the v2 acquisition input and v3
derivation, [frozen sources](ADR-0080-standalone-source-provenance.md),
notices, original records and [delivery checks](ADR-0085-chatterbox-v9-delivery-provenance.md).
Exercise shared rollback and probe failures through supported callers.

## Consequences

Maintainer automation must select a [supported package version](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/docs/development/tts-service-organization.md#chatterbox-package-commands)
explicitly. The [command inventory](../../plans/completed/EXP-0015-retire-obsolete-chatterbox-tooling.md#command-and-consumer-decisions)
lists the retired commands and the checks that remain. Historical
recipes and measurements remain inspectable. Recreating old publications or
regenerating their receipts requires the original tooling at `7780331`.
No compatibility alias may silently redirect old automation to v9. Native
admission, preservation on cancellation and explicit owned-root cleanup remain
unchanged. This decision grants no permission to modify public assets.
