# ADR-0070: Explicit placement and recovery boundaries

## Status

Accepted on 2026-11-03. [ADR-0073](ADR-0073-passage-continuity-and-placement-outcomes.md) refines passage navigation.
[ADR-0075](ADR-0075-optional-staging-reconciliation.md) extends cleanup to abandoned staging.

## Context

Reader placement, heard progress and asynchronous preparation have distinct
owners. A known location is not proof that it is placed or immediately precedes
another prepared segment. A committed package can be valid while owned cleanup
still fails. These distinctions must remain visible and bounded.

## Decision

### EPUB projection

- Validate an EPUB rendition's complete package, navigation and supported content
  before layout-only fallback to the next rootfile. Structural, security,
  cancellation and shared-budget failures remain fatal to the open operation.
- Preserve signed 32-bit ordered-list starts and explicit item values in the
  semantic model and DOM. Omitted empty visible items still affect numbering;
  hidden items do not. Coalesce text within raw leaves without crossing semantic
  context or source-location boundaries. Hidden navigation descendants contribute
  neither text nor alt text; aria-hidden alone is not visual hiding.
- Apply the code-to-prose numeric admission boundary to all profiles, including
  legacy v1. The normalized output and frozen evaluation corpus are unchanged.

### Placement and playback

- Gate every Play entry point until reader placement settles, including initial
  restoration and inactive navigation. Configuration changes require verified
  containment before persistence or profile mutation.
- Enable Previous only with a known immediate predecessor from contiguous
  preparation or the current audio FIFO. Do not add reverse preparation.
- Manual inspection supersedes terminal visible settlement and paused typography
  following. Keep heard-checkpoint persistence separate; Resume and the next
  audible segment restore following. A saved paragraph action starts that paragraph
  and says so. Natural completion releases its ticker before publication.
- A failed future speed preparation falls back to 100% with visible explanation.
  Preserve healthy current audio. Repeated/slower choices sharing the failed
  attempt still require fallback; a released or independently replaced attempt
  cannot override the later choice. Join a retired creation before admitting its
  replacement, retaining one in-flight creation and close ownership. Persist through the existing preference
  owner and report a save failure separately. Active-unit playback
  faults retain fatal containment. Sum precise effective durations before flooring
  once; suppress low-buffer only for an exhausted positive-frame tail.

### Package recovery

- Keep optional Cancel available during unrelated settings operations. Each
  pending operation may settle only its own presentation state.
- Retain bounded post-commit cleanup provenance. The explicit Check action uses
  the additive optional `retryCleanup` argument on the existing snapshot command.
  An idle retry holds admission ownership, verifies the committed runtime, cleans
  its exact owned backup/staging paths and verifies again before Installed.
  Ordinary polling stays read-only. Startup and an explicit Check may also
  reconcile abandoned staging under [ADR-0075](ADR-0075-optional-staging-reconciliation.md). Keep that operation separate
  from cleanup requiring a verified committed runtime.
- Bound core manifest reads by the embedded authority length. For optional
  packages use the [native limit for the selected runtime](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/apps/desktop/src-tauri/src/tts_optional_chatterbox.rs).
  The former v7 ceiling of 2,662,009 bytes applied to that artifact. The
  published v9 manifest and the local v8 candidate have distinct bounds.
  Reject the first byte over the applicable limit. Preserve digest, path
  and cancellation checks.
- Before restoring backup-only release parts, validate the complete visible and
  virtual archive sequence and corresponding package tree when present. Ambiguity
  preserves bytes for explicit recovery.

### Benchmark cancellation

Retired benchmark iterators and cancellation cannot acquire a replacement
channel or worker.

## Consequences and alternatives

Unknown backward continuity leaves Previous disabled. Failed containment leaves
settings unchanged. A cleanup failure remains truthful until explicit recovery;
polling does not perform background deletion. A future speed fault does not
require restarting healthy current audio. These choices avoid guessing from sorted
locations, silently skipping malformed renditions or treating a stored preference
as evidence that preparation succeeded.

There is no new process, dependency, audio persistence, model authority or
architectural owner. M005 remains the safe-document-to-narration boundary; its
historical acceptance is not extended to playback. The canonical system topology
is unchanged.

## Verification

Keep manifest verification separate from model execution. The original
v7 admission replay and bilingual inference exercised different paths.
See [current checks](../../development/testing.md#integration-checks) for
the selected distribution and the limits of each check.
