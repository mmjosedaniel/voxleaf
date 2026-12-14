# ExecPlan EXP-0012 — Review TTS request identity and simplify shared engine behavior

**Conditional proposal on 2026-12-13 against `037dee6`. Execution pending.**
Start from the accepted packaging work in
[EXP-0010](completed/EXP-0010-piper-core-reproducibility.md) and review the outcome of
[EXP-0011](completed/EXP-0011-tts-maintainer-simplification.md). Reassess each proposed
change against the current shipped inputs before editing.

## Outcome and limits

Resolve who guarantees request uniqueness and whether a supported caller
can reuse an identity. Reduce duplicated service logic only where it has
the same meaning for all affected engines. Preserve bounded memory, one
active request, zero queued requests, cancellation, privacy, exact audio
framing and provider isolation. Keep functional corrections and optional
refactors independently reviewable.

Map development and packaged consumers separately. The ordinary Piper
builder selects a closed module set. Local Chatterbox v8 uses development
sources and protocol v2. [Ordinary v9](../architecture/decisions/ADR-0079-chatterbox-v9-distribution.md)
uses frozen inputs and protocol v1. Editing the current Python files does
not repair an already distributed artifact. Preserve
[frozen sources](../architecture/decisions/ADR-0080-standalone-source-provenance.md)
and Qwen's development-only status.

## Stage 1 — Establish and enforce request identity (F3)

The [service](../../services/tts/src/voxleaf_tts/service.py) compares a new
request with `_last_request_id`. The [native supervisor](../../apps/desktop/src-tauri/src/tts_service_supervisor.rs)
assigns request IDs using an atomic counter. Review the
[identity and ordering contract](../architecture/tts-service-protocol-v1.md#identity-and-ordering)
and all other producers, including direct service clients.

1. With a fake engine compare A → A, A → B → A and distinct valid requests
   after completion in the same instance. Trace both the direct protocol
   and native path. Distinguish a malformed caller from reachable reader
   behavior. Check how cancellation, failure and a new instance affect the
   lifetime of the identity.
2. Document which boundary issues and verifies IDs. If a supported route
   violates the contract, correct it at the narrowest owner. Keep existing
   identifier syntax, error shapes and the native rejection of stale audio.
   A rejected request must never start synthesis or publish bytes. Show
   the next valid operation or permitted restart.
3. Avoid an unbounded history or a recent-ID cache that silently permits
   older duplicates. Do not assume arbitrary strings are ordered. If a
   guarantee requires a wire change, record the compatibility decision and
   leave that portion open for explicit versioning. Do not weaken the
   documented behavior to make a test pass.

Accept the identity decision on evidence. If the current producer already
enforces the contract, retain that behavior and explain the limits of the
receiver's check. Evaluate the remaining stages separately.

## Stage 2 — Consolidate error classification (R4)

Compare `_operational_error` with `_expected_error_code` in
[protocol.py](../../services/tts/src/voxleaf_tts/protocol.py). Share the mapping
of reason, code, category and severity if this removes two sources of truth.
Keep strict incoming validation, independent expected wire examples and
the [v8-only provider failure](../architecture/decisions/ADR-0078-version-chatterbox-provider-loss.md).
Verify invalid combinations still fail without exposing request contents.

Remove the unused `_state_record` override only if every caller uses the
current state. Review `ModelFreeTtsService` and the fake engine aliases as
compatibility names. Avoid renaming or dropping public names for style.

## Stage 3 — Share only equivalent adapter behavior (R3)

Compare [Piper](../../services/tts/src/voxleaf_tts/adapters/piper.py),
[Qwen](../../services/tts/src/voxleaf_tts/adapters/qwen.py) and
[Chatterbox](../../services/tts/src/voxleaf_tts/adapters/chatterbox.py).
Inspect the active operation, identity construction, settlement, cancellation,
version reads, artifact resolution and hashing. Use the existing
[engine contract](../../services/tts/src/voxleaf_tts/engine.py) for genuinely
shared lifecycle behavior. Preserve provider-specific admission, imports,
load, inference, audio conversion, error handling and cleanup. Reject a
shared base class or abstraction that needs provider switches or exposes
more state than it removes. A documented decision to keep code local is valid.

## Execution and essential evidence

Follow [AGENTS.md](../../AGENTS.md), [safe refactoring](../development/agentic-refactoring.md)
and the [review workflow](../development/agentic-change-review.md). Confirm
the actual revision and recoverable inputs. Obtain fresh `change_reviewer`
readiness and patch reviews. Use the same `regression_controller` from the
baseline through each stable stage and correction, one `code_worker` writer
and a fresh `final_reviewer`. The coordinator checks the combined result.

Use `uv run --project services/tts --locked pytest` with selected node IDs
from [service](../../services/tts/tests/test_service.py), [protocol](../../services/tts/tests/test_protocol.py),
[contract](../../services/tts/tests/test_contract_conformance.py) and affected
adapter tests. Reuse matching evidence. Protect the error or cancellation,
absence of stale audio and the next valid action. Use fake or synthetic
inputs first. Add no redundant per-provider copies of the same assertion.

Check [module isolation](../../services/tts/tests/test_adapter_layout.py) and
compare the exact payloads of changed products. When Piper bytes change,
repeat the affected EXP-0010 build and verification steps on the new inputs.
Check the isolated v8 candidate if affected. Keep v9 identities unchanged.
Use the owning generators for any approved output change. Exercise the
[native boundary](../development/testing.md#integration-checks)
only where affected, including both Rust modes if Rust changes. Do not
claim packaged compatibility from fake-engine checks alone.

| Decision | State | Evidence to record |
| --- | --- | --- |
| F3 | Pending | Caller reachability, identity lifetime, rejection and next action |
| Error mapping | Conditional | Contract examples, invalid records and provider differences |
| Shared behavior | Conditional | Removed duplication, retained responsibilities and cost |
| Integration | Pending | Affected payloads, verified identities, limits and verdicts |

Keep missing proof open. Follow [plan closure](../../.agents/PLANS.md) and
[evidence retention](../development/evidence-retention.md). Archive after
acceptance and repair links. Keep [Git operations](../development/git-workflow.md)
separate.
