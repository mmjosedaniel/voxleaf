import { createIndex, createSpineItemId, decodeBookV1 } from "@voxleaf/shared";

import type {
  ContentDocumentId,
  SemanticBlock,
  SemanticDocument,
  SemanticInline,
  SensitivePublicationText,
} from "../src/document/document-model.js";
import type { XhtmlDocumentProjection } from "../src/document/xhtml-projector.js";
import { createPublicationLocatorIndex } from "../src/locator/locator-index.js";
import {
  scanNarrationBoundaries,
  type NarrationBoundaryScan,
} from "../src/narration/narration-boundary-scanner.js";
import { normalizeNarrationSourceTokens } from "../src/narration/narration-normalizer.js";
import type { NarrationSourceTokenLeafEvent } from "../src/narration/narration-source.js";
import { createEpubProcessingBudget } from "../src/security/processing-budget.js";
import type {
  NarrationCorpusSourceUnit,
  NarrationNormalizationCorpusCase,
} from "./narration-normalization-corpus.js";
import {
  mapNarrationSourceTokens,
  projectNarrationSource,
  type NarrationSourceTokenEvent,
} from "./narration-source-reference.js";

export function sensitive(value: string): SensitivePublicationText {
  return value as SensitivePublicationText;
}

export function text(value: string, language?: string) {
  return Object.freeze({
    kind: "text" as const,
    text: sensitive(value),
    ...(language === undefined ? {} : { language }),
  });
}

export function code(value: string, language?: string) {
  return Object.freeze({
    kind: "code" as const,
    children: Object.freeze([text(value)]),
    ...(language === undefined ? {} : { language }),
  });
}

export function paragraph(
  children: readonly SemanticInline[],
  language?: string,
) {
  return Object.freeze({
    kind: "paragraph" as const,
    children: Object.freeze([...children]),
    ...(language === undefined ? {} : { language }),
  });
}

export function heading(children: readonly SemanticInline[]): SemanticBlock {
  return Object.freeze({
    kind: "heading" as const,
    level: 2 as const,
    children: Object.freeze([...children]),
  });
}

function semanticInline(unit: NarrationCorpusSourceUnit): SemanticInline {
  switch (unit.kind) {
    case "code":
      return code(String(unit.text), unit.semanticLanguage);
    case "line-break":
      return unit.semanticLanguage === undefined
        ? Object.freeze({ kind: "line-break" as const })
        : Object.freeze({
            kind: "emphasis" as const,
            language: unit.semanticLanguage,
            children: Object.freeze([
              Object.freeze({ kind: "line-break" as const }),
            ]),
          });
    case "text":
      return text(String(unit.text), unit.semanticLanguage);
  }
}

function addressableBlocks(
  blocks: readonly SemanticBlock[],
): readonly SemanticBlock[] {
  const result: SemanticBlock[] = [];
  const pending = [...blocks].reverse();
  while (pending.length > 0) {
    const block = pending.pop();
    if (block === undefined) {
      throw new Error("expected synthetic semantic block");
    }
    result.push(block);
    if (block.kind === "block-quote") {
      pending.push(...[...block.children].reverse());
    } else if (block.kind === "list") {
      for (
        let itemIndex = block.items.length - 1;
        itemIndex >= 0;
        itemIndex -= 1
      ) {
        const item = block.items[itemIndex];
        if (item !== undefined) {
          pending.push(...[...item.children].reverse());
        }
      }
    }
  }
  return Object.freeze(result);
}

function projection(
  documentId: ContentDocumentId,
  blocks: readonly SemanticBlock[],
): XhtmlDocumentProjection {
  const document = Object.freeze({
    id: documentId,
    location: Object.freeze({
      kind: "spine",
      spineItemId: createSpineItemId("spine:0"),
      spineItemIndex: createIndex(0),
    }),
    blocks: Object.freeze([...blocks]),
  } as const satisfies SemanticDocument);
  return Object.freeze({
    document,
    addressableBlocks: Object.freeze(
      addressableBlocks(blocks).map((block) => Object.freeze({ block })),
    ),
  });
}

export function tokenLeaves(
  events: readonly NarrationSourceTokenEvent[],
): readonly NarrationSourceTokenLeafEvent[] {
  return events.filter(
    (event): event is NarrationSourceTokenLeafEvent => event.kind === "leaf",
  );
}

export function createNarrationFixture(
  documentId: ContentDocumentId,
  title: string,
) {
  function createIndexFor(blocks: readonly SemanticBlock[]) {
    return createPublicationLocatorIndex(
      decodeBookV1({
        schemaVersion: 1,
        identity: {
          scheme: "sha256",
          schemeVersion: 1,
          value: "0".repeat(64),
        },
        metadata: { title, authors: [] },
        resources: [
          {
            path: "chapter.xhtml",
            mediaType: "application/xhtml+xml",
            role: "content-document",
          },
        ],
        spine: [
          {
            id: "spine:0",
            index: 0,
            resourcePath: "chapter.xhtml",
          },
        ],
        navigation: [],
      }),
      [projection(documentId, blocks)],
      createEpubProcessingBudget(),
    );
  }

  function narrationFixture(blocks: readonly SemanticBlock[]) {
    const index = createIndexFor(blocks);
    const leaves = tokenLeaves(
      mapNarrationSourceTokens(projectNarrationSource(index.blocks)),
    );
    return Object.freeze({ index, leaves });
  }

  function tokenLeavesFor(blocks: readonly SemanticBlock[]) {
    return narrationFixture(blocks).leaves;
  }

  function leafFor(block: SemanticBlock): NarrationSourceTokenLeafEvent {
    const leaf = tokenLeavesFor([block])[0];
    if (leaf === undefined) {
      throw new Error("expected synthetic narration source leaf");
    }
    return leaf;
  }

  function corpusFixture(corpusCase: NarrationNormalizationCorpusCase) {
    const children = corpusCase.source.map(semanticInline);
    const block =
      corpusCase.blockKind === "heading"
        ? heading(children)
        : paragraph(children);
    return Object.freeze({ block, leaf: leafFor(block) });
  }

  return {
    createIndexFor,
    narrationFixture,
    tokenLeavesFor,
    leafFor,
    corpusFixture,
  };
}

export function scanLeaf(
  leaf: NarrationSourceTokenLeafEvent,
  defaultLanguage: "es" | "und",
): NarrationBoundaryScan {
  return scanNarrationBoundaries(
    leaf,
    normalizeNarrationSourceTokens(leaf.sourceTokens, defaultLanguage),
  );
}

export function codePointLength(value: string): number {
  return Array.from(value).length;
}
