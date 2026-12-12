# Chromium reference list marker

## Scope

On 2026-12-12 the user requested a source investigation before more tests.
Inspected clean `codex/agent-workflow-astra-63` at
`b272fb46e041bed0fc646a94d1e7b27eaa52e4fc` with an empty index.
The investigation itself started no tests. A Windows rerun was already in progress.
The [registry](../registry.md#vf-0152), [partial import](../history-import.md),
[original assessment](2026-11-23-deep-findings-validation.md#vf-0152),
[EPUB correction](../../../plans/evidence/november-23-findings/epub-execution.md)
and [CI history](../../../plans/evidence/ci-reliability-and-dependency-updates/implementation.md#L59)
distinguish the original reader issue from this test failure.

## Evidence and coverage

- [Windows job](https://github.com/mmjosedaniel/voxleaf/actions/runs/48934981154/job/150506015699)
  finished 114 of 115 Chromium cases successfully. The synthetic failure
  artifact `16600501574` had SHA-256
  `9208c38df19f7ad9b31c26555c416be3f20dda0c900f1419cd556b4f8e50eaf6`.
  The trace shows all four attribute checks succeeding. Evaluation ends at
  11781.167 ms. The first `DOM.describeNode` ends at 11785.169 ms, followed
  by detach. The job stack, [baseline call site](https://github.com/mmjosedaniel/voxleaf/blob/b272fb46e041bed0fc646a94d1e7b27eaa52e4fc/apps/desktop/tests/browser/reader-epub-corrections.smoke.spec.ts#L163)
  and [throw site](../../../../apps/desktop/tests/browser/reader-epub-corrections.smoke.spec.ts#L116)
  identify the first RTL reference. Neither a box read nor a reader marker
  comparison ran. The trace does not expose the renderer's internal schedule.
- Traced file selection and publication opening through
  [projection](../../../../packages/epub/src/document/xhtml-projector.ts#L1446),
  [planning](../../../../apps/desktop/src/reader/semantic-document-render-plan.ts#L74)
  and [rendering](../../../../apps/desktop/src/reader/SemanticDocument.tsx#L397).
  The fixture fits the initial batch. The actual list preserves start, RTL,
  nested Auto resolved to LTR and the last value. Auto preparation, viewport
  restoration and [reader CSS](../../../../apps/desktop/src/styles/reader.css#L474)
  do not own the second list appended to `body` outside the React root.
- Inspected global styles, [Playwright isolation](../../../../apps/desktop/playwright.config.ts#L5),
  other CDP callers and [Windows sequencing](../../../../.github/workflows/foundation-checks.yml#L103).
  One worker runs Chromium with retries off, before WebView2. The browser
  path and lock were unchanged from the PR base `6eca1a57`.
  The [production dependency audit](https://github.com/mmjosedaniel/voxleaf/actions/runs/48934981153/job/150506015248)
  passed independently on the same revision.

## VF-0188

P2, failure reproduced in CI. Historical observations show intermittence.
The test reads the reader's width **before** attaching its reference.
It then asks the debugger for the first reference marker before reading
either reference box. In Chromium 156.0.8078.4 the
[inspector](https://github.com/chromium/chromium/blob/156.0.8078.4/third_party/blink/renderer/core/inspector/inspector_dom_agent.cc#L129-L140)
enumerates existing pseudo-elements. The
[geometry read](https://github.com/chromium/chromium/blob/156.0.8078.4/third_party/blink/renderer/core/dom/element.cc#L3305-L3314)
updates style and layout. No intervening step ensures this update for the
new list. The timing explanation has strong support. Exact incidence is unknown.

The [earlier failure](https://github.com/mmjosedaniel/voxleaf/actions/runs/45716946091/job/139565315328)
and [passing retry](https://github.com/mmjosedaniel/voxleaf/actions/runs/45716946091/job/139574796156)
on `2b277323` used the identical test blob
`e1b5d35cfa772b6e4cfe0be46de958d4c6a40533`.
A retained November diagnostic recorded 13/15 passes on the original and
45/45 after measuring the attached reference in a disposable copy.
That experiment never changed the tracked fixture. These are historical
observations. Other PRs reporting the same test name lack line-level
attribution here.

The original [VF-0152](../registry.md#vf-0152) attribute loss is
`inspected-absent` for this path. One separate test defect was observed.
Marker clipping, nested-list geometry and native WebView2 layout remain
outside the assertion.

## Correction after inspection

On the same base, the [attached reference](../../../../apps/desktop/tests/browser/reader-epub-corrections.smoke.spec.ts#L158)
now receives one geometry read before the first CDP call. The test blob is
`07d87d0f714053293ba8ff48c2fd609b55f27190`. The missing-marker error,
direction and ordinal checks, box comparisons and session cleanup are
unchanged. The isolated fixture change preserves the product and acceptance
criteria. No delays or retries were added.

Normal Windows PowerShell with Node 24.18.0 and pnpm 11.15.1 returned zero
for `pnpm.cmd typecheck:typescript`, `pnpm.cmd format:check:typescript`
and `pnpm.cmd lint:typescript`. The following single batch passed 15/15 in
19.3 seconds with Playwright retries disabled.

```powershell
pnpm.cmd --filter @voxleaf/desktop test:browser --grep VF-0152 --repeat-each=15 --workers=1 --max-failures=1
```

Each run reached both RTL and LTR reader comparisons after checking the
two native markers. This is scoped local evidence. It does not measure the
failure rate on hosted Windows.
