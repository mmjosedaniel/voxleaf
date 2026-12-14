import { isApostropheContext } from "./narration-normalizer.js";
import {
  summarizeQuotationContext,
  type NarrationQuotationContext,
} from "./narration-quotation-context.js";
import {
  createIndex,
  createOperationalErrorV1,
  type Index,
  type OperationalErrorCodeV1,
  type ReadingLocatorV1,
} from "@voxleaf/shared";

import { EpubArchiveError } from "../archive/archive-error.js";
import type { SemanticInline } from "../document/document-model.js";
import type {
  NarrationPreparationBatchMeasurements,
  NarrationPreparationFailure,
  NarrationPreparationFailureDetail,
  NarrationPreparationProfileId,
  NarrationPreparationRequest as ValidatedNarrationPreparationRequest,
  NarrationPreparationResult,
  NarrationPreparationStart,
  NarrationPreparationStartRelation,
  NarrationSegmentPolicy,
  PreparedNarrationSegment,
} from "../document/narration-model.js";
import {
  createBlockLocatorAtOffset,
  type LocatedSemanticBlock,
  type PublicationLocatorIndex,
} from "../locator/locator-index.js";
import { resolvePublicationLocator } from "../locator/locator-resolver.js";
import { createEpubProcessingBudget } from "../security/processing-budget.js";
import {
  NarrationOperationWorkBudget,
  NarrationWorkController,
} from "./narration-work-controller.js";
import {
  NARRATION_V1_BATCH_POLICY,
  NARRATION_V1_SEGMENT_POLICY,
  NARRATION_V1_SOURCE_WINDOW_POLICY,
} from "./narration-policy.js";
import { NARRATION_CHATTERBOX_V1_SEGMENT_POLICY } from "./narration-chatterbox-policy.js";
import {
  NARRATION_PIPER_V1_SEGMENT_POLICY,
  NARRATION_PIPER_V2_SEGMENT_POLICY,
} from "./narration-piper-policy.js";
import {
  prepareNarrationSourceLeaf,
  type PreparedNarrationBlock,
} from "./narration-prepared-segment.js";
import {
  isApostropheContext as isBilingualApostropheContext,
  NarrationLanguageClassifier,
  precedingAmpersandLanguage,
  summarizeEnglishTitleContext,
  type NarrationEnglishTitleContext,
} from "./narration-bilingual-normalizer.js";
import {
  prepareNarrationSourceWindow,
  type NarrationSourceWindowFailure,
  type NarrationSourceWindowLeafEvent,
  type NarrationYieldScheduler,
  type NarrationSourceTraversalCheckpoint,
} from "./narration-source-window.js";
import type {
  NarrationSourceToken,
  NarrationSourceTokenLeafEvent,
} from "./narration-source.js";

function narrationSegmentPolicy(
  profile: NarrationPreparationProfileId,
): NarrationSegmentPolicy {
  switch (profile) {
    case "narration-chatterbox-v1":
      return NARRATION_CHATTERBOX_V1_SEGMENT_POLICY;
    case "narration-piper-v1":
      return NARRATION_PIPER_V1_SEGMENT_POLICY;
    case "narration-piper-v2":
      return NARRATION_PIPER_V2_SEGMENT_POLICY;
    case "narration-v1":
    case "narration-bilingual-v2":
      return NARRATION_V1_SEGMENT_POLICY;
  }
}

interface MutablePreparationMeasurements {
  checkpointCount: number;
  sourceCodePointsInspected: number;
  sourceInspectionMaximum: number;
  readonly work: NarrationOperationWorkBudget;
}

export interface NarrationPreparationCheckpoint {
  context?: string;
  continuation?: ReadingLocatorV1;
  ampersandLanguage?: "es" | "en";
  englishTitleContext?: Readonly<{
    continuation: ReadingLocatorV1;
    summary: NarrationEnglishTitleContext;
  }>;
  quotationContext?: Readonly<{
    continuation: ReadingLocatorV1;
    summary: NarrationQuotationContext;
  }>;
  readonly source: NarrationSourceTraversalCheckpoint;
}

interface MutableCandidateBatch {
  readonly segments: PreparedNarrationSegment[];
  lookahead?: PreparedNarrationSegment;
  narrationCodePoints: number;
  narrationUtf8Bytes: number;
  sentenceCount: number;
}

export interface NarrationPreparationResourceSnapshot {
  readonly activeRequestCount: Index;
  readonly retainedResultCount: Index;
  readonly retainedSourceEventCount: Index;
  readonly retainedSourceTokenCount: Index;
  readonly retainedPreparedSegmentCount: Index;
  readonly retainedNarrationCodePoints: Index;
  readonly retainedNarrationUtf8Bytes: Index;
}

export type NarrationPreparationResourceObserver = (
  snapshot: NarrationPreparationResourceSnapshot,
) => void;

const REQUEST_KEYS = new Set([
  "defaultLanguage",
  "maximumSegments",
  "profile",
  "signal",
  "startLocator",
]);

