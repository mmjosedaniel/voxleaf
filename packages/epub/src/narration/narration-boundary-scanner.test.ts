import { describe, expect, it } from "vitest";

import {
  codePointLength,
  createNarrationFixture,
  text,
  code,
  paragraph,
  scanLeaf,
} from "../../test-support/narration-fixture.js";
import {
  NARRATION_NORMALIZATION_CORPUS,
  type NarrationNormalizationCorpusCase,
} from "../../test-support/narration-normalization-corpus.js";
import { EpubArchiveError } from "../archive/archive-error.js";
import type { ContentDocumentId } from "../document/document-model.js";
import {
  scanNarrationBoundaries,
  type NarrationBoundaryScan,
  type NarrationScannedBoundaryKind,
} from "./narration-boundary-scanner.js";
import {
  normalizeNarrationSourceTokens,
  type NarrationNormalizedStream,
} from "./narration-normalizer.js";
import { NARRATION_V1_SOURCE_WINDOW_POLICY } from "./narration-policy.js";

const DOCUMENT_ID = "document:boundaries" as ContentDocumentId;
const { tokenLeavesFor, leafFor, corpusFixture } = createNarrationFixture(
  DOCUMENT_ID,
  "Synthetic boundaries",
);

describe("narration boundary scanner", () => {
  it("finds Spanish sentence clusters and carries endings through closing quotations", () => {
    const source = "¿Listo? “Sí.” Después.";
    const scan = scanText(source);

    expect(boundaryShape(scan)).toEqual([
      ["sentence", codePointLength("¿Listo?")],
      ["sentence", codePointLength("¿Listo? “Sí.”")],
      ["sentence", codePointLength(source)],
    ]);
    expect(scan.measurements.sentenceCount).toBe(3);
  });

  it("collapses repeated terminal marks into one sentence boundary", () => {
    const scan = scanText("¿Qué?!");

    expect(boundaryShape(scan)).toEqual([
      ["sentence", codePointLength("¿Qué?!")],
    ]);
    expect(scan.measurements.sentenceCount).toBe(1);
  });

  it("records clause punctuation and a block-final sentence deterministically", () => {
    const source = "Uno, dos; tres: cuatro.";
    const first = scanText(source);
    const repeated = scanText(source);

    expect(boundaryShape(first)).toEqual([
      ["clause", codePointLength("Uno,")],
      ["clause", codePointLength("Uno, dos;")],
      ["clause", codePointLength("Uno, dos; tres:")],
      ["sentence", codePointLength(source)],
    ]);
    expect(repeated).toEqual(first);
  });

  it("marks a leading dialogue dash without splitting its sentence", () => {
    const source = "—Habla la primera voz.";
    const scan = scanText(source);

    expect(boundaryShape(scan)).toEqual([
      ["dialogue-turn", 0],
      ["sentence", codePointLength(source)],
    ]);
  });

  it("keeps ellipses atomic and closes unterminated text at the block boundary", () => {
    const source = "Quizá…";
    const scan = scanText(source);

    expect(boundaryShape(scan)).toEqual([
      ["sentence", codePointLength(source)],
    ]);
    expect(scan.protectedTokens).toEqual([
      expect.objectContaining({
        narrationCodePoints: 1,
        protections: ["ellipsis"],
      }),
    ]);
  });

  it("uses a deterministic fallback for malformed quotation input", () => {
    const source = "“Texto sin cierre. Continúa";
    const scan = scanText(source);

    expect(boundaryShape(scan)).toEqual([
      ["sentence", codePointLength("“Texto sin cierre.")],
      ["sentence", codePointLength(source)],
    ]);
    expect(
      scan.protectedTokens.some(({ protections }) =>
        protections.includes("malformed-punctuation"),
      ),
    ).toBe(true);
  });

  it("uses semantic line breaks and language changes as clause boundaries", () => {
    const lineBreakLeaf = leafFor(
      paragraph([
        text("Primera"),
        Object.freeze({ kind: "line-break" as const }),
        text("segunda"),
      ]),
    );
    const lineBreakScan = scanLeaf(lineBreakLeaf, "es");
    const languageLeaf = leafFor(
      paragraph([text("Texto", "es"), text(" "), text("foreign", "en")]),
    );
    const languageScan = scanLeaf(languageLeaf, "es");

    expect(boundaryShape(lineBreakScan)).toEqual([
      ["clause", codePointLength("Primera\n")],
      ["sentence", codePointLength("Primera\nsegunda")],
    ]);
    expect(boundaryShape(languageScan)).toContainEqual([
      "clause",
      codePointLength("Texto "),
    ]);
  });

  it("protects every accepted lexical form from interior splitting", () => {
    const expectedSentenceCounts = new Map<string, number>([
      ["punctuation-spanish-opening-marks", 2],
      ["punctuation-ellipsis-character", 1],
      ["abbreviation-spanish-honorific", 1],
      ["abbreviation-spanish-common", 1],
      ["abbreviation-spanish-multi-period", 1],
      ["abbreviation-initials", 1],
      ["number-spanish-decimal", 1],
      ["number-spanish-thousands", 1],
      ["date-spanish-slash", 1],
      ["time-spanish-twenty-four-hour", 1],
      ["currency-spanish-euro-symbol", 1],
    ]);

    for (const [id, expectedSentenceCount] of expectedSentenceCounts) {
      const corpusCase = requiredCorpusCase(id);
      const scan = scanCorpusCase(corpusCase);

      expect(scan.measurements.sentenceCount).toBe(expectedSentenceCount);
      assertNoInteriorProtectedBoundary(scan);
    }
  });

  it("keeps all accepted corpus scans source-mapped, immutable, and repeatable", () => {
    for (const corpusCase of NARRATION_NORMALIZATION_CORPUS) {
      const fixture = corpusFixture(corpusCase);
      const sourceBefore = JSON.stringify(fixture.block);
      const normalized = normalizeNarrationSourceTokens(
        fixture.leaf.sourceTokens,
        corpusCase.defaultLanguage,
      );
      const first = scanNarrationBoundaries(fixture.leaf, normalized);
      const repeated = scanNarrationBoundaries(fixture.leaf, normalized);

      expect(repeated).toEqual(first);
      expect(JSON.stringify(fixture.block)).toBe(sourceBefore);
      expect(first.measurements.unitCount).toBe(normalized.units.length);
      expect(first.measurements.unitVisitCount).toBe(
        normalized.units.length * 2,
      );
      expect(first.measurements.boundaryCount).toBe(first.boundaries.length);
      expect(first.measurements.protectedTokenCount).toBe(
        first.protectedTokens.length,
      );
      expect(first.measurements.sentenceCount).toBe(
        first.boundaries.filter(({ kind }) => kind === "sentence").length,
      );
      assertOrderedSourceMappedBoundaries(first);
      assertNoInteriorProtectedBoundary(first);
      assertDeepFrozen(first);
    }
  });

  it("preserves heading, quotation, list, and dialogue metadata", () => {
    const heading = Object.freeze({
      kind: "heading" as const,
      level: 2 as const,
      children: Object.freeze([text("Capítulo")]),
    });
    const nested = Object.freeze({
      kind: "block-quote" as const,
      children: Object.freeze([
        Object.freeze({
          kind: "list" as const,
          ordered: true,
          items: Object.freeze([
            Object.freeze({
              children: Object.freeze([
                paragraph([text("—Respuesta sintética.")]),
              ]),
            }),
          ]),
        }),
      ]),
    });
    const [headingLeaf, nestedLeaf] = tokenLeavesFor([heading, nested]);
    if (headingLeaf === undefined || nestedLeaf === undefined) {
      throw new Error("expected synthetic metadata leaves");
    }

    const headingScan = scanLeaf(headingLeaf, "es");
    const nestedScan = scanLeaf(nestedLeaf, "es");

    expect(headingScan.block).toEqual({
      blockKind: "heading",
      headingLevel: 2,
      blockSourceCodePoints: codePointLength("Capítulo"),
      sourceCodePoints: codePointLength("Capítulo"),
      sourceEndOffsetCodePoints: codePointLength("Capítulo"),
      sourceStartOffsetCodePoints: 0,
      structuralContext: { quoteDepth: 0, listPath: [] },
      textContext: { inlineContainers: [] },
    });
    expect(nestedScan.block).toEqual({
      blockKind: "paragraph",
      blockSourceCodePoints: codePointLength("—Respuesta sintética."),
      sourceCodePoints: codePointLength("—Respuesta sintética."),
      sourceEndOffsetCodePoints: codePointLength("—Respuesta sintética."),
      sourceStartOffsetCodePoints: 0,
      structuralContext: {
        quoteDepth: 1,
        listPath: [{ ordered: true, itemIndex: 0 }],
      },
      textContext: { inlineContainers: [] },
    });
    expect(nestedScan.boundaries[0]?.kind).toBe("dialogue-turn");
  });

  it("returns no lexical boundaries for an unspoken structural leaf", () => {
    const leaf = leafFor(
      paragraph([Object.freeze({ kind: "line-break" as const })]),
    );
    const scan = scanLeaf(leaf, "und");

    expect(scan.normalized.text).toBe("");
    expect(scan.boundaries).toEqual([]);
    expect(scan.measurements.sentenceCount).toBe(0);
  });

  it("accepts the protected-token maximum and rejects max plus one", () => {
    const maximum =
      NARRATION_V1_SOURCE_WINDOW_POLICY.protectedTokenCodePointsHardMaximum;
    const exact = leafFor(paragraph([code("x".repeat(maximum))]));
    const oversized = leafFor(paragraph([code("x".repeat(maximum + 1))]));
    const exactScan = scanLeaf(exact, "und");

    expect(exactScan.protectedTokens).toHaveLength(1);
    expect(exactScan.protectedTokens[0]?.narrationCodePoints).toBe(maximum);
    expectContentFreeFailure(
      () => scanLeaf(oversized, "und"),
      "resource-limit-exceeded",
      "private-boundary-canary",
    );
  });

  it("maps malformed streams to a content-free internal failure", () => {
    const canary = "private-boundary-canary";
    const leaf = leafFor(paragraph([text("Texto sintético.")]));
    const normalized = normalizeNarrationSourceTokens(leaf.sourceTokens, "es");
    const malformed = Object.freeze({
      ...normalized,
      text: canary,
    }) as unknown as NarrationNormalizedStream;

    expectContentFreeFailure(
      () => scanNarrationBoundaries(leaf, malformed),
      "internal-failure",
      canary,
    );
  });
});

