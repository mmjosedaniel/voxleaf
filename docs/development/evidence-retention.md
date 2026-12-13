# Evidence retention

Keep one clear record in the task or pull request. Include the command,
tested revision or changed inputs, environment, outcome and limitations.
Keep independent verdicts accessible to reviewers. Preserve the original
result if a later correction changes the outcome.

| What you have | What to keep |
| --- | --- |
| A routine check | Record the result directly. A separate log is usually unnecessary. |
| A failure under investigation | Keep needed raw logs, captures and scratch files in ignored `tmp/evidence/` or restricted CI artifacts. |
| Evidence for recovery, reuse, release, security, licensing, human evaluation or hardware claims | Retain the required evidence with the exact inputs it covers. Preserve the [provenance of historical TTS measurements](../../benchmarks/tts/README.md#source-provenance). |
| Redundant temporary files | Remove only disposable files you own. Preserve active work and unresolved failures. |

Keep only Markdown reports under `docs/plans/evidence/`. Store raw output
in ignored `tmp/evidence/` or CI artifacts. Keep private content and
host-specific paths out of public summaries.
From the repository root, `pnpm.cmd check:evidence` checks protected
paths and scans Markdown for private paths, including staged changes.
[Review the exact files](git-workflow.md#review-the-scope) before publishing.