const FAILURE_CODES = Object.freeze({
  cancelled: "operation-cancelled",
  "internal-failure": "internal-failure",
  "invalid-request": "invalid-input",
  "invalid-start": "invalid-input",
  "operation-active": "resource-exhausted",
  "resource-limit-exceeded": "resource-exhausted",
} satisfies Readonly<
  Record<NarrationPreparationFailureDetail, OperationalErrorCodeV1>
>);

function fail(code: EpubArchiveError["code"] = "internal-failure"): never {
  throw new EpubArchiveError(code);
}

function indexFrom(value: number): Index {
  try {
    return createIndex(value);
  } catch {
    return fail();
  }
}

function addSafe(left: number, right: number): number {
  const result = left + right;
  return Number.isSafeInteger(result) ? result : fail();
}

function retainedCandidateMeasurements(batch: MutableCandidateBatch): Readonly<{
  narrationCodePoints: number;
  narrationUtf8Bytes: number;
  segmentCount: number;
}> {
  const lookahead = batch.lookahead;
  return Object.freeze({
    narrationCodePoints: addSafe(
      batch.narrationCodePoints,
      lookahead?.measurements.narrationCodePoints ?? 0,
    ),
    narrationUtf8Bytes: addSafe(
      batch.narrationUtf8Bytes,
      lookahead?.measurements.narrationUtf8Bytes ?? 0,
    ),
    segmentCount: batch.segments.length + (lookahead === undefined ? 0 : 1),
  });
}

function assertRetainedCandidateBounds(
  batch: MutableCandidateBatch,
  pending?: PreparedNarrationBlock,
): void {
  const retained = retainedCandidateMeasurements(batch);
  const segmentCount = addSafe(
    retained.segmentCount,
    pending?.segments.length ?? 0,
  );
  const narrationCodePoints = addSafe(
    retained.narrationCodePoints,
    pending?.measurements.narrationCodePoints ?? 0,
  );
  const narrationUtf8Bytes = addSafe(
    retained.narrationUtf8Bytes,
    pending?.measurements.narrationUtf8Bytes ?? 0,
  );
  if (
    segmentCount >
      NARRATION_V1_SEGMENT_POLICY.retainedSegmentEntriesHardMaximum ||
    narrationCodePoints >
      NARRATION_V1_SEGMENT_POLICY.retainedNarrationCodePointsHardMaximum ||
    narrationUtf8Bytes >
      NARRATION_V1_SEGMENT_POLICY.retainedNarrationUtf8BytesHardMaximum
  ) {
    return fail("resource-limit-exceeded");
  }
}

function retainCandidate(
  batch: MutableCandidateBatch,
  segment: PreparedNarrationSegment,
  maximumSegments: number,
): "lookahead" | "returned" {
  if (batch.lookahead !== undefined) {
    return fail();
  }
  const narrationCodePoints = addSafe(
    batch.narrationCodePoints,
    segment.measurements.narrationCodePoints,
  );
  const narrationUtf8Bytes = addSafe(
    batch.narrationUtf8Bytes,
    segment.measurements.narrationUtf8Bytes,
  );
  const sentenceCount = addSafe(
    batch.sentenceCount,
    segment.measurements.sentenceCount,
  );
  if (
    batch.segments.length >= maximumSegments ||
    narrationCodePoints >
      NARRATION_V1_BATCH_POLICY.narrationCodePointsHardMaximum ||
    narrationUtf8Bytes >
      NARRATION_V1_BATCH_POLICY.narrationUtf8BytesHardMaximum ||
    sentenceCount > NARRATION_V1_BATCH_POLICY.sentencesHardMaximum
  ) {
    batch.lookahead = segment;
    assertRetainedCandidateBounds(batch);
    return "lookahead";
  }
  batch.segments.push(segment);
  batch.narrationCodePoints = narrationCodePoints;
  batch.narrationUtf8Bytes = narrationUtf8Bytes;
  batch.sentenceCount = sentenceCount;
  assertRetainedCandidateBounds(batch);
  return "returned";
}

function observeResourceSnapshot(
  observer: NarrationPreparationResourceObserver | undefined,
  values: Readonly<{
    activeRequestCount: number;
    retainedResultCount: number;
    retainedSourceEventCount: number;
    retainedSourceTokenCount: number;
    retainedPreparedSegmentCount: number;
    retainedNarrationCodePoints: number;
    retainedNarrationUtf8Bytes: number;
  }>,
): void {
  if (observer === undefined) {
    return;
  }
  observer(
    Object.freeze({
      activeRequestCount: indexFrom(values.activeRequestCount),
      retainedResultCount: indexFrom(values.retainedResultCount),
      retainedSourceEventCount: indexFrom(values.retainedSourceEventCount),
      retainedSourceTokenCount: indexFrom(values.retainedSourceTokenCount),
      retainedPreparedSegmentCount: indexFrom(
        values.retainedPreparedSegmentCount,
      ),
      retainedNarrationCodePoints: indexFrom(
        values.retainedNarrationCodePoints,
      ),
      retainedNarrationUtf8Bytes: indexFrom(values.retainedNarrationUtf8Bytes),
    }),
  );
}

function isAbortSignal(value: unknown): value is AbortSignal {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as AbortSignal).aborted === "boolean" &&
    typeof (value as AbortSignal).addEventListener === "function" &&
    typeof (value as AbortSignal).removeEventListener === "function"
  );
}

