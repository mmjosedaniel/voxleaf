import { expectTypeOf } from "vitest";
import type { NarrationScannedBoundaryKind } from "../src/narration/narration-boundary-scanner.js";
import type { NarrationNormalizedUnit } from "../src/narration/narration-normalizer.js";
import type { NarrationBoundaryReason } from "../src/narration/narration-prepared-segment.js";
import type { NarrationPackingBoundaryReason } from "../src/narration/narration-segment-packer.js";
import type { NarrationSourceToken } from "../src/narration/narration-source.js";

import { createIndex, createSpineItemId } from "@voxleaf/shared";
import type { BookV1 } from "@voxleaf/shared";
import type {
  ContentDocumentId,
  NarrationPreparationRequest,
  NarrationPreparationResult,
  OpenedPublication,
  PublicationLocatorResolution,
  PublicationNavigationNode,
  PublicationTargetResolution,
  RasterImageResource,
  RasterImageResourceId,
  SemanticBlock,
  SemanticDocument,
  SemanticInline,
  SensitivePublicationText,
  SourceFragment,
} from "@voxleaf/epub";

const documentId = "document:synthetic" as ContentDocumentId;
const imageResourceId = "image:synthetic" as RasterImageResourceId;
const sensitiveText = "Synthetic publication text" as SensitivePublicationText;
const sourceFragment = "synthetic-fragment" as SourceFragment;
const spineItemId = createSpineItemId("spine:synthetic");
const spineItemIndex = createIndex(0);

const inline = {
  kind: "internal-link",
  target: { documentId, fragment: sourceFragment },
  children: [
    { kind: "text", text: sensitiveText },
    { kind: "line-break" },
    {
      kind: "raster-image",
      resourceId: imageResourceId,
      alternativeText: sensitiveText,
    },
  ],
} as const satisfies SemanticInline;
const block = {
  kind: "block-quote",
  children: [
    {
      kind: "heading",
      level: 2,
      children: [
        { kind: "emphasis", children: [{ kind: "text", text: sensitiveText }] },
      ],
    },
    {
      kind: "list",
      ordered: true,
      items: [{ children: [{ kind: "paragraph", children: [inline] }] }],
    },
  ],
} as const satisfies SemanticBlock;

expectTypeOf(inline).toMatchTypeOf<SemanticInline>();
expectTypeOf(block).toMatchTypeOf<SemanticBlock>();

const documents = [
  {
    id: documentId,
    location: { kind: "spine", spineItemId, spineItemIndex },
    language: "en",
    direction: "ltr",
    blocks: [],
  },
  { id: documentId, location: { kind: "non-spine" }, blocks: [] },
] as const satisfies readonly SemanticDocument[];
expectTypeOf(documents).toMatchTypeOf<readonly SemanticDocument[]>();

const linkedNode = {
  kind: "link",
  label: sensitiveText,
  target: { documentId, fragment: sourceFragment },
  children: [],
} as const satisfies PublicationNavigationNode;
const navigation = [
  { kind: "group", label: sensitiveText, children: [linkedNode] },
] as const satisfies readonly PublicationNavigationNode[];
expectTypeOf(navigation).toMatchTypeOf<readonly PublicationNavigationNode[]>();

const resource = {
  id: imageResourceId,
  kind: "raster-image",
  mediaType: "image/png",
} as const satisfies RasterImageResource;
expectTypeOf(resource).toMatchTypeOf<RasterImageResource>();

const inspect = (publication: OpenedPublication): void => {
  expectTypeOf(publication.book).toEqualTypeOf<BookV1>();
  expectTypeOf(publication.readResource(imageResourceId)).toEqualTypeOf<
    Promise<Uint8Array>
  >();
  expectTypeOf(
    publication.resolveLocator({}),
  ).toEqualTypeOf<PublicationLocatorResolution>();
  expectTypeOf(
    publication.resolveTarget({}),
  ).toEqualTypeOf<PublicationTargetResolution>();
  expectTypeOf(publication.close()).toEqualTypeOf<Promise<void>>();

  // @ts-expect-error Public semantic collections are readonly.
  publication.documents.push(documents[0]);
  // @ts-expect-error Lifecycle state is observable but not caller-mutable.
  publication.closed = true;
};

expectTypeOf(inspect).toBeFunction();
expectTypeOf<OpenedPublication["book"]>().toEqualTypeOf<BookV1>();

declare function acceptDocumentId(value: ContentDocumentId): void;
declare function acceptResourceId(value: RasterImageResourceId): void;

// @ts-expect-error Resource IDs cannot identify content documents.
acceptDocumentId(imageResourceId);
// @ts-expect-error Content document IDs cannot identify raster resources.
acceptResourceId(documentId);
// @ts-expect-error Sensitive text is not a structural source fragment.
const invalidFragment: SourceFragment = sensitiveText;

expectTypeOf(invalidFragment).toEqualTypeOf<SourceFragment>();

expectTypeOf<OpenedPublication["prepareNarration"]>().toBeFunction();
expectTypeOf<
  Parameters<OpenedPublication["prepareNarration"]>[0]
>().toEqualTypeOf<NarrationPreparationRequest>();
expectTypeOf<
  Awaited<ReturnType<OpenedPublication["prepareNarration"]>>
>().toEqualTypeOf<NarrationPreparationResult>();

expectTypeOf<NarrationScannedBoundaryKind>().toEqualTypeOf<
  "clause" | "dialogue-turn" | "sentence"
>();

expectTypeOf<NarrationNormalizedUnit["kind"]>().toEqualTypeOf<
  "omission" | "text"
>();

expectTypeOf<NarrationBoundaryReason>().toEqualTypeOf<
  | "clause"
  | "dialogue-turn"
  | "hard-limit"
  | "heading"
  | "paragraph"
  | "scene-break"
  | "sentence"
  | "token"
>();

expectTypeOf<NarrationPackingBoundaryReason>().toEqualTypeOf<
  | "clause"
  | "dialogue-turn"
  | "hard-limit"
  | "heading"
  | "paragraph"
  | "sentence"
  | "token"
>();

expectTypeOf<SemanticBlock["kind"]>().toEqualTypeOf<
  "block-quote" | "heading" | "list" | "paragraph"
>();
expectTypeOf<SemanticInline["kind"]>().toEqualTypeOf<
  | "code"
  | "direction-span"
  | "emphasis"
  | "internal-link"
  | "line-break"
  | "raster-image"
  | "strong"
  | "text"
>();

expectTypeOf<NarrationSourceToken["kind"]>().toEqualTypeOf<
  "line-break" | "raster-placeholder" | "text"
>();
