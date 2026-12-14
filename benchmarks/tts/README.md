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

The [standalone source decision](../../docs/architecture/decisions/ADR-0080-standalone-source-provenance.md)
preserves verified inputs across the repository history boundary. The
[retirement decision](../../docs/architecture/decisions/ADR-0082-retire-standalone-tts-evaluations.md)
closes the standalone measurement, speaker screen, listening, batch,
dual-worker and prototype commands. Their historical results keep their
original meaning. Pre-export runs can require the original Git history.

[ADR-0084](../../docs/architecture/decisions/ADR-0084-close-experimental-records.md)
closes the archive to new standalone results. Keep the measurements,
decisions, profiles, candidate identities, linked [schemas](schemas/),
corpora and hash-bound locks together. The original executable validators
and unused proposal formats can be inspected at `f5a5d63`. The original
runners predate that revision. See [interrupted sessions](#interrupted-sessions)
for recovery.

The v1 manifest's Qwen 0.6B and Supertonic project paths describe the
original setup. Their rejection remains documented in
[selection v2](selection-v2.md). The projects and their unreferenced locks
have been retired. For Piper, MOSS and the first three Chatterbox variants,
only the verified benchmark locks remain. They identify measured or
superseded configurations. The two executable development projects are
[Qwen 1.7B and Chatterbox](../../docs/development/setup.md#optional-local-speech-profiles).
The installed packages have their own recipes.

## Verify the archive

Run these offline checks from the root of a [prepared Git checkout](../../docs/development/setup.md#prepare-the-workspace).
They use the Python service environment and need no model downloads or GPU.

```powershell
uv run --project services/tts --locked pytest services/tts/tests/test_benchmark_archive.py services/tts/tests/test_benchmark_corpus_authority.py
```

- The [archive tests](../../services/tts/tests/test_benchmark_archive.py)
  verify 17 published results, their original bytes and commit fields,
  local schemas, recorded outcomes and linked inputs, including the
  [v6 normalizer](../../services/tts/tests/fixtures/v6/README.md).
- The [privacy check](../../services/tts/tests/test_benchmark_corpus_authority.py)
  verifies Git exclusions and tracked artifacts, then scans the archive for
  corpus text, private fields and paths. It inspects decoded JSON keys and
  values in result files.

These checks cannot recreate missing Git history or certify a new run.
For a live measurement, see [reader performance](../../docs/architecture/performance-budget.md#measuring-the-reader)
or the [Windows service handoff](../../docs/development/tts-service-organization.md#benchmark-tooling).

## Understand a failed check

| Diagnostic | What to check |
| --- | --- |
| `archive-drift` or a digest mismatch | Compare the file with the committed bytes and the [recorded inputs](#source-provenance). Check line endings and preserve the pinned hashes. |
| `unexpected archive inventory` | Check for missing or extra result files against `RESULTS` in the [archive tests](../../services/tts/tests/test_benchmark_archive.py). The native handoff has its own records. |
| `raw-results-not-ignored`, `tracked-raw-result` or `forbidden-tracked-artifact` | Review the [ignore rules](../../.gitignore) and the Git index for raw results, books, audio or model files. |
| `unreadable-artifact` or `invalid-json` | Check file access, encoding and JSON syntax locally. Include untracked files in this directory. |
| `private-result-field`, `sensitive-summary-content` or `private-path` | Inspect the affected content locally, including escaped JSON keys and values. Keep private outputs in the [ignored locations](../../docs/development/benchmark-safety-v1.md#listening-sessions-and-private-data). |

In `tts-corpus-authority:<reason>:corpus`, the last field
[hides discovered filenames](../../docs/plans/completed/EXP-0013-retire-obsolete-experimental-infrastructure.md#follow-up-on-filename-privacy).
Only `corpus-v1.json`, `corpus-v4.json`, `corpus-v6.json` and
`corpus-v7.json` can appear by name in this diagnostic.
Share the check and reason code. Keep private paths, filenames and file
contents out of [shared logs](../../docs/development/evidence-retention.md).

## Other historical records

- V7 was superseded before measurement. The v10 compatibility stop produced
  no performance summary. The proposed v13/v14 batch and v3 speaker
  comparisons produced no measurements. Commands inside frozen profiles
  such as [v12](profile-v12.json) describe the original environment.
- The [native handoff](service-handoff-result-v1-exact-host.json) measured
  the process boundary separately from the [incremental prototype](incremental-cancellation-prototype-result-v1.json).
- The [v2 speaker screen](customvoice-spanish-screen-v2.json) selected
  [Serena](customvoice-spanish-screen-result-v2.json). V1 ended before scoring.
- The [GPU batch](short-segment-batch-result-v4.json) and
  [CPU tokenizer placement](short-segment-batch-result-v4-cpu.json) reached
  the shared-memory stop before usable media. The dual-worker study kept
  [CPU](dual-worker-result-v5-cpu-solo.json) and [GPU](dual-worker-result-v5-gpu-solo.json)
  baselines. The concurrent arm stopped at its resource limit.
- The [Spanish](qwen-serena-spanish-quality-result-v12.json) and
  [English](qwen-aiden-english-quality-result-v12.json) v12 Qwen records
  cover listening quality. Timing and memory come from v8.

## Interrupted sessions

Use the [recovery guide](../../docs/development/benchmark-safety-v1.md)
for an old measurement or listening session. Preserve the original request,
worker ownership, power observations and private cleanup state. Keep raw
results, audio, models, evaluator data and paths out of Git.