export function narrationPreparationFailure(
  status: NarrationPreparationFailureDetail,
): NarrationPreparationFailure {
  return Object.freeze({
    status,
    error: createOperationalErrorV1(FAILURE_CODES[status]),
  });
}

export function validateNarrationPreparationRequest(
  input: unknown,
): ValidatedNarrationPreparationRequest | NarrationPreparationFailure {
  try {
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
      return narrationPreparationFailure("invalid-request");
    }
    const request = input as Record<string, unknown>;
    if (
      Object.keys(request).some((key) => !REQUEST_KEYS.has(key)) ||
      !Object.hasOwn(request, "startLocator") ||
      (request.profile !== "narration-v1" &&
        request.profile !== "narration-bilingual-v2" &&
        request.profile !== "narration-chatterbox-v1" &&
        request.profile !== "narration-piper-v1" &&
        request.profile !== "narration-piper-v2") ||
      (request.profile === "narration-bilingual-v2" ||
      request.profile === "narration-chatterbox-v1"
        ? request.defaultLanguage !== "es" && request.defaultLanguage !== "en"
        : request.profile === "narration-piper-v2"
          ? request.defaultLanguage !== "und" &&
            request.defaultLanguage !== "es" &&
            request.defaultLanguage !== "en"
          : request.defaultLanguage !== "und" &&
            request.defaultLanguage !== "es") ||
      !Number.isSafeInteger(request.maximumSegments) ||
      (request.maximumSegments as number) <= 0 ||
      (request.maximumSegments as number) >
        NARRATION_V1_BATCH_POLICY.segmentsHardMaximum ||
      (request.signal !== undefined && !isAbortSignal(request.signal))
    ) {
      return narrationPreparationFailure("invalid-request");
    }
    const validated: ValidatedNarrationPreparationRequest = Object.freeze({
      startLocator: request.startLocator,
      profile: request.profile,
      defaultLanguage: request.defaultLanguage as "und" | "es" | "en",
      maximumSegments: request.maximumSegments as number,
      ...(request.signal === undefined
        ? {}
        : { signal: request.signal as AbortSignal }),
    });
    return validated;
  } catch {
    return narrationPreparationFailure("invalid-request");
  }
}

function mapSourceWindowFailure(
  failure: NarrationSourceWindowFailure,
): NarrationPreparationFailure {
  switch (failure.status) {
    case "cancelled":
    case "internal-failure":
    case "invalid-start":
    case "operation-active":
    case "resource-limit-exceeded":
      return narrationPreparationFailure(failure.status);
    default:
      return narrationPreparationFailure("internal-failure");
  }
}

function mapThrownFailure(error: unknown): NarrationPreparationFailure {
  if (error instanceof EpubArchiveError) {
    switch (error.code) {
      case "cancelled":
        return narrationPreparationFailure("cancelled");
      case "locator-unresolved":
        return narrationPreparationFailure("invalid-start");
      case "resource-limit-exceeded":
        return narrationPreparationFailure("resource-limit-exceeded");
      default:
        return narrationPreparationFailure("internal-failure");
    }
  }
  return narrationPreparationFailure("internal-failure");
}

function tokenLeafFromWindow(
  event: NarrationSourceWindowLeafEvent,
  startOffsetCodePoints: number = event.sourceStartOffsetCodePoints,
): NarrationSourceTokenLeafEvent {
  const sourceEndOffsetCodePoints = event.sourceEndOffsetCodePoints;
  const relativeStart =
    startOffsetCodePoints - event.sourceStartOffsetCodePoints;
  if (
    !Number.isSafeInteger(startOffsetCodePoints) ||
    startOffsetCodePoints < event.sourceStartOffsetCodePoints ||
    startOffsetCodePoints >= sourceEndOffsetCodePoints ||
    !Number.isSafeInteger(relativeStart) ||
    relativeStart < 0 ||
    relativeStart >= event.sourceTokens.length
  ) {
    return fail();
  }
  const sourceTokens = Object.freeze(
    event.sourceTokens.slice(relativeStart) as NarrationSourceToken[],
  );
  const sourceCodePoints = sourceEndOffsetCodePoints - startOffsetCodePoints;
  if (sourceTokens.length !== sourceCodePoints) {
    return fail();
  }
  const common = {
    kind: "leaf" as const,
    locatedBlock: event.locatedBlock,
    sourceStartOffsetCodePoints: indexFrom(startOffsetCodePoints),
    sourceEndOffsetCodePoints: indexFrom(sourceEndOffsetCodePoints),
    sourceCodePoints: indexFrom(sourceCodePoints),
    sourceTokens,
    structuralContext: event.structuralContext,
    textContext: event.textContext,
  };
  return event.blockKind === "heading"
    ? Object.freeze({
        ...common,
        blockKind: "heading",
        headingLevel: event.headingLevel,
      })
    : Object.freeze({
        ...common,
        blockKind: "paragraph",
      });
}

