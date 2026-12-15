# ExecPlan EXP-0012 — Review TTS request identity and simplify shared engine behavior

**Completed.** [PR #31](https://github.com/mmjosedaniel/voxleaf/pull/31)
merged into `main` as `f5a5d63` on 2026-12-14. Commit `eba0555` on
`codex/exp-0012-tts-service-contracts` contains the implementation and
[Windows build evidence](#piper-and-windows).

Proposed on 2026-12-13 against `037dee6`.
Execution followed the packaging work in
[EXP-0010](EXP-0010-piper-core-reproducibility.md) and
[EXP-0011](EXP-0011-tts-maintainer-simplification.md).

## Outcome and limits

Resolve who guarantees request uniqueness and whether a supported caller
can reuse an identity. Reduce duplicated service logic only where it has
the same meaning for all affected engines. Preserve bounded memory, one
active request, zero queued requests, cancellation, privacy, exact audio
framing and provider isolation. Keep functional corrections and optional
refactors independently reviewable.

Map development and packaged consumers separately. The ordinary Piper
builder selects a closed module set. Local Chatterbox v8 uses development
sources and protocol v2. [Ordinary v9](../../architecture/decisions/ADR-0079-chatterbox-v9-distribution.md)
uses frozen inputs and protocol v1. Editing the current Python files does
not repair an already distributed artifact. Preserve
[frozen sources](../../architecture/decisions/ADR-0080-standalone-source-provenance.md)
and Qwen's development-only status.

## Stage 1 — Establish and enforce request identity (F3)

The [service](../../../services/tts/src/voxleaf_tts/service.py) compares a new
request with `_last_request_id`. The [native supervisor](../../../apps/desktop/src-tauri/src/tts_service_supervisor.rs)
assigns request IDs using an atomic counter. Review the
[identity and ordering contract](../../architecture/tts-service-protocol-v1.md#identity-and-ordering)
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
[protocol.py](../../../services/tts/src/voxleaf_tts/protocol.py). Share the mapping
of reason, code, category and severity if this removes two sources of truth.
Keep strict incoming validation, independent expected wire examples and
the [v8-only provider failure](../../architecture/decisions/ADR-0078-version-chatterbox-provider-loss.md).
Verify invalid combinations still fail without exposing request contents.

Remove the unused `_state_record` override only if every caller uses the
current state. Review `ModelFreeTtsService` and the fake engine aliases as
compatibility names. Avoid renaming or dropping public names for style.

## Stage 3 — Share only equivalent adapter behavior (R3)

Compare [Piper](../../../services/tts/src/voxleaf_tts/adapters/piper.py),
[Qwen](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/src/voxleaf_tts/adapters/qwen.py) and
[Chatterbox](https://github.com/mmjosedaniel/voxleaf/blob/aa2e33da278b129ac767cd02af357b455016a743/services/tts/src/voxleaf_tts/adapters/chatterbox.py).
Inspect the active operation, identity construction, settlement, cancellation,
version reads, artifact resolution and hashing. Use the existing
[engine contract](../../../services/tts/src/voxleaf_tts/engine.py) for genuinely
shared lifecycle behavior. Preserve provider-specific admission, imports,
load, inference, audio conversion, error handling and cleanup. Reject a
shared base class or abstraction that needs provider switches or exposes
more state than it removes. A documented decision to keep code local is valid.

## Execution and essential evidence

Follow [AGENTS.md](../../../AGENTS.md), [safe refactoring](../../development/agentic-refactoring.md)
and the [review workflow](../../development/agentic-change-review.md). Confirm
the actual revision and recoverable inputs. Obtain fresh `change_reviewer`
readiness and patch reviews. Use the same `regression_controller` from the
baseline through each stable stage and correction, one `code_worker` writer
and a fresh `final_reviewer`. The coordinator checks the combined result.

Use `uv run --project services/tts --locked pytest` with selected node IDs
from [service](../../../services/tts/tests/test_service.py), [protocol](../../../services/tts/tests/test_protocol.py),
[contract](../../../services/tts/tests/test_contract_conformance.py) and affected
adapter tests. Reuse matching evidence. Protect the error or cancellation,
absence of stale audio and the next valid action. Use fake or synthetic
inputs first. Add no redundant per-provider copies of the same assertion.

Check [module isolation](../../../services/tts/tests/test_adapter_layout.py) and
compare the exact payloads of changed products. When Piper bytes change,
repeat the affected EXP-0010 build and verification steps on the new inputs.
Check the isolated v8 candidate if affected. Keep v9 identities unchanged.
Use the owning generators for any approved output change. Exercise the
[native boundary](../../development/testing.md#integration-checks)
only where affected, including both Rust modes if Rust changes. Do not
claim packaged compatibility from fake-engine checks alone.

## Execution record

### Base and integration

The initial checkout was `df0c1d0` on `codex/exp-0012-tts-service-contracts`.
It added only the pending EXP-0013 proposal to `459249a`, which had updated
the development lock. Work paused before edits to integrate the completed
EXP-0011. [PR #30](https://github.com/mmjosedaniel/voxleaf/pull/30) passed
five checks and merged `8fb9552` into main as `1ea9dd1` by squash. The local
merge `6b5ec96` preserved both parents and fixed the link to the archived
plan in EXP-0013. All 14 paths from EXP-0011 matched the accepted patch on
main and on the working branch. The updated lock remained intact.

The preparation reviewer and the original regression controller reassessed
the merge. The runtime and test inputs were unchanged. Both checks for
Piper's module copy and v8 preparation passed again with the integrated
builders. The implementation below is relative to `6b5ec96`.
[EXP-0013](EXP-0013-retire-obsolete-experimental-infrastructure.md)
was still a proposal at that point.

### F3 — Sender responsibility

The native supervisor validates the segment and allocates a fresh
`request:native-N` with a process-wide atomic counter. A start request ID
cannot choose the synthesis ID. The supervisor checks the active work,
metadata, audio and completion before returning a unit. Invalidation takes
precedence over late results. The [direct layout client](../../../apps/desktop/scripts/tts-adapter-layout-host.mjs)
also supplies distinct IDs. The trace found no supported producer reusing
a request identity.

With the fake engine, A → A → B produced 19,200 bytes, a single
`duplicate-identity` error with zero bytes and no extra generation, then
19,200 bytes for B. A → B → C ran three times. A direct caller violating
the contract with A → B → A also ran three times. The receiver remembers
only the last terminal ID. Keep that bounded guard and the producer's
uniqueness obligation. The reinforced test covers rejection and the next
valid request. No wire change or replay history was added.

Late success after cancellation and terminal engine failure yielded no
audio. The stopped or failed instance rejected subsequent synthesis with
`invalid-state`. A new instance completed work after load and warm-up.
The same probe reproduced these results after the service changes.

### R4 — Correct inconsistent error records

Before the change, Python accepted the correct `busy` code paired with
either `input` as category or `fatal` as severity. Each value is valid in
isolation. Rust and TypeScript already require a coherent classification.
The protocol now owns one mapping for emission and validation. After the
version and schema checks, the decoder requires the complete canonical
record. Independent fixture mutations of code, category and severity each
returned `invalid-message` in v1 and v2. The next valid control decoded
normally. The v2-only provider signal remains confined to its load path.
V1 retains `engine-failure` for the corresponding provider loss.

All callers used the current state, so the private state override was removed.
Keep `ModelFreeTtsService`, used by the service loop and tests, and the three
fake-engine compatibility aliases. No schema or version changed.

### R3 — Active operations

A single immutable `ActiveOperation` in the engine contract replaces three
private records and repeated segment parsing. Its representation omits
narration text. All three adapters require nonempty text and string segment
identifiers. Chatterbox additionally rejects empty IDs before taking ownership.
A synthetic probe before and after the change covered malformed fields,
empty IDs, a second admission while busy, cancellation with the wrong
identity, settlement, a fresh request and cancellation with no later
settlement. With synthetic providers the successful step produced 9,600 bytes
for Piper and 16 bytes each for Qwen and Chatterbox.

Keep settlement and cancellation beside each adapter's single active slot,
generation and cleanup. Sharing those transitions would require forwarding
mutable state or a common owner. The version and distribution readers and
8 MiB hash loops are equivalent, but moving filesystem work into the engine
contract would couple it to package discovery. The adapters package initializer
must stay empty and each packaged module list is closed. Keep these helpers
local, including Piper's special handling of Windows verbatim paths. No
provider imports another provider. Qwen remains development-only.

### Checks and payload boundaries

On Windows with Python 3.12.10 and uv 0.11.29, selected node IDs under
`uv run --project services/tts --locked pytest -v --tb=short` passed. The
20 original cases passed before and after their affected changes. Two new
protocol cases brought the distinct post-change count to 22. These covered
the service, control fixtures and v2 conformance, three adapters, four lazy
entry points, the Piper module copy and v8 preparation. Repeated checks
are counted once. Ruff initially reported SIM102. Combining the condition
preserved short-circuiting and the three affected decoder cases passed
again. Ruff formatting, lint and strict mypy passed on all eight edited
Python files.

The current Chatterbox builder copied all 11 v8 modules byte for byte.
An isolated Python process imported the copied v2 entry point without
optional providers. A simulated load failure returned `torch-cuda-unavailable`.
A fresh simulated instance reached ready and shut down. The local v4
recipe also uses live modules. It was not rebuilt.
The v9 resolver verified the same nine frozen modules before and after
the adapter change.
No GPU, full Chatterbox package, Qwen model or installed client was tested.
The native identity path was inspected statically. No Rust source, native
dialect, dependency lock or frozen source changed.

### Piper and Windows

The accepted Python changes affect four of the ten files selected for
Piper. Node 24.18.0, pnpm 11.15.1 and Rust 1.97.1 were used with the
locked runtime. Two isolated Windows roots of 47 and 46 characters kept
the installer paths within the measured EXP-0010 limit. The six voice
inputs and three source or license inputs were recovered from the verified
EXP-0010 ZIP and matched the source manifest by size and SHA-256.

In the first root, `pnpm.cmd package:piper-core:write-manifest` generated
the [runtime manifest](../../../services/tts/release/core/runtime-manifest-v1.json)
and [core evidence](../../../services/tts/release/core/core-package-evidence-v1.json).
Source, installed wheel modules and ZIP entries matched. Only `engine.py`,
`protocol.py`, `service.py` and `adapters/piper.py` changed. The remaining
2,015 payload identities and all paths were unchanged. The first comparison
also expected an unchanged aggregate size. Recomputing the sum of file
sizes confirmed the expected 458-byte decrease. All 2,020 ZIP members,
including the manifest, were checked.

| Artifact | SHA-256 |
| --- | --- |
| Piper runtime manifest | `f9df108315aa70b56b546a4c165397d0cddb236d8634871263c6aae77a5836c6` |
| Piper ZIP | `432dd17ee667520d0cfd4f1c0d8d6ff755d5d7483e13b95d7307c4b492f5b7b7` |

In the second root, the ordinary `pnpm.cmd package:windows` invocation
rebuilt the identical ZIP without rewriting the manifest or evidence.
It measured 213,846,635 compressed bytes and 306,588,161 installed bytes.
With Python socket creation blocked, both real voices synthesized in memory.
The generator observed 244,088 Spanish and 219,568 English bytes. The
ordinary build observed 248,548 and 222,912 respectively. The package hash
is reproducible. Audio length varies.

A separate check ran the packaged Spanish Piper entry point through framed
standard streams. The first harness looked for the request ID under
`workIdentity` on metadata. After reading the top-level `requestId` on
metadata and `workIdentity` on completion, the probe verified A → A → B.
The two accepted units had matching frame IDs and payload sizes of 166,068
and 170,528 bytes. The replay produced only the canonical duplicate error.
Shutdown reached stopped and the process exited 0. No audio was persisted.

The single Windows build returned 0 and printed `windows-release:built`.
Both `pnpm.cmd package:piper-core:check` and `pnpm.cmd package:windows:check`
returned 0. The [Windows record](../../../apps/desktop/src-tauri/release/windows-package-evidence-v3.json)
matches the 203,964,439-byte NSIS installer and the 12,172,288-byte
application executable. The checksum, all four build authority hashes,
the single embedded manifest and the 2,027 Tauri resource files matched
the same build. The installer is unsigned and restricted to local use.
No installation, lifecycle check, signing or publication was performed.
The results establish neither OS-wide network isolation nor playback in
a running desktop session. The artifacts and logs are retained under the
ignored `tmp/evidence/exp-0012-6b5ec96/` directory.

### Review

The readiness reviewer approved both the initial plan and the integration
delta. Fresh reviewers approved F3, R4, R3 and the package records. The
same regression controller compared the original and integrated bases,
each stable stage and the Ruff correction. The coordinator checked the
individual results, the packaged process and the combined build. Prettier
passed for the three generated JSON files. The independent integrated
reviewer returned APPROVE. The coordinator accepted all three stages
and the verified package changes.

Follow [plan closure](../../../.agents/PLANS.md) and
[evidence retention](../../development/evidence-retention.md). Keep
[Git operations](../../development/git-workflow.md) separate.
