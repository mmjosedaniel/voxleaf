import { createIndex, decodeNarrationSegmentV1 } from "@voxleaf/shared";
import { describe, expect, it } from "vitest";

import {
  createNarrationFixture,
  text,
  paragraph as paragraphBlock,
  heading as headingBlock,
} from "../../test-support/narration-fixture.js";
import { EpubArchiveError } from "../archive/archive-error.js";
import type {
  ContentDocumentId,
  SemanticBlock,
} from "../document/document-model.js";
import type { PublicationLocatorIndex } from "../locator/locator-index.js";
import { createEpubProcessingBudget } from "../security/processing-budget.js";
import { resolvePublicationLocator } from "../locator/locator-resolver.js";
import { NARRATION_PIPER_V2_SEGMENT_POLICY } from "./narration-piper-policy.js";
import {
  prepareNarrationSourceLeaf,
  type PreparedNarrationBlock,
  type PreparedNarrationSegment,
} from "./narration-prepared-segment.js";
import type { NarrationSourceTokenLeafEvent } from "./narration-source.js";

const DOCUMENT_ID = "document:prepared-segment" as ContentDocumentId;
const { narrationFixture } = createNarrationFixture(
  DOCUMENT_ID,
  "Synthetic prepared narration",
);

describe("canonical prepared narration segments", () => {
  it.each([319, 320, 321])(
    "SAC-08 keeps finalization exact before a %s-code-point silent suffix",
    async (silentCount) => {
      const fixture = narrationFixture([
        paragraph(`A${"\u00a0".repeat(silentCount)}`),
      ]);
      const leaf = requiredLeaf(fixture.leaves[0]);
      const prepared = await prepareNarrationSourceLeaf(leaf, "und", {
        segmentPolicy: NARRATION_PIPER_V2_SEGMENT_POLICY,
      });
      const segment = requiredSegment(prepared.segments[0]);
      expect(segment.text).toBe("A");
      expect(prepared.continuation).toEqual(segment.sourceRange.end);
      expect(prepared.continuation.textOffsetCodePoints).toBe(
        Math.min(silentCount + 1, 320),
      );
      expect(prepared.complete).toBe(silentCount < 320);
      assertExactEndpoint(fixture.index, leaf, prepared.continuation);
      if (!prepared.complete) {
        const consumed = prepared.continuation.textOffsetCodePoints;
        const suffix = await prepareNarrationSourceLeaf(
          {
            ...leaf,
            sourceStartOffsetCodePoints: consumed,
            sourceCodePoints: createIndex(silentCount + 1 - consumed),
            sourceTokens: Object.freeze(leaf.sourceTokens.slice(consumed)),
          },
          "und",
          { segmentPolicy: NARRATION_PIPER_V2_SEGMENT_POLICY },
        );
        expect(suffix).toMatchObject({
          complete: true,
          disposition: "unspoken",
          segments: [],
        });
        expect(suffix.continuation.textOffsetCodePoints).toBe(silentCount + 1);
      }
    },
  );

  it("SAC-08 consumes an entirely silent block without empty speech", async () => {
    const fixture = narrationFixture([paragraph("\u00a0".repeat(321))]);
    const leaf = requiredLeaf(fixture.leaves[0]);
    const prepared = await prepareNarrationSourceLeaf(leaf, "und", {
      segmentPolicy: NARRATION_PIPER_V2_SEGMENT_POLICY,
    });
    expect(prepared).toMatchObject({
      complete: true,
      disposition: "unspoken",
      segments: [],
      measurements: { sourceCodePointsConsumed: 321 },
    });
    expect(prepared.continuation.textOffsetCodePoints).toBe(321);
    assertExactEndpoint(fixture.index, leaf, prepared.continuation);
  });

  it("NLC-05 keeps corrected Celsius source spans exact", async () => {
    const fixture = narrationFixture([paragraph("1,20 °C")]);
    const leaf = requiredLeaf(fixture.leaves[0]);
    const prepared = await prepareNarrationSourceLeaf(leaf, "es", {
      normalizationProfile: "narration-bilingual-v2",
    });
    const segment = requiredSegment(prepared.segments[0]);
    expect(segment.text).toBe("1,20 °C");
    expect(segment.sourceRange.start.textOffsetCodePoints).toBe(0);
    expect(segment.sourceRange.end.textOffsetCodePoints).toBe(7);
    assertExactEndpoint(fixture.index, leaf, segment.sourceRange.start);
    assertExactEndpoint(fixture.index, leaf, segment.sourceRange.end);
  });

  it("emits deeply frozen sensitive text, exact half-open ranges, metadata, and continuation", async () => {
    const fixture = narrationFixture([
      heading("Apertura"),
      paragraph("Hola, mundo."),
    ]);
    const leaf = requiredLeaf(fixture.leaves[1]);
    const prepared = await prepareNarrationSourceLeaf(leaf, "es");
    const segment = requiredSegment(prepared.segments[0]);

    expect(prepared.complete).toBe(true);
    expect(prepared.disposition).toBe("spoken");
    expect(segment).toEqual({
      text: "Hola, mundo.",
      sourceRange: {
        schemaVersion: 1,
        start: leaf.locatedBlock.startLocator,
        end: {
          ...leaf.locatedBlock.startLocator,
          textOffsetCodePoints: 12,
        },
      },
      boundaryReason: "paragraph",
      measurements: {
        sourceCodePoints: 12,
        narrationCodePoints: 12,
        narrationUtf8Bytes: 12,
        sentenceCount: 1,
      },
    });
    expect(prepared.continuation).toEqual(segment.sourceRange.end);
    assertExactEndpoint(fixture.index, leaf, segment.sourceRange.start);
    assertExactEndpoint(fixture.index, leaf, segment.sourceRange.end);
    assertDeepFrozen(prepared);
  });

  it("keeps canonical ranges monotonic, non-overlapping, block-local, and repeat-stable", async () => {
    const source = Array.from(
      { length: 10 },
      (_, index) => `${String.fromCharCode(97 + index).repeat(99)}.`,
    ).join(" ");
    const fixture = narrationFixture([paragraph(source)]);
    const leaf = requiredLeaf(fixture.leaves[0]);

    const first = await prepareNarrationSourceLeaf(leaf, "und");
    const repeated = await prepareNarrationSourceLeaf(leaf, "und");

    expect(first).toEqual(repeated);
    expect(first.segments.length).toBeGreaterThan(1);
    let previousEnd = 0;
    for (const segment of first.segments) {
      const { start, end } = segment.sourceRange;
      expect(start.textOffsetCodePoints).toBeGreaterThanOrEqual(previousEnd);
      expect(end.textOffsetCodePoints).toBeGreaterThan(
        start.textOffsetCodePoints,
      );
      expect(start.bookIdentity).toEqual(
        leaf.locatedBlock.startLocator.bookIdentity,
      );
      expect(start.spineItemId).toBe(
        leaf.locatedBlock.startLocator.spineItemId,
      );
      expect(start.anchor).toEqual(leaf.locatedBlock.startLocator.anchor);
      expect(end.bookIdentity).toEqual(start.bookIdentity);
      expect(end.spineItemId).toBe(start.spineItemId);
      expect(end.anchor).toEqual(start.anchor);
      assertExactEndpoint(fixture.index, leaf, start);
      assertExactEndpoint(fixture.index, leaf, end);
      previousEnd = end.textOffsetCodePoints;
    }
    expect(first.continuation.textOffsetCodePoints).toBe(previousEnd);
  });

  it("returns canonical continuation and completion state for partial and unspoken blocks", async () => {
    const partialFixture = narrationFixture([
      paragraph(Array.from({ length: 60 }, () => "a.").join(" ")),
    ]);
    const partialLeaf = requiredLeaf(partialFixture.leaves[0]);
    const partial = await prepareNarrationSourceLeaf(partialLeaf, "und");
    const finalPartialSegment = requiredSegment(
      partial.segments[partial.segments.length - 1],
    );

    expect(partial.complete).toBe(false);
    expect(partial.segments).toHaveLength(17);
    expect(partial.continuation).toEqual(finalPartialSegment.sourceRange.end);
    expect(partial.continuation.textOffsetCodePoints).toBeLessThan(
      partialLeaf.locatedBlock.textLengthCodePoints,
    );
    assertExactEndpoint(
      partialFixture.index,
      partialLeaf,
      partial.continuation,
    );

    const sceneFixture = narrationFixture([paragraph("* * *")]);
    const sceneLeaf = requiredLeaf(sceneFixture.leaves[0]);
    const scene = await prepareNarrationSourceLeaf(sceneLeaf, "und");

    expect(scene.complete).toBe(true);
    expect(scene.disposition).toBe("scene-break");
    expect(scene.segments).toEqual([]);
    expect(scene.continuation.textOffsetCodePoints).toBe(
      sceneLeaf.locatedBlock.textLengthCodePoints,
    );
    assertExactEndpoint(sceneFixture.index, sceneLeaf, scene.continuation);
  });

  it("wraps prepared output in NarrationSegmentV1 using only test-owned work identities", async () => {
    const fixture = narrationFixture([paragraph("Una frase. Otra frase.")]);
    const leaf = requiredLeaf(fixture.leaves[0]);
    const prepared = await prepareNarrationSourceLeaf(leaf, "es");

    for (const [sequence, segment] of prepared.segments.entries()) {
      expect(Object.keys(segment).sort()).toEqual(
        ["boundaryReason", "measurements", "sourceRange", "text"].sort(),
      );
      for (const forbidden of [
        "segmentId",
        "sessionId",
        "generationId",
        "sequence",
      ]) {
        expect(segment).not.toHaveProperty(forbidden);
      }

      const wrapped = decodeNarrationSegmentV1({
        schemaVersion: 1,
        segmentId: `segment:prepared-test-${String(sequence)}`,
        bookIdentity: segment.sourceRange.start.bookIdentity,
        sessionId: "session:prepared-test",
        generationId: "generation:prepared-test",
        sequence,
        sourceRange: segment.sourceRange,
        text: segment.text,
      });

      expect(wrapped.sourceRange).toEqual(segment.sourceRange);
      expect(wrapped.text).toBe(segment.text);
      expect(wrapped.sequence).toBe(sequence);
    }
  });

  it("fails content-free without publishing a partial result when source identity is inconsistent", async () => {
    const canary = "private-prepared-segment-canary";
    const fixture = narrationFixture([
      paragraph(canary),
      paragraph("different length"),
    ]);
    const source = requiredLeaf(fixture.leaves[0]);
    const other = requiredLeaf(fixture.leaves[1]);
    const malformed = Object.freeze({
      ...source,
      locatedBlock: other.locatedBlock,
    });

    await expectContentFreeFailure(
      () => prepareNarrationSourceLeaf(malformed, "und"),
      canary,
    );
  });
});