function sameLocatorPosition(
  left: ReadingLocatorV1,
  right: ReadingLocatorV1,
): boolean {
  return (
    left.spineItemId === right.spineItemId &&
    left.spineItemIndex === right.spineItemIndex &&
    left.anchor.kind === right.anchor.kind &&
    left.anchor.formatVersion === right.anchor.formatVersion &&
    left.anchor.value === right.anchor.value &&
    left.anchor.anchorIndex === right.anchor.anchorIndex &&
    left.textOffsetCodePoints === right.textOffsetCodePoints
  );
}

function sameLocatorBlock(
  left: ReadingLocatorV1,
  right: ReadingLocatorV1,
): boolean {
  return (
    left.spineItemId === right.spineItemId &&
    left.spineItemIndex === right.spineItemIndex &&
    left.anchor.kind === right.anchor.kind &&
    left.anchor.formatVersion === right.anchor.formatVersion &&
    left.anchor.value === right.anchor.value &&
    left.anchor.anchorIndex === right.anchor.anchorIndex
  );
}

function segmentIsAtOrAfterStart(
  segment: PreparedNarrationSegment,
  canonicalLocator: ReadingLocatorV1,
): boolean {
  if (!sameLocatorBlock(segment.sourceRange.start, canonicalLocator)) {
    return true;
  }
  return (
    segment.sourceRange.end.textOffsetCodePoints >
    canonicalLocator.textOffsetCodePoints
  );
}

function createStart(
  resolution: ReturnType<typeof resolvePublicationLocator>,
  segments: readonly PreparedNarrationSegment[],
): NarrationPreparationStart {
  const canonicalLocator = resolution.locator;
  const first = segments[0];
  let segmentRelation: NarrationPreparationStartRelation = "publication-end";
  if (first !== undefined) {
    if (!sameLocatorBlock(first.sourceRange.start, canonicalLocator)) {
      segmentRelation = "before-next-segment";
    } else if (
      first.sourceRange.start.textOffsetCodePoints ===
      canonicalLocator.textOffsetCodePoints
    ) {
      segmentRelation = "at-segment-start";
    } else if (
      first.sourceRange.start.textOffsetCodePoints <
        canonicalLocator.textOffsetCodePoints &&
      first.sourceRange.end.textOffsetCodePoints >
        canonicalLocator.textOffsetCodePoints
    ) {
      segmentRelation = "inside-segment";
    } else {
      segmentRelation = "before-next-segment";
    }
  }
  return Object.freeze({
    canonicalLocator,
    resolutionStatus: resolution.status,
    resolutionReason: resolution.reason,
    segmentRelation,
  });
}

function batchMeasurements(
  segments: readonly PreparedNarrationSegment[],
  operation: MutablePreparationMeasurements,
): NarrationPreparationBatchMeasurements {
  let narrationCodePoints = 0;
  let narrationUtf8Bytes = 0;
  let sentenceCount = 0;
  for (const segment of segments) {
    narrationCodePoints = addSafe(
      narrationCodePoints,
      segment.measurements.narrationCodePoints,
    );
    narrationUtf8Bytes = addSafe(
      narrationUtf8Bytes,
      segment.measurements.narrationUtf8Bytes,
    );
    sentenceCount = addSafe(sentenceCount, segment.measurements.sentenceCount);
  }
  if (
    segments.length > NARRATION_V1_BATCH_POLICY.segmentsHardMaximum ||
    narrationCodePoints >
      NARRATION_V1_BATCH_POLICY.narrationCodePointsHardMaximum ||
    narrationUtf8Bytes >
      NARRATION_V1_BATCH_POLICY.narrationUtf8BytesHardMaximum ||
    sentenceCount > NARRATION_V1_BATCH_POLICY.sentencesHardMaximum
  ) {
    return fail("resource-limit-exceeded");
  }
  return Object.freeze({
    sourceCodePointsInspected: indexFrom(operation.sourceCodePointsInspected),
    workUnitsCharged: indexFrom(operation.work.charged),
    traversalPolicyVersion: 2,
    narrationCodePoints: indexFrom(narrationCodePoints),
    narrationUtf8Bytes: indexFrom(narrationUtf8Bytes),
    segmentCount: indexFrom(segments.length),
    sentenceCount: indexFrom(sentenceCount),
    checkpointCount: indexFrom(operation.checkpointCount),
  });
}

function stableSegments(
  leaf: NarrationSourceTokenLeafEvent,
  prepared: PreparedNarrationBlock,
): readonly PreparedNarrationSegment[] {
  const partialSourceWindow =
    leaf.sourceEndOffsetCodePoints < leaf.locatedBlock.textLengthCodePoints;
  if (
    !partialSourceWindow ||
    !prepared.complete ||
    prepared.segments.length === 0
  ) {
    return prepared.segments;
  }
  return Object.freeze(prepared.segments.slice(0, -1));
}

function nextLeafStart(
  leaf: NarrationSourceTokenLeafEvent,
  prepared: PreparedNarrationBlock,
  stable: readonly PreparedNarrationSegment[],
): ReadingLocatorV1 {
  if (
    prepared.complete &&
    leaf.sourceEndOffsetCodePoints < leaf.locatedBlock.textLengthCodePoints
  ) {
    const lastStable = stable[stable.length - 1];
    if (lastStable !== undefined) {
      return lastStable.sourceRange.end;
    }
    if (prepared.disposition !== "spoken") {
      return createBlockLocatorAtOffset(
        leaf.locatedBlock,
        leaf.sourceEndOffsetCodePoints,
      );
    }
    const provisionalStart = prepared.segments[0]?.sourceRange.start;
    if (
      provisionalStart !== undefined &&
      provisionalStart.textOffsetCodePoints > leaf.sourceStartOffsetCodePoints
    ) {
      return provisionalStart;
    }
    return fail("resource-limit-exceeded");
  }
  return prepared.continuation;
}