function scanText(
  value: string,
  defaultLanguage: "es" | "und" = "es",
): NarrationBoundaryScan {
  return scanLeaf(leafFor(paragraph([text(value)])), defaultLanguage);
}

function scanCorpusCase(
  corpusCase: NarrationNormalizationCorpusCase,
): NarrationBoundaryScan {
  const fixture = corpusFixture(corpusCase);
  return scanLeaf(fixture.leaf, corpusCase.defaultLanguage);
}

function requiredCorpusCase(id: string): NarrationNormalizationCorpusCase {
  const corpusCase = NARRATION_NORMALIZATION_CORPUS.find(
    (entry) => entry.id === id,
  );
  if (corpusCase === undefined) {
    throw new Error("expected narration boundary corpus case");
  }
  return corpusCase;
}

function boundaryShape(
  scan: NarrationBoundaryScan,
): readonly (readonly [NarrationScannedBoundaryKind, number])[] {
  return scan.boundaries.map(({ kind, sourceOffsetCodePoints }) =>
    Object.freeze([kind, Number(sourceOffsetCodePoints)] as const),
  );
}

function assertOrderedSourceMappedBoundaries(
  scan: NarrationBoundaryScan,
): void {
  let previousUnitIndex = -1;
  let previousSourceOffset = -1;
  for (const boundary of scan.boundaries) {
    expect(boundary.unitIndexExclusive).toBeGreaterThanOrEqual(0);
    expect(boundary.unitIndexExclusive).toBeLessThanOrEqual(
      scan.normalized.units.length,
    );
    expect(boundary.sourceOffsetCodePoints).toBeGreaterThanOrEqual(0);
    expect(boundary.sourceOffsetCodePoints).toBeLessThanOrEqual(
      scan.block.sourceCodePoints,
    );
    expect(boundary.unitIndexExclusive).toBeGreaterThan(previousUnitIndex);
    expect(boundary.sourceOffsetCodePoints).toBeGreaterThanOrEqual(
      previousSourceOffset,
    );
    previousUnitIndex = boundary.unitIndexExclusive;
    previousSourceOffset = boundary.sourceOffsetCodePoints;
  }
}

