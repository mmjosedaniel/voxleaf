import type {
  PublicationLocatedBlock,
  SemanticTextDirection,
} from "../document/document-model.js";

export type NarrationSourceInlineContainerKind =
  "code" | "emphasis" | "internal-link" | "strong";

export interface NarrationSourceTextContext {
  readonly language?: string;
  readonly direction?: SemanticTextDirection;
  readonly inlineContainers: readonly NarrationSourceInlineContainerKind[];
}

export interface NarrationSourceListContext {
  readonly ordered: boolean;
  readonly itemIndex: number;
}

export interface NarrationSourceStructuralContext {
  readonly quoteDepth: number;
  readonly listPath: readonly NarrationSourceListContext[];
}

export type NarrationSourceBoundaryKind =
  | "block-quote-end"
  | "block-quote-start"
  | "list-end"
  | "list-item-end"
  | "list-item-start"
  | "list-start";

export interface NarrationSourceBoundaryEvent {
  readonly kind: "boundary";
  readonly boundary: NarrationSourceBoundaryKind;
  readonly locatedBlock: PublicationLocatedBlock;
  readonly structuralContext: NarrationSourceStructuralContext;
  readonly ordered?: boolean;
  readonly itemIndex?: number;
}
