# Recovery for retired TTS experiments

The standalone TTS runners and their commands were retired by
[ADR-0082](../architecture/decisions/ADR-0082-retire-standalone-tts-evaluations.md).
This guide covers existing sessions. The [closed archive checks](../../benchmarks/tts/README.md#verify-the-archive)
cannot validate private journals, restore power settings or finalize runs.
The installed reader has no dependency on a measurement session or its power settings.

## Recover an interrupted session

1. Use the original host and the exact source revision, environment and
   private request that started the session. The pre-retirement guide and
   command implementations are available in this repository at
   `f61a0be54c3b6e9f223e64a6a1149f664ba1d35a`. That checkout is a reference.
   Earlier v5 lineage may require the original pre-export repository.
   Avoid switching a working tree with uncommitted changes or copying
   private inputs into a different checkout.
2. Stop further operations on the session. Verify ownership by executable,
   creation time and PID before handling a surviving child. Confirm that
   the original workers and readers have finished. Preserve the primary
   error and any separate cleanup failure.
3. For safety-v1 inspect the session's original `reservation.json` locally
   in `benchmarks/results/raw/safety-v1/`. Restore the recorded power scheme
   and its original AC and DC standby and hibernate timeouts after success,
   failure or interruption. Verify the scheme and all four values. The
   tools observed settings and the operator restored them. If the original
   values are unavailable, leave the restoration unverified and recover
   the original record before making changes.
4. Use the launching revision's finalization procedure with the unchanged
   request and session ID. Never relaunch a consumed session. Power
   restoration alone cannot establish process termination or valid evidence.
   Incomplete runs can be finalized for restoration but cannot produce a
   result. A failed check or partial removal blocks publication.

## Closed version and bindings

The one-use journal version is `tts-benchmark-safety-v1`. The request
binds the session, arm, execution, authority and prerequisites. Preserve
the original bytes of each record and the digests connecting them.

| Record | Evidence |
| --- | --- |
| `reservation.json` | Original scheme and four values before the run |
| `consumed.json` | Admission on the same scheme before worker acquisition |
| `settled.json` | Complete private files and claim digest |
| `restored.json` | Final observation and the available claim and settlement digests |

Use the original validator to determine eligibility. Missing records,
changed bytes or legacy raw data cannot substitute for a verified journal.
Keep the journal after removing private session data through its owner.
Never reconstruct missing observations.

## Listening sessions and private data

Use the original session owner for cleanup. Keep submission, correction,
aggregation and removal sequential. A surviving coordination file does
not prove an abandoned lock. Do not remove it while an operation may still
own the session. Keep incomplete data private for recovery. Do not check in
raw measurements, audio, scorecards, personal information or host paths.
The ignored roots remain `benchmarks/results/raw/` and `benchmarks/tts/raw/`.
See the [historical record](../../benchmarks/tts/README.md#source-provenance)
and [evidence retention](evidence-retention.md).