function assertNoInteriorProtectedBoundary(scan: NarrationBoundaryScan): void {
  for (const protectedToken of scan.protectedTokens) {
    expect(protectedToken.narrationCodePoints).toBeGreaterThan(0);
    expect(protectedToken.narrationCodePoints).toBeLessThanOrEqual(
      NARRATION_V1_SOURCE_WINDOW_POLICY.protectedTokenCodePointsHardMaximum,
    );
    for (const boundary of scan.boundaries) {
      expect(
        boundary.unitIndexExclusive > protectedToken.startUnitIndex &&
          boundary.unitIndexExclusive < protectedToken.endUnitIndexExclusive,
      ).toBe(false);
    }
  }
}

function assertDeepFrozen(scan: NarrationBoundaryScan): void {
  expect(Object.isFrozen(scan)).toBe(true);
  expect(Object.isFrozen(scan.block)).toBe(true);
  expect(Object.isFrozen(scan.block.structuralContext)).toBe(true);
  expect(Object.isFrozen(scan.block.structuralContext.listPath)).toBe(true);
  expect(Object.isFrozen(scan.block.textContext)).toBe(true);
  expect(Object.isFrozen(scan.block.textContext.inlineContainers)).toBe(true);
  expect(Object.isFrozen(scan.boundaries)).toBe(true);
  expect(Object.isFrozen(scan.protectedTokens)).toBe(true);
  expect(Object.isFrozen(scan.measurements)).toBe(true);
  for (const boundary of scan.boundaries) {
    expect(Object.isFrozen(boundary)).toBe(true);
  }
  for (const protectedToken of scan.protectedTokens) {
    expect(Object.isFrozen(protectedToken)).toBe(true);
    expect(Object.isFrozen(protectedToken.sourceSpan)).toBe(true);
    expect(Object.isFrozen(protectedToken.protections)).toBe(true);
  }
}

function expectContentFreeFailure(
  action: () => unknown,
  code: "internal-failure" | "resource-limit-exceeded",
  canary: string,
): void {
  try {
    action();
  } catch (error: unknown) {
    expect(error).toBeInstanceOf(EpubArchiveError);
    expect((error as EpubArchiveError).code).toBe(code);
    expect((error as Error).message).toBe(code);
    expect(JSON.stringify(error)).not.toContain(canary);
    expect((error as Error).stack ?? "").not.toContain(canary);
    return;
  }
  throw new Error("expected fixed narration boundary failure");
}
