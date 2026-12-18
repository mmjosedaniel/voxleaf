# VoxLeaf project instructions

VoxLeaf is a local EPUB reader for Windows with optional speech. It is in Alpha.
Start with the question and the relevant code. For orientation use the
[compact diagram](docs/architecture/system-diagram-compact.md) and
[task routes](docs/README.md#task-reading-routes). Read only the sections
needed to check the affected behavior, callers, decisions and tests.
Distinguish shipped, tested and planned behavior.

## Working agreements

- Inspect status and the relevant diff before editing. Preserve unrelated work.
  Keep one writer per worktree. Respect user authorization for each
  [Git operation](docs/development/git-workflow.md).
- Handle questions, scoped audits and small low-risk changes directly.
  Audits alone authorize no edits, test runs or Git mutations. Report findings,
  coverage and gaps in the response.
- The coordinator owns scope, delegation, verification and acceptance.
  Keep the selected model and at most four supporting threads. Use a brief
  [plan](.agents/PLANS.md) for substantial work and choose
  [reviews](docs/development/agentic-change-review.md) by risk.
  For behavioral fixes and changes to state, concurrency, persistence or
  component interactions, use the same `regression_controller` before and
  after edits. Stop if authority is missing or the change would exceed the
  agreed contract.

## Product invariants

- EPUB processing and inference run locally. Keep text out of logs, bound
  in-memory audio and queues, and use typed process contracts. Never commit
  private books, generated audio, model weights, credentials or personal data.
- Invalidate stale work before cancelling it. Preserve Stop, start cancellation,
  seeking, chapter and voice changes, book closure and session replacement.
  Playback-only pause may continue bounded work for the same identity.
- [Piper](docs/architecture/decisions/ADR-0089-automatic-piper-buffering.md) starts and recovers
  from underruns at 3 seconds of effective audio. Request a whole unit below
  15 seconds and warn at 2 seconds or less if more audio is needed. Apply
  the [complete-tail rule](docs/architecture/decisions/ADR-0004-start-after-audio-lead.md#decision).
  Measure underruns against the MVP allowance of five seconds per minute.
- Preserve semantic EPUB locators and audible progress. Passive scrolling
  never seeks, restarts or cancels narration. Read the [terminology](docs/product/glossary.md)
  before changing narration preparation. Keep parsing, speech, scheduling,
  buffering and presentation separate.
- Respect [frozen source and benchmark identities](docs/architecture/decisions/ADR-0080-standalone-source-provenance.md).
  Regenerate outputs with their owning builders. Explain production dependencies
  and alternatives before adding them.

## Verification

Choose [checks](docs/development/testing.md) that exercise the affected
behavior and the next action. Reuse matching results. Check the final diff
and required reviews. Report [evidence and limitations](docs/development/evidence-retention.md)
once. Update affected guidance and use ADRs for durable decisions.
