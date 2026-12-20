import {
  ProductNarrationCoordinator,
  type ProductNarrationAudibleProgressObservation,
  type ProductNarrationSnapshot,
} from "../tts/product-narration-coordinator";
import { TtsProcessClient } from "../tts/transport/process-client";
import type {
  ContentDocumentId,
  OpenedPublication,
  PublicationLocatedBlock,
  PublicationNavigationNode,
  SemanticBlock,
  SemanticDocument,
  SemanticDocumentTarget,
  SensitivePublicationText,
  SourceFragment,
} from "@voxleaf/epub";
import {
  createIndex,
  decodeLocatorRangeV1,
  decodeReadingLocatorV1,
  type ReadingLocatorV1,
} from "@voxleaf/shared";
import { VALID_SYNTHETIC_DOCUMENT_FIXTURE } from "@voxleaf/shared/testing";
import { StrictMode } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ActiveVisualLocatorTracker,
  type ActiveVisualLocatorEnvironment,
  type VisualLocatorRect,
} from "./active-visual-locator";
import type { ReaderReflowEnvironment } from "./reader-reflow-restoration";
import { DEFAULT_READER_PREFERENCES } from "./reader-preferences";
import { indexReadingProgress } from "./reading-progress";
import { ReaderPublicationContent } from "./ReaderPublication";
import {
  ReaderNavigationCoordinator,
  type NarrationPlacementRequest,
} from "./reader-navigation";
import { openEpubPublication } from "@voxleaf/epub";
import {
  buildMinimalEpubFixture,
  minimalPackageDocument,
} from "@voxleaf/epub/testing";
import {
  SegmentHighlightController,
  type ReaderNarrationSource,
  type SegmentHighlightEnvironment,
  type SegmentHighlightRect,
} from "./segment-highlight-controller";
import { SemanticDomRangeMapper } from "./semantic-dom-range-mapper";
import { INITIAL_OPERATIONAL_RECOVERY_SNAPSHOT_V1 } from "../tts/operational-recovery";
import { createWebStorageReaderPositionRepository } from "../persistence/reader-position-repository";
import { ReaderPositionSaveCoordinator } from "../persistence/reader-position-save-coordinator";

const OPENING_DOCUMENT_ID = "document:opening" as ContentDocumentId;
const CONTINUATION_DOCUMENT_ID = "document:continuation" as ContentDocumentId;
const SUPPLEMENT_DOCUMENT_ID = "document:supplement" as ContentDocumentId;
const CONTINUATION_FRAGMENT = "private-continuation-fragment" as SourceFragment;

it.each([16, 64])(
  "RAF-09 constructs navigation with linear metadata visits for %i admitted chapters",
  async (count) => {
    const indices = Array.from({ length: count - 1 }, (_, index) => index + 1);
    const bytes = await buildMinimalEpubFixture({
      packageDocument: minimalPackageDocument()
        .replace(
          "</manifest>",
          indices
            .map(
              (index) =>
                `<item id="c${index}" href="text/c${index}.xhtml" media-type="application/xhtml+xml"/>`,
            )
            .join("") + "</manifest>",
        )
        .replace(
          "</spine>",
          indices.map((index) => `<itemref idref="c${index}"/>`).join("") +
            "</spine>",
        ),
      additionalEntries: indices.map((index) => ({
        name: `EPUB/text/c${index}.xhtml`,
        content:
          '<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Chapter</title></head><body><p>Synthetic passage.</p></body></html>',
      })),
    });
    const result = await openEpubPublication(bytes);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("fixture-open-failed");
    const publication = result.publication;
    let visits = 0;
    const counted = <T,>(values: readonly T[]) =>
      new Proxy([...values], {
        get(target, key, receiver) {
          if (typeof key === "string" && /^\d+$/.test(key)) visits++;
          return Reflect.get(target, key, receiver);
        },
      });
    const locators = counted(publication.locators);
    const documents = counted(publication.documents);
    const observed = new Proxy({} as OpenedPublication, {
      get(_target, key) {
        if (key === "locators") return locators;
        if (key === "documents") return documents;
        const value: unknown = Reflect.get(publication, key, publication);
        return typeof value === "function" ? value.bind(publication) : value;
      },
    });
    try {
      const navigation = new ReaderNavigationCoordinator(observed);
      expect(navigation.state.canGoNext).toBe(true);
      expect(visits).toBeLessThanOrEqual(
        4 * (locators.length + documents.length + count),
      );
    } finally {
      await publication.close();
    }
  },
);

class ManualVisualLocatorEnvironment implements ActiveVisualLocatorEnvironment {
  readonly rects = new Map<string, VisualLocatorRect>();
  range: Range | undefined;
  scheduleCount = 0;
  #pending: (() => void) | undefined;
  #changeCallback: (() => void) | undefined;

  viewportRect(): VisualLocatorRect {
    return { top: 0, right: 240, bottom: 100, left: 0 };
  }

  blockRect(element: HTMLElement): VisualLocatorRect | undefined {
    return this.rects.get(element.textContent ?? "");
  }

  textDirection(): "ltr" {
    return "ltr";
  }

  rangeAtPoint(): Range | undefined {
    return this.range;
  }

  schedule(_root: HTMLElement, callback: () => void): () => void {
    this.scheduleCount += 1;
    this.#pending = callback;
    return () => {
      if (this.#pending === callback) {
        this.#pending = undefined;
      }
    };
  }

  observe(_root: HTMLElement, callback: () => void): () => void {
    this.#changeCallback = callback;
    return () => {
      if (this.#changeCallback === callback) {
        this.#changeCallback = undefined;
      }
    };
  }

  notify(): void {
    this.#changeCallback?.();
  }

  flush(): void {
    const callback = this.#pending;
    this.#pending = undefined;
    callback?.();
  }
}

class ManualReaderReflowEnvironment implements ReaderReflowEnvironment {
  #scheduled: Array<() => void> = [];

  viewportRect(): VisualLocatorRect {
    return { top: 0, right: 240, bottom: 100, left: 0 };
  }

  rangeRect(): VisualLocatorRect | undefined {
    return { top: 24, right: 120, bottom: 40, left: 10 };
  }

  elementRect(): VisualLocatorRect | undefined {
    return { top: 24, right: 120, bottom: 40, left: 10 };
  }

  scrollBy(): void {}

  schedule(_root: HTMLElement, callback: () => void): () => void {
    this.#scheduled.push(callback);
    return () => {
      const index = this.#scheduled.indexOf(callback);
      if (index >= 0) {
        this.#scheduled.splice(index, 1);
      }
    };
  }

  observeViewport(): () => void {
    return () => undefined;
  }

  flushAll(): void {
    while (this.#scheduled.length > 0) {
      this.#scheduled.shift()?.();
    }
  }
}

class ManualSegmentHighlightEnvironment implements SegmentHighlightEnvironment {
  highlighted: Range | undefined;
  range: SegmentHighlightRect | undefined = { top: 24, bottom: 40 };
  readonly scrolls: number[] = [];
  readonly scheduled: Array<() => void> = [];

  replaceHighlight(_name: string, range: Range): boolean {
    this.highlighted = range;
    return true;
  }

  clearHighlight(): void {
    this.highlighted = undefined;
  }

  viewportRect(): SegmentHighlightRect {
    return { top: 0, bottom: 100 };
  }

  rangeRect(): SegmentHighlightRect | undefined {
    return this.range;
  }

  scrollBy(_root: HTMLElement, top: number): void {
    this.scrolls.push(top);
  }

  schedule(_root: HTMLElement, callback: () => void): () => void {
    this.scheduled.push(callback);
    return () => {
      const index = this.scheduled.indexOf(callback);
      if (index >= 0) {
        this.scheduled.splice(index, 1);
      }
    };
  }

  flushAll(): void {
    while (this.scheduled.length > 0) {
      this.scheduled.shift()?.();
    }
  }
}

function narrationSnapshot(
  phase:
    "playing" | "preparing" | "paused" | "stopped" | "complete" | undefined,
): ProductNarrationSnapshot {
  return Object.freeze({
    availability: "available",
    profileId: "piper-1-4-2-onnx-cpu-en-us-joe-medium-v1",
    language: "es",
    playbackRatePercent: 100,
    playbackPreferenceStatus: "ready",
    canPersistPlaybackPreference: true,
    state:
      phase === undefined
        ? undefined
        : Object.freeze({
            phase,
            readyMs: phase === "playing" ? 15_000 : 0,
            targetMs: phase === "preparing" ? 3_000 : 15_000,
            lowBuffer: false,
            resourceCeilingReached: false,
            canPause: phase === "playing",
            canResume: phase === "paused",
            canStop:
              phase === "playing" ||
              phase === "preparing" ||
              phase === "paused",
            volumePercent: 100,
            selectedPlaybackRatePercent: 100,
            activePlaybackRatePercent: null,
            pendingPlaybackRatePercent: null,
          }),
    failure: undefined,
    preparationFailure: undefined,
    hasConfirmedRendering:
      phase === "playing" || phase === "paused" || phase === "complete",
    metrics: Object.freeze({
      commandToAudibleMs: undefined,
      bufferingMs: 0,
      intentionalWaitMs: 0,
      playbackMs: 0,
      underrunCount: 0,
      acceptedAudioUnitCount: 0,
      acceptedAudioSampleFrames: 0,
      retainedAudioUnitCount: 0,
      discardedAudioUnitCount: 0,
    }),
    serviceState:
      phase === "playing"
        ? "ready"
        : phase === "preparing"
          ? "loading"
          : "stopped",
    recovery: INITIAL_OPERATIONAL_RECOVERY_SNAPSHOT_V1,
    navigation: Object.freeze({
      playIntent:
        phase === "playing" || phase === "preparing"
          ? "playing"
          : phase === "paused"
            ? "paused"
            : "inactive",
      settling: phase === "preparing",
      canGoPrevious: false,
      canGoNext: false,
    }),
  });
}

class ManualReaderNarrationSource implements ReaderNarrationSource {
  readonly beginReaderPlacement = vi.fn();
  readonly settleReaderPlacement = vi.fn();
  readonly #listeners = new Set<() => void>();
  readonly #progressListeners = new Set<
    (observation: ProductNarrationAudibleProgressObservation) => void
  >();
  readonly #navigationListeners = new Set<
    (request: NarrationPlacementRequest) => void
  >();
  #snapshot = narrationSnapshot(undefined);
  readonly startLocators: ReadingLocatorV1[] = [];

  get stateListenerCount(): number {
    return this.#listeners.size;
  }