function paragraph(value: string): SemanticBlock {
  return paragraphBlock([text(value)]);
}

function heading(value: string): SemanticBlock {
  return headingBlock([text(value)]);
}

function requiredLeaf(
  leaf: NarrationSourceTokenLeafEvent | undefined,
): NarrationSourceTokenLeafEvent {
  if (leaf === undefined) {
    throw new Error("expected prepared narration source leaf");
  }
  return leaf;
}

function requiredSegment(
  segment: PreparedNarrationSegment | undefined,
): PreparedNarrationSegment {
  if (segment === undefined) {
    throw new Error("expected prepared narration segment");
  }
  return segment;
}

function assertExactEndpoint(
  index: PublicationLocatorIndex,
  leaf: NarrationSourceTokenLeafEvent,
  locator: PreparedNarrationSegment["sourceRange"]["start"],
): void {
  const resolution = resolvePublicationLocator(
    index,
    locator,
    createEpubProcessingBudget(),
  );
  expect(resolution.status).toBe("exact");
  expect(resolution.reason).toBe("exact");
  expect(resolution.locator).toEqual(locator);
  expect(resolution.locatedBlock).toBe(leaf.locatedBlock);
}

function assertDeepFrozen(prepared: PreparedNarrationBlock): void {
  expect(Object.isFrozen(prepared)).toBe(true);
  expect(Object.isFrozen(prepared.segments)).toBe(true);
  expect(Object.isFrozen(prepared.continuation)).toBe(true);
  expect(Object.isFrozen(prepared.measurements)).toBe(true);
  for (const segment of prepared.segments) {
    expect(Object.isFrozen(segment)).toBe(true);
    expect(Object.isFrozen(segment.sourceRange)).toBe(true);
    expect(Object.isFrozen(segment.sourceRange.start)).toBe(true);
    expect(Object.isFrozen(segment.sourceRange.end)).toBe(true);
    expect(Object.isFrozen(segment.measurements)).toBe(true);
  }
}

async function expectContentFreeFailure(
  action: () => Promise<unknown>,
  canary: string,
): Promise<void> {
  let captured: unknown;
  try {
    await action();
  } catch (error: unknown) {
    captured = error;
  }
  expect(captured).toBeInstanceOf(EpubArchiveError);
  expect(captured).toMatchObject({
    code: "internal-failure",
    message: "internal-failure",
  });
  expect(captured).not.toHaveProperty("cause");
  expect(JSON.stringify(captured)).not.toContain(canary);
}
