# Local TTS benchmarks

Use the [support matrix](../../docs/architecture/tts-support-matrix-v2.md)
for desktop profiles and memory requirements. The experiments here describe
specific models, workloads and hosts. An evaluation version such as v12 is
independent of the Chatterbox v9 distribution.

## Find an experiment

| Question | Evaluation | Results and decisions |
| --- | --- | --- |
| How much memory did Chatterbox use? | [Bilingual matrix v12](../../docs/architecture/tts-feasibility-profile-v12.md) | [Measured bytes and timings](chatterbox-bilingual-full-result-v12.json) · [Listening results and selection](selection-v12.md) |
| Why did Chatterbox advance? | [Corrective screen v9](../../docs/architecture/tts-feasibility-profile-v9.md) · [CUDA setup v10](../../docs/architecture/tts-feasibility-profile-v10.md) · [RTX 50 screen v11](../../docs/architecture/tts-feasibility-profile-v11.md) | [MOSS](moss-bilingual-screen-result-v9.json) · [Chatterbox](chatterbox-bilingual-screen-result-v11.json) · [Selection](selection-v11.md) |
| Which bilingual baselines were used? | [Intake v7](../../docs/architecture/tts-feasibility-profile-v7.md) · [Controls v8](../../docs/architecture/tts-feasibility-profile-v8.md) | [Piper English](piper-english-result-v8.json) · [Qwen Spanish](qwen-serena-spanish-control-result-v8.json) and [English](qwen-aiden-english-control-result-v8.json) |
| Why use Piper on CPU? | [CPU evaluation v6](../../docs/architecture/tts-feasibility-profile-v6.md) · [Earlier Piper preparation](../../docs/architecture/piper-narration-preparation-profile-v1.md) | [Piper Spanish](cpu-fallback-result-v6.json) · [Selection](selection-v6.md) |
| Did batching or parallel workers help? | [Batch v4](../../docs/architecture/tts-feasibility-profile-v4.md) · [Dual worker v5](../../docs/architecture/tts-feasibility-profile-v5.md) | [Batch decision](selection-v4.md) · [Dual-worker decision](selection-v5.md) |
| Why was Qwen limited to development? | [Initial comparison v2](../../docs/architecture/tts-feasibility-profile-v2.md) · [Serena v3](../../docs/architecture/tts-feasibility-profile-v3.md) | [Initial results](selection-v2.md) · [Serena results](selection-v3.md) · [Product decision](../../docs/architecture/decisions/ADR-0051-defer-qwen3-and-prioritize-piper-and-chatterbox.md) |

For Chatterbox memory, read `memory.peakDedicatedVramBytes` and
`memory.peakProcessTreeRamBytes` separately. Divide bytes by 1,048,576 and
round each peak up to whole MiB before applying the
[VRAM](../../docs/architecture/decisions/ADR-0044-use-measured-capacity-for-chatterbox-vram-admission.md)
and [system RAM](../../docs/architecture/decisions/ADR-0068-align-chatterbox-effective-ram-admission.md)
reserves. The peaks describe the workload. They do not establish a minimum
GPU class or a guarantee for another host.

## Source provenance

This snapshot keeps the archived inputs and validated results. The default
v4 and v8 summary checks accept only their exact archived data under the
[standalone source decision](../../docs/architecture/decisions/ADR-0080-standalone-source-provenance.md).
Re-deriving experiments that reference pre-export Git revisions requires the
original history. Use a committed checkout, real ancestry and the appropriate
operator approvals for new runs. Preserve the original results.

The profiles, candidate files, corpora and [schemas](schemas/) define each
experiment. [Fixtures](fixtures/) are synthetic validation inputs. Keep raw
measurements, models, audio, listening sessions and private paths out of Git.
Use the ignored `benchmarks/results/raw/` area for private measurements.

## Running the tools

Use native Windows PowerShell from the repository root. Choose one experiment.
Replace placeholders with verified values and keep private input in memory.
Only confirm power, thermal and background conditions you have checked.
Stop on a failed check and follow the cleanup procedure for that experiment.
For desktop narration, use the [Windows guide](../../docs/user/windows-release.md).

