# ADR-0072: Version batch cancellation proof and separate memory safety observation

## Status

Implemented for benchmark v14. The original model-free review covered
cancellation proof and observation ownership. It did not measure hardware
performance or establish engine viability. See [ADR-0076](ADR-0076-prospective-benchmark-safety-evidence.md) for the
companion evidence that was required for these runs. The runner was retired
by [ADR-0082](ADR-0082-retire-standalone-tts-evaluations.md).
[ADR-0084](ADR-0084-close-experimental-records.md) retired the unmeasured
v13 and v14 inputs and the trial derivation code.

## Context

The frozen v13 raw schema inherits v4's cancellation-trial shape. Its
derivation counts asserted `passed` flags; that shape cannot express the new
requirement to witness accepted work, invalidate its exact identity and observe
the publication gate suppressing obsolete output. Reinterpreting old rows would
change the meaning of historical evidence.

The current official runner also needs safety observation before cold loading
and while later loads are active. Its comparable memory measurement window
must remain distinct from that wider safety window. A stop before required cold
trials finish cannot be represented as a completed measurement.

## Decision

Use the v14 profile, raw schema and summary schema for new official
execution. Reject retired official versions before acquiring a model or
starting preflight. Retain v4 and v13 profiles, schemas, results, corpora,
candidate locks and derivation behavior. The v4 mechanics pilot is unchanged.

Cancellation evidence must bind the full existing BatchWorkIdentity, owned
attempt and call index. A private, bounded acceptance/phase exchange may be
added to the existing benchmark child connection. Thread start, elapsed time,
idle acknowledgement and process termination alone are not accepted-work proof.
State only the phase actually witnessed; candidate/adapter entry must not be
reported as entry into the model engine. Product TTS IPC remains unchanged.

Expected typed cancellation, identity invalidation and publication suppression
must agree. Unexpected exceptions, invalid requests, timeout, completion winning
the race or an empty output collection cannot manufacture a successful trial.
After-first-output proof observes a genuinely published first unit and a second
unit suppressed by the actual stale-identity gate. Closed content-free fields
and counters carry proof; no prompt, audio or private path enters public output.
Derivation validates proof instead of trusting a standalone success flag.

Start safety observation before the first cold factory/load and retain its
latched stop reason. Preserve the inherited comparable measurement start after
five cold-load cleanups, thresholds, load counts and finite matrix. Serialize the
transition so a cold sample cannot enter measured accumulators. Check safety
before each new factory, load and dispatch and throughout cancellation trials.

Active load containment must own the exact connection/attempt. Abort and reap
that load before candidate closure; do not race two receivers or use an idle
generation cancellation as load ownership. Candidate cleanup still precedes
monitor shutdown in this runner, retaining primary and cleanup failures. This
does not change v5's different final-sample-before-runtime-close order.

Missing required cold observations are non-derivable before output-session
creation. Never invent successful trials or substitute zero resource values for
missing evidence. Future v14 CPU admission requires its own schema-valid,
committed qualifying GPU result, not v13 or partial evidence. Deterministic tests
may use synthetic authorities and children; they do not recertify hardware.

## Consequences and validation

Model-free tests cover cold, measured and cancellation loads, accepted work,
publication boundaries, unexpected failures and exactly-once cleanup.
The private acceptance and adapter-entry exchange uses the existing isolated
benchmark worker connection inside `BATCH_PROBE`. Historical results keep
their original meaning. This decision changes no product IPC, dependency,
model configuration or audio storage policy.