function observeSourceWindow(
  operation: MutablePreparationMeasurements,
  sourceCodePointsInspected: number,
  checkpointCount: number,
): void {
  operation.sourceCodePointsInspected = addSafe(
    operation.sourceCodePointsInspected,
    sourceCodePointsInspected,
  );
  operation.checkpointCount = addSafe(
    operation.checkpointCount,
    checkpointCount,
  );
  if (operation.sourceCodePointsInspected > operation.sourceInspectionMaximum) {
    return fail("resource-limit-exceeded");
  }
}

function titleContextAt(
  leaf: NarrationSourceTokenLeafEvent,
  continuation: ReadingLocatorV1,
  classifier: NarrationLanguageClassifier,
  preceding: NarrationEnglishTitleContext | undefined,
  operation: MutablePreparationMeasurements,
): NonNullable<NarrationPreparationCheckpoint["englishTitleContext"]> {
  const end =
    continuation.textOffsetCodePoints - leaf.sourceStartOffsetCodePoints;
  if (
    end < 0 ||
    end > leaf.sourceTokens.length ||
    !sameLocatorBlock(continuation, leaf.locatedBlock.startLocator)
  )
    return fail();
  const inspected = Math.min(
    end,
    NARRATION_V1_SOURCE_WINDOW_POLICY.parserLookaheadCodePointsHardMaximum,
  );
  operation.work.charge(inspected);
  observeSourceWindow(operation, inspected, 0);
  return Object.freeze({
    continuation,
    summary: summarizeEnglishTitleContext(
      leaf.sourceTokens,
      end,
      classifier,
      preceding,
    ),
  });
}

/** Check a long paragraph as a whole before any partial ornament can speak. */
async function isLongSceneOrnament(
  leaf: NarrationSourceTokenLeafEvent,
  work: NarrationWorkController,
  operation: MutablePreparationMeasurements,
  ignoreFormattingMarks: boolean,
): Promise<boolean> {
  const block = leaf.locatedBlock.block;
  if (
    block.kind !== "paragraph" ||
    leaf.sourceStartOffsetCodePoints !== 0 ||
    leaf.sourceEndOffsetCodePoints === leaf.locatedBlock.textLengthCodePoints ||
    leaf.structuralContext.quoteDepth !== 0 ||
    leaf.structuralContext.listPath.length !== 0
  )
    return false;

  let marker = "";
  async function scan(inlines: readonly SemanticInline[]): Promise<boolean> {
    for (const inline of inlines) {
      await work.observe();
      if (inline.kind === "line-break") continue;
      if (inline.kind === "raster-image" || inline.kind === "code")
        return false;
      if ("children" in inline) {
        if (!(await scan(inline.children))) return false;
        continue;
      }
      for (const point of inline.text) {
        await work.observe();
        observeSourceWindow(operation, 1, 0);
        if (
          /\p{White_Space}/u.test(point) ||
          (ignoreFormattingMarks && /[\u00ad\u200b\u2060]/u.test(point))
        )
          continue;
        if ((point !== "*" && point !== "⁂") || marker.length === 3)
          return false;
        marker += point;
      }
    }
    return true;
  }

  return (await scan(block.children)) && (marker === "***" || marker === "⁂");
}

/**
 * Runs one bounded public preparation request over immutable publication state.
 * Callers own publication-level concurrency and linked-close cancellation.
 */
