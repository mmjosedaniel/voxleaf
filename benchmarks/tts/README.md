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

Keep the profiles, candidate manifests, isolated dependency locks, corpora,
[schemas](schemas/) and published results together. [Fixtures](fixtures/)
supply synthetic inputs. The offline checks still verify archived identities.
The runtime and release packages use their own adapters and manifests.

## Verify the archive

Run `pnpm.cmd test:python` from a [prepared development workspace](../../docs/development/setup.md#prepare-the-workspace).
For a focused check of the published batch and bilingual records, run

```powershell
uv run --project services/tts --locked pytest services/tts/tests/test_benchmark_v4_authority.py services/tts/tests/test_benchmark_v8_authority.py
```

The v4 and v8 checks validate the original archived data. A frozen
configuration or an empty experiment does not establish a measured result.
Commands embedded in frozen profiles such as [v12](profile-v12.json) record
the original execution environment. Those commands have been retired.
The [native handoff](service-handoff-result-v1-exact-host.json) measured
the process boundary separately from the [incremental prototype](incremental-cancellation-prototype-result-v1.json).
The dedicated host check remains available for authorized development work.
It requires a clean Windows checkout, the verified [Qwen development profile](../../docs/development/setup.md#qwen-for-development-only)
and effective outbound isolation for its interpreter. Keep the candidate
environment and its lock separate from the service and installed runtimes.
For live reader performance use the [reader measurements](../../docs/architecture/performance-budget.md#measuring-the-reader).

## Other historical records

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
