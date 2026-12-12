# Prospective benchmark evidence v1

Use this procedure for official **batch v14** measurements under
[ADR-0076](../architecture/decisions/ADR-0076-prospective-benchmark-safety-evidence.md).
One operator runs preparation, execution, finalization and derivation
in order. The procedure alone establishes neither a hardware result nor
a product support decision.

## Commands and operator sequence

**Dual-worker v5 is historical in this checkout.** Official v5 runs require
the original Git history. The execution commit must have
`fad271150303936625a7c4be348742f36a75f21b` as a strict ancestor.
This [standalone repository](../architecture/decisions/ADR-0080-standalone-source-provenance.md)
lacks that ancestry. The [lineage check](../../services/tts/benchmarks/v5_authority.py)
rejects preparation and official execution with `result-before-authority`.
Skip the v5 steps here and leave power settings unchanged for that experiment.

For the [historical v5 procedure](../../benchmarks/tts/README.md#historical-dual-worker-v5-procedure)
in the original repository, use the v5 request with `family = 'dual'` in
step 1 and `benchmark:tts:dual-worker` in step 3. For pilots or concurrent
diagnostics, use the [benchmark guide](../../benchmarks/tts/README.md#running-the-tools).

Keep the full official request in `$run`. Include
`evidenceVersion = "tts-benchmark-safety-v1"` and, for a batch, the explicit
v14 `profileVersion`. Use the same request throughout, including interpreter
and artifact paths, commit and prerequisite digests. Only the digest of the
private request goes into the public binding.

1. **Reserve a session before changing power settings.** Use a new ID of
   32 lowercase hexadecimal characters. For batch v14, run the following.

   ```powershell
   $evidence = @{ family = 'batch'; request = $run }
   $evidence | ConvertTo-Json -Depth 8 | pnpm.cmd benchmark:tts:safety:prepare
   ```

   Wait for `prepared`. Inspect
   `benchmarks/results/raw/safety-v1/<sessionId>/reservation.json` and
   retain the original scheme and four values for restoration.

2. **Check power.** On the same active scheme, manually set only the standby
   and hibernate timeouts for both AC and battery to zero. Leave global
   hibernation and other settings unchanged. Run
   `pnpm.cmd benchmark:tts:safety:observe` to check all four values.
   The tools read power settings without changing them.

3. **Run once.** Send the batch request itself.

   ```powershell
   $run | ConvertTo-Json -Depth 8 | pnpm.cmd benchmark:tts:batch
   ```

   Interpreter, offline, clean-tree, exact-host, resource and prerequisite
   checks still apply. Admission checks the scheme and four zero values,
   then consumes the reservation before acquiring workers. A completed run
   returns `pending-restoration`.

4. **Restore and finalize after success, failure or interruption.** Restore
   the four original values on the original scheme. Send the unchanged
   wrapper again. Restoration alone cannot establish worker containment.

   ```powershell
   $evidence | ConvertTo-Json -Depth 8 | pnpm.cmd benchmark:tts:safety:finalize
   ```

5. **Derive the result only if finalization returns `eligibleForDerivation: true`.**
   The command verifies the evidence, derives the result privately and
   confirms deletion of the session's `data` directory before publishing.

   ```powershell
   $evidence | ConvertTo-Json -Depth 8 | pnpm.cmd benchmark:tts:safety:derive
   ```

### Recover an interrupted session

- **Preparation failed before publication.** Preparation stages the full
  original observation before publishing the session name. If that write or
  rename fails, retry with the same request and ID.
- **Finalization reports a mismatch.** Check the original scheme and values,
  restore them and retry finalization. Early failure or incomplete data can
  still be finalized, but return `eligibleForDerivation: false`. A consumed
  or finalized ID cannot launch another run. Start a new attempt with a new ID.
- **Derivation fails.** Failed validation preserves the inputs. Failed or
  partial deletion publishes no summary. Recover original bytes after a read
  fault before retrying. Never reconstruct observations. Retain incomplete
  sessions and partial private data for explicit recovery only.

Keep the one-use journal in the ignored raw directory. Each record is
published in full under exclusive ownership. After interrupted publication,
the same verified request and observation may finish a missing record.
Existing records retain their ownership and original bytes.
`rawSessionRemoved` refers to the private `data` directory. The four journal
records remain and contain no audio, corpus text, artifact or interpreter paths.

## Closed version and bindings

The command wrapper has exactly `family` and `request`, with a 32,768-byte stdin limit. JSON evidence rejects duplicate keys, nonfinite numbers, redirected/reparse ancestors and files over 8 MiB. Unexpected data files fail validation. The code-owned contract is implemented in [benchmark_safety.py](../../services/tts/benchmarks/benchmark_safety.py), with Windows observation in [power_observation.py](../../services/tts/benchmarks/power_observation.py).

Preparation applies the owning official command's complete static validation before native observation or reservation: explicit opt-in, scalar/boolean/path-string shapes, digest syntax and arm/prerequisite relationships. Host, artifact, interpreter and model preflight remain execution-time checks. A prepared reservation is not hardware admission. The same validated request produces the same binding for preparation and execution.

The binding contains exactly `version`, `family`, `session`, `arm`, `execution`, `authority`, `requestSha256`, `cpuBaseline` and `gpuBaseline`. Batch authority is the frozen profile digest; dual authority is its approved authority commit. The full request digest binds all remaining inputs. The journal closes each record to these fields:

| Record | Fields and relationship |
| --- | --- |
| `reservation.json` | `binding`, `original` observation |
| `consumed.json` | `binding`, `admitted` observation, `reservationSha256`; created exclusively before worker construction |
| `settled.json` | `binding`, `files`, `claimSha256`; written only after the complete raw and auxiliary files |
| `restored.json` | `binding`, `observed`, `settledSha256`, `claimSha256`; missing terminal/claim digests are null only for restoration of incomplete/unstarted execution and cannot derive |

Every observation is exactly `at` (positive wall-clock nanoseconds) and `settings`. Settings are the canonical scheme GUID and four unsigned 32-bit indexes: `standby_ac`, `standby_dc`, `hibernate_ac`, `hibernate_dc`. Admission follows the original observation; restoration follows admission. Scheme changes during a native snapshot fail. These observations compare these specific settings, not every possible Windows suspension mechanism. The native read boundary uses [PowerGetActiveScheme](https://learn.microsoft.com/en-us/windows/win32/api/powersetting/nf-powersetting-powergetactivescheme), [PowerReadACValueIndex](https://learn.microsoft.com/en-us/windows/win32/api/powrprof/nf-powrprof-powerreadacvalueindex) and its DC counterpart; it releases the allocated GUID.

Prospective raw identities are `tts-short-segment-batch-raw-v14-safety-v1` and `tts-dual-worker-raw-v5-safety-v1`. They retain the frozen measurement shapes and semantic checks, with pending `sleepSettingRestored: false` and `rawSessionRemoved: false`. Their validators construct a distinct schema in memory; frozen files and historical validator behavior remain unchanged. Raw bytes are never rewritten to claim restoration. Batch binds `raw.json` and `loads.json`. Dual binds `raw.json`, `trials.json` and the exact original bytes of every consumed CPU/GPU baseline. Those baseline digests must match the request, including after capture.

Published output has exactly `schemaVersion`, `binding`, `verifiedDigests`, `measurementSummary`, `powerRestorationVerified` and `privateDataRemoved`. Its version is `tts-benchmark-safety-v1`. Verified digests cover inputs and all four journal records. The inherited measurement summary is nested; export the complete envelope when claiming the prospective guarantees. Legacy commands read separate namespaces and reject these new raw versions. Absence of companion evidence never selects historical acceptance.

## Observed v5 cancellation phases

[dual_worker_trials.py](../../services/tts/benchmarks/dual_worker_trials.py) owns bounded, content-free observations; [the controller](../../services/tts/benchmarks/dual_worker_controller.py) supplies actual admitted/active/completed state. Each trial uses a distinct generation within the session. Its closed proof binds trial, session, generation, admitted occurrences, pending occurrences, adapter entries, a concrete completion if applicable, dispatches, releases, stale rejection and the paired control's releases.

- Before dispatch: admitted occurrences exist, identity invalidates before any submission, and zero work is dispatched or released.
- Queued after invalidation: the third occurrence is still controller-admitted and undispatched when the first two are active. It never dispatches/releases afterward. The paired non-invalidating control releases all three through the same controller.
- Complete before ordered release: a valid waveform's identity, positive bounded sample count, rate and completion timestamps are observed before publication. The real identity gate rejects that particular completion; empty output or an exception cannot satisfy the trial.
- GPU/CPU active: the exact one-unit occurrence reaches adapter entry in its owned child and parks there. Both-active requires both entries parked before one shared invalidation. Entry means adapter entry, not model execution. The existing private two-unit v14 witness remains supported alongside the one-unit v5 occurrence.

The runtime preserves exclusive pipe ownership and exact request/worker identity. Entry barriers are bounded to 20 seconds; existing isolation deadlines also apply. The witness owns termination; runtime cleanup joins that owner before further cancellation. Evidence must include its identity-matching termination receipt. Close releases blocked waiters even on failure. Raw `passed` is derived from the observed phase, no stale release, finite deadlines and no remaining worker; the reader recomputes that projection and rejects contradictory/missing phases, counts, identities, timings or required role evidence. Stale playback here refers to this benchmark's metadata-only path, not physical playback.

Synthetic checks and a read-only power snapshot cannot establish GPU,
model, listening or live-download results.
