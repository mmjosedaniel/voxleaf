# ADR-0082. Retire standalone TTS evaluation runners

## Status

Accepted on 2026-12-13 for experimental tooling. This supersedes the
standalone experiment portions of [ADR-0051](ADR-0051-defer-qwen3-and-prioritize-piper-and-chatterbox.md),
[ADR-0072](ADR-0072-versioned-batch-cancellation-proof-and-safety.md),
[ADR-0074](ADR-0074-customvoice-exact-screen-comparisons.md),
[ADR-0076](ADR-0076-prospective-benchmark-safety-evidence.md) and
[ADR-0077](ADR-0077-exclusive-ready-quality-operations.md).
The Qwen development integration and its existing support limits remain.
[ADR-0084](ADR-0084-close-experimental-records.md) narrows the offline
checks and inputs retained below to the published archive and its dependencies.

## Context

The reader uses the service adapters and the installed profiles use their
own distribution recipes. Neither uses the candidate evaluation harness.
The [historical results](../../../benchmarks/tts/README.md) describe specific
experiments. Some of those results and the underlying inputs still establish
the identity of voices and the basis of hardware admission. The native
handoff observer still needs host policy and memory measurements.

## Decision

Retire the standalone candidate runners and their `benchmark:tts:*`
commands. This includes measurement and preflight, CPU fallback assessment,
the incremental prototype, batching, dual workers, power evidence,
speaker selection, blinded quality sessions and bilingual evaluations.
Remove the tests and helpers specific to producing those measurements.
The v3 speaker comparison and the later batch designs acquire no new
results from this decision.

Keep the frozen profiles, schemas, candidate locks, corpora, decisions,
results and offline checks under [ADR-0080](ADR-0080-standalone-source-provenance.md).
Preserve the runtime and development adapters, native service handoff,
its process and firewall checks, reader performance measurements and
release checks. A historical result grants no new product admission.

## Consequences

An old script or Python import that launched these experiments must use
its original source revision. For an interrupted session follow
[recovery](../../development/benchmark-safety-v1.md) on the original host.
Keep journals, private samples and machine settings outside the repository.
A fresh study needs its own reviewed protocol, isolation, cleanup and
evidence. The alternative of retaining every runner would preserve the
ability to attempt new experiments while maintaining a second set of
adapters, process owners and data writers outside the product.