export async function prepareNarrationBatch(
  locatorIndex: PublicationLocatorIndex,
  sourcePositions: number,
  request: ValidatedNarrationPreparationRequest,
  scheduler: NarrationYieldScheduler,
  resourceObserver?: NarrationPreparationResourceObserver,
  checkpoint: NarrationPreparationCheckpoint = { source: {} },
  defaultStartBlock?: LocatedSemanticBlock | null,
): Promise<NarrationPreparationResult> {
  try {
    const signal = request.signal ?? new AbortController().signal;
    const resolution = resolvePublicationLocator(
      locatorIndex,
      request.startLocator,
      createEpubProcessingBudget({ signal }),
      defaultStartBlock,
    );
    const targetBlock = resolution.locatedBlock;
    const canonicalLocator = resolution.locator;
    const context = `${request.profile}:${request.defaultLanguage}`;
    const warm =
      checkpoint.context === context &&
      checkpoint.continuation !== undefined &&
      sameLocatorPosition(checkpoint.continuation, canonicalLocator);
    if (!warm) {
      delete checkpoint.source.leaf;
      delete checkpoint.source.structural;
    }
    let quotationContext = warm ? checkpoint.quotationContext : undefined;
    let returnedQuotationContext: NarrationPreparationCheckpoint["quotationContext"];
    delete checkpoint.quotationContext;
    let titleContext = warm ? checkpoint.englishTitleContext : undefined;
    let returnedTitleContext: NarrationPreparationCheckpoint["englishTitleContext"];
    let ampersandContext =
      warm && checkpoint.ampersandLanguage !== undefined
        ? {
            continuation: canonicalLocator,
            language: checkpoint.ampersandLanguage,
          }
        : undefined;
    let returnedAmpersandLanguage: "es" | "en" | undefined;
    delete checkpoint.ampersandLanguage;
    delete checkpoint.englishTitleContext;
    delete checkpoint.continuation;
    checkpoint.context = context;
    let cursor =
      !warm &&
      (targetBlock.block.kind === "heading" ||
        targetBlock.block.kind === "paragraph") &&
      canonicalLocator.textOffsetCodePoints > 0 &&
      canonicalLocator.textOffsetCodePoints < targetBlock.textLengthCodePoints
        ? createBlockLocatorAtOffset(targetBlock, 0)
        : canonicalLocator;
    const candidates: MutableCandidateBatch = {
      segments: [],
      narrationCodePoints: 0,
      narrationUtf8Bytes: 0,
      sentenceCount: 0,
    };
    const sourceInspectionMaximum = addSafe(
      4 * sourcePositions,
      NARRATION_V1_SOURCE_WINDOW_POLICY.sourceCodePointsInspectedHardMaximum,
    );
    const operation: MutablePreparationMeasurements = {
      checkpointCount: 0,
      sourceCodePointsInspected: 0,
      sourceInspectionMaximum,
      work: new NarrationOperationWorkBudget(
        1_048_576 *
          addSafe(sourceInspectionMaximum, locatorIndex.blocks.length),
      ),
    };
    // Preserve the former per-request allowance debit without rescanning
    // immutable metadata. The checked aggregate is charged at publication open.
    operation.work.charge(locatorIndex.blocks.length);
    let sourceComplete = false;
    const segmentPolicy = narrationSegmentPolicy(request.profile);
    const mutableNormalization =
      request.profile === "narration-bilingual-v2" ||
      request.profile === "narration-chatterbox-v1" ||
      request.profile === "narration-piper-v2";
    const languageWork = mutableNormalization
      ? new NarrationWorkController(signal, scheduler, operation.work)
      : undefined;
    const classifier =
      languageWork === undefined
        ? undefined
        : new NarrationLanguageClassifier(
            request.defaultLanguage,
            languageWork,
          );
    const retainTitleContext =
      request.defaultLanguage === "en" && classifier !== undefined;

    while (candidates.lookahead === undefined && !sourceComplete) {
      const window = await prepareNarrationSourceWindow(
        locatorIndex,
        Object.freeze({ startLocator: cursor, signal }),
        scheduler,
        checkpoint.source,
        operation.work,
        "leaves",
      );
      if (window.status !== "window" && window.status !== "complete") {
        return mapSourceWindowFailure(window);
      }
      observeSourceWindow(
        operation,
        window.measurements.sourceCodePointsInspected,
        window.measurements.checkpointCount,
      );
      let retainedSourceTokenCount = 0;
      for (const event of window.events) {
        if (event.kind === "leaf") {
          retainedSourceTokenCount = addSafe(
            retainedSourceTokenCount,
            event.sourceTokens.length,
          );
        }
      }
      observeResourceSnapshot(resourceObserver, {
        activeRequestCount: 1,
        retainedResultCount: 0,
        retainedSourceEventCount: window.events.length,
        retainedSourceTokenCount,
        retainedPreparedSegmentCount:
          candidates.segments.length +
          (candidates.lookahead === undefined ? 0 : 1),
        retainedNarrationCodePoints:
          retainedCandidateMeasurements(candidates).narrationCodePoints,
        retainedNarrationUtf8Bytes:
          retainedCandidateMeasurements(candidates).narrationUtf8Bytes,
      });

      let nextCursor: ReadingLocatorV1 | undefined;
      let requiresAnotherWindow = false;
      for (const event of window.events) {
        if (event.kind === "boundary") {
          continue;
        }
        let leaf = tokenLeafFromWindow(event);
        const sceneWork = new NarrationWorkController(
          signal,
          scheduler,
          operation.work,
        );
        if (
          await isLongSceneOrnament(
            leaf,
            sceneWork,
            operation,
            mutableNormalization,
          )
        ) {
          const lastIndex = candidates.segments.length - 1;
          const previous = candidates.segments[lastIndex];
          if (previous !== undefined) {
            candidates.segments[lastIndex] = Object.freeze({
              ...previous,
              boundaryReason: "scene-break",
            });
          }
          nextCursor = createBlockLocatorAtOffset(
            leaf.locatedBlock,
            leaf.locatedBlock.textLengthCodePoints,
          );
          requiresAnotherWindow = true;
        }
        operation.checkpointCount = addSafe(
          operation.checkpointCount,
          sceneWork.checkpointCount,
        );
        if (requiresAnotherWindow) break;
        while (true) {
          const leafStart = createBlockLocatorAtOffset(
            leaf.locatedBlock,
            leaf.sourceStartOffsetCodePoints,
          );
          const ampersandLanguage =
            ampersandContext !== undefined &&
            sameLocatorPosition(ampersandContext.continuation, leafStart)
              ? ampersandContext.language
              : undefined;
          const ampersandLanguageAt = (continuation: ReadingLocatorV1) => {
            const offset =
              continuation.textOffsetCodePoints -
              leaf.sourceStartOffsetCodePoints;
            if (
              classifier === undefined ||
              !sameLocatorBlock(continuation, leafStart)
            )
              return undefined;
            if (offset === 0) return ampersandLanguage;
            if (offset < 2 || offset > leaf.sourceTokens.length)
              return undefined;
            const next = leaf.sourceTokens[offset];
            if (
              next === undefined
                ? continuation.textOffsetCodePoints ===
                  leaf.locatedBlock.textLengthCodePoints
                : next.kind !== "text" || next.text !== "&"
            )
              return undefined;
            operation.work.charge(2);
            observeSourceWindow(operation, 2, 0);
            return precedingAmpersandLanguage(
              leaf.sourceTokens,
              offset,
              classifier,
            );
          };
          const precedingTitleContext =
            titleContext !== undefined &&
            sameLocatorPosition(
              titleContext.continuation,
              createBlockLocatorAtOffset(
                leaf.locatedBlock,
                leaf.sourceStartOffsetCodePoints,
              ),
            )
              ? titleContext.summary
              : undefined;
          const precedingQuotationContext =
            quotationContext !== undefined &&
            sameLocatorPosition(
              quotationContext.continuation,
              createBlockLocatorAtOffset(
                leaf.locatedBlock,
                leaf.sourceStartOffsetCodePoints,
              ),
            )
              ? quotationContext.summary
              : undefined;
          let quotationEnd = 0;
          let quotationSummary = precedingQuotationContext;
          const quotationContextAt = (
            continuation: ReadingLocatorV1,
          ): NonNullable<
            NarrationPreparationCheckpoint["quotationContext"]
          > => {
            const end =
              continuation.textOffsetCodePoints -
              leaf.sourceStartOffsetCodePoints;
            if (
              end < quotationEnd ||
              end > leaf.sourceTokens.length ||
              !sameLocatorBlock(continuation, leaf.locatedBlock.startLocator)
            )
              return fail();
            operation.work.charge(end - quotationEnd);
            observeSourceWindow(operation, end - quotationEnd, 0);
            quotationSummary = summarizeQuotationContext(
              leaf.sourceTokens,
              quotationEnd,
              end,
              mutableNormalization
                ? isBilingualApostropheContext
                : isApostropheContext,
              quotationSummary,
            );
            quotationEnd = end;
            return Object.freeze({ continuation, summary: quotationSummary });
          };
          const retained = retainedCandidateMeasurements(candidates);
          const remainingSegmentEntries =
            NARRATION_V1_SEGMENT_POLICY.retainedSegmentEntriesHardMaximum -
            retained.segmentCount;
          const remainingNarrationCodePoints =
            NARRATION_V1_SEGMENT_POLICY.retainedNarrationCodePointsHardMaximum -
            retained.narrationCodePoints;
          const remainingNarrationUtf8Bytes =
            NARRATION_V1_SEGMENT_POLICY.retainedNarrationUtf8BytesHardMaximum -
            retained.narrationUtf8Bytes;
          if (
            remainingSegmentEntries <= 0 ||
            remainingNarrationCodePoints <
              segmentPolicy.narrationCodePointsHardMaximum ||
            remainingNarrationUtf8Bytes <
              segmentPolicy.narrationUtf8BytesHardMaximum
          ) {
            return narrationPreparationFailure("resource-limit-exceeded");
          }
          if (classifier !== undefined)
            await classifier.prepare(leaf.sourceTokens);
          const prepared = await prepareNarrationSourceLeaf(
            leaf,
            request.defaultLanguage,
            Object.freeze({
              normalizationProfile: mutableNormalization
                ? "narration-bilingual-v2"
                : "narration-v1",
              maximumSegments: remainingSegmentEntries,
              retainedNarrationCodePointsMaximum: remainingNarrationCodePoints,
              retainedNarrationUtf8BytesMaximum: remainingNarrationUtf8Bytes,
              segmentPolicy,
              signal,
              scheduler,
              operationWorkBudget: operation.work,
              ...(classifier === undefined
                ? {}
                : { languageClassifier: classifier }),
              ...(precedingQuotationContext === undefined
                ? {}
                : { precedingQuotationContext }),
              ...(precedingTitleContext === undefined
                ? {}
                : { precedingEnglishTitleContext: precedingTitleContext }),
              ...(ampersandLanguage === undefined
                ? {}
                : { precedingAmpersandLanguage: ampersandLanguage }),
            }),
          );
          operation.checkpointCount = addSafe(
            operation.checkpointCount,
            prepared.measurements.checkpointCount,
          );
          assertRetainedCandidateBounds(candidates, prepared);
          observeResourceSnapshot(resourceObserver, {
            activeRequestCount: 1,
            retainedResultCount: 0,
            retainedSourceEventCount: window.events.length,
            retainedSourceTokenCount,
            retainedPreparedSegmentCount:
              retained.segmentCount + prepared.segments.length,
            retainedNarrationCodePoints: addSafe(
              retained.narrationCodePoints,
              prepared.measurements.narrationCodePoints,
            ),
            retainedNarrationUtf8Bytes: addSafe(
              retained.narrationUtf8Bytes,
              prepared.measurements.narrationUtf8Bytes,
            ),
          });
          if (prepared.disposition === "scene-break") {
            const lastIndex = candidates.segments.length - 1;
            const previous = candidates.segments[lastIndex];
            if (previous !== undefined) {
              candidates.segments[lastIndex] = Object.freeze({
                ...previous,
                boundaryReason: "scene-break",
              });
            }
          }
          const stable = stableSegments(leaf, prepared);
          for (const segment of stable) {
            if (!segmentIsAtOrAfterStart(segment, canonicalLocator)) {
              continue;
            }
            if (
              retainCandidate(candidates, segment, request.maximumSegments) ===
              "lookahead"
            ) {
              break;
            }
            returnedQuotationContext = quotationContextAt(
              segment.sourceRange.end,
            );
            returnedAmpersandLanguage = ampersandLanguageAt(
              segment.sourceRange.end,
            );
            if (retainTitleContext)
              returnedTitleContext = titleContextAt(
                leaf,
                segment.sourceRange.end,
                classifier,
                precedingTitleContext,
                operation,
              );
          }
          nextCursor = nextLeafStart(leaf, prepared, stable);
          if (candidates.lookahead !== undefined) {
            break;
          }
          quotationContext = quotationContextAt(nextCursor);
          const nextAmpersandLanguage = ampersandLanguageAt(nextCursor);
          ampersandContext =
            nextAmpersandLanguage === undefined
              ? undefined
              : { continuation: nextCursor, language: nextAmpersandLanguage };
          titleContext = retainTitleContext
            ? titleContextAt(
                leaf,
                nextCursor,
                classifier,
                precedingTitleContext,
                operation,
              )
            : undefined;
          if (!prepared.complete) {
            leaf = tokenLeafFromWindow(
              event,
              prepared.continuation.textOffsetCodePoints,
            );
            continue;
          }
          if (
            leaf.sourceEndOffsetCodePoints <
            leaf.locatedBlock.textLengthCodePoints
          ) {
            requiresAnotherWindow = true;
          }
          break;
        }
        if (candidates.lookahead !== undefined || requiresAnotherWindow) {
          break;
        }
      }

      if (candidates.lookahead !== undefined) {
        break;
      }
      if (window.status === "complete" && !requiresAnotherWindow) {
        sourceComplete = true;
        break;
      }
      const continuation =
        nextCursor ??
        (window.status === "window" ? window.continuation : undefined);
      if (
        continuation === undefined ||
        sameLocatorPosition(continuation, cursor)
      ) {
        return narrationPreparationFailure("resource-limit-exceeded");
      }
      cursor = continuation;
    }

    if (languageWork !== undefined && languageWork.workUnitCount > 0) {
      languageWork.beforePublication();
      operation.checkpointCount = addSafe(
        operation.checkpointCount,
        languageWork.checkpointCount,
      );
    }
    const returned = Object.freeze([...candidates.segments]);
    const start = createStart(resolution, returned);
    const measurements = batchMeasurements(returned, operation);
    if (!sourceComplete || candidates.lookahead !== undefined) {
      const finalSegment = returned[returned.length - 1];
      if (finalSegment === undefined) {
        return narrationPreparationFailure("resource-limit-exceeded");
      }
      const result = Object.freeze({
        status: "batch",
        start,
        segments: returned,
        continuation: finalSegment.sourceRange.end,
        measurements,
      });
      checkpoint.continuation = finalSegment.sourceRange.end;
      if (returnedQuotationContext !== undefined)
        checkpoint.quotationContext = returnedQuotationContext;
      if (returnedTitleContext !== undefined)
        checkpoint.englishTitleContext = returnedTitleContext;
      if (returnedAmpersandLanguage !== undefined)
        checkpoint.ampersandLanguage = returnedAmpersandLanguage;
      const retained = retainedCandidateMeasurements(candidates);
      observeResourceSnapshot(resourceObserver, {
        activeRequestCount: 1,
        retainedResultCount: 1,
        retainedSourceEventCount: 0,
        retainedSourceTokenCount: 0,
        retainedPreparedSegmentCount: retained.segmentCount,
        retainedNarrationCodePoints: retained.narrationCodePoints,
        retainedNarrationUtf8Bytes: retained.narrationUtf8Bytes,
      });
      return result;
    }
    const result = Object.freeze({
      status: "complete",
      start,
      segments: returned,
      measurements,
    });
    const retained = retainedCandidateMeasurements(candidates);
    observeResourceSnapshot(resourceObserver, {
      activeRequestCount: 1,
      retainedResultCount: 1,
      retainedSourceEventCount: 0,
      retainedSourceTokenCount: 0,
      retainedPreparedSegmentCount: retained.segmentCount,
      retainedNarrationCodePoints: retained.narrationCodePoints,
      retainedNarrationUtf8Bytes: retained.narrationUtf8Bytes,
    });
    return result;
  } catch (error: unknown) {
    return mapThrownFailure(error);
  }
}