- [Piper CPU](#frozen-piper-cpu-fallback-evaluation) · [Candidate isolation](#candidate-isolation)
- [Spanish speaker screen](#frozen-customvoice-spanish-speaker-screen) · [Blinded quality session](#disposable-blinded-quality-session)
- [Measurement and batch commands](#implemented-model-free-benchmark-boundary) · [Batch v14 safety procedure](../../docs/development/benchmark-safety-v1.md) · [Historical dual-worker v5 procedure](#historical-dual-worker-v5-procedure)

## Authority

- The [v2 screen](customvoice-spanish-screen-v2.json) selected
  [Serena](customvoice-spanish-screen-result-v2.json). V1 was abandoned
  before scoring. The default remains v2. For an independent v3 screen pass
  `"screenVersion": "customvoice-spanish-screen-v3"` to generation,
  submission and cleanup. V3 uses exact rational means, its own session
  directory and a separate result schema.
- The [prototype](incremental-cancellation-prototype-result-v1.json)
  exercised incremental delivery of complete segments and cancellation by
  worker termination. The [service handoff](service-handoff-result-v1-exact-host.json)
  measured the process boundary separately.
- The [GPU batch](short-segment-batch-result-v4.json) and
  [CPU tokenizer placement](short-segment-batch-result-v4-cpu.json) both
  reached the shared-memory stop before usable media. The dual-worker study
  retains [CPU](dual-worker-result-v5-cpu-solo.json) and
  [GPU](dual-worker-result-v5-gpu-solo.json) baselines. The concurrent arm
  stopped at its resource limit. Diagnostics cannot replace an official run.
- The [Qwen Spanish](qwen-serena-spanish-quality-result-v12.json) and
  [English](qwen-aiden-english-quality-result-v12.json) v12 reviews address
  listening quality. Timing and memory come from the v8 controls.

### Measurement and cleanup

The runner owns each prototype worker from before startup until confirmed
shutdown. Cleanup preserves the original failure. V12 summary generation validates
its destination and retains the scorecard until successful output, allowing a
retry after a write failure; output cannot alias inputs or live inside the
private session subsequently removed. Playback simulation counts starvation
episodes and applies final-drain invalidation at its exact rational instant.
Existing buffering thresholds and historical results are unchanged; the
invalidation option has no current report consumer.

Current retained tooling rejects a finalized or invalid quality-session ID
before taking ownership of generation cleanup. Completed audio, evaluator pages
and submitted scorecards remain intact on that rejected invocation; a genuinely
failed partial generation still removes its disposable session.

After a forced quality-generation timeout the parent may remove its owned
partial session after confirming the worker is gone. Sequential retry can use
the same ID after cleanup. An existing completed session remains intact.

The measurement parent's subprocess contract bounds stdin and stdout at 16 KiB,
detects stdout overflow during reading, and discards stderr. Stdin delivery,
stdout reading and process exit share one absolute measurement deadline; the
existing owned Windows Job supplies separate bounded teardown. A validated PASS
requires child exit 0, and a typed FAIL requires exit 2. Mismatched or malformed
output fails without exposing private child text. This does not change pilot
preflight eligibility or historical benchmark authority.

The v5 memory monitor hands periodic sampling, the final sample and both GPU
probe closures to its monitoring thread after successful startup. Finalization
signals that owner and waits at most one second; a live owner is reported as
incomplete cleanup and retains its probes. Startup failures before handoff close
the probes in the caller. Sampling and closure failures remain observable, and
both closes are attempted. Final sampling still precedes runtime closure so the
worker PIDs and frozen measurement window remain unchanged.

The official batch runner observes safety before the first cold load. A latched
stop prevents new factories, loads and dispatches; an active load is aborted
through its exact owned attempt and its receiver is reaped before candidate
closure. The comparable memory window still begins after all five cold cleanups,
with sampling serialized across that transition. Missing required observations
fail before creating a raw session; stopped trials are not invented as successes.
Candidate cleanup precedes monitor shutdown in this runner, and outer GPU probes
remain owned until shutdown completes. Frozen v4/v13 authority stays unchanged;
[ADR-0072](../../docs/architecture/decisions/ADR-0072-versioned-batch-cancellation-proof-and-safety.md)
separately specifies prospective cancellation-proof evidence.

The v5 playback replay's `peakRetainedPcmBytes` counts queued PCM plus completed
payloads awaiting ordered release. Playable duration still counts only released
audio, and reservation accounting includes pending payloads exactly once.
Frozen historical results and scheduling/resource limits remain unchanged.

## Frozen Piper CPU fallback evaluation

**Historical procedure.** This checkout already contains the [v6 result](cpu-fallback-result-v6.json).
The original Git history is required for derivation. The tool refuses to
overwrite an existing result. Preserve the archived file.

#### Prepare the isolated interpreter

Only setup needs network access. The runner uses verified local artifacts.

```powershell
uv sync --project services/tts/benchmarks/candidates/piper_1_4_2_cpu --locked
```

Acquire the exact `es_ES-davefx-medium` ONNX file, config, and model card at
voice-repository revision
`0d907f158acc877ddeebcbf827659ee13bea8bcd` into the ignored directory
`models/tts/piper-1.4.2-es_ES-davefx-medium-0d907f1`, then verify the three
hashes in `candidates-v6.json`. Runtime download is forbidden.

#### Check offline access

The [preflight check](../../services/tts/benchmarks/preflight.py) requires
Windows Firewall to be running with all three profiles enabled. It looks
for exactly one matching outbound block named `VoxLeaf TTS Benchmark Offline`
for this candidate's `.venv\Scripts\python.exe`, on all profiles with
no additional restrictions. Rules for other interpreters can share that name.
If the check fails, stop and have the host administrator verify the exact
interpreter and policy. Leave existing rules in place.

#### Check the host before measuring

Use a clean execution commit that descends from the final authority and
implementation commit. Keep this PowerShell session open for the next steps.

```powershell
$env:HF_HUB_OFFLINE = "1"
$candidatePython = (Resolve-Path "services/tts/benchmarks/candidates/piper_1_4_2_cpu/.venv/Scripts/python.exe").Path
$run = @{
  candidateId = "piper-1-4-2-onnx-cpu-es-es-davefx-medium-v1"
  artifactRoot = (Resolve-Path "models/tts/piper-1.4.2-es_ES-davefx-medium-0d907f1").Path
  candidatePython = $candidatePython
  modelRevision = "0d907f158acc877ddeebcbf827659ee13bea8bcd"
  voiceId = "es_ES-davefx-medium"
  provider = "onnxruntime-cpu"
  precision = "float32"
  offline = $true
  expectedCommitSha = (git rev-parse HEAD).Trim()
  purpose = "official"
  sleepDisabled = $true
  backgroundLoadAcceptable = $true
  thermalStateAcceptable = $true
}
$run | ConvertTo-Json -Compress | pnpm.cmd --silent benchmark:tts:preflight
```

Continue only after exit code 0 and `eligibleForOfficialRun: true`.
Preflight returns 2 on failure or invalid input. Even a passing pilot reports
both `eligibleForOfficialRun` and `eligibleForPromotion` as false.

```powershell
$measure = $run | ConvertTo-Json -Compress | pnpm.cmd --silent benchmark:tts:measure | ConvertFrom-Json
```

#### Assess the measurement and review the audio

Check that measurement succeeded and returned a session ID. Replace the
authority placeholder with the frozen commit before running the assessment.

```powershell
$assessment = $run.Clone()
$assessment.cpuFallbackOptIn = $true
$assessment.performanceSessionId = $measure.sessionId
$assessment.authorityCommitSha = "<frozen-authority-commit>"
$assessment | ConvertTo-Json -Compress | pnpm.cmd benchmark:tts:cpu-fallback:assess
```

Continue only if `qualityAdmitted` is true. Follow the
[blinded quality procedure](#disposable-blinded-quality-session) in order
(`generate`, `finalize`, `submit`, `aggregate`). Finalize with exactly one
evaluator for v6. Each required dimension needs at least one numeric score
across that evaluator's samples. An individual sample can mark a dimension
inapplicable. If submission rejects an entirely unscored dimension, correct
the card and resubmit.

Before derivation, an evaluator may correct one mistaken v6 meaning-change
classification without altering the original completed scorecard or any
numeric score. The closed correction command accepts only the fixed reason
`evaluator-clarified-no-meaning-change`, removes any stale private aggregate,
and requires re-aggregation:

```powershell
$correction = @{
  qualityOptIn = $true
  sessionId = "<quality-session-id>"
  evaluatorId = "evaluator-01"
  caseId = "<frozen-case-id>"
  reasonCode = "evaluator-clarified-no-meaning-change"
}
$correction | ConvertTo-Json -Compress | pnpm.cmd benchmark:tts:quality:correct
```

#### Derive the v6 result

Only proceed where the original history is available and the output does
not already exist. The command validates both sessions, **deletes both
private sessions** and then writes `cpu-fallback-result-v6.json`.

```powershell
$derive = $assessment.Clone()
$derive.qualitySessionId = "<quality-session-id>"
$derive | ConvertTo-Json -Compress | pnpm.cmd benchmark:tts:cpu-fallback:derive
```

- If the result already exists, keep it and stop. The CLI reports this
  case as `invalid-request`, which can also indicate other invalid inputs.
- For `quality-stale`, aggregate again with the same scorecard and corrections,
  then retry derivation.
- For `quality-busy`, wait for the active operation on that session to finish.
  Run correction, aggregation and derivation sequentially.

Do not manually copy raw observations, audio, scorecards, randomization keys,
paths, or input text into a result.

## Incremental cancellation prototype

The `benchmark:tts:prototype` command runs only from the
exact isolated Qwen candidate interpreter. It accepts one bounded JSON request
through standard input, repeats official local/offline/firewall preflight,
holds one exact model/configuration resident per trial, transfers at most one
complete bounded segment waveform through memory, releases it before the next
dispatch, and invalidates identity before any forced worker termination. Its
standard output is a strict content-safe result; candidate output, input text,
paths, exceptions, and waveform bytes remain transient and are never written
to the repository or raw storage.

The accepted exact-host run used clean implementation commit `1cc4fd2`,
delivered and released two complete bounded segment waveforms, retained at
most one queued segment and one published unit, and published zero stale units
across every cancellation race. Peak measured process-tree RAM was
4,689,559,552 bytes; authoritative PyTorch peak reserved VRAM was
5,440,012,288 bytes. Cold load was 8.367 seconds and first produced segment
audio after dispatch was 5.210 seconds. That first-audio observation is
informational here: the prototype is a topology stop gate, while the unchanged
official 3-second warm first-audio gate belongs to the later full evaluation.

After satisfying the same native-Windows firewall, offline-model,
sleep/background-load, and clean-commit preconditions as the speaker screen,
run the prototype by piping its private paths through standard input:

```powershell
$env:HF_HUB_OFFLINE = "1"
$env:TRANSFORMERS_OFFLINE = "1"
$candidatePython = (Resolve-Path "services/tts/benchmarks/candidates/qwen3_1_7b_customvoice_cuda/.venv/Scripts/python.exe").Path
$prototype = @{
  prototypeOptIn = $true
  artifactRoot = (Resolve-Path "models/qwen3_1_7b_customvoice_cuda").Path
  candidatePython = $candidatePython
  expectedCommitSha = (git rev-parse HEAD).Trim()
  sleepDisabled = $true
  backgroundLoadAcceptable = $true
  thermalStateAcceptable = $true
}
$prototype | ConvertTo-Json -Compress | pnpm.cmd benchmark:tts:prototype
```

Do not redirect this private input to a tracked file. The command performs no
download, creates no raw session, writes no waveform, and emits only its
closed content-safe result.

For disposable sessions under `benchmarks/results/raw/<candidate-id>/<session-id>/`,
use the experiment's cleanup command after validating its allowed summary.
This applies to success, rejection, timeout, cancellation and interrupted
setup. Keep audio and text-bearing diagnostics inside the ignored raw tree.
Before any manual cleanup on Windows, resolve the absolute path, verify it
belongs to this run strictly below the raw root and target only that session
by literal path. For safety-v1 runs, follow the
[recovery procedure](../../docs/development/benchmark-safety-v1.md#commands-and-operator-sequence)
and retain the journal.

The corpus contains only repository-authored synthetic prepared narration
input. Its canaries are metadata and must never enter an engine request. Tests
enforce exact Unicode-code-point and UTF-8-byte counts, byte stability, fixed
order, Milestone 5 limits, ignored raw output, and the absence of tracked
books, model artifacts, generated audio, private paths, corpus text, or
canaries from reviewable summaries.

## Candidate isolation

Each [candidate project](../../services/tts/benchmarks/candidates/) has its
own dependencies and lockfile. Sync only the candidate named by the experiment.
For example, this prepares Piper without changing the service lockfile or
root installation.

```powershell
uv sync --project services/tts/benchmarks/candidates/piper_1_4_2_cpu --locked
```

Download models separately to an ignored directory during setup. Official
runs use local files with offline controls enabled.

For cleanup, stop the candidate's workers first. If removing a local
environment, verify its path and target only that candidate's ignored
`.venv`. Keep the project directory, `pyproject.toml`, `uv.lock`, manifest
entry and result in Git.

## Frozen CustomVoice Spanish speaker screen

The 1.7B CustomVoice environment and screen are development-only. Acquisition
is the only networked phase and must precede the offline firewall/preflight
phase:

```powershell
uv sync --project services/tts/benchmarks/candidates/qwen3_1_7b_customvoice_cuda --locked
uv run --project services/tts/benchmarks/candidates/qwen3_1_7b_customvoice_cuda --locked hf download Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice --revision 0c0e3051f131929182e2c023b9537f8b1c68adfe --local-dir models/qwen3_1_7b_customvoice_cuda
```

Before generation, verify the [outbound block](#check-offline-access) for
the **Qwen** interpreter. Use a clean native Windows checkout with committed
authority changes, AC power, sleep disabled and no significant background load.

```powershell
$env:HF_HUB_OFFLINE = "1"
$env:TRANSFORMERS_OFFLINE = "1"
$candidatePython = (Resolve-Path "services/tts/benchmarks/candidates/qwen3_1_7b_customvoice_cuda/.venv/Scripts/python.exe").Path
$sessionId = [guid]::NewGuid().ToString("N")
$generate = @{
  screenOptIn = $true
  sessionId = $sessionId
  artifactRoot = (Resolve-Path "models/qwen3_1_7b_customvoice_cuda").Path
  candidatePython = $candidatePython
  expectedCommitSha = (git rev-parse HEAD).Trim()
  sleepDisabled = $true
  backgroundLoadAcceptable = $true
  thermalStateAcceptable = $true
}
$generate | ConvertTo-Json -Compress | pnpm.cmd benchmark:tts:screen:generate
```

Open only the generated ignored
`benchmarks/results/raw/customvoice-spanish-screen-v2/<session-id>/evaluate.html`.
The page contains 27 opaque randomized samples and downloads one completed
scorecard after every field is filled. Submit that exact JSON without editing
the authority:

```powershell
$scorecard = Get-Content -LiteralPath "<completed-scorecard.json>" -Raw -Encoding UTF8 | ConvertFrom-Json
$submit = @{
  screenOptIn = $true
  sessionId = $sessionId
  scorecard = $scorecard
}
$submit | ConvertTo-Json -Depth 20 -Compress | pnpm.cmd benchmark:tts:screen:submit
```

Only the schema-valid content-free selection result may be promoted. Audio,
the randomization key, scorecard, and local paths remain in ignored raw
storage. After promotion and validation, delete the exact session with:

```powershell
@{ screenOptIn = $true; sessionId = $sessionId } |
  ConvertTo-Json -Compress |
  pnpm.cmd benchmark:tts:screen:cleanup
```

The screen selects an intake speaker only. It does not approve production
quality, pass `v3`, or change ADR-0013 by itself.

## Implemented model-free benchmark boundary

`services/tts/benchmarks/` now contains the private candidate-neutral harness,
summary promotion gate, thin adapters for the retained first-cycle candidates
and the exact `v3` Serena candidate, and a spawn-isolated worker supervisor.
Default tests use deterministic fakes and mocked candidate libraries; they do
not import an installed candidate stack, acquire or load weights, use audio
devices, or require CUDA.

Each real adapter validates the authority-selected revision, voice, provider,
precision, offline controls, and local artifact hashes before importing its
candidate library. The `v3` loader additionally verifies every authority hash,
the complete model/speaker/instruction/settings identity, screen order and
outcome, batch size one, zero-retry policy, and exact isolated interpreter.
Sensitive requests cross the spawned-worker boundary only through a private
pipe, never through OS command-line arguments or environment variables. Only
bounded `AudioChunk` metadata returns. Child diagnostics are captured and
discarded, timeouts and worker errors become fixed codes, and forced
cancellation terminates the worker process tree and discards every later frame
by request identity.

The model-free `v4_authority` validator is also implemented. It byte-verifies
the new profile, corpus, and schemas; recomputes corpus size and placement
identities; enforces exact pairing/first attempts; rejects result-before-
authority, unapproved CPU placement, non-conjunctive pass claims, and private
content. Milestone 2 separately implements the candidate-neutral one/two-unit
boundary, exact frozen request matrix, ordered whole-batch invalidation,
content-free playback simulation, deterministic failure candidates, and the
Qwen native list call behind the existing spawned-worker boundary.

The result-blind `v5_authority` validator and model-free mechanics are
implemented. The validator byte-verifies the new profile, corpus, and schemas;
recomputes both complete worker identities; rejects CPU
CUDA/dedicated/shared-GPU use, missing, duplicate, or reordered occurrences,
hidden retries, authority drift, retention overruns, private content, and a
sustainability pass at aggregate RTF `>= 1.0`; and requires the exact frozen
authority commit `fad271150303936625a7c4be348742f36a75f21b` to strictly
precede execution. The controller keeps one active unit per worker, makes
head-of-line delay observable, rejects stale completion, and replays the
15/300-second, 40-unit, 28,800,000-byte, and two-active-unit bounds with exact
rational arithmetic.

The evaluated Qwen and Supertonic public APIs expose complete waveforms. The
benchmark records this honestly and rejects an end-of-output frame as evidence
of a mid-generation cancellation boundary. Worker termination is benchmark
feasibility evidence only, not a production cancellation design.

`benchmark:tts:preflight` verifies
the clean revision, exact artifacts, host headroom, offline controls, and exact
candidate-interpreter firewall rule without loading a model.
`benchmark:tts:measure` repeats that preflight, launches the exact candidate
interpreter, and either runs one disposable non-comparable pilot or the frozen
official protocol. Private paths enter only through bounded standard input.

The `benchmark:tts:batch` command repeats the exact authority, host,
clean-tree, artifact, offline, firewall, power, sleep, background-load,
thermal, RAM, and 8,174,698,496-byte free-VRAM preflight. It invokes Qwen
with one list containing one or two unchanged narration units through the
isolated candidate interpreter and discards waveform payloads. Each new run
needs its own approved [plan](../../.agents/PLANS.md) and must preserve the
committed full-GPU result. For official runs, follow the
[benchmark safety procedure](../../docs/development/benchmark-safety-v1.md).

The disposable pilot checks the mechanics with three warm-up calls
excluded from measurement. Its result cannot be promoted.

```powershell
$env:HF_HUB_OFFLINE = "1"
$env:TRANSFORMERS_OFFLINE = "1"
$candidatePython = (Resolve-Path "services/tts/benchmarks/candidates/qwen3_1_7b_customvoice_cuda/.venv/Scripts/python.exe").Path
$batchPilot = @{
  batchOptIn = $true
  resultPurpose = "disposable-pilot"
  placementProfileId = "qwen3-serena-v4-full-gpu"
  artifactRoot = (Resolve-Path "models/qwen3_1_7b_customvoice_cuda").Path
  candidatePython = $candidatePython
  expectedCommitSha = (git rev-parse HEAD).Trim()
  sleepDisabled = $true
  backgroundLoadAcceptable = $true
  thermalStateAcceptable = $true
}
$batchPilot | ConvertTo-Json -Compress | pnpm.cmd benchmark:tts:batch
```

The receipt is not a frozen v4 raw result, summary, quality admission, or
selection. Never redirect the private input to a tracked file.

New official execution combines the v14 cancellation-proof authority with
the prospective safety-v1 workflow. After a successful pilot and explicit
admission of a measurement milestone, prepare a new opaque session ID from a
clean committed checkpoint. Capture the original power settings before making
the operator changes described in the workflow. No v14 hardware result is
established by the tooling validation. [ADR-0072](../../docs/architecture/decisions/ADR-0072-versioned-batch-cancellation-proof-and-safety.md)
· [Operator sequence](../../docs/development/benchmark-safety-v1.md#commands-and-operator-sequence)

```powershell
$sessionId = [guid]::NewGuid().ToString("N")
$batchOfficial = @{
  batchOptIn = $true
  resultPurpose = "official"
  profileVersion = "tts-short-segment-batch-profile-v14"
  evidenceVersion = "tts-benchmark-safety-v1"
  placementProfileId = "qwen3-serena-v4-full-gpu"
  sessionId = $sessionId
  artifactRoot = (Resolve-Path "models/qwen3_1_7b_customvoice_cuda").Path
  candidatePython = $candidatePython
  expectedCommitSha = (git rev-parse HEAD).Trim()
  sleepDisabled = $true
  backgroundLoadAcceptable = $true
  thermalStateAcceptable = $true
}
$batchEvidence = @{ family = 'batch'; request = $batchOfficial }
$batchEvidence | ConvertTo-Json -Depth 8 | pnpm.cmd benchmark:tts:safety:prepare
```

After the required power settings are applied, send the unchanged `$batchOfficial`
to `benchmark:tts:batch`. Restore the original settings after the attempt and
use `$batchEvidence` for `benchmark:tts:safety:finalize` and, for an eligible
session, `benchmark:tts:safety:derive`. The operator sequence above defines the
required checks at each step.

The targeted-CPU placement identity is official-only; it has no disposable pilot.
v14 requires its own complete qualifying full-GPU summary, schema/authority
validation, and identical committed/worktree bytes. A legacy v4/v13 or partial
result cannot admit this arm. No qualifying v14 hardware result exists from this
implementation work. On a later explicitly admitted measurement milestone with
that prerequisite satisfied, use a new session ID and the CPU placement:

```powershell
$sessionId = [guid]::NewGuid().ToString("N")
$batchCpuOfficial = @{
  batchOptIn = $true
  resultPurpose = "official"
  profileVersion = "tts-short-segment-batch-profile-v14"
  evidenceVersion = "tts-benchmark-safety-v1"
  placementProfileId = "qwen3-serena-v4-speech-tokenizer-cpu"
  sessionId = $sessionId
  artifactRoot = (Resolve-Path "models/qwen3_1_7b_customvoice_cuda").Path
  candidatePython = $candidatePython
  expectedCommitSha = (git rev-parse HEAD).Trim()
  sleepDisabled = $true
  backgroundLoadAcceptable = $true
  thermalStateAcceptable = $true
}
$batchCpuEvidence = @{ family = 'batch'; request = $batchCpuOfficial }
$batchCpuEvidence | ConvertTo-Json -Depth 8 | pnpm.cmd benchmark:tts:safety:prepare
```

Use the same execution, restoration and derivation sequence with the CPU
request and its wrapper. The pending measurements live under the ignored
`benchmarks/results/raw/safety-v1/<session-id>/data/` directory. They contain
bounded timing, sample-count and resource observations. Successful safety
derivation removes that private directory before emitting the verified envelope
and retains the content-free journal. [Evidence bindings](../../docs/development/benchmark-safety-v1.md#closed-version-and-bindings)

`benchmark:tts:batch:derive` reads legacy sessions by profile version. Omitting
`profileVersion` selects v4 and an explicit v13 or v14 selects that historical
schema and namespace. Derive new safety-v1 sessions with `benchmark:tts:safety:derive`.

v14 derives cancellation success from closed observed proof, not a standalone
passed flag. Before-dispatch proof uses the actual identity gate. In-flight
trials bind child acceptance and adapter entry to the exact owned request,
invalidation and typed cancellation/reap. Adapter entry does not establish
model inference. Publication trials inspect the real gate: either two units
are rejected before release, or the first is actually released and the second
is rejected after invalidation. No output from a reaped worker is containment
evidence, not a witnessed publication rejection. Unexpected failures, timeouts
and completion winning cannot count as successful cancellation.

The official run fails closed unless the 50-millisecond process-tree RAM
sampler, one-second PID-tagged WDDM dedicated/shared counters, live free-VRAM
probe, and isolated Qwen worker's PyTorch allocator high-water mark are all
available. The authoritative peak is the maximum of dedicated WDDM and
PyTorch reserved bytes. PIDs, counter instances, paths, input text, and
unrelated process values never enter raw or reviewable output. A summary
remains machine evidence only until later playback/quality and decision
milestones interpret it.

### Historical dual-worker v5 procedure

**Official v5 runs cannot start from this standalone checkout.** The
[required Git history](../../docs/development/benchmark-safety-v1.md#commands-and-operator-sequence)
is absent. Review the [recorded results and decision](selection-v5.md)
here. The following procedure applies to the original repository with
the required ancestry. Batch v14 has a separate procedure above.

Milestone 7 introduced `benchmark:tts:dual-worker` for v5. It reads private
JSON only through standard input. The command
admits a CPU-solo pilot first, then official arms in the frozen CPU-solo,
GPU-solo, concurrent sequence. Later arms require the content-safe prior
summary hashes in their input. The exact CPU process hides CUDA before PyTorch
import, uses CPU float32 with twelve/one threads, and rejects CUDA, disk, meta,
or implicit placement. The GPU process uses `cuda:0` BF16 with four/one
threads. Each process owns at most one blocking complete-waveform call.

For an official v5 session in that history, include `evidenceVersion` with the value
`tts-benchmark-safety-v1` in the closed `tts-dual-worker-command-v5` request.
Preparation and official execution check the frozen authority commit and its
ancestry before reservation or worker acquisition. Derivation verifies the
lineage again. Restoration of an earlier reservation remains available through
the existing safety workflow.
Prepare a wrapper with `family = 'dual'` and the full `request` before changing
power settings. Execute the unchanged request with `benchmark:tts:dual-worker`,
then restore, finalize and derive through the same safety workflow. A completed
run returns `pending-restoration` and writes private observations to
`benchmarks/results/raw/safety-v1/<session-id>/data/`. Successful safety
derivation removes the private data before publishing. The
`benchmark:tts:dual-worker:derive` command reads historical sessions from
`benchmarks/results/raw/dual-worker-v5/<session-id>/`. [Operator sequence](../../docs/development/benchmark-safety-v1.md#commands-and-operator-sequence)

Official measurement commands require `HF_HUB_OFFLINE=1` and
`TRANSFORMERS_OFFLINE=1`, the exact outbound firewall block, AC power, disabled
sleep, accepted background/thermal conditions, a clean committed checkpoint,
and the frozen resource headroom. Later arms also require SHA-256 hashes of the
already committed prior safe summaries. Never place valid private command
input in a tracked file.

The no-model invalid-input smokes are safe:

```powershell
"{}" | pnpm.cmd benchmark:tts:dual-worker
"{}" | pnpm.cmd benchmark:tts:dual-worker:derive
```

Each returns only `{"status":"fail","failureCode":"input"}`. Neither loads Qwen
or PyTorch.

The Milestone 8 exact-host run produced schema-valid CPU-solo and GPU-solo
summaries at `dual-worker-result-v5-cpu-solo.json` and
`dual-worker-result-v5-gpu-solo.json`. CPU solo passed its bounded admission;
GPU solo remained slower than real time. The hash-bound concurrent arm stopped
with the frozen `resource-limit` code before promotable raw/result creation,
so no concurrent summary exists and playback/quality Milestone 9 is not
admitted. This is a failed feasibility outcome, not a production topology.

A later non-promotable diagnostic answers the original failure's collapsed
subcode without changing the frozen authority. `resultPurpose:
concurrent-diagnostic` accepts only the concurrent arm, both committed solo
summary hashes, and `diagnosticMaxNewTokens: 256`. It uses the same two isolated
workers and safety monitor, writes no raw/result evidence, and can never be
promoted. The exact-host diagnostic stopped on `commit-headroom` after about
98 seconds. Reducing Qwen's generated-token ceiling from 2048 to 256 therefore
did not remove the original memory pressure.

A repeat after closing other applications completed all 40 first attempts.
This proves the commit failure depends on the host's baseline application load,
not on an unavoidable two-model allocation alone. The completed diagnostic
still failed scheduling feasibility: aggregate RTF was `1.4291263397435898`
against the required value below `1.0`, and the GPU worker's RTF increased to
`2.3290592090374167` under CPU contention. The maximum unit was 14.16 seconds,
so the 256-token ceiling did not truncate the intended 8-16-second output.
The official result remains `resource-limit`; both diagnostics remain
non-promotable and do not admit playback/quality review.

Accepted `selection-v5` concludes the experiment. CPU-only and dual-worker
product scheduling are rejected; the approximately 2.6% low-load aggregate
gain does not justify the GPU slowdown, memory sensitivity, or second-model
complexity. ADR-0015 and M008 retain one GPU worker for a separately bounded
adaptive demo plan. They do not promote these benchmark mechanics into the
production dependency graph or runtime.

## Disposable blinded quality session

The `benchmark:tts:quality:*` commands implement the manual listening
boundary. They are explicit native-Windows commands outside CI. They never run
unless `qualityOptIn` is the JSON boolean `true`, repeat the exact official
preflight for each generation candidate, and keep private evaluation data in the ignored
`benchmarks/results/raw/quality-v2/<session-id>/` directory.

For the retained `v2` comparison, use one caller-created 32-character
lowercase hexadecimal session ID for both candidates and run
`quality:generate` once per candidate. For `v3`, the authority binds a
single-candidate session to the exact configuration fingerprint and one
generation produces all 12 samples. A generation failure removes the whole
session instead of retaining partial evidence. Once the authority-required
candidate set is complete, `quality:finalize` converts staging names to opaque
random IDs, creates an independently randomized evaluator page and scorecard
for each evaluator, and removes the identity-bearing staging tree.

Each evaluator page reveals only case IDs, instructions, opaque audio names,
and the frozen seven scoring dimensions. It contains no narration text,
privacy canary, candidate, engine, model, voice, path, or prior result. Its
exported completed scorecard is submitted through
`benchmark:tts:quality:submit`; `quality:aggregate` applies the frozen
per-case median and dimension-mean arithmetic.

| Protocol | Evaluators for promotion | When to clean up |
| --- | --- | --- |
| v2 or v3 | At least three. Smaller groups can inspect the aggregate. | Run `quality:cleanup` for that session after recording the result. |
| [Piper v6](#frozen-piper-cpu-fallback-evaluation) | Exactly one. | Keep the session through aggregation and correction. Final derivation removes both private sessions. |

Run generation, finalization and ready-session operations sequentially.
Submission, correction, aggregation, cleanup and CPU-fallback derivation reject
overlap for the same session. If a quality CLI command is rejected with
`invalid-request` during overlap, wait for the current operation to finish before
retrying. Cleanup retains one empty `.<session-id>.operation.lock` beside its
private session directory. Leave the sibling in place while commands may still
use it. [Quality session ownership](../../docs/architecture/decisions/ADR-0077-exclusive-ready-quality-operations.md)

Ready-session lock admission checks preexisting links/reparse entries before
any potentially creating open, then validates the opened file identity before
mutable session work.

The audio boundary is mono 16-bit PCM WAV using the same bounded conversion for
both candidates. Each file is capped at 120 seconds and the whole session at
512 MiB. Audio is temporary benchmark evidence only: never commit, attach,
copy into documentation, or treat it as the product's future audio format.
