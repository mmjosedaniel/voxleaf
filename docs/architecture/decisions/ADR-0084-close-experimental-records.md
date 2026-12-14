# ADR-0084. Verify published experiments as a closed archive

## Status

Accepted on 2026-12-14. This narrows the offline retention rule in
[ADR-0082](ADR-0082-retire-standalone-tts-evaluations.md), including the
unmeasured designs in [ADR-0072](ADR-0072-versioned-batch-cancellation-proof-and-safety.md)
and [ADR-0074](ADR-0074-customvoice-exact-screen-comparisons.md). It ends
maintenance of the historical readers described by
[ADR-0076](ADR-0076-prospective-benchmark-safety-evidence.md) and
the executable comparison requirement in [ADR-0033](ADR-0033-freeze-reader-settings-and-pitch-preserving-playback-authority.md),
[ADR-0035](ADR-0035-reopen-reduced-range-fee-free-playback-evaluation.md),
[ADR-0036](ADR-0036-freeze-reduced-range-fee-free-playback-authority-v2.md),
[ADR-0038](ADR-0038-reopen-boundary-deferred-playback-evaluation.md)
and [ADR-0039](ADR-0039-freeze-boundary-deferred-playback-authority-v3.md).

## Context

The standalone runners have no supported producer. Their validators still
model future trials, private raw data, candidate admission and alternative
playback backends. The reader uses a separate service, playback scheduler
and package validation. Maintainers still need to detect a substituted
result, a missing input or private content in the archive.

## Decision

Preserve the published measurements, failures, decisions and the inputs
that identify them. Apply [ADR-0080](ADR-0080-standalone-source-provenance.md)
to exact profile and result bytes, including historical commit pairs.
Check the linked schemas, candidate manifests, dependency locks, corpora,
normalization sources and written authorities. Use the original v6
normalizer as data. Check the archived summaries against their offline
schemas and the recorded outcomes, including the distinction between
machine measurements and listening controls. Retain the independent raw
output, content and privacy guards.

Close the standalone archive to new submissions. Retire the loaders,
trial derivation and acceptance of arbitrary results, including synthetic
ones and the Git ancestry checks for prospective standalone trials. A new
study needs its own reviewed protocol and Git verification. Keep active
handoff validation and its Git checks separate. Preserve the original
[recovery procedure](../../development/benchmark-safety-v1.md) for old sessions.

Retire the unmeasured v13 and v14 batch profiles and schemas, the unused
CustomVoice v3 screen and schema, the v1 screen's unused output schema
and the synthetic v3 feasibility summary schema and its fixture.
The v2 screen binds its v1 predecessor and confirms that v1 produced
neither a result nor a scorecard. Keep the selected v2 speaker and predecessor
evidence, the incremental prototype, both stopped batch arms and both
solo worker baselines. Keep the v7 and v10 inputs inherited by later
studies. [Qwen development support](ADR-0051-defer-qwen3-and-prioritize-piper-and-chatterbox.md),
hardware admission, package sources and distribution identities stay unchanged.

For rejected Qwen 0.6B and Supertonic, the exact candidate manifest,
written results and [rejection](ADR-0013-no-viable-local-tts-engine-profile.md)
are sufficient. The manifest records the original environment locations.
No published digest or supported operation needs those two installation
projects or lockfiles. Retire them. For the historic Piper, MOSS and
first three Chatterbox configurations, retain each hash-bound lock as
data, including its resolved packages and root requirements. Retire
their install-only project files. The two development environments used
by the native supervisor still require both files. This narrows the
[isolated lock policy](ADR-0005-engineering-workspace-and-quality-tooling.md)
for retired experiments only.

Preserve the written feasibility profiles and earlier selection records
under [ADR-0023](ADR-0023-final-m010-support-and-recovery.md). The validator
paths in [v4](../tts-feasibility-profile-v4.md) and [v5](../tts-feasibility-profile-v5.md)
and the Piper project in [v6](../tts-feasibility-profile-v6.md) describe
the original checkout. Use `f5a5d63` to inspect those files. For current
verification use the [archive checks](../../../benchmarks/tts/README.md#verify-the-archive).

The immutable history in [ADR-0025](ADR-0025-supersede-v7-with-local-qwen-bilingual-v8-authority.md)
and [ADR-0026](ADR-0026-correct-bilingual-candidate-decision-authority.md)
still includes the original v7/v8 written specifications, machine-readable
inputs, locks and published results. Their validator and execution
instructions describe the original studies. This decision retires only
the implementation of those checks and the unused installation recipes.
It leaves the measured configurations and interpretations intact.

Keep the written playback comparisons, their original limits and the
[WSOLA selection](ADR-0040-select-repository-wsola-for-boundary-deferred-playback.md).
Test rate arithmetic, preference handling, complete-unit transitions,
resource limits and desktop policy at their live owners. The
[synchronization table](../synchronization-authority-v1.md#frozen-transition-table)
and controller checks carry the interaction contract without a second
test-only table.

## Consequences

The original implementations remain available at `f5a5d63`. This checkout
can verify the retained records without reconstructing pre-export Git
ancestry. It cannot score new trials or rerun the closed comparisons.
Keeping every validator would maintain a second candidate and playback
implementation. Keeping only digests would lose independent checks on
meaning and privacy.
