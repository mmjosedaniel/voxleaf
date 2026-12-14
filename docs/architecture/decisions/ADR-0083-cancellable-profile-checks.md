# ADR-0083. Retire profile checks before supervised narration

## Status

Accepted for the Windows reader. This extends [session ownership](ADR-0065-validated-runtime-and-narration-boundaries.md#session-and-playback-ownership)
and the [cleanup deadline](ADR-0056-bound-reader-narration-lifecycle-operations.md).

## Context

A readiness refresh and Play can both verify the selected local runtime.
A cold Chatterbox check owns the installation lock while hashing. At that
point there is no service start request or child to stop. Discarding a
renderer result leaves a native lock owner or waiter alive.

## Decision

Give the readiness observation and the Play attempt separate handles.
Install ownership before IPC. Invalidate the obsolete owner before asking
Rust to cancel it. Recheck admission after asynchronous work and keep the
last synchronous fence before supervised dispatch. Once dispatched, the
existing start request and service identity govern child containment.

Rust issues one-use `check:` tickets with a nonzero 16-digit hexadecimal
serial. The registry admits at most 16 live checks, including reservations
and the release host's private entries. This allows overlapping callers
while bounding retained state. An unused reservation expires after 30
seconds. Expiry never retires a running worker. A cancelled reservation
cannot be claimed later, so repeated or late cancellation needs no history.
Exhaustion returns Busy. Identifiers contain no publication or host data.

Claim a ticket before scheduling blocking discovery. The registry lock is
independent of service admission and installation. A cancellation signals
only its owner. A waiting check can leave while a different owner keeps
the installation lock. Verification checks the flag between bounded reads
and before publishing a complete receipt. Application exit closes admission,
discards reservations and signals all checks before child shutdown.

A cancellation acknowledgement confirms retirement after native verification
has released its resources, or confirms that dispatch is impossible. An OS
read can outlive the five-second cleanup budget. Report incomplete cleanup
and observe retirement for that same check. A new voice may be independent
of the blocked read. A new book can proceed only after service and player
containment, even when preflight cleanup remains pending. A stale result
cannot initiate playback, trigger fallback or change the replacement.

## Consequences

The extra local reservation call avoids a growing list of cancellations
that arrive before dispatch. The release host keeps the boolean call with
only `profileId`. An owned check distinguishes a negative configuration
result from contention, cancellation, invalid input, operational failure
and timeout. The Tauri messages carry fixed identifiers and status only.
Child protocol, package formats, download consent, hardware eligibility
and persistent reader state are unchanged.

See [EXP-0008](../../plans/completed/EXP-0008-cancellable-profile-preflight.md)
for the synthetic Windows barriers and recovery checks.