  get progressListenerCount(): number {
    return this.#progressListeners.size;
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  observe(): ProductNarrationSnapshot {
    return this.#snapshot;
  }

  subscribeAudibleProgress(
    listener: (observation: ProductNarrationAudibleProgressObservation) => void,
  ): () => void {
    this.#progressListeners.add(listener);
    return () => this.#progressListeners.delete(listener);
  }

  subscribeNavigationRequests(
    listener: (request: NarrationPlacementRequest) => void,
  ): () => void {
    this.#navigationListeners.add(listener);
    return () => this.#navigationListeners.delete(listener);
  }

  requestNavigation(request: NarrationPlacementRequest): void {
    for (const listener of this.#navigationListeners) {
      listener(request);
    }
  }

  setAvailability(
    availability: ProductNarrationSnapshot["availability"],
  ): void {
    this.#snapshot = { ...this.#snapshot, availability };
    for (const listener of this.#listeners) listener();
  }

  startAtLocator(locator: ReadingLocatorV1): boolean {
    this.startLocators.push(locator);
    this.#snapshot = narrationSnapshot("preparing");
    for (const listener of this.#listeners) {
      listener();
    }
    this.requestNavigation(Object.freeze({ event: "paragraph-leaf", locator }));
    return true;
  }

  start(
    sourceRange: ProductNarrationAudibleProgressObservation["sourceRange"],
    sequence: number,
  ): void {
    this.#snapshot = narrationSnapshot("playing");
    for (const listener of this.#listeners) {
      listener();
    }
    const observation = Object.freeze({
      kind: "segment-started" as const,
      observedAtMs: sequence * 250,
      sessionId: "session:reader-highlight",
      generationId: "generation:reader-highlight",
      segmentId: `segment:reader-highlight-${String(sequence)}`,
      sequence,
      sourceRange,
      playedSampleFrames: 0,
      sampleCountSamples: 24_000,
    });
    this.emit(observation);
  }

  emit(observation: ProductNarrationAudibleProgressObservation): void {
    for (const listener of this.#progressListeners) {
      listener(observation);
    }
  }

  pause(): void {
    this.#snapshot = narrationSnapshot("paused");
    for (const listener of this.#listeners) listener();
  }

  stop(): void {
    this.#snapshot = narrationSnapshot("stopped");
    for (const listener of this.#listeners) {
      listener();
    }
  }

  complete(): void {
    this.#snapshot = narrationSnapshot("complete");
    for (const listener of this.#listeners) {
      listener();
    }
  }
}

const OPENING_TARGET = Object.freeze({
  documentId: OPENING_DOCUMENT_ID,
});
const CONTINUATION_TARGET = Object.freeze({
  documentId: CONTINUATION_DOCUMENT_ID,
  fragment: CONTINUATION_FRAGMENT,
});
const SUPPLEMENT_TARGET = Object.freeze({
  documentId: SUPPLEMENT_DOCUMENT_ID,
});

function publicationText(value: string): SensitivePublicationText {
  return value as SensitivePublicationText;
}

function text(value: string) {
  return Object.freeze({
    kind: "text" as const,
    text: publicationText(value),
  });
}

const OPENING_HEADING = Object.freeze({
  kind: "heading",
  level: 1,
  children: Object.freeze([text("Opening")]),
}) satisfies SemanticBlock;
const OPENING_LINK_PARAGRAPH = Object.freeze({
  kind: "paragraph",
  children: Object.freeze([
    text("Move to "),
    Object.freeze({
      kind: "internal-link",
      target: CONTINUATION_TARGET,
      children: Object.freeze([text("Continue")]),
    }),
  ]),
}) satisfies SemanticBlock;
const CONTINUATION_HEADING = Object.freeze({
  kind: "heading",
  level: 1,
  children: Object.freeze([text("Continuation")]),
}) satisfies SemanticBlock;
const CONTINUATION_PARAGRAPH = Object.freeze({
  kind: "paragraph",
  children: Object.freeze([text("A synthetic quotation.")]),
}) satisfies SemanticBlock;

const OPENING_DOCUMENT = Object.freeze({
  id: OPENING_DOCUMENT_ID,
  location: Object.freeze({
    kind: "spine",
    spineItemId: VALID_SYNTHETIC_DOCUMENT_FIXTURE.book.spine[0]!.id,
    spineItemIndex: VALID_SYNTHETIC_DOCUMENT_FIXTURE.book.spine[0]!.index,
  }),
  blocks: Object.freeze([OPENING_HEADING, OPENING_LINK_PARAGRAPH]),
}) satisfies SemanticDocument;
const CONTINUATION_DOCUMENT = Object.freeze({
  id: CONTINUATION_DOCUMENT_ID,
  location: Object.freeze({
    kind: "spine",
    spineItemId: VALID_SYNTHETIC_DOCUMENT_FIXTURE.book.spine[1]!.id,
    spineItemIndex: VALID_SYNTHETIC_DOCUMENT_FIXTURE.book.spine[1]!.index,
  }),
  blocks: Object.freeze([CONTINUATION_HEADING, CONTINUATION_PARAGRAPH]),
}) satisfies SemanticDocument;
const SUPPLEMENT_DOCUMENT = Object.freeze({
  id: SUPPLEMENT_DOCUMENT_ID,
  location: Object.freeze({ kind: "non-spine" }),
  blocks: Object.freeze([]),
}) satisfies SemanticDocument;

const OPENING_LOCATED_BLOCK = Object.freeze({
  documentId: OPENING_DOCUMENT_ID,
  block: OPENING_HEADING,
  startLocator:
    VALID_SYNTHETIC_DOCUMENT_FIXTURE.spineDocuments[0]!.blocks[0]!.locator,
  textLengthCodePoints: createIndex(7),
}) satisfies PublicationLocatedBlock;
const OPENING_LINK_LOCATED_BLOCK = Object.freeze({
  documentId: OPENING_DOCUMENT_ID,
  block: OPENING_LINK_PARAGRAPH,
  startLocator:
    VALID_SYNTHETIC_DOCUMENT_FIXTURE.spineDocuments[0]!.blocks[1]!.locator,
  textLengthCodePoints: createIndex(16),
}) satisfies PublicationLocatedBlock;
const CONTINUATION_LOCATED_BLOCK = Object.freeze({
  documentId: CONTINUATION_DOCUMENT_ID,
  block: CONTINUATION_HEADING,
  startLocator:
    VALID_SYNTHETIC_DOCUMENT_FIXTURE.spineDocuments[1]!.blocks[0]!.locator,
  textLengthCodePoints: createIndex(12),
}) satisfies PublicationLocatedBlock;

const OPENING_NAVIGATION = Object.freeze({
  kind: "link",
  label: publicationText("Opening"),
  target: OPENING_TARGET,
  children: Object.freeze([]),
}) satisfies PublicationNavigationNode;
const CONTINUATION_NAVIGATION = Object.freeze({
  kind: "link",
  label: publicationText("Continuation"),
  target: CONTINUATION_TARGET,
  children: Object.freeze([]),
}) satisfies PublicationNavigationNode;
const SUPPLEMENT_NAVIGATION = Object.freeze({
  kind: "link",
  label: publicationText("Supplement"),
  target: SUPPLEMENT_TARGET,
  children: Object.freeze([]),
}) satisfies PublicationNavigationNode;
const NAVIGATION_CHILDREN: readonly [
  PublicationNavigationNode,
  ...PublicationNavigationNode[],
] = Object.freeze([
  OPENING_NAVIGATION,
  CONTINUATION_NAVIGATION,
  SUPPLEMENT_NAVIGATION,
]);
const NAVIGATION = Object.freeze([
  Object.freeze({
    kind: "group",
    label: publicationText("Part One"),
    children: NAVIGATION_CHILDREN,
  }),
]) satisfies readonly PublicationNavigationNode[];

function createPublication(
  options: Readonly<{
    continuationDocument?: SemanticDocument;
    includeOpeningLinkLocator?: boolean;
  }> = {},
): OpenedPublication {
  const locatedBlocks = Object.freeze(
    options.includeOpeningLinkLocator === true
      ? [
          OPENING_LOCATED_BLOCK,
          OPENING_LINK_LOCATED_BLOCK,
          CONTINUATION_LOCATED_BLOCK,
        ]
      : [OPENING_LOCATED_BLOCK, CONTINUATION_LOCATED_BLOCK],
  );
  return {
    book: VALID_SYNTHETIC_DOCUMENT_FIXTURE.book,
    documents: Object.freeze([
      SUPPLEMENT_DOCUMENT,
      OPENING_DOCUMENT,
      options.continuationDocument ?? CONTINUATION_DOCUMENT,
    ]),
    locators: locatedBlocks,
    defaultStartLocator: locatedBlocks[0]?.startLocator,
    navigation: NAVIGATION,
    resources: Object.freeze([]),
    closed: false,
    readResource: vi.fn(async () => new Uint8Array()),
    resolveLocator: vi.fn((input: unknown) => {
      const candidate = input as {
        readonly anchor?: { readonly anchorIndex?: number };
        readonly spineItemIndex?: number;
      };
      const locatedBlock =
        locatedBlocks.find(
          (block) =>
            block.startLocator.spineItemIndex === candidate.spineItemIndex &&
            block.startLocator.anchor.anchorIndex ===
              candidate.anchor?.anchorIndex,
        ) ??
        locatedBlocks.find(
          (block) =>
            block.startLocator.spineItemIndex === candidate.spineItemIndex,
        );
      if (locatedBlock === undefined) {
        throw new Error("Synthetic locator is unavailable.");
      }
      return Object.freeze({
        status: "exact",
        reason: "exact",
        locator: locatedBlock.startLocator,
        locatedBlock,
      });
    }),
    resolveTarget: vi.fn((input: unknown) => {
      if (input === OPENING_TARGET) {
        return Object.freeze({
          status: "exact",
          reason: "document-start",
          locator: OPENING_LOCATED_BLOCK.startLocator,
          locatedBlock: OPENING_LOCATED_BLOCK,
        });
      }
      if (input === CONTINUATION_TARGET) {
        return Object.freeze({
          status: "exact",
          reason: "fragment",
          locator: CONTINUATION_LOCATED_BLOCK.startLocator,
          locatedBlock: CONTINUATION_LOCATED_BLOCK,
        });
      }
      if (input === SUPPLEMENT_TARGET) {
        return Object.freeze({
          status: "unavailable",
          reason: "non-spine-document",
        });
      }
      const candidate = input as Partial<SemanticDocumentTarget>;
      if (candidate.documentId === CONTINUATION_DOCUMENT_ID) {
        return Object.freeze({
          status: "recovered",
          reason: "fragment-unresolved",
          locator: CONTINUATION_LOCATED_BLOCK.startLocator,
          locatedBlock: CONTINUATION_LOCATED_BLOCK,
        });
      }
      return Object.freeze({
        status: "unavailable",
        reason: "unknown-document",
      });
    }),
    prepareNarration: vi.fn<OpenedPublication["prepareNarration"]>(),
    close: vi.fn(() => Promise.resolve()),
  };
}

function entireLocatedBlockRange(
  locatedBlock: PublicationLocatedBlock,
): ProductNarrationAudibleProgressObservation["sourceRange"] {
  return decodeLocatorRangeV1({
    schemaVersion: 1,
    start: locatedBlock.startLocator,
    end: {
      ...locatedBlock.startLocator,
      textOffsetCodePoints: locatedBlock.textLengthCodePoints,
    },
  });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("reader navigation coordinator", () => {
  it("initializes directly from a package-resolved saved locator", () => {
    const publication = createPublication();
    const coordinator = new ReaderNavigationCoordinator(publication, {
      initialLocator: CONTINUATION_LOCATED_BLOCK.startLocator,
    });

    expect(coordinator.state.activeDocument).toBe(CONTINUATION_DOCUMENT);
    expect(coordinator.state.activeLocator).toEqual(
      CONTINUATION_LOCATED_BLOCK.startLocator,
    );
    expect(coordinator.state.destinationBlock).toBe(CONTINUATION_HEADING);
    expect(coordinator.state.navigationRevision).toBe(0);
    expect(coordinator.state.message).toBe("");
    expect(publication.resolveLocator).toHaveBeenCalledWith(
      CONTINUATION_LOCATED_BLOCK.startLocator,
    );
  });

  it("routes targets and chapter steps through canonical package locators", () => {
    const coordinator = new ReaderNavigationCoordinator(createPublication());

    expect(coordinator.state.activeLocator.spineItemIndex).toBe(0);
    expect(coordinator.state.canGoPrevious).toBe(false);
    expect(coordinator.state.canGoNext).toBe(true);
    expect(coordinator.targetAvailability(CONTINUATION_TARGET)).toEqual({
      status: "available",
    });

    coordinator.navigateToTarget(CONTINUATION_TARGET);
    expect(coordinator.state.activeLocator.spineItemIndex).toBe(1);
    expect(coordinator.state.destinationBlock).toBe(CONTINUATION_HEADING);
    expect(coordinator.state.canGoPrevious).toBe(true);
    expect(coordinator.state.canGoNext).toBe(false);
    expect(coordinator.state.message).toBe(
      "Moved to the requested reading location.",
    );

    coordinator.goPrevious();
    expect(coordinator.state.activeLocator.spineItemIndex).toBe(0);
  });

  it("keeps unavailable targets inert and recovers only within their document", () => {
    const coordinator = new ReaderNavigationCoordinator(createPublication());
    const missingFragmentTarget = Object.freeze({
      documentId: CONTINUATION_DOCUMENT_ID,
      fragment: "missing-synthetic-fragment" as SourceFragment,
    });

    coordinator.navigateToTarget(missingFragmentTarget);
    expect(coordinator.state.activeLocator.spineItemIndex).toBe(1);
    expect(coordinator.state.message).toBe(
      "The requested location was unavailable. Moved to the start of its reading section.",
    );

    const revision = coordinator.state.navigationRevision;
    expect(coordinator.targetAvailability(SUPPLEMENT_TARGET)).toEqual({
      status: "unavailable",
      explanation: "This destination is outside the readable spine.",
    });
    coordinator.navigateToTarget(SUPPLEMENT_TARGET);
    expect(coordinator.state.navigationRevision).toBe(revision);
    expect(coordinator.state.activeLocator.spineItemIndex).toBe(1);
  });

  it("emits one content-free reflow intent for each validated preference change", () => {
    const coordinator = new ReaderNavigationCoordinator(createPublication());
    const listener = vi.fn();
    coordinator.subscribe(listener);

    coordinator.setPreferences({
      ...DEFAULT_READER_PREFERENCES,
      textScale: "large",
    });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(coordinator.state.preferences).toEqual({
      schemaVersion: 2,
      fontFamily: "georgia",
      textScale: "large",
      lineSpacing: "comfortable",
      contentWidth: "standard",
      theme: "system",
    });
    expect(coordinator.state.preferenceReflow).toEqual({
      kind: "reader-preference-reflow",
      revision: 1,
      preference: "textScale",
      locator: OPENING_LOCATED_BLOCK.startLocator,
      previous: {
        schemaVersion: 2,
        fontFamily: "georgia",
        textScale: "standard",
        lineSpacing: "comfortable",
        contentWidth: "standard",
        theme: "system",
      },
      next: {
        schemaVersion: 2,
        fontFamily: "georgia",
        textScale: "large",
        lineSpacing: "comfortable",
        contentWidth: "standard",
        theme: "system",
      },
    });
    expect(Object.isFrozen(coordinator.state.preferenceReflow)).toBe(true);

    expect(
      coordinator.setPreferences({ ...coordinator.state.preferences }),
    ).toBeUndefined();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("updates only canonical visual locators within the active spine", () => {
    const coordinator = new ReaderNavigationCoordinator(createPublication());
    const listener = vi.fn();
    coordinator.subscribe(listener);
    const activeVisualLocator = decodeReadingLocatorV1({
      ...OPENING_LOCATED_BLOCK.startLocator,
      textOffsetCodePoints: 4,
    });

    expect(coordinator.updateActiveVisualLocator(activeVisualLocator)).toBe(
      true,
    );
    expect(coordinator.state.activeLocator).toBe(activeVisualLocator);
    expect(coordinator.state.destinationBlock).toBe(OPENING_HEADING);
    expect(coordinator.state.navigationRevision).toBe(0);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(coordinator.updateActiveVisualLocator(activeVisualLocator)).toBe(
      false,
    );
    expect(
      coordinator.updateActiveVisualLocator(
        CONTINUATION_LOCATED_BLOCK.startLocator,
      ),
    ).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("presents an oversized destination without replacing the last valid locator", () => {
    const oversizedParagraph = Object.freeze({
      kind: "paragraph",
      children: Object.freeze([text("Synthetic oversized content")]),
    }) satisfies SemanticBlock;
    const oversizedContinuation = Object.freeze({
      ...CONTINUATION_DOCUMENT,
      blocks: Object.freeze([
        CONTINUATION_HEADING,
        ...Array.from({ length: 10_000 }, () => oversizedParagraph),
      ]),
    }) satisfies SemanticDocument;
    const coordinator = new ReaderNavigationCoordinator(
      createPublication({ continuationDocument: oversizedContinuation }),
    );
    const openingLocator = coordinator.state.activeLocator;

    coordinator.navigateToTarget(CONTINUATION_TARGET);

    expect(coordinator.state.contentStatus).toBe("chapter-too-large");
    expect(coordinator.state.presentedChapterIndex).toBe(1);
    expect(coordinator.state.activeLocator).toBe(openingLocator);
    expect(coordinator.state.activeDocument).toBe(OPENING_DOCUMENT);
    expect(coordinator.state.message).toBe(
      "This reading section is too large to display safely. Choose another section.",
    );
    expect(coordinator.state.canGoPrevious).toBe(true);
    expect(coordinator.state.canGoNext).toBe(false);

    coordinator.goPrevious();
    expect(coordinator.state.contentStatus).toBe("render");
    expect(coordinator.state.activeLocator).toBe(openingLocator);
  });
});

describe("navigable publication reader", () => {
  function openTableOfContents(): HTMLElement {
    const toggle = screen.queryByRole("button", {
      name: "Show table of contents",
    });
    if (toggle !== null) {
      fireEvent.click(toggle);
    }
    return screen.getByRole("navigation", { name: "Table of contents" });
  }

  let scrollIntoView: ReturnType<typeof vi.fn>;
  let originalScrollIntoView: typeof HTMLElement.prototype.scrollIntoView;

  beforeEach(() => {
    originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
    scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: scrollIntoView,
    });
  });

  afterEach(() => {
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: originalScrollIntoView,
    });
  });

  it("materializes and aligns an initial saved locator without moving focus", () => {
    const reflowEnvironment = new ManualReaderReflowEnvironment();
    const onInitialRestorationSettled = vi.fn();
    const onSettledLocatorChange = vi.fn();
    const { container } = render(
      <>
        <button type="button">Focus owner</button>
        <ReaderPublicationContent
          publication={createPublication()}
          initialLocator={CONTINUATION_LOCATED_BLOCK.startLocator}
          restoreInitialLocator
          reflowEnvironment={reflowEnvironment}
          onInitialRestorationSettled={onInitialRestorationSettled}
          onSettledLocatorChange={onSettledLocatorChange}
        />
      </>,
    );
    const focusOwner = screen.getByRole("button", { name: "Focus owner" });
    focusOwner.focus();

    expect(
      screen.getByRole("heading", { name: "Continuation" }),
    ).toBeInTheDocument();
    expect(container.querySelector(".semantic-reader")).toHaveAttribute(
      "aria-busy",
      "true",
    );

    act(() => reflowEnvironment.flushAll());

    expect(onInitialRestorationSettled).toHaveBeenCalledWith({
      status: "settled",
      locator: CONTINUATION_LOCATED_BLOCK.startLocator,
    });
    expect(onSettledLocatorChange).not.toHaveBeenCalled();
    expect(container.querySelector(".semantic-reader")).not.toHaveAttribute(
      "aria-busy",
    );
    expect(focusOwner).toHaveFocus();
  });

  it("assigns continuous publication scrolling to exactly one focusable viewport", () => {
    const { container } = render(
      <ReaderPublicationContent publication={createPublication()} />,
    );

    const scrollOwners = container.querySelectorAll(
      '[data-reader-scroll-owner="true"]',
    );
    expect(scrollOwners).toHaveLength(1);
    const viewport = screen.getByRole("region", {
      name: "Publication reading viewport",
    });
    expect(viewport).toBe(scrollOwners[0]);
    expect(viewport).toHaveAttribute("tabindex", "-1");
    expect(viewport).toContainElement(
      screen.getByRole("article", { name: "Current reading section" }),
    );
    expect(container.querySelector(".reader-content")).not.toHaveAttribute(
      "data-reader-scroll-owner",
    );
  });

  it("preserves TOC order, explains unavailable entries, and navigates with one set of controls", () => {
    render(<ReaderPublicationContent publication={createPublication()} />);

    const toc = openTableOfContents();
    expect(within(toc).getByText("Part One").tagName).toBe("SPAN");
    expect(
      within(toc).queryByRole("button", { name: "Part One" }),
    ).not.toBeInTheDocument();
    const tocText = toc.textContent ?? "";
    expect(tocText.indexOf("Opening")).toBeLessThan(
      tocText.indexOf("Continuation"),
    );
    expect(tocText.indexOf("Continuation")).toBeLessThan(
      tocText.indexOf("Supplement"),
    );
    expect(within(toc).getByText("Supplement").parentElement).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(toc).toHaveTextContent(
      "Supplement — This destination is outside the readable spine.",
    );

    const previousChapter = screen.getByRole("button", {
      name: "Previous chapter",
    });
    const nextChapter = screen.getByRole("button", {
      name: "Next chapter",
    });
    expect(previousChapter).toBeDisabled();
    expect(nextChapter).toBeEnabled();
    expect(previousChapter).toHaveAttribute(
      "data-reader-action",
      "previous-chapter",
    );
    expect(nextChapter).toHaveAttribute("data-reader-action", "next-chapter");

    fireEvent.click(within(toc).getByRole("button", { name: "Continuation" }));

    const continuationHeading = screen.getByRole("heading", {
      level: 1,
      name: "Continuation",
    });
    expect(continuationHeading).toHaveFocus();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(screen.getByText("A synthetic quotation.")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Previous chapter" }),
    ).toBeEnabled();
    expect(screen.getByRole("button", { name: "Next chapter" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Previous chapter" }));
    expect(
      screen.getByRole("heading", { level: 1, name: "Opening" }),
    ).toHaveFocus();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(
      screen.getByRole("heading", { level: 1, name: "Continuation" }),
    ).toHaveFocus();
  });

  it.each(["missing", "visible", "offscreen"])(
    "CAF-R4.1 initial placement settles the actual visible locator (%s)",
    (geometry) => {
      const publication = createPublication();
      const initial = decodeReadingLocatorV1({
        ...OPENING_LOCATED_BLOCK.startLocator,
        textOffsetCodePoints: 3,
      });
      vi.mocked(publication.resolveLocator).mockImplementation((input) => ({
        status: "exact",
        reason: "exact",
        locator: decodeReadingLocatorV1(input),
        locatedBlock: OPENING_LOCATED_BLOCK,
      }));
      const environment = new ManualReaderReflowEnvironment();
      if (geometry === "missing")
        vi.spyOn(environment, "rangeRect").mockReturnValue(undefined);
      if (geometry === "offscreen")
        vi.spyOn(environment, "rangeRect").mockReturnValue({
          top: 1000,
          bottom: 1020,
          left: 0,
          right: 100,
        });
      const source = new ManualReaderNarrationSource();
      const settled = vi.fn();
      const persisted = vi.fn();
      render(
        <ReaderPublicationContent
          publication={publication}
          initialLocator={initial}
          restoreInitialLocator
          reflowEnvironment={environment}
          narrationSource={source}
          onInitialRestorationSettled={settled}
          onSettledLocatorChange={persisted}
        />,
      );
      act(() => environment.flushAll());
      const locator =
        geometry === "visible" ? initial : OPENING_LOCATED_BLOCK.startLocator;
      expect(settled).toHaveBeenLastCalledWith({ status: "settled", locator });
      expect(source.settleReaderPlacement).toHaveBeenLastCalledWith({
        status: "settled",
        locator,
      });
      expect(persisted).not.toHaveBeenCalled();
    },
  );

  it.each(["mounted", "late", "DCR-03 StrictMode"] as const)(
    "CCF-C02 prepares from the settled position before enabling Play for a %s narrator",
    async (attachment) => {
      const opened = await openEpubPublication(
        await buildMinimalEpubFixture({
          chapterDocument: `<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="en"><head><title>Synthetic</title></head><body><p>${"A synthetic sentence for the next segment. ".repeat(40)}</p></body></html>`,
        }),
      );
      if (!opened.ok) throw new Error("synthetic-reader-open-failed");
      const { publication } = opened;
      const startLocator = publication.defaultStartLocator!;
      const baseline = await publication.prepareNarration({
        startLocator,
        profile: "narration-piper-v2",
        defaultLanguage: "en",
        maximumSegments: 4,
      });
      if (baseline.status !== "batch" && baseline.status !== "complete")
        throw new Error("synthetic-reader-prepare-failed");
      const laterSegment = baseline.segments[1]!;
      const initialLocator = decodeReadingLocatorV1({
        ...laterSegment.sourceRange.start,
        textOffsetCodePoints:
          laterSegment.sourceRange.start.textOffsetCodePoints + 1,
      });
      expect(initialLocator.textOffsetCodePoints).toBeGreaterThan(
        startLocator.textOffsetCodePoints,
      );
      const client = new TtsProcessClient();
      vi.spyOn(client, "beginProfileCheck").mockImplementation(() => ({
        result: Promise.resolve("available" as const),
        cancel: async () => undefined,
      }));
      vi.spyOn(client, "start").mockResolvedValue(client.observe());
      vi.spyOn(client, "prepare").mockResolvedValue(client.observe());
      const prepare = vi.spyOn(
        Object.getPrototypeOf(publication) as OpenedPublication,
        "prepareNarration",
      );
      const narrator = new ProductNarrationCoordinator(
        publication,
        initialLocator,
        { client },
      );
      const environment = new ManualReaderReflowEnvironment();
      const strictMode = attachment === "DCR-03 StrictMode";
      if (!strictMode)
        vi.spyOn(environment, "rangeRect").mockReturnValue(undefined);
      const observeViewport = vi.spyOn(environment, "observeViewport");
      const onSettledLocatorChange = vi.fn();
      const onInitialRestorationSettled = vi.fn();
      const viewProps = {
        publication,
        initialLocator,
        restoreInitialLocator: true,
        reflowEnvironment: environment,
        onSettledLocatorChange,
        onInitialRestorationSettled,
      };
      try {
        await narrator.checkAvailability();
        narrator.beginReaderPlacement();
        // Start synchronously from the first available publication snapshot.
        const unsubscribe = narrator.subscribe(() => {
          if (
            narrator.observe().navigation.canStart &&
            narrator.observe().navigation.playIntent === "inactive" &&
            prepare.mock.calls.length === 0
          )
            narrator.startAtVisibleLocator();
        });
        try {
          const content = (
            <ReaderPublicationContent
              {...viewProps}
              {...(attachment !== "late" ? { narrationSource: narrator } : {})}
            />
          );
          const view = render(
            strictMode ? <StrictMode>{content}</StrictMode> : content,
          );
          if (strictMode) {
            expect(observeViewport).toHaveBeenCalledTimes(2);
            expect(narrator.observe().navigation.canStart).toBe(false);
            expect(prepare).not.toHaveBeenCalled();
          }
          act(() => environment.flushAll());
          const expectedLocator = strictMode ? initialLocator : startLocator;
          expect(onInitialRestorationSettled).toHaveBeenCalledExactlyOnceWith({
            status: "settled",
            locator: expectedLocator,
          });
          if (attachment === "late")
            view.rerender(
              <ReaderPublicationContent
                {...viewProps}
                narrationSource={narrator}
                onNavigationSettlement={(settlement) =>
                  narrator.settleReaderPlacement(settlement)
                }
              />,
            );
          await vi.waitFor(() => expect(prepare).toHaveBeenCalled());
          expect(prepare.mock.calls[0]![0].startLocator).toEqual(
            expectedLocator,
          );
          expect(onSettledLocatorChange).not.toHaveBeenCalled();
        } finally {
          unsubscribe();
        }
      } finally {
        prepare.mockRestore();
        await narrator.close();
        await publication.close();
      }
    },
  );

  it.each(["navigation", "unmount"] as const)(
    "DCR-03 does not revive initial StrictMode placement after %s",
    (termination) => {
      const environment = new ManualReaderReflowEnvironment();
      const initial = decodeReadingLocatorV1({
        ...OPENING_LOCATED_BLOCK.startLocator,
        textOffsetCodePoints: 3,
      });
      const settled = vi.fn();
      const publication = createPublication();
      const view = render(
        <StrictMode>
          <ReaderPublicationContent
            publication={publication}
            initialLocator={initial}
            restoreInitialLocator
            reflowEnvironment={environment}
            onInitialRestorationSettled={settled}
          />
        </StrictMode>,
      );
      if (termination === "navigation") {
        fireEvent.click(screen.getByRole("button", { name: "Continue" }));
      } else {
        view.unmount();
      }
      act(() => environment.flushAll());
      if (termination === "navigation") {
        expect(settled).toHaveBeenCalledExactlyOnceWith({
          status: "superseded",
          locator: OPENING_LOCATED_BLOCK.startLocator,
        });
        expect(
          screen.getByRole("heading", { name: "Continuation" }),
        ).toHaveFocus();
      } else {
        expect(settled).not.toHaveBeenCalled();
      }
    },
  );

  it("CAF-CI preserves aligned block fallback geometry during initial restoration", () => {
    const publication = createPublication();
    const initial = decodeReadingLocatorV1({
      ...OPENING_LOCATED_BLOCK.startLocator,
      textOffsetCodePoints: 3,
    });
    vi.mocked(publication.resolveLocator).mockImplementation((input) => ({
      status: "exact",
      reason: "exact",
      locator: decodeReadingLocatorV1(input),
      locatedBlock: OPENING_LOCATED_BLOCK,
    }));
    const environment = new ManualReaderReflowEnvironment();
    vi.spyOn(environment, "rangeRect").mockReturnValue(undefined);
    const source = new ManualReaderNarrationSource();
    const settled = vi.fn();
    const persisted = vi.fn();
    render(
      <ReaderPublicationContent
        publication={publication}
        initialLocator={initial}
        restoreInitialLocator
        reflowEnvironment={environment}
        narrationSource={source}
        onInitialRestorationSettled={settled}
        onSettledLocatorChange={persisted}
      />,
    );
    act(() => environment.flushAll());
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(settled).toHaveBeenLastCalledWith({
      status: "settled",
      locator: OPENING_LOCATED_BLOCK.startLocator,
    });
    expect(source.settleReaderPlacement).toHaveBeenLastCalledWith({
      status: "settled",
      locator: OPENING_LOCATED_BLOCK.startLocator,
    });
    expect(persisted).not.toHaveBeenCalled();
  });

  it.each([
    { textScale: "large" },
    { lineSpacing: "spacious" },
    { contentWidth: "wide" },
    { theme: "dark" },
  ] as const)(
    "RPI-01 keeps the saved interior checkpoint through fallback and appearance %j",
    async (change) => {
      const publication = createPublication();
      const initial = decodeReadingLocatorV1({
        ...OPENING_LOCATED_BLOCK.startLocator,
        textOffsetCodePoints: 3,
      });
      vi.mocked(publication.resolveLocator).mockImplementation((input) => ({
        status: "exact",
        reason: "exact",
        locator: decodeReadingLocatorV1(input),
        locatedBlock: OPENING_LOCATED_BLOCK,
      }));
      const values = new Map<string, string>();
      const repository = createWebStorageReaderPositionRepository({
        storage: () => ({
          getItem: (key) => values.get(key) ?? null,
          setItem: (key, value) => {
            values.set(key, value);
          },
        }),
      });
      const seed = new ReaderPositionSaveCoordinator(publication, repository, {
        initialLocator: initial,
      });
      await seed.close();
      const saver = new ReaderPositionSaveCoordinator(publication, repository, {
        initialLocator: initial,
        persistInitialLocatorOnFlush: false,
      });
      const environment = new ManualReaderReflowEnvironment();
      vi.spyOn(environment, "rangeRect").mockReturnValue(undefined);
      const source = new ManualReaderNarrationSource();
      const props = {
        publication,
        initialLocator: initial,
        restoreInitialLocator: true,
        reflowEnvironment: environment,
        narrationSource: source,
        onActiveLocatorChange: (locator: ReadingLocatorV1) => {
          saver.schedulePassive(locator);
        },
        onSettledLocatorChange: (locator: ReadingLocatorV1, reason: string) => {
          if (reason === "reflow") saver.scheduleReflow();
          else saver.scheduleImmediate(locator);
        },
      };
      const view = render(
        <ReaderPublicationContent
          {...props}
          preferences={DEFAULT_READER_PREFERENCES}
        />,
      );
      act(() => environment.flushAll());
      expect(source.settleReaderPlacement).toHaveBeenLastCalledWith({
        status: "settled",
        locator: OPENING_LOCATED_BLOCK.startLocator,
      });
      view.rerender(
        <ReaderPublicationContent
          {...props}
          preferences={{ ...DEFAULT_READER_PREFERENCES, ...change }}
        />,
      );
      act(() => environment.flushAll());
      await saver.flush();
      await saver.close();
      view.unmount();
      const reopened = await repository.readPosition(publication.book.identity);
      expect(reopened.status).toBe("ready");
      if (reopened.status === "ready")
        expect(reopened.state.locator).toEqual(initial);
    },
  );

  it.each(["Close contents", "Close table of contents", "failure"])(
    "CAF-R2.5 restores contents trigger focus on %s",
    async (dismissal) => {
      render(
        <ReaderPublicationContent
          publication={createPublication()}
          onNavigationIntent={() => Promise.reject(new Error("synthetic"))}
        />,
      );
      const toc = openTableOfContents();
      const action =
        dismissal === "failure"
          ? within(toc).getByRole("button", { name: "Continuation" })
          : screen.getByRole("button", { name: dismissal });
      action.focus();
      await act(async () => fireEvent.click(action));
      expect(
        screen.getByRole("button", { name: "Show table of contents" }),
      ).toHaveFocus();
    },
  );

  function heldAutoChapter() {
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) =>
      frames.push(callback),
    );
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    let fail = false;
    const matches = HTMLSpanElement.prototype.matches;
    vi.spyOn(HTMLSpanElement.prototype, "matches").mockImplementation(function (
      this: HTMLSpanElement,
      selector,
    ) {
      if (!selector.startsWith(":dir(")) return matches.call(this, selector);
      if (fail) throw new Error("Synthetic direction failure");
      return selector === ":dir(ltr)";
    });
    const publication = createPublication({
      continuationDocument: {
        ...CONTINUATION_DOCUMENT,
        autoDirectionScopeCount: 1,
        blocks: [
          CONTINUATION_HEADING,
          {
            kind: "paragraph",
            children: [
              { ...text("Auto"), direction: "auto", autoDirectionScope: 1 },
            ],
          },
          ...Array.from({ length: 250 }, () => ({ ...CONTINUATION_PARAGRAPH })),
        ],
      },
    });
    return {
      publication,
      frame(failProbe = false) {
        fail = failProbe;
        act(() => {
          for (const callback of frames.splice(0)) callback(performance.now());
        });
      },
    };
  }

  it("Auto placement waits on late attachment only until the requested block mounts", () => {
    const { publication, frame } = heldAutoChapter();
    const source = new ManualReaderNarrationSource();
    const locator = CONTINUATION_LOCATED_BLOCK.startLocator;
    const props = { publication, initialLocator: locator };
    const reader = render(<ReaderPublicationContent {...props} />);
    expect(
      reader.container.querySelector(".reader-progress"),
    ).not.toHaveTextContent("%");
    reader.rerender(
      <ReaderPublicationContent {...props} narrationSource={source} />,
    );
    expect(source.beginReaderPlacement).toHaveBeenCalled();
    expect(source.settleReaderPlacement).not.toHaveBeenCalled();
    frame();
    expect(
      screen.getByRole("heading", { name: "Continuation" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("article")).toHaveAttribute("aria-busy", "true");
    expect(
      reader.container.querySelector(".reader-progress"),
    ).toHaveTextContent("36% of book");
    expect(source.settleReaderPlacement).toHaveBeenCalledExactlyOnceWith({
      status: "settled",
      locator,
    });
  });

  it("Auto placement fails restoration and navigation once and ignores superseded scans", async () => {
    const { publication, frame } = heldAutoChapter();
    const source = new ManualReaderNarrationSource();
    const restored = vi.fn();
    const saved = vi.fn();
    const intent = vi.fn<() => void | Promise<void>>();
    const locator = CONTINUATION_LOCATED_BLOCK.startLocator;
    const { container } = render(
      <ReaderPublicationContent
        publication={publication}
        initialLocator={locator}
        restoreInitialLocator
        onNavigationIntent={intent}
        onInitialRestorationSettled={restored}
        onSettledLocatorChange={saved}
        narrationSource={source}
      />,
    );
    const progress = container.querySelector(".reader-progress");
    frame(true);
    expect(progress).not.toHaveTextContent("%");
    expect(
      screen.getByText("This reading section could not be displayed."),
    ).toBeInTheDocument();
    expect(restored).toHaveBeenCalledExactlyOnceWith({
      status: "unavailable",
      locator,
    });
    expect(container.querySelector(".semantic-reader")).not.toHaveAttribute(
      "aria-busy",
    );
    const unavailable = { status: "unavailable", reason: "placement" };
    expect(source.settleReaderPlacement).toHaveBeenCalledExactlyOnceWith(
      unavailable,
    );
    expect(saved).not.toHaveBeenCalled();
    const chapter = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name }));
    chapter("Previous chapter");
    expect(progress).toHaveTextContent("0% of book");
    expect(saved).toHaveBeenCalledExactlyOnceWith(
      OPENING_LOCATED_BLOCK.startLocator,
      "chapter-navigation",
    );
    chapter("Next chapter");
    expect(progress).not.toHaveTextContent("%");
    frame(true);
    expect(progress).not.toHaveTextContent("%");
    expect(source.settleReaderPlacement).toHaveBeenLastCalledWith({
      ...unavailable,
      request: source.beginReaderPlacement.mock.calls.at(-1)![0],
    });
    expect(saved).toHaveBeenCalledTimes(1);
    chapter("Previous chapter");
    chapter("Next chapter");
    // The old chapter is still mounted while its replacement awaits containment.
    let release!: () => void;
    intent.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        release = resolve;
      }),
    );
    chapter("Previous chapter");
    source.settleReaderPlacement.mockClear();
    frame(true);
    expect(source.settleReaderPlacement).not.toHaveBeenCalled();
    await act(async () => release());
    expect(source.settleReaderPlacement).toHaveBeenCalledExactlyOnceWith({
      status: "settled",
      locator: OPENING_LOCATED_BLOCK.startLocator,
      request: source.beginReaderPlacement.mock.calls.at(-1)![0],
    });
    expect(
      screen.getByRole("heading", { name: "Opening" }),
    ).toBeInTheDocument();
  });

  it("RCF-09 late narration attachment joins the initial restoration barrier", () => {
    const publication = createPublication();
    const environment = new ManualReaderReflowEnvironment();
    const source = new ManualReaderNarrationSource();
    const props = {
      publication,
      initialLocator: CONTINUATION_LOCATED_BLOCK.startLocator,
      restoreInitialLocator: true,
      reflowEnvironment: environment,
    };
    const view = render(<ReaderPublicationContent {...props} />);
    view.rerender(
      <ReaderPublicationContent {...props} narrationSource={source} />,
    );
    expect(source.beginReaderPlacement).toHaveBeenCalled();
    expect(source.settleReaderPlacement).not.toHaveBeenCalled();
    act(() => environment.flushAll());
    expect(source.settleReaderPlacement).toHaveBeenLastCalledWith({
      status: "settled",
      locator: CONTINUATION_LOCATED_BLOCK.startLocator,
    });
  });

  it("waits for narration invalidation before chapter placement and reports the settled reason", async () => {
    let releaseInvalidation: (() => void) | undefined;
    const onNavigationIntent = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          releaseInvalidation = resolve;
        }),
    );
    const onSettledLocatorChange = vi.fn();
    render(
      <ReaderPublicationContent
        publication={createPublication()}
        onNavigationIntent={onNavigationIntent}
        onSettledLocatorChange={onSettledLocatorChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Next chapter" }));

    expect(onNavigationIntent).toHaveBeenCalledWith("chapter-navigation");
    expect(
      screen.getByRole("heading", { level: 1, name: "Opening" }),
    ).toBeInTheDocument();
    expect(onSettledLocatorChange).not.toHaveBeenCalled();

    await act(async () => {
      releaseInvalidation?.();
      await Promise.resolve();
    });

    expect(
      screen.getByRole("heading", { level: 1, name: "Continuation" }),
    ).toHaveFocus();
    expect(onSettledLocatorChange).toHaveBeenCalledWith(
      CONTINUATION_LOCATED_BLOCK.startLocator,
      "chapter-navigation",
    );
  });

  it.each(["visible", "missing", "offscreen"])(
    "VCA-09 waits for interior range placement and ignores superseded navigation (%s geometry)",
    (geometry) => {
      const publication = createPublication();
      vi.mocked(publication.resolveLocator).mockImplementation((input) => {
        const locator = decodeReadingLocatorV1(input);
        return {
          status: "exact",
          reason: "exact",
          locator,
          locatedBlock: OPENING_LOCATED_BLOCK,
        };
      });
      const source = new ManualReaderNarrationSource();
      const environment = new ManualReaderReflowEnvironment();
      if (geometry === "missing") {
        vi.spyOn(environment, "rangeRect").mockReturnValue(undefined);
        vi.spyOn(environment, "elementRect").mockReturnValue(undefined);
      } else if (geometry === "offscreen") {
        vi.spyOn(environment, "rangeRect").mockReturnValue({
          top: 1000,
          bottom: 1020,
          left: 0,
          right: 100,
        });
      }
      const settled = vi.fn();
      render(
        <ReaderPublicationContent
          publication={publication}
          narrationSource={source}
          reflowEnvironment={environment}
          onSettledLocatorChange={settled}
        />,
      );
      const focus = screen.getByRole("button", {
        name: "Show table of contents",
      });
      focus.focus();
      const target = (offset: number) =>
        decodeReadingLocatorV1({
          ...OPENING_LOCATED_BLOCK.startLocator,
          textOffsetCodePoints: offset,
        });
      act(() =>
        source.requestNavigation({ event: "next-segment", locator: target(5) }),
      );
      expect(settled).not.toHaveBeenCalled();
      act(() =>
        source.requestNavigation({
          event: "previous-segment",
          locator: target(3),
        }),
      );
      act(() => environment.flushAll());
      if (geometry === "visible")
        expect(settled).toHaveBeenCalledExactlyOnceWith(
          target(3),
          "narration-boundary",
        );
      else expect(settled).not.toHaveBeenCalled();
      expect(focus).toHaveFocus();
    },
  );

  it("VCA-R1 settles paused interior navigation across preference reflow and resumes passive observations", () => {
    const publication = createPublication();
    vi.mocked(publication.resolveLocator).mockImplementation((input) => ({
      status: "exact",
      reason: "exact",
      locator: decodeReadingLocatorV1(input),
      locatedBlock: OPENING_LOCATED_BLOCK,
    }));
    const source = new ManualReaderNarrationSource();
    vi.spyOn(source, "observe").mockReturnValue(narrationSnapshot("paused"));
    const mapper = new SemanticDomRangeMapper();
    const reflow = new ManualReaderReflowEnvironment();
    const visual = new ManualVisualLocatorEnvironment();
    visual.rects.set("Opening", { top: 10, right: 210, bottom: 50, left: 10 });
    const settled = vi.fn();
    const observed = vi.fn();
    const props = {
      publication,
      narrationSource: source,
      domRangeMapper: mapper,
      reflowEnvironment: reflow,
      visualLocatorEnvironment: visual,
      onSettledLocatorChange: settled,
      onActiveLocatorChange: observed,
    };
    const rendered = render(
      <ReaderPublicationContent
        {...props}
        preferences={DEFAULT_READER_PREFERENCES}
      />,
    );
    const target = decodeReadingLocatorV1({
      ...OPENING_LOCATED_BLOCK.startLocator,
      textOffsetCodePoints: 3,
    });
    act(() =>
      source.requestNavigation({ event: "next-segment", locator: target }),
    );
    expect(settled).not.toHaveBeenCalled();
    rendered.rerender(
      <ReaderPublicationContent
        {...props}
        preferences={{ ...DEFAULT_READER_PREFERENCES, textScale: "large" }}
      />,
    );
    expect(settled).not.toHaveBeenCalled();
    act(() => reflow.flushAll());
    expect(settled).toHaveBeenCalledExactlyOnceWith(
      target,
      "narration-boundary",
    );
    expect(source.observe().state?.phase).toBe("paused");
    expect(source.observe().navigation.playIntent).toBe("paused");
    expect(source.startLocators).toEqual([]);

    visual.range = mapper.rangeFor(OPENING_LOCATED_BLOCK, 5);
    // Model a changed viewport, not a second caret query at the settled line.
    visual.rects.set("Opening", { top: 2, right: 210, bottom: 42, left: 10 });
    act(() => {
      visual.notify();
      visual.flush();
    });
    expect(observed).toHaveBeenCalledExactlyOnceWith({
      ...target,
      textOffsetCodePoints: 5,
    });
    expect(settled).toHaveBeenCalledTimes(1);
    expect(source.startLocators).toEqual([]);
  });

  it("VF-0142 keeps a deep Contents jump pending through preference reflow until its target mounts", async () => {
    const opened = await openEpubPublication(
      await buildMinimalEpubFixture({
        chapterDocument: `<html xmlns="http://www.w3.org/1999/xhtml"><body>${"<p>Synthetic content.</p>".repeat(450)}<h1 id="destination">Distant passage</h1></body></html>`,
        navigationDocument:
          '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol><li><a href="text/chapter.xhtml#destination">Deep destination</a></li></ol></nav></body></html>',
      }),
    );
    if (!opened.ok) throw new Error(opened.detail);
    const frames = new Map<number, FrameRequestCallback>();
    let frame = 0;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      const id = ++frame;
      frames.set(id, callback);
      return id;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
      frames.delete(id);
    });
    const outcome = vi.fn();
    const settled = vi.fn();
    const source = new ManualReaderNarrationSource();
    const reflow = new ManualReaderReflowEnvironment();
    const props = {
      publication: opened.publication,
      narrationSource: source,
      reflowEnvironment: reflow,
      onNavigationSettlement: outcome,
      onSettledLocatorChange: settled,
    };
    try {
      const reader = render(
        <ReaderPublicationContent
          {...props}
          preferences={DEFAULT_READER_PREFERENCES}
        />,
      );
      outcome.mockClear();
      fireEvent.click(
        within(openTableOfContents()).getByRole("button", {
          name: "Deep destination",
        }),
      );
      const destination = () =>
        screen.queryByRole("heading", { name: "Distant passage" });
      expect(destination()).toBeNull();
      reader.rerender(
        <ReaderPublicationContent
          {...props}
          preferences={{ ...DEFAULT_READER_PREFERENCES, textScale: "large" }}
        />,
      );
      act(() => reflow.flushAll());
      expect(destination()).toBeNull();
      expect(outcome).not.toHaveBeenCalled();
      expect(settled).not.toHaveBeenCalled();

      for (let turn = 0; turn < 3 && destination() === null; turn += 1) {
        act(() => {
          const scheduled = [...frames.values()];
          frames.clear();
          for (const callback of scheduled) callback(performance.now());
        });
      }
      expect(destination()).toHaveFocus();
      const expected = opened.publication.locators.at(-1)!.startLocator;
      expect(outcome).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          status: "settled",
          locator: expected,
          request: expect.any(Object),
        }),
        "chapter-navigation",
      );
      expect(settled).toHaveBeenCalledExactlyOnceWith(
        expected,
        "chapter-navigation",
      );
      fireEvent.click(
        screen.getByRole("button", {
          name: "Start narration here, heading 451",
        }),
      );
      expect(source.startLocators).toEqual([expected]);
    } finally {
      await opened.publication.close();
    }
  });

  it("routes narration-boundary requests through the same focus-safe reader placement", () => {
    const environment = new ManualReaderReflowEnvironment();
    const narrationSource = new ManualReaderNarrationSource();
    const onNavigationIntent = vi.fn();
    const onSettledLocatorChange = vi.fn();
    render(
      <ReaderPublicationContent
        publication={createPublication()}
        reflowEnvironment={environment}
        narrationSource={narrationSource}
        onNavigationIntent={onNavigationIntent}
        onSettledLocatorChange={onSettledLocatorChange}
      />,
    );

    act(() => {
      narrationSource.requestNavigation(
        Object.freeze({
          event: "next-segment",
          locator: CONTINUATION_LOCATED_BLOCK.startLocator,
        }),
      );
    });

    act(() => environment.flushAll());
    expect(onNavigationIntent).toHaveBeenCalledWith("narration-boundary");
    expect(
      screen.getByRole("heading", { level: 1, name: "Continuation" }),
    ).toHaveFocus();
    expect(onSettledLocatorChange).toHaveBeenCalledWith(
      CONTINUATION_LOCATED_BLOCK.startLocator,
      "narration-boundary",
    );
  });

  it("PN-03 rejected superseding intent retires an older pending placement", async () => {
    const publication = createPublication();
    vi.mocked(publication.resolveLocator).mockImplementation((input) => ({
      status: "exact",
      reason: "exact",
      locator: decodeReadingLocatorV1(input),
      locatedBlock: OPENING_LOCATED_BLOCK,
    }));
    const source = new ManualReaderNarrationSource();
    const environment = new ManualReaderReflowEnvironment();
    const settled = vi.fn();
    const outcome = vi.fn();
    const intent = vi
      .fn<() => void | Promise<void>>()
      .mockReturnValueOnce(undefined)
      .mockImplementationOnce(() =>
        Promise.reject(new Error("injected-containment-rejection")),
      );
    render(
      <ReaderPublicationContent
        publication={publication}
        narrationSource={source}
        reflowEnvironment={environment}
        onNavigationIntent={intent}
        onSettledLocatorChange={settled}
        onNavigationSettlement={outcome}
      />,
    );
    act(() =>
      source.requestNavigation({
        event: "next-segment",
        locator: decodeReadingLocatorV1({
          ...OPENING_LOCATED_BLOCK.startLocator,
          textOffsetCodePoints: 5,
        }),
      }),
    );
    await act(async () => {
      source.requestNavigation({
        event: "previous-segment",
        locator: decodeReadingLocatorV1({
          ...OPENING_LOCATED_BLOCK.startLocator,
          textOffsetCodePoints: 3,
        }),
      });
      await Promise.resolve();
    });
    act(() => environment.flushAll());
    expect(settled).not.toHaveBeenCalled();
    expect(outcome).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: "rejected" }),
      "narration-boundary",
    );
  });

  it("PN-02 late narrator attachment joins the current explicit request", async () => {
    const publication = createPublication();
    const narrator = new ProductNarrationCoordinator(
      publication,
      OPENING_LOCATED_BLOCK.startLocator,
    );
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    const props = { publication, onNavigationIntent: () => pending };
    const view = render(<ReaderPublicationContent {...props} />);
    try {
      fireEvent.click(screen.getByRole("button", { name: "Next chapter" }));
      view.rerender(
        <ReaderPublicationContent {...props} narrationSource={narrator} />,
      );
      expect(narrator.observe().navigation.settling).toBe(true);
      await act(async () => {
        release();
        await pending;
      });
      expect(narrator.observe().navigation.settling).toBe(false);
      expect(narrator.observe().navigation.canStart).toBe(true);
    } finally {
      view.unmount();
      await narrator.close();
    }
  });

  it("PN-03 reports injected resolver rejection without admitting the old location", () => {
    const narrationSource = new ManualReaderNarrationSource();
    const onNavigationIntent = vi.fn();
    const onSettledLocatorChange = vi.fn();
    const onNavigationSettlement = vi.fn();
    const unavailableLocator = decodeReadingLocatorV1({
      ...OPENING_LOCATED_BLOCK.startLocator,
      spineItemId: "spine:missing",
      spineItemIndex: 99,
    });
    render(
      <ReaderPublicationContent
        publication={createPublication()}
        narrationSource={narrationSource}
        onNavigationIntent={onNavigationIntent}
        onSettledLocatorChange={onSettledLocatorChange}
        onNavigationSettlement={onNavigationSettlement}
      />,
    );

    act(() => {
      narrationSource.requestNavigation(
        Object.freeze({
          event: "next-segment",
          locator: unavailableLocator,
        }),
      );
    });

    expect(onNavigationIntent).toHaveBeenCalledWith("narration-boundary");
    expect(onSettledLocatorChange).not.toHaveBeenCalled();
    expect(onNavigationSettlement).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: "rejected" }),
      "narration-boundary",
    );
    expect(
      screen.getByText("Navigation could not be completed."),
    ).toBeVisible();
  });

  it.each([false, true])(
    "R8-04 keyboard return focuses contents already open=%s without history changes",
    (alreadyOpen) => {
      const initialUrl = window.location.href;
      render(<ReaderPublicationContent publication={createPublication()} />);
      if (alreadyOpen)
        fireEvent.click(
          screen.getByRole("button", { name: "Show table of contents" }),
        );

      fireEvent.click(
        screen.getByRole("link", { name: "Skip to reader content" }),
      );
      expect(
        screen.getByRole("article", { name: "Current reading section" }),
      ).toHaveFocus();
      expect(window.location.href).toBe(initialUrl);

      fireEvent.click(
        screen.getByRole("link", { name: "Back to table of contents" }),
      );
      expect(
        screen.getByRole("navigation", { name: "Table of contents" }),
      ).toHaveFocus();
      expect(window.location.href).toBe(initialUrl);
    },
  );

  it("replaces and cleans active-document DOM locator registrations", () => {
    const mapper = new SemanticDomRangeMapper();
    const rendered = render(
      <ReaderPublicationContent
        publication={createPublication()}
        domRangeMapper={mapper}
      />,
    );

    expect(mapper.registrationCount).toBe(1);
    expect(mapper.rangeFor(OPENING_LOCATED_BLOCK, 7)).toBeDefined();
    expect(mapper.rangeFor(CONTINUATION_LOCATED_BLOCK, 0)).toBeUndefined();

    fireEvent.click(
      within(openTableOfContents()).getByRole("button", {
        name: "Continuation",
      }),
    );

    expect(mapper.registrationCount).toBe(1);
    expect(mapper.rangeFor(OPENING_LOCATED_BLOCK, 0)).toBeUndefined();
    expect(mapper.rangeFor(CONTINUATION_LOCATED_BLOCK, 12)).toBeDefined();

    rendered.unmount();
    expect(mapper.registrationCount).toBe(0);
  });

  it("computes book position from code points across chapters and skips zero-length containers", () => {
    const empty = {
      ...OPENING_LINK_LOCATED_BLOCK,
      textLengthCodePoints: createIndex(0),
    };
    const index = indexReadingProgress([
      OPENING_LOCATED_BLOCK,
      empty,
      CONTINUATION_LOCATED_BLOCK,
    ]);
    const last = CONTINUATION_LOCATED_BLOCK.startLocator;
    expect(index.chapterCount).toBe(2);
    expect(index.percent(OPENING_LOCATED_BLOCK.startLocator)).toBe(0);
    expect(index.percent(empty.startLocator)).toBe(36);
    expect(index.percent(last)).toBe(36);
    expect(
      index.percent({ ...last, textOffsetCodePoints: createIndex(1) }),
    ).toBe(42);
    expect(
      index.percent({ ...last, textOffsetCodePoints: createIndex(12) }),
    ).toBe(100);
    expect(
      index.percent({ ...last, textOffsetCodePoints: createIndex(13) }),
    ).toBeUndefined();
    expect(indexReadingProgress([]).percent(last)).toBeUndefined();
  });

  it.each(["playing", "paused"] as const)(
    "returns to a confirmed passage without seeking while %s and drops the action on Stop",
    (phase) => {
      const narration = new ManualReaderNarrationSource();
      const env = new ManualSegmentHighlightEnvironment();
      const onNavigationIntent = vi.fn();
      render(
        <ReaderPublicationContent
          publication={createPublication()}
          narrationSource={narration}
          segmentHighlightEnvironment={env}
          onNavigationIntent={onNavigationIntent}
        />,
      );
      act(() =>
        narration.start(entireLocatedBlockRange(OPENING_LOCATED_BLOCK), 0),
      );
      if (phase === "paused") act(() => narration.pause());
      const viewport = screen.getByRole("region", {
        name: "Publication reading viewport",
      });
      const action = () =>
        screen.queryByRole("button", { name: "Return to narration" });
      const range = env.highlighted;
      expect(action()).toBeNull();
      env.range = { top: -60, bottom: -44 };
      fireEvent.scroll(viewport);
      vi.spyOn(env, "scrollBy").mockImplementationOnce(() => {
        env.range = { top: 24, bottom: 40 };
      });
      const focusOwner =
        phase === "paused"
          ? action()!
          : screen.getByRole("button", { name: "Next chapter" });
      focusOwner.focus();
      fireEvent.click(action()!);
      expect(phase === "paused" ? viewport : focusOwner).toHaveFocus();
      expect(env.scrollBy).toHaveBeenCalledWith(viewport, -84);
      expect(action()).toBeNull();
      expect(narration.startLocators).toEqual([]);
      expect(onNavigationIntent).not.toHaveBeenCalled();
      expect(narration.observe().state?.phase).toBe(phase);
      expect(env.highlighted).toBe(range);
      env.range = { top: 120, bottom: 140 };
      fireEvent.scroll(viewport);
      expect(action()).toBeInTheDocument();
      if (phase === "paused") action()!.focus();
      act(() => narration.stop());
      expect(action()).toBeNull();
      expect(phase === "paused" ? viewport : focusOwner).toHaveFocus();
    },
  );

  it("projects audible segments across chapters without stealing focus or invoking user navigation", () => {
    const initialUrl = window.location.href;
    const narrationSource = new ManualReaderNarrationSource();
    const highlightEnvironment = new ManualSegmentHighlightEnvironment();
    render(
      <ReaderPublicationContent
        publication={createPublication()}
        narrationSource={narrationSource}
        segmentHighlightEnvironment={highlightEnvironment}
      />,
    );
    const focusOwner = screen.getByRole("button", {
      name: "Show table of contents",
    });
    focusOwner.focus();

    act(() => {
      narrationSource.start(entireLocatedBlockRange(OPENING_LOCATED_BLOCK), 0);
    });

    expect(highlightEnvironment.highlighted?.toString()).toBe("Opening");
    expect(focusOwner).toHaveFocus();
    expect(scrollIntoView).not.toHaveBeenCalled();

    act(() => {
      narrationSource.start(
        entireLocatedBlockRange(CONTINUATION_LOCATED_BLOCK),
        1,
      );
    });

    expect(
      screen.getByRole("heading", { level: 1, name: "Continuation" }),
    ).toBeInTheDocument();
    expect(highlightEnvironment.highlighted?.toString()).toBe("Continuation");
    expect(focusOwner).toHaveFocus();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(window.location.href).toBe(initialUrl);

    act(() => narrationSource.stop());
    expect(highlightEnvironment.highlighted).toBeUndefined();
  });

  it("SAC-01 revokes a completed materialized highlight before explicit chapter navigation", () => {
    const narrationSource = new ManualReaderNarrationSource();
    const highlightEnvironment = new ManualSegmentHighlightEnvironment();
    const onNavigationIntent = vi.fn();
    render(
      <ReaderPublicationContent
        publication={createPublication()}
        narrationSource={narrationSource}
        segmentHighlightEnvironment={highlightEnvironment}
        onNavigationIntent={onNavigationIntent}
      />,
    );
    act(() => {
      narrationSource.start(entireLocatedBlockRange(OPENING_LOCATED_BLOCK), 0);
      narrationSource.complete();
    });
    expect(highlightEnvironment.highlighted?.toString()).toBe("Opening");

    fireEvent.click(screen.getByRole("button", { name: "Next chapter" }));

    expect(onNavigationIntent).toHaveBeenCalledExactlyOnceWith(
      "chapter-navigation",
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "Continuation" }),
    ).toBeInTheDocument();
    expect(highlightEnvironment.highlighted).toBeUndefined();
    expect(narrationSource.startLocators).toEqual([]);
  });

  it("resumes visual progress after reopening a saved location in StrictMode", () => {
    const environment = new ManualVisualLocatorEnvironment();
    const reflow = new ManualReaderReflowEnvironment();
    const onChange = vi.fn();
    environment.rects.set("Opening", {
      top: 10,
      right: 210,
      bottom: 50,
      left: 10,
    });
    const { container } = render(
      <StrictMode>
        <ReaderPublicationContent
          publication={createPublication({ includeOpeningLinkLocator: true })}
          initialLocator={OPENING_LOCATED_BLOCK.startLocator}
          restoreInitialLocator
          reflowEnvironment={reflow}
          visualLocatorEnvironment={environment}
          onActiveLocatorChange={onChange}
        />
      </StrictMode>,
    );
    act(() => reflow.flushAll());
    expect(container.querySelector(".reader-progress")).toHaveTextContent(
      "0% of book",
    );
    environment.rects.set("Opening", {
      top: -40,
      right: 210,
      bottom: -10,
      left: 10,
    });
    environment.rects.set("Move to Continue", {
      top: 0,
      right: 210,
      bottom: 42,
      left: 10,
    });
    act(() => {
      environment.notify();
      environment.flush();
    });
    expect(onChange).toHaveBeenCalledWith(
      OPENING_LINK_LOCATED_BLOCK.startLocator,
    );
    expect(container.querySelector(".reader-progress")).toHaveTextContent(
      "20% of book",
    );
  });

  it("publishes passive canonical positions without focus or storage side effects", () => {
    const mapper = new SemanticDomRangeMapper();
    const environment = new ManualVisualLocatorEnvironment();
    const activeLocators: ReadingLocatorV1[] = [];
    const onActiveLocatorChange = vi.fn((locator: ReadingLocatorV1): void => {
      activeLocators.push(locator);
    });
    const onSettledLocatorChange = vi.fn();
    const storageWrite = vi.spyOn(Storage.prototype, "setItem");
    const publication = createPublication();
    publication.resolveLocator = vi.fn((input: unknown) => {
      const locator = decodeReadingLocatorV1(input);
      const locatedBlock =
        locator.spineItemIndex ===
        CONTINUATION_LOCATED_BLOCK.startLocator.spineItemIndex
          ? CONTINUATION_LOCATED_BLOCK
          : OPENING_LOCATED_BLOCK;
      return Object.freeze({
        status: "exact",
        reason: "exact",
        locator,
        locatedBlock,
      });
    });
    environment.rects.set("Opening", {
      top: 10,
      right: 210,
      bottom: 50,
      left: 10,
    });
    environment.rects.set("Move to Continue", {
      top: 60,
      right: 210,
      bottom: 90,
      left: 10,
    });

    render(
      <ReaderPublicationContent
        publication={publication}
        domRangeMapper={mapper}
        visualLocatorEnvironment={environment}
        onActiveLocatorChange={onActiveLocatorChange}
        onSettledLocatorChange={onSettledLocatorChange}
      />,
    );
    const continuationControl = within(openTableOfContents()).getByRole(
      "button",
      { name: "Continuation" },
    );
    continuationControl.focus();
    environment.range = mapper.rangeFor(OPENING_LOCATED_BLOCK, 4);
    act(() => environment.flush());

    expect(onActiveLocatorChange).toHaveBeenCalledTimes(1);
    expect(activeLocators[0]?.textOffsetCodePoints).toBe(4);
    expect(continuationControl).toHaveFocus();
    expect(storageWrite).not.toHaveBeenCalled();

    act(() => {
      environment.notify();
      environment.notify();
      environment.notify();
    });
    expect(environment.scheduleCount).toBe(2);
    act(() => environment.flush());
    expect(onActiveLocatorChange).toHaveBeenCalledTimes(1);

    scrollIntoView.mockImplementation(() => environment.notify());
    fireEvent.click(continuationControl);
    expect(
      screen.getByRole("heading", { level: 1, name: "Continuation" }),
    ).toHaveFocus();
    expect(environment.scheduleCount).toBe(3);
    expect(onSettledLocatorChange).toHaveBeenCalledTimes(1);
    expect(onSettledLocatorChange).toHaveBeenCalledWith(
      CONTINUATION_LOCATED_BLOCK.startLocator,
      "chapter-navigation",
    );
    expect(storageWrite).not.toHaveBeenCalled();
  });

  it("interrupts pending follow when scrollend precedes the only scroll event", () => {
    const roots = vi.spyOn(ActiveVisualLocatorTracker.prototype, "setRoot");
    const inspection = vi.spyOn(
      SegmentHighlightController.prototype,
      "manualInspection",
    );
    const { container } = render(
      <ReaderPublicationContent
        publication={createPublication()}
        visualLocatorEnvironment={new ManualVisualLocatorEnvironment()}
      />,
    );
    const viewport = container.querySelector<HTMLElement>(".reader-viewport")!;
    const tracker = roots.mock.contexts.at(-1) as ActiveVisualLocatorTracker;
    // Supply the trusted intent directly. Synthetic key presses are ignored.
    tracker.noteManualScrollIntent();
    viewport.scrollTop = 25;
    fireEvent(viewport, new Event("scrollend"));
    expect(inspection).toHaveBeenCalledOnce();
    fireEvent.scroll(viewport);
    viewport.scrollTop = 50;
    fireEvent.scroll(viewport);
    expect(inspection).toHaveBeenCalledOnce();
  });

  it("reports the actual viewport during narration without input classification", () => {
    const mapper = new SemanticDomRangeMapper();
    const environment = new ManualVisualLocatorEnvironment();
    const narrationSource = new ManualReaderNarrationSource();
    const onActiveLocatorChange = vi.fn();
    const publication = createPublication();
    publication.resolveLocator = vi.fn((input: unknown) => {
      const locator = decodeReadingLocatorV1(input);
      return Object.freeze({
        status: "exact",
        reason: "exact",
        locator,
        locatedBlock: OPENING_LOCATED_BLOCK,
      });
    });
    const { container } = render(
      <ReaderPublicationContent
        publication={publication}
        domRangeMapper={mapper}
        visualLocatorEnvironment={environment}
        narrationSource={narrationSource}
        segmentHighlightEnvironment={new ManualSegmentHighlightEnvironment()}
        onActiveLocatorChange={onActiveLocatorChange}
      />,
    );
    environment.rects.set("Opening", {
      top: 10,
      right: 210,
      bottom: 50,
      left: 10,
    });
    act(() => {
      environment.flush();
      narrationSource.start(entireLocatedBlockRange(OPENING_LOCATED_BLOCK), 0);
    });
    environment.range = mapper.rangeFor(OPENING_LOCATED_BLOCK, 4);

    environment.rects.set("Opening", {
      top: 2,
      right: 210,
      bottom: 42,
      left: 10,
    });

    act(() => {
      environment.notify();
      environment.flush();
    });
    expect(onActiveLocatorChange).toHaveBeenCalledOnce();
    expect(onActiveLocatorChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ textOffsetCodePoints: 4 }),
    );

    fireEvent.keyDown(container.querySelector(".reader-content")!, {
      key: "PageDown",
    });
    environment.range = mapper.rangeFor(OPENING_LOCATED_BLOCK, 6);
    act(() => {
      environment.notify();
      environment.flush();
    });
    expect(onActiveLocatorChange).toHaveBeenCalledTimes(2);
    expect(onActiveLocatorChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ textOffsetCodePoints: 6 }),
    );
  });

  it.each(["initial", "corrective", "clamped", "missing geometry"] as const)(
    "five-pass 5.1 handles a late scroll after a %s follow",
    (follow) => {
      const mapper = new SemanticDomRangeMapper();
      const visual = new ManualVisualLocatorEnvironment();
      const highlight = new ManualSegmentHighlightEnvironment();
      const narration = new ManualReaderNarrationSource();
      const onActiveLocatorChange = vi.fn();
      const publication = createPublication();
      publication.resolveLocator = vi.fn((input: unknown) => ({
        status: "exact" as const,
        reason: "exact" as const,
        locator: decodeReadingLocatorV1(input),
        locatedBlock: OPENING_LOCATED_BLOCK,
      }));
      const visible = { top: 10, right: 210, bottom: 50, left: 10 };
      const { container } = render(
        <ReaderPublicationContent
          publication={publication}
          domRangeMapper={mapper}
          visualLocatorEnvironment={visual}
          narrationSource={narration}
          segmentHighlightEnvironment={highlight}
          onActiveLocatorChange={onActiveLocatorChange}
        />,
      );
      const root = container.querySelector<HTMLElement>(".reader-viewport")!;
      root.scrollTop = 10;
      visual.rects.set("Opening", visible);
      visual.range = mapper.rangeFor(OPENING_LOCATED_BLOCK, 4);
      const notifyScroll = () =>
        act(() => {
          visual.notify();
          visual.flush();
        });
      notifyScroll();
      expect(onActiveLocatorChange).toHaveBeenCalledWith(
        expect.objectContaining({ textOffsetCodePoints: 4 }),
      );
      onActiveLocatorChange.mockClear();

      highlight.range = { top: 180, bottom: 200 };
      vi.spyOn(highlight, "scrollBy").mockImplementation((viewport, top) => {
        highlight.scrolls.push(top);
        if (follow !== "clamped") viewport.scrollTop += top;
        if (follow === "missing geometry") visual.rects.delete("Opening");
      });
      const range = decodeLocatorRangeV1({
        ...entireLocatedBlockRange(OPENING_LOCATED_BLOCK),
        start: {
          ...OPENING_LOCATED_BLOCK.startLocator,
          textOffsetCodePoints: 2,
        },
      });
      act(() => narration.start(range, 0));
      expect(highlight.scheduled).toHaveLength(1);
      if (follow === "corrective") act(() => highlight.scheduled.shift()!());
      expect(highlight.scrolls).toHaveLength(follow === "corrective" ? 2 : 1);
      act(() => narration.stop());
      expect(highlight.scheduled).toHaveLength(0);
      visual.rects.set("Opening", visible);
      visual.range = mapper.rangeFor(OPENING_LOCATED_BLOCK, 1);
      notifyScroll();
      if (follow === "clamped" || follow === "missing geometry") {
        expect(onActiveLocatorChange).toHaveBeenCalledExactlyOnceWith(
          expect.objectContaining({ textOffsetCodePoints: 1 }),
        );
      } else {
        expect(onActiveLocatorChange).not.toHaveBeenCalled();
      }

      root.scrollTop += 1;
      visual.range = mapper.rangeFor(OPENING_LOCATED_BLOCK, 6);
      notifyScroll();
      expect(onActiveLocatorChange).toHaveBeenLastCalledWith(
        expect.objectContaining({ textOffsetCodePoints: 6 }),
      );
    },
  );

  it("RAC-01 publishes passive positions and reflow settlement only to current callbacks", () => {
    const publication = createPublication();
    publication.resolveLocator = vi.fn((input: unknown) => ({
      status: "exact" as const,
      reason: "exact" as const,
      locator: decodeReadingLocatorV1(input),
      locatedBlock: OPENING_LOCATED_BLOCK,
    }));
    const mapper = new SemanticDomRangeMapper();
    const visual = new ManualVisualLocatorEnvironment();
    const reflow = new ManualReaderReflowEnvironment();
    const oldActive = vi.fn();
    const newActive = vi.fn();
    const oldSettled = vi.fn();
    const newSettled = vi.fn();
    const oldNavigation = vi.fn();
    const newNavigation = vi.fn();
    visual.rects.set("Opening", { top: 10, right: 210, bottom: 50, left: 10 });
    const props = {
      publication,
      domRangeMapper: mapper,
      visualLocatorEnvironment: visual,
      reflowEnvironment: reflow,
    };
    const view = render(
      <ReaderPublicationContent
        {...props}
        preferences={DEFAULT_READER_PREFERENCES}
        onActiveLocatorChange={oldActive}
        onSettledLocatorChange={oldSettled}
        onNavigationSettlement={oldNavigation}
      />,
    );
    view.rerender(
      <ReaderPublicationContent
        {...props}
        preferences={DEFAULT_READER_PREFERENCES}
        onActiveLocatorChange={newActive}
        onSettledLocatorChange={newSettled}
        onNavigationSettlement={newNavigation}
      />,
    );
    visual.range = mapper.rangeFor(OPENING_LOCATED_BLOCK, 4);
    act(() => visual.flush());
    expect(newActive).toHaveBeenCalledOnce();
    expect(oldActive).not.toHaveBeenCalled();
    view.rerender(
      <ReaderPublicationContent
        {...props}
        preferences={{ ...DEFAULT_READER_PREFERENCES, textScale: "large" }}
        onActiveLocatorChange={newActive}
        onSettledLocatorChange={newSettled}
        onNavigationSettlement={newNavigation}
      />,
    );
    act(() => reflow.flushAll());
    expect(newSettled).toHaveBeenCalledOnce();
    expect(newNavigation).toHaveBeenCalledOnce();
    expect(oldSettled).not.toHaveBeenCalled();
    expect(oldNavigation).not.toHaveBeenCalled();
  });

  it.each(["segment-started", "segment-completed"] as const)(
    "R7-04 audible %s supersedes pending preference restoration",
    (kind) => {
      const updates = vi.spyOn(
        ReaderNavigationCoordinator.prototype,
        "updateActiveVisualLocator",
      );
      const publication = createPublication({
        includeOpeningLinkLocator: true,
      });
      const source = new ManualReaderNarrationSource();
      const reflow = new ManualReaderReflowEnvironment();
      const highlight = new ManualSegmentHighlightEnvironment();
      const settled = vi.fn();
      const props = {
        publication,
        narrationSource: source,
        reflowEnvironment: reflow,
        segmentHighlightEnvironment: highlight,
        onSettledLocatorChange: settled,
      };
      const rendered = render(
        <ReaderPublicationContent
          {...props}
          preferences={DEFAULT_READER_PREFERENCES}
        />,
      );
      const range = entireLocatedBlockRange(OPENING_LINK_LOCATED_BLOCK);
      if (kind === "segment-completed") act(() => source.start(range, 1));
      rendered.rerender(
        <ReaderPublicationContent
          {...props}
          preferences={{ ...DEFAULT_READER_PREFERENCES, textScale: "large" }}
        />,
      );
      act(() => {
        if (kind === "segment-started") source.start(range, 1);
        else
          source.emit({
            kind,
            observedAtMs: 500,
            sessionId: "session:reader-highlight",
            generationId: "generation:reader-highlight",
            segmentId: "segment:reader-highlight-1",
            sequence: 1,
            sourceRange: range,
            playedSampleFrames: 24_000,
            sampleCountSamples: 24_000,
          });
      });
      act(() => reflow.flushAll());
      expect(settled).not.toHaveBeenCalled();
      const navigation = updates.mock.contexts.at(-1) as
        ReaderNavigationCoordinator | undefined;
      expect(navigation?.state.activeLocator).toEqual(
        kind === "segment-started" ? range.start : range.end,
      );
      expect(highlight.highlighted?.toString()).toBe("Move to Continue");
    },
  );

  it("publishes the canonical locator only after preference reflow settles", () => {
    const reflowEnvironment = new ManualReaderReflowEnvironment();
    const onSettledLocatorChange = vi.fn();

    const rendered = render(
      <ReaderPublicationContent
        publication={createPublication()}
        preferences={DEFAULT_READER_PREFERENCES}
        reflowEnvironment={reflowEnvironment}
        onSettledLocatorChange={onSettledLocatorChange}
      />,
    );
    rendered.rerender(
      <ReaderPublicationContent
        publication={createPublication()}
        preferences={{ ...DEFAULT_READER_PREFERENCES, textScale: "large" }}
        reflowEnvironment={reflowEnvironment}
        onSettledLocatorChange={onSettledLocatorChange}
      />,
    );
    expect(onSettledLocatorChange).not.toHaveBeenCalled();

    act(() => reflowEnvironment.flushAll());

    expect(onSettledLocatorChange).toHaveBeenCalledTimes(1);
    expect(onSettledLocatorChange).toHaveBeenCalledWith(
      OPENING_LOCATED_BLOCK.startLocator,
      "reflow",
    );
  });

  it("keeps package targets out of application-owned skip identifiers and browser history", () => {
    const initialUrl = window.location.href;
    const { container } = render(
      <ReaderPublicationContent publication={createPublication()} />,
    );

    fireEvent.click(
      within(openTableOfContents()).getByRole("button", {
        name: "Continuation",
      }),
    );

    expect(
      Array.from(container.querySelectorAll("a")).map((link) =>
        link.textContent?.trim(),
      ),
    ).toEqual(["Skip to reader content", "Back to table of contents"]);
    expect(
      Array.from(container.querySelectorAll("a")).every((link) =>
        link.getAttribute("href")?.startsWith("#"),
      ),
    ).toBe(true);
    expect(
      Array.from(container.querySelectorAll("[id]")).every(
        (element) => element.id !== CONTINUATION_FRAGMENT,
      ),
    ).toBe(true);
    expect(container.innerHTML).not.toContain(CONTINUATION_FRAGMENT);
    expect(window.location.href).toBe(initialUrl);
  });

  it("settles a cold saved passage only with the latest complete font pair", async () => {
    const original = Object.getOwnPropertyDescriptor(document, "fonts");
    const loads = new Map<string, () => void>();
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: {
        load: (name: string) =>
          new Promise((resolve) => {
            loads.set(name, () => resolve([{}]));
          }),
      },
    });
    try {
      const environment = new ManualReaderReflowEnvironment();
      const settled = vi.fn();
      const props = {
        publication: createPublication(),
        initialLocator: OPENING_LOCATED_BLOCK.startLocator,
        restoreInitialLocator: true,
        reflowEnvironment: environment,
        onInitialRestorationSettled: settled,
      };
      const reader = (fontFamily: "literata" | "eb-garamond") => (
        <ReaderPublicationContent
          {...props}
          preferences={{ ...DEFAULT_READER_PREFERENCES, fontFamily }}
        />
      );
      const view = render(reader("literata"));
      const content = view.container.querySelector(".semantic-reader");
      view.rerender(reader("eb-garamond"));
      await act(async () => {
        loads.get('16px "EB Garamond"')!();
      });
      act(() => environment.flushAll());
      expect(settled).not.toHaveBeenCalled();
      expect(content).toHaveAttribute("data-reader-font-family", "georgia");
      await act(async () => {
        loads.get('italic 16px "EB Garamond"')!();
      });
      act(() => environment.flushAll());
      expect(settled).toHaveBeenCalledExactlyOnceWith({
        status: "settled",
        locator: props.initialLocator,
      });
      await act(async () => {
        loads.get('16px "Literata"')!();
        loads.get('italic 16px "Literata"')!();
      });
      act(() => environment.flushAll());
      expect(content).toHaveAttribute("data-reader-font-family", "eb-garamond");
      expect(settled).toHaveBeenCalledTimes(1);
    } finally {
      if (original) Object.defineProperty(document, "fonts", original);
      else Reflect.deleteProperty(document, "fonts");
    }
  });

  it("retires a timed-out fallback before retrying the same font", async () => {
    const original = Object.getOwnPropertyDescriptor(document, "fonts");
    const releases: (() => void)[] = [];
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: {
        load: () =>
          new Promise((resolve) => releases.push(() => resolve([{}]))),
      },
    });
    vi.useFakeTimers();
    try {
      const publication = createPublication();
      const onFontFallbackChange = vi.fn();
      const reader = (fontFamily: "literata" | "georgia") => (
        <ReaderPublicationContent
          publication={publication}
          preferences={{ ...DEFAULT_READER_PREFERENCES, fontFamily }}
          onFontFallbackChange={onFontFallbackChange}
          reflowEnvironment={new ManualReaderReflowEnvironment()}
        />
      );
      const view = render(reader("literata"));
      expect(onFontFallbackChange).not.toHaveBeenCalled();
      act(() => {
        vi.advanceTimersByTime(3000);
      });
      expect(onFontFallbackChange).toHaveBeenCalledExactlyOnceWith(true);
      view.rerender(reader("georgia"));
      view.rerender(reader("literata"));
      await act(async () =>
        releases.splice(0, 2).forEach((release) => release()),
      );
      expect(onFontFallbackChange.mock.calls).toEqual([[true], [false]]);
      const root = view.container.querySelector(".semantic-reader");
      expect(root).toHaveAttribute("data-reader-font-family", "georgia");
      await act(async () => releases.forEach((release) => release()));
      expect(root).toHaveAttribute("data-reader-font-family", "literata");
      expect(onFontFallbackChange).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
      if (original) Object.defineProperty(document, "fonts", original);
      else Reflect.deleteProperty(document, "fonts");
    }
  });

  it("keeps appearance controls outside the viewport and applies controlled layout tokens without persistence", () => {
    const storageWrite = vi.spyOn(Storage.prototype, "setItem");
    const publication = createPublication();
    const rendered = render(
      <ReaderPublicationContent
        publication={publication}
        preferences={DEFAULT_READER_PREFERENCES}
      />,
    );
    const { container } = rendered;
    const reader = container.querySelector(".semantic-reader");

    expect(
      screen.queryByRole("group", { name: "Reader appearance" }),
    ).not.toBeInTheDocument();
    expect(reader).toHaveAttribute("data-reader-mode", "continuous");
    expect(reader).toHaveAttribute("data-reader-text-scale", "standard");
    expect(reader).toHaveAttribute("data-reader-line-spacing", "comfortable");
    expect(reader).toHaveAttribute("data-reader-content-width", "standard");
    expect(reader).toHaveAttribute("data-reader-theme", "system");

    rendered.rerender(
      <ReaderPublicationContent
        publication={publication}
        preferences={{
          schemaVersion: 2,
          fontFamily: "georgia",
          textScale: "extra-large",
          lineSpacing: "spacious",
          contentWidth: "wide",
          theme: "dark",
        }}
      />,
    );

    expect(reader).toHaveAttribute("data-reader-text-scale", "extra-large");
    expect(reader).toHaveAttribute("data-reader-line-spacing", "spacious");
    expect(reader).toHaveAttribute("data-reader-content-width", "wide");
    expect(reader).toHaveAttribute("data-reader-theme", "dark");
    expect(reader).not.toHaveAttribute("style");
    expect(storageWrite).not.toHaveBeenCalled();
  });

  it("uses an explicit canonical leaf action while ordinary publication clicks remain inert", () => {
    const narrationSource = new ManualReaderNarrationSource();
    const { container, unmount } = render(
      <ReaderPublicationContent
        publication={createPublication()}
        narrationSource={narrationSource}
      />,
    );

    const preview = screen.getByRole("button", {
      name: "Start narration here, heading 1",
    });
    expect(
      container.querySelectorAll('.paragraph-leaf[tabindex="0"]'),
    ).toHaveLength(1);
    fireEvent.click(screen.getByRole("heading", { name: "Opening" }));
    expect(narrationSource.startLocators).toEqual([]);

    act(() => preview.focus());
    const help = () => container.querySelector(".paragraph-leaf-help");
    expect(help()).toHaveTextContent("Start narration here");
    fireEvent.click(preview);

    expect(narrationSource.startLocators).toEqual([
      OPENING_LOCATED_BLOCK.startLocator,
    ]);
    const preparing = screen.getByRole("button", {
      name: "Restart heading 1, preparing",
    });
    act(() => preparing.blur());
    act(() => preparing.focus());
    expect(help()).toHaveTextContent("Preparing…");
    expect(preparing.querySelector(".paragraph-leaf-state")).toBeNull();
    expect(
      container.querySelectorAll('.paragraph-leaf[tabindex="0"]'),
    ).toHaveLength(1);

    act(() => {
      narrationSource.start(entireLocatedBlockRange(OPENING_LOCATED_BLOCK), 0);
    });
    const audible = screen.getByRole("button", {
      name: "Restart heading 1, narrating",
    });
    expect(audible).toHaveAttribute("aria-current", "true");
    act(() => audible.blur());
    act(() => audible.focus());
    expect(help()).toHaveTextContent("Narrating");
    expect(audible.querySelector(".paragraph-leaf-state")).toBeNull();

    act(() => narrationSource.setAvailability("check-failed"));
    expect(audible).toBeInTheDocument();
    expect(audible).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(audible);
    expect(narrationSource.startLocators).toHaveLength(1);
    act(() => narrationSource.setAvailability("available"));
    expect(audible).not.toHaveAttribute("aria-disabled");

    act(() => {
      narrationSource.emit(
        Object.freeze({
          kind: "segment-completed",
          observedAtMs: 500,
          sessionId: "session:reader-highlight",
          generationId: "generation:reader-highlight",
          segmentId: "segment:stale",
          sequence: 1,
          sourceRange: entireLocatedBlockRange(CONTINUATION_LOCATED_BLOCK),
          playedSampleFrames: 24_000,
          sampleCountSamples: 24_000,
        }),
      );
    });
    expect(
      screen.getByRole("button", { name: "Restart heading 1, narrating" }),
    ).toHaveAttribute("aria-current", "true");

    act(() => narrationSource.stop());
    const checkpoint = screen.getByRole("button", {
      name: "Restart heading 1, saved",
    });
    expect(checkpoint).not.toHaveAttribute("aria-current");
    act(() => checkpoint.blur());
    act(() => checkpoint.focus());
    expect(help()).toHaveTextContent("Restart paragraph");
    expect(checkpoint.querySelector(".paragraph-leaf-state")).toBeNull();
    expect(
      container.querySelectorAll('.paragraph-leaf[tabindex="0"]'),
    ).toHaveLength(1);

    expect(narrationSource.stateListenerCount).toBe(2);
    expect(narrationSource.progressListenerCount).toBe(2);
    unmount();
    expect(narrationSource.stateListenerCount).toBe(0);
    expect(narrationSource.progressListenerCount).toBe(0);
  });

  it("VF-0164 marks a mounted paragraph action unavailable until its navigation settles", async () => {
    const narrationSource = new ManualReaderNarrationSource();
    let releaseNavigation = (): void => {};
    const pendingNavigation = new Promise<void>((resolve) => {
      releaseNavigation = resolve;
    });
    render(
      <ReaderPublicationContent
        publication={createPublication()}
        narrationSource={narrationSource}
        onNavigationIntent={(event) =>
          event === "chapter-navigation" ? pendingNavigation : undefined
        }
      />,
    );
    const leaf = screen.getByRole("button", {
      name: "Start narration here, heading 1",
    });
    fireEvent.click(
      within(openTableOfContents()).getByRole("button", {
        name: "Continuation",
      }),
    );
    act(() => leaf.focus());
    expect(leaf).toHaveFocus();
    expect(leaf).toHaveAttribute("aria-disabled", "true");
    expect(leaf).toHaveAttribute("data-placement-pending", "true");
    fireEvent.click(leaf);
    fireEvent.keyDown(leaf, { key: "Enter" });
    fireEvent.click(leaf);
    expect(narrationSource.startLocators).toEqual([]);

    await act(async () => releaseNavigation());
    const placedLeaf = screen.getByRole("button", {
      name: "Start narration here, heading 1",
    });
    expect(placedLeaf).not.toHaveAttribute("aria-disabled");
    expect(placedLeaf).not.toHaveAttribute("data-placement-pending");
    fireEvent.click(placedLeaf);
    expect(narrationSource.startLocators).toEqual([
      CONTINUATION_LOCATED_BLOCK.startLocator,
    ]);
  });

  it("retargets the selectable leaf to the visible paragraph without restarting active narration", () => {
    const mapper = new SemanticDomRangeMapper();
    const environment = new ManualVisualLocatorEnvironment();
    const narrationSource = new ManualReaderNarrationSource();
    render(
      <ReaderPublicationContent
        publication={createPublication({ includeOpeningLinkLocator: true })}
        domRangeMapper={mapper}
        visualLocatorEnvironment={environment}
        narrationSource={narrationSource}
        segmentHighlightEnvironment={new ManualSegmentHighlightEnvironment()}
      />,
    );
    environment.rects.set("Opening", {
      top: 10,
      right: 210,
      bottom: 40,
      left: 10,
    });
    environment.rects.set("Move to Continue", {
      top: 60,
      right: 210,
      bottom: 90,
      left: 10,
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "Start narration here, heading 1",
      }),
    );
    act(() => {
      narrationSource.start(entireLocatedBlockRange(OPENING_LOCATED_BLOCK), 0);
    });
    expect(narrationSource.startLocators).toEqual([
      OPENING_LOCATED_BLOCK.startLocator,
    ]);

    environment.rects.set("Opening", {
      top: -60,
      right: 210,
      bottom: -30,
      left: 10,
    });
    environment.rects.set("Move to Continue", {
      top: 10,
      right: 210,
      bottom: 50,
      left: 10,
    });
    environment.range = mapper.rangeFor(OPENING_LINK_LOCATED_BLOCK, 4);
    act(() => {
      environment.notify();
      environment.flush();
    });

    expect(narrationSource.startLocators).toHaveLength(1);
    const retargetedLeaf = screen.getByRole("button", {
      name: "Start narration here, paragraph 2",
    });
    fireEvent.click(retargetedLeaf);

    expect(narrationSource.startLocators).toEqual([
      OPENING_LOCATED_BLOCK.startLocator,
      OPENING_LINK_LOCATED_BLOCK.startLocator,
    ]);
  });

  it("previews a hovered paragraph leaf without treating pointer movement as narration", () => {
    const narrationSource = new ManualReaderNarrationSource();
    const { container } = render(
      <ReaderPublicationContent
        publication={createPublication({ includeOpeningLinkLocator: true })}
        narrationSource={narrationSource}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Start narration here, heading 1",
      }),
    );
    act(() => {
      narrationSource.start(entireLocatedBlockRange(OPENING_LOCATED_BLOCK), 0);
    });
    const paragraph = container.querySelector(".semantic-document p");
    const readerContent = container.querySelector(".reader-content");
    if (paragraph === null || readerContent === null) {
      throw new Error("expected the synthetic reader paragraph");
    }

    fireEvent.pointerOver(paragraph);

    expect(narrationSource.startLocators).toEqual([
      OPENING_LOCATED_BLOCK.startLocator,
    ]);
    expect(
      screen.getByRole("button", {
        name: "Start narration here, paragraph 2",
      }),
    ).toHaveAttribute("data-leaf-state", "preview");

    fireEvent.pointerLeave(readerContent);
    expect(
      screen.getByRole("button", {
        name: "Restart heading 1, narrating",
      }),
    ).toHaveAttribute("aria-current", "true");

    fireEvent.pointerOver(paragraph);
    const previewLeaf = screen.getByRole("button", {
      name: "Start narration here, paragraph 2",
    });
    fireEvent.pointerOver(readerContent);
    expect(previewLeaf).toHaveAttribute("data-leaf-state", "preview");
    fireEvent.pointerOver(previewLeaf);
    expect(previewLeaf).toHaveAttribute("data-leaf-state", "preview");
    fireEvent.click(previewLeaf);
    expect(narrationSource.startLocators).toEqual([
      OPENING_LOCATED_BLOCK.startLocator,
      OPENING_LINK_LOCATED_BLOCK.startLocator,
    ]);
  });

  it("projects a restored stable locator as the bounded stopped checkpoint", () => {
    render(
      <ReaderPublicationContent
        publication={createPublication()}
        initialLocator={CONTINUATION_LOCATED_BLOCK.startLocator}
        narrationSource={new ManualReaderNarrationSource()}
      />,
    );

    expect(
      screen.getByRole("button", {
        name: "Restart heading 1, saved",
      }),
    ).toHaveAttribute("data-leaf-state", "checkpoint");
  });

  it.each(["pointer", "focus"] as const)(
    "five-pass 5.2 retains the %s paragraph target while the visible position advances",
    (owner) => {
      const narration = Object.assign(new ManualReaderNarrationSource(), {
        updateVisibleLocator: vi.fn(),
      });
      const highlight = new ManualSegmentHighlightEnvironment();
      const { container } = render(
        <ReaderPublicationContent
          publication={createPublication({ includeOpeningLinkLocator: true })}
          narrationSource={narration}
          segmentHighlightEnvironment={highlight}
        />,
      );
      const paragraph = container.querySelector(".semantic-document p")!;
      const reader = container.querySelector(".reader-content")!;
      const chapter = screen.getByRole("button", { name: "Next chapter" });
      const a = OPENING_LOCATED_BLOCK.startLocator;
      const advance = (offset: number) => {
        const start = decodeReadingLocatorV1({
          ...a,
          textOffsetCodePoints: offset,
        });
        act(() =>
          narration.start(
            decodeLocatorRangeV1({
              ...entireLocatedBlockRange(OPENING_LOCATED_BLOCK),
              start,
            }),
            offset,
          ),
        );
        expect(narration.updateVisibleLocator).toHaveBeenLastCalledWith(start);
        expect(highlight.scrolls).toEqual([]);
      };
      const placePreview = () => {
        fireEvent.pointerOver(paragraph);
        const leaf = screen.getByRole("button", {
          name: "Start narration here, paragraph 2",
        });
        if (owner === "focus") {
          act(() => leaf.focus());
          fireEvent.pointerLeave(reader);
        }
        return leaf;
      };
      advance(0);
      const leaf = placePreview();
      advance(2);
      expect(leaf).toHaveAttribute("data-leaf-state", "preview");
      if (owner === "focus") {
        expect(leaf).toHaveFocus();
        act(() => chapter.focus());
      } else {
        fireEvent.pointerLeave(reader);
      }
      expect(leaf).toHaveAttribute("data-leaf-state", "audible");

      const next = placePreview();
      advance(4);
      expect(next).toHaveAttribute("data-leaf-state", "preview");
      fireEvent.click(next);
      expect(narration.startLocators).toEqual([
        OPENING_LINK_LOCATED_BLOCK.startLocator,
      ]);
    },
  );

  it("five-pass 5.2 releases paragraph placement on document replacement and disposal", () => {
    const narration = new ManualReaderNarrationSource();
    const { container, unmount } = render(
      <ReaderPublicationContent
        publication={createPublication({ includeOpeningLinkLocator: true })}
        narrationSource={narration}
      />,
    );
    fireEvent.pointerOver(container.querySelector(".semantic-document p")!);
    const leaf = screen.getByRole("button", {
      name: "Start narration here, paragraph 2",
    });
    act(() => leaf.focus());
    expect(leaf).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Next chapter" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Start narration here, heading 1" }),
    );
    expect(narration.startLocators).toEqual([
      CONTINUATION_LOCATED_BLOCK.startLocator,
    ]);
    unmount();
    expect(narration.stateListenerCount).toBe(0);
    expect(narration.progressListenerCount).toBe(0);

    const reopened = new ManualReaderNarrationSource();
    render(
      <ReaderPublicationContent
        publication={createPublication({ includeOpeningLinkLocator: true })}
        narrationSource={reopened}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Start narration here, heading 1" }),
    );
    expect(reopened.startLocators).toEqual([
      OPENING_LOCATED_BLOCK.startLocator,
    ]);
  });

  it.each(["keyboard", "pointer", "touch"] as const)(
    "offers the same canonical leaf action to %s input",
    (input) => {
      const narrationSource = new ManualReaderNarrationSource();
      render(
        <ReaderPublicationContent
          publication={createPublication()}
          narrationSource={narrationSource}
        />,
      );
      const leaf = screen.getByRole("button", {
        name: "Start narration here, heading 1",
      });

      if (input === "keyboard") {
        leaf.focus();
        fireEvent.keyDown(leaf, { key: "Enter" });
      } else if (input === "pointer") {
        fireEvent.pointerDown(leaf);
      } else {
        fireEvent.touchStart(leaf);
      }
      fireEvent.click(leaf);

      expect(narrationSource.startLocators).toEqual([
        OPENING_LOCATED_BLOCK.startLocator,
      ]);
    },
  );

  it("keeps the bounded leaf available through the StrictMode mount probe", () => {
    render(
      <StrictMode>
        <ReaderPublicationContent
          publication={createPublication()}
          narrationSource={new ManualReaderNarrationSource()}
        />
      </StrictMode>,
    );

    expect(
      screen.getByRole("button", {
        name: "Start narration here, heading 1",
      }),
    ).toBeInTheDocument();
  });

  it("B04 stops automatic audible follow into an unavailable chapter and recovers without restarting", async () => {
    const narrationSource = new ManualReaderNarrationSource();
    const highlightEnvironment = new ManualSegmentHighlightEnvironment();
    const settled = vi.fn();
    const outcome = vi.fn((result: { status: string }) => {
      if (result.status === "unavailable") narrationSource.stop();
    });
    render(
      <ReaderPublicationContent
        publication={createPublication({
          continuationDocument: {
            ...CONTINUATION_DOCUMENT,
            blocks: [
              CONTINUATION_HEADING,
              ...Array.from({ length: 10_000 }, () => ({
                kind: "paragraph" as const,
                children: [text("Synthetic oversized content")],
              })),
            ],
          },
        })}
        narrationSource={narrationSource}
        segmentHighlightEnvironment={highlightEnvironment}
        onNavigationIntent={async () => undefined}
        onSettledLocatorChange={settled}
        onNavigationSettlement={outcome}
      />,
    );
    act(() =>
      narrationSource.start(entireLocatedBlockRange(OPENING_LOCATED_BLOCK), 0),
    );
    expect(highlightEnvironment.highlighted?.toString()).toBe("Opening");
    act(() =>
      narrationSource.start(
        entireLocatedBlockRange(CONTINUATION_LOCATED_BLOCK),
        1,
      ),
    );
    expect(
      screen.getByRole("heading", { name: "Reading section unavailable" }),
    ).toBeInTheDocument();
    expect(outcome).toHaveBeenCalledWith(
      { status: "unavailable", reason: "chapter-too-large" },
      "narration-boundary",
    );
    expect(settled).not.toHaveBeenCalled();
    expect(highlightEnvironment.highlighted).toBeUndefined();
    expect(narrationSource.observe().state?.phase).toBe("stopped");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Previous chapter" }));
    });
    expect(outcome).toHaveBeenLastCalledWith(
      expect.objectContaining({
        status: "settled",
        locator: expect.objectContaining({ schemaVersion: 1 }),
      }),
      "chapter-navigation",
    );
    expect(narrationSource.observe().state?.phase).toBe("stopped");
    expect(narrationSource.startLocators).toEqual([]);
  });

  it.each([false, true])(
    "RIA-01 replays current availability on late attachment (initial oversized=%s)",
    async (initialOversized) => {
      const publication = createPublication({
        continuationDocument: {
          ...CONTINUATION_DOCUMENT,
          blocks: [
            CONTINUATION_HEADING,
            ...Array.from({ length: 10_000 }, () => ({
              kind: "paragraph" as const,
              children: [text("Synthetic oversized content")],
            })),
          ],
        },
      });
      const settled = vi.fn();
      const outcome = vi.fn();
      const props = {
        publication,
        ...(initialOversized
          ? { initialLocator: CONTINUATION_LOCATED_BLOCK.startLocator }
          : {}),
        onSettledLocatorChange: settled,
        onNavigationSettlement: outcome,
      };
      const view = render(<ReaderPublicationContent {...props} />);
      if (!initialOversized)
        await act(async () => {
          fireEvent.click(screen.getByRole("button", { name: "Next chapter" }));
        });
      expect(
        screen.getByRole("heading", { name: "Reading section unavailable" }),
      ).toBeInTheDocument();
      settled.mockClear();
      outcome.mockClear();
      const source = new ManualReaderNarrationSource();
      view.rerender(
        <ReaderPublicationContent {...props} narrationSource={source} />,
      );
      expect(outcome).toHaveBeenLastCalledWith(
        { status: "unavailable", reason: "chapter-too-large" },
        "reflow",
      );
      expect(settled).not.toHaveBeenCalled();
      expect(source.startLocators).toEqual([]);
      await act(async () => {
        fireEvent.click(
          screen.getByRole("button", { name: "Previous chapter" }),
        );
      });
      expect(outcome).toHaveBeenLastCalledWith(
        expect.objectContaining({
          status: "settled",
          locator: expect.any(Object),
        }),
        "chapter-navigation",
      );
      settled.mockClear();
      outcome.mockClear();
      view.rerender(
        <ReaderPublicationContent
          {...props}
          narrationSource={new ManualReaderNarrationSource()}
        />,
      );
      expect(outcome).toHaveBeenLastCalledWith(
        { status: "settled", locator: expect.any(Object) },
        "reflow",
      );
      expect(settled).not.toHaveBeenCalled();
    },
  );

  it("B04 never reports the previous locator as successful placement of an unavailable chapter", async () => {
    const oversizedContinuation: SemanticDocument = {
      ...CONTINUATION_DOCUMENT,
      blocks: [
        CONTINUATION_HEADING,
        ...Array.from({ length: 10_000 }, () => ({
          kind: "paragraph" as const,
          children: [text("Synthetic oversized content")],
        })),
      ],
    };
    const settled = vi.fn();
    const outcome = vi.fn();
    render(
      <ReaderPublicationContent
        publication={createPublication({
          continuationDocument: oversizedContinuation,
        })}
        onNavigationIntent={async () => undefined}
        onSettledLocatorChange={settled}
        onNavigationSettlement={outcome}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Next chapter" }));
    });
    expect(
      screen.getByRole("heading", { name: "Reading section unavailable" }),
    ).toBeInTheDocument();
    expect(settled).not.toHaveBeenCalledWith(
      expect.objectContaining({
        schemaVersion: 1,
        textOffsetCodePoints: expect.any(Number),
      }),
      "chapter-navigation",
    );
    expect(outcome).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "unavailable",
        reason: "chapter-too-large",
      }),
      "chapter-navigation",
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Previous chapter" }));
    });
    expect(outcome).toHaveBeenLastCalledWith(
      expect.objectContaining({
        status: "settled",
        locator: expect.objectContaining({ schemaVersion: 1 }),
      }),
      "chapter-navigation",
    );
    expect(settled).toHaveBeenCalledTimes(1);
  });

  it("shows a focusable fixed fallback for an oversized chapter and keeps recovery navigation available", () => {
    const oversizedParagraph = Object.freeze({
      kind: "paragraph",
      children: Object.freeze([text("Synthetic oversized content")]),
    }) satisfies SemanticBlock;
    const oversizedContinuation = Object.freeze({
      ...CONTINUATION_DOCUMENT,
      blocks: Object.freeze([
        CONTINUATION_HEADING,
        ...Array.from({ length: 10_000 }, () => oversizedParagraph),
      ]),
    }) satisfies SemanticDocument;
    render(
      <ReaderPublicationContent
        publication={createPublication({
          continuationDocument: oversizedContinuation,
        })}
      />,
    );

    fireEvent.click(
      within(openTableOfContents()).getByRole("button", {
        name: "Continuation",
      }),
    );

    const fallback = screen.getByRole("article", {
      name: "Current reading section",
    });
    expect(fallback).toHaveFocus();
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Reading section unavailable",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Synthetic oversized content"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Previous chapter" }),
    ).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Previous chapter" }));
    expect(
      screen.getByRole("heading", { level: 1, name: "Opening" }),
    ).toHaveFocus();
  });
});
