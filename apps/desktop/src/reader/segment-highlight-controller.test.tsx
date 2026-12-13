import type {
  ContentDocumentId,
  PublicationLocatedBlock,
  SemanticBlock,
  SensitivePublicationText,
} from "@voxleaf/epub";
import {
  createIndex,
  decodeLocatorRangeV1,
  type LocatorRangeV1,
  type ReadingLocatorV1,
} from "@voxleaf/shared";
import { VALID_SYNTHETIC_DOCUMENT_FIXTURE } from "@voxleaf/shared/testing";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  ProductNarrationAudibleProgressObservation,
  ProductNarrationFailureCode,
  ProductNarrationSnapshot,
} from "../tts/product-narration-coordinator";
import { INITIAL_OPERATIONAL_RECOVERY_SNAPSHOT_V1 } from "../tts/operational-recovery";
import { SemanticDocumentContent } from "./SemanticDocument";
import {
  SegmentHighlightController,
  type SegmentHighlightEnvironment,
  type SegmentHighlightRect,
} from "./segment-highlight-controller";
import { SemanticDomRangeMapper } from "./semantic-dom-range-mapper";
import { SYNCHRONIZATION_AUTHORITY_V1 } from "./synchronization-authority";

function sensitive(value: string): SensitivePublicationText {
  return value as SensitivePublicationText;
}

function paragraph(value: string): SemanticBlock {
  return Object.freeze({
    kind: "paragraph",
    children: Object.freeze([
      Object.freeze({ kind: "text", text: sensitive(value) }),
    ]),
  });
}

function locatedBlock(
  spineIndex: 0 | 1,
  block: SemanticBlock,
  length: number,
): PublicationLocatedBlock {
  return Object.freeze({
    documentId: `document:highlight-${String(spineIndex)}` as ContentDocumentId,
    block,
    startLocator:
      VALID_SYNTHETIC_DOCUMENT_FIXTURE.spineDocuments[spineIndex]!.blocks[0]!
        .locator,
    textLengthCodePoints: createIndex(length),
  });
}

function sourceRange(
  block: PublicationLocatedBlock,
  start: number,
  end: number,
): LocatorRangeV1 {
  return decodeLocatorRangeV1({
    schemaVersion: 1,
    start: {
      ...block.startLocator,
      textOffsetCodePoints: start,
    },
    end: {
      ...block.startLocator,
      textOffsetCodePoints: end,
    },
  });
}

function observation(
  kind: ProductNarrationAudibleProgressObservation["kind"],
  range: LocatorRangeV1,
  sequence = 0,
): ProductNarrationAudibleProgressObservation {
  return Object.freeze({
    kind,
    observedAtMs: sequence * 250,
    sessionId: "session:highlight-test",
    generationId: "generation:highlight-test",
    segmentId: `segment:highlight-test-${String(sequence)}`,
    sequence,
    sourceRange: range,
    playedSampleFrames: kind === "segment-completed" ? 24_000 : 0,
    sampleCountSamples: 24_000,
  });
}

function narrationSnapshot(
  phase:
    | "buffering"
    | "complete"
    | "failed"
    | "paused"
    | "playing"
    | "stopped"
    | undefined,
  failure?: ProductNarrationFailureCode,
): ProductNarrationSnapshot {
  return Object.freeze({
    availability: "available",
    profileId: "qwen3-tts-12hz-1-7b-customvoice-serena-cuda-bf16-v1",
    language: "es",
    selection: Object.freeze({ kind: "quick" }),
    startPreferenceStatus: "ready",
    canPersistStartPreference: true,
    playbackRatePercent: 100,
    playbackPreferenceStatus: "ready",
    canPersistPlaybackPreference: true,
    state:
      phase === undefined
        ? undefined
        : Object.freeze({
            mode: Object.freeze({ kind: "quick" }),
            phase,
            readyMs: phase === "playing" ? 15_000 : 0,
            targetMs: 15_000,
            progressValueMs: phase === "playing" ? 15_000 : 0,
            estimatedWaitMs: undefined,
            lowBuffer: phase === "buffering",
            allRemainingAudioReady: false,
            resourceCeilingReached: false,
            pauseContinuesPreparation: phase === "paused",
            canPause: phase === "playing",
            canResume: phase === "paused",
            canStop: !["failed", "stopped"].includes(phase),
            volumePercent: 100,
            playbackRate: 1,
            selectedPlaybackRatePercent: 100,
            activePlaybackRatePercent: null,
            pendingPlaybackRatePercent: null,
          }),
    failure,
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
    serviceState: phase === "playing" ? "ready" : "stopped",
    recovery: INITIAL_OPERATIONAL_RECOVERY_SNAPSHOT_V1,
    navigation: Object.freeze({
      playIntent:
        phase === "playing"
          ? "playing"
          : phase === "paused"
            ? "paused"
            : "inactive",
      settling: false,
      canGoPrevious: false,
      canGoNext: false,
    }),
  });
}

class ManualHighlightEnvironment implements SegmentHighlightEnvironment {
  viewport: SegmentHighlightRect | undefined = { top: 0, bottom: 100 };
  range: SegmentHighlightRect | undefined = { top: 140, bottom: 160 };
  highlighted: Range | undefined;
  readonly scrolls: number[] = [];
  readonly scheduled: Array<() => void> = [];
  clearCount = 0;

  public replaceHighlight(_name: string, range: Range): boolean {
    this.highlighted = range;
    return true;
  }

  public clearHighlight(): void {
    this.highlighted = undefined;
    this.clearCount += 1;
  }

  public viewportRect(): SegmentHighlightRect | undefined {
    return this.viewport;
  }

  public rangeRect(): SegmentHighlightRect | undefined {
    return this.range;
  }

  public scrollBy(_root: HTMLElement, top: number): void {
    this.scrolls.push(top);
    if (this.range !== undefined) {
      this.range = {
        top: this.range.top - top,
        bottom: this.range.bottom - top,
      };
    }
  }

  public schedule(_root: HTMLElement, callback: () => void): () => void {
    this.scheduled.push(callback);
    return () => {
      const index = this.scheduled.indexOf(callback);
      if (index >= 0) {
        this.scheduled.splice(index, 1);
      }
    };
  }

  public flush(): void {
    this.scheduled.shift()?.();
  }
}

afterEach(() => {
  cleanup();
});

describe("segment highlight controller", () => {
  it.each([
    { height: 40, top: 15, bottom: 23, scroll: undefined },
    { height: 40, top: 10, bottom: 19.5, scroll: undefined },
    { height: 40, top: 20.5, bottom: 30, scroll: undefined },
    { height: 40, top: 30, bottom: 38, scroll: 10.5 },
    { height: 49, top: 30, bottom: 38, scroll: 6 },
  ])(
    "follows short viewports using the measured inset at height $height for $top–$bottom",
    ({ height, top, bottom, scroll }) => {
      const located = locatedBlock(0, paragraph("Geometry"), 8);
      const mapper = new SemanticDomRangeMapper();
      const element = document.createElement("p");
      element.textContent = "Geometry";
      document.body.append(element);
      mapper.registerBlock(element, located);
      const environment = new ManualHighlightEnvironment();
      environment.viewport = { top: 0, bottom: height };
      environment.range = { top, bottom };
      const settleLocator = vi.fn();
      const controller = new SegmentHighlightController(
        [located],
        mapper,
        {
          navigateToLocator: vi.fn(),
          settleLocator,
          suspendVisualSampling: () => vi.fn(),
        },
        environment,
      );
      try {
        controller.setRoot(element);
        const range = sourceRange(located, 0, 8);
        controller.accept(observation("segment-started", range));
        if (scroll === undefined) {
          expect(environment.scrolls).toEqual([]);
        } else {
          expect(environment.scrolls).toEqual([scroll]);
          // Reflow moves the viewport and leaves the range above its new inset.
          environment.viewport = { top: 10, bottom: 40 };
          environment.range = { top: 12, bottom: 18 };
          environment.flush();
          expect(environment.scrolls).toEqual([scroll, -12.5]);
          expect(settleLocator).not.toHaveBeenCalled();
          environment.flush();
        }
        expect(environment.scheduled).toHaveLength(0);
        expect(settleLocator).toHaveBeenCalledExactlyOnceWith(range.start);
        controller.accept(observation("segment-completed", range));
        expect(settleLocator).toHaveBeenLastCalledWith(range.end);
      } finally {
        controller.close();
        mapper.close();
        element.remove();
      }
    },
  );

  it("retires the pending correction when refresh settles the same segment", () => {
    const located = locatedBlock(0, paragraph("Geometry"), 8);
    const mapper = new SemanticDomRangeMapper();
    const element = document.createElement("p");
    element.textContent = "Geometry";
    document.body.append(element);
    mapper.registerBlock(element, located);
    const environment = new ManualHighlightEnvironment();
    environment.viewport = { top: 0, bottom: 40 };
    environment.range = { top: 30, bottom: 38 };
    const settleLocator = vi.fn();
    const resume = vi.fn();
    const controller = new SegmentHighlightController(
      [located],
      mapper,
      {
        navigateToLocator: vi.fn(),
        settleLocator,
        suspendVisualSampling: () => resume,
      },
      environment,
    );
    try {
      controller.setRoot(element);
      const range = sourceRange(located, 0, 8);
      controller.accept(observation("segment-started", range));
      expect(environment.scrolls).toEqual([10.5]);
      expect(environment.scheduled).toHaveLength(1);
      expect(settleLocator).not.toHaveBeenCalled();

      environment.range = { top: 15, bottom: 23 };
      controller.refresh();
      expect.soft(environment.scheduled).toHaveLength(0);
      environment.flush();
      expect(environment.scheduled).toHaveLength(0);
      expect(environment.scrolls).toEqual([10.5]);
      expect(settleLocator).toHaveBeenCalledExactlyOnceWith(range.start);
      expect(resume).toHaveBeenCalledExactlyOnceWith({ requestSample: false });

      controller.accept(observation("segment-completed", range));
      expect(settleLocator.mock.calls).toEqual([[range.start], [range.end]]);
    } finally {
      controller.close();
      mapper.close();
      element.remove();
    }
  });

  it.each(["missing", "lost", "recovered"] as const)(
    "VF-0035 completion requires measured follow in the current epoch: %s",
    (geometry) => {
      const block = paragraph("Geometry");
      const located = locatedBlock(0, block, 8);
      const mapper = new SemanticDomRangeMapper();
      const element = document.createElement("p");
      element.textContent = "Geometry";
      document.body.append(element);
      mapper.registerBlock(element, located);
      const environment = new ManualHighlightEnvironment();
      environment.range =
        geometry === "lost" ? { top: 20, bottom: 40 } : undefined;
      const settle = vi.fn();
      const controller = new SegmentHighlightController(
        [located],
        mapper,
        {
          navigateToLocator: vi.fn(),
          settleLocator: settle,
          suspendVisualSampling: vi.fn(),
        },
        environment,
      );
      try {
        controller.setRoot(element);
        const range = sourceRange(located, 0, 8);
        controller.accept(observation("segment-started", range));
        settle.mockClear();
        environment.range =
          geometry === "recovered" ? { top: 20, bottom: 40 } : undefined;
        controller.refresh();
        settle.mockClear();
        const late = [...environment.scheduled];
        controller.accept(observation("segment-completed", range));
        if (geometry === "recovered")
          expect(settle).toHaveBeenCalledExactlyOnceWith(range.end);
        else expect(settle).not.toHaveBeenCalled();
        for (const callback of late) callback();
        expect(settle).toHaveBeenCalledTimes(geometry === "recovered" ? 1 : 0);
      } finally {
        controller.close();
        mapper.close();
        element.remove();
      }
    },
  );
  it("CFR-17 cancels a pending follow correction after measured manual motion", () => {
    const located = locatedBlock(0, paragraph("Lifecycle"), 9);
    const mapper = new SemanticDomRangeMapper();
    const element = document.createElement("p");
    element.textContent = "Lifecycle";
    document.body.append(element);
    const unregister = mapper.registerBlock(element, located);
    const environment = new ManualHighlightEnvironment();
    environment.range = { top: 140, bottom: 160 };
    const resume = vi.fn();
    const settleLocator = vi.fn();
    const controller = new SegmentHighlightController(
      [located],
      mapper,
      {
        navigateToLocator: vi.fn(),
        settleLocator,
        suspendVisualSampling: () => resume,
        admitManualScrollMovement: () => true,
      },
      environment,
    );
    try {
      controller.setRoot(element);
      controller.accept(
        observation("segment-started", sourceRange(located, 2, 9)),
      );
      const initial = environment.scrolls.length;
      expect(initial).toBeGreaterThan(0);
      environment.flush();
      expect(environment.scrolls).toHaveLength(initial);
      expect(settleLocator).not.toHaveBeenCalled();
      expect(resume).toHaveBeenCalledOnce();
    } finally {
      controller.close();
      unregister();
      element.remove();
    }
  });

  it.each([
    { next: "complete", lateReceipt: false },
    { next: "resume", lateReceipt: false },
    { next: "complete", lateReceipt: true },
    { next: "resume", lateReceipt: true },
    { next: "buffered-resume", lateReceipt: true },
  ] as const)(
    "VF-0156 / RCF-16/17 keeps paused inspection until $next (late receipt: $lateReceipt)",
    ({ next, lateReceipt }) => {
      const block = paragraph("Lifecycle");
      const located = locatedBlock(0, block, 9);
      const mapper = new SemanticDomRangeMapper();
      const element = document.createElement("p");
      element.textContent = "Lifecycle";
      document.body.append(element);
      const unregister = mapper.registerBlock(element, located);
      const environment = new ManualHighlightEnvironment();
      const callbacks = {
        navigateToLocator: vi.fn(),
        settleLocator: vi.fn(),
        suspendVisualSampling: vi.fn(() => vi.fn()),
      };
      const controller = new SegmentHighlightController(
        [located],
        mapper,
        callbacks,
        environment,
      );
      controller.setRoot(element);
      const range = sourceRange(located, 2, 9);
      if (!lateReceipt)
        controller.accept(observation("segment-started", range));
      controller.reconcile(narrationSnapshot("paused"));
      controller.manualInspection();
      callbacks.settleLocator.mockClear();
      environment.scrolls.length = 0;
      environment.range = { top: 140, bottom: 160 };
      if (lateReceipt) controller.accept(observation("segment-started", range));
      controller.refresh();
      environment.flush();
      expect(environment.scrolls).toEqual([]);
      expect(callbacks.settleLocator).not.toHaveBeenCalled();
      if (next === "complete") {
        controller.accept(observation("segment-completed", range));
        controller.reconcile(narrationSnapshot("complete"));
        expect(callbacks.settleLocator).not.toHaveBeenCalled();
      } else if (next === "resume") {
        controller.reconcile(narrationSnapshot("playing"));
        environment.flush();
        expect(environment.scrolls.length).toBeGreaterThan(0);
      } else {
        const buffering = narrationSnapshot("buffering");
        controller.reconcile({
          ...buffering,
          navigation: { ...buffering.navigation, playIntent: "playing" },
        });
        environment.flush();
        expect(environment.scrolls).toEqual([]);
        controller.reconcile(narrationSnapshot("playing"));
        controller.accept(observation("segment-started", range, 1));
        environment.flush();
        expect(environment.scrolls.length).toBeGreaterThan(0);
      }
      controller.close();
      unregister();
      mapper.close();
      element.remove();
    },
  );

  it("CCF-C08 / VAF H10 retains completed decoration without follow before the next audible segment", () => {
    const block = paragraph("Lifecycle");
    const located = locatedBlock(0, block, 9);
    const mapper = new SemanticDomRangeMapper();
    const element = document.createElement("p");
    element.textContent = "Lifecycle";
    document.body.append(element);
    const unregister = mapper.registerBlock(element, located);
    const environment = new ManualHighlightEnvironment();
    const resume = vi.fn();
    const callbacks = {
      navigateToLocator: vi.fn(),
      settleLocator: vi.fn(),
      suspendVisualSampling: vi.fn(() => resume),
    };
    const controller = new SegmentHighlightController(
      [located],
      mapper,
      callbacks,
      environment,
    );
    controller.setRoot(element);
    const range = sourceRange(located, 0, 9);
    controller.accept(observation("segment-started", range));
    environment.flush();
    controller.reconcile(narrationSnapshot("paused"));
    controller.accept(observation("segment-completed", range));
    expect(callbacks.settleLocator).toHaveBeenLastCalledWith(range.end);
    callbacks.settleLocator.mockClear();
    callbacks.suspendVisualSampling.mockClear();
    environment.scrolls.length = 0;
    environment.range = { top: 140, bottom: 160 };
    controller.refresh();
    environment.flush();
    controller.reconcile(narrationSnapshot("playing"));
    controller.accept(observation("segment-completed", range));
    environment.flush();
    expect(environment.highlighted?.toString()).toBe("Lifecycle");
    expect(environment.scrolls).toEqual([]);
    expect(callbacks.settleLocator).not.toHaveBeenCalled();
    unregister();
    controller.refresh();
    expect(callbacks.navigateToLocator).not.toHaveBeenCalled();
    expect(callbacks.suspendVisualSampling).not.toHaveBeenCalled();
    expect(environment.scheduled).toEqual([]);
    controller.reconcile(narrationSnapshot("complete"));
    controller.close();
    mapper.close();
    element.remove();
  });

  it("RAC-07 highlights and follows on Resume once without changing focus, selection, or publication DOM", () => {
    const block = paragraph("Synthetic audible passage.");
    const located = locatedBlock(0, block, 26);
    const mapper = new SemanticDomRangeMapper();
    const rendered = render(
      <>
        <input aria-label="Focus owner" />
        <SemanticDocumentContent
          document={Object.freeze({
            id: located.documentId,
            location: Object.freeze({
              kind: "spine",
              spineItemId: located.startLocator.spineItemId,
              spineItemIndex: located.startLocator.spineItemIndex,
            }),
            blocks: Object.freeze([block]),
          })}
          domRangeMapper={mapper}
          locatedBlocks={[located]}
        />
      </>,
    );
    const root = rendered.container.querySelector(".semantic-document");
    const focusOwner = rendered.getByLabelText("Focus owner");
    const textNode = rendered.getByText(
      "Synthetic audible passage.",
    ).firstChild;
    if (!(root instanceof HTMLElement) || !(textNode instanceof Text)) {
      throw new Error("synthetic highlight fixture is unavailable");
    }
    focusOwner.focus();
    const selection = document.getSelection()!;
    const selected = document.createRange();
    selected.setStart(textNode, 10);
    selected.setEnd(textNode, 17);
    selection.removeAllRanges();
    selection.addRange(selected);
    const descendantCount = root.querySelectorAll("*").length;
    const textContent = root.textContent;
    const environment = new ManualHighlightEnvironment();
    const settled: number[] = [];
    const resume = vi.fn();
    const controller = new SegmentHighlightController(
      [located],
      mapper,
      {
        navigateToLocator: vi.fn(),
        settleLocator: (locator) => {
          settled.push(locator.textOffsetCodePoints);
        },
        suspendVisualSampling: () => resume,
      },
      environment,
    );
    controller.setRoot(root);
    const range = sourceRange(located, 0, 9);

    controller.accept(observation("segment-started", range));

    expect(environment.highlighted?.collapsed).toBe(false);
    expect(environment.highlighted?.toString()).toBe("Synthetic");
    expect(environment.scrolls).toEqual([
      140 - SYNCHRONIZATION_AUTHORITY_V1.following.comfortInsetPx,
    ]);
    expect(settled).toEqual([]);
    expect(document.activeElement).toBe(focusOwner);
    expect(selection.rangeCount).toBe(1);
    expect(selection.getRangeAt(0).toString()).toBe("audible");
    expect(selection.getRangeAt(0).startContainer).toBe(textNode);
    expect(selection.getRangeAt(0).startOffset).toBe(10);
    expect(selection.getRangeAt(0).endContainer).toBe(textNode);
    expect(selection.getRangeAt(0).endOffset).toBe(17);
    expect(root.querySelectorAll("*")).toHaveLength(descendantCount);
    expect(root.textContent).toBe(textContent);

    environment.flush();
    expect(settled).toEqual([0]);
    expect(resume).toHaveBeenCalledWith({ requestSample: false });

    controller.reconcile(narrationSnapshot("playing"));
    controller.reconcile(narrationSnapshot("paused"));
    environment.scrolls.length = 0;
    environment.range = { top: 140, bottom: 160 };
    controller.reconcile(narrationSnapshot("playing"));
    expect(environment.scrolls).toHaveLength(1);
    environment.flush();
    expect(document.activeElement).toBe(focusOwner);
    expect(selection.getRangeAt(0).toString()).toBe("audible");
    environment.range = { top: 140, bottom: 160 };
    controller.reconcile(narrationSnapshot("playing"));
    controller.reconcile(narrationSnapshot("playing"));
    expect(environment.scrolls).toHaveLength(1);
    expect(settled).toEqual([0, 0]);

    controller.accept(observation("progress", range));
    controller.accept(observation("segment-completed", range));
    expect(environment.highlighted?.toString()).toBe("Synthetic");
    expect(settled).toEqual([0, 0, 9]);

    environment.range = { top: 24, bottom: 40 };
    controller.accept(
      observation("segment-started", sourceRange(located, 10, 17), 1),
    );
    expect(environment.highlighted?.toString()).toBe("audible");
    expect(settled).toEqual([0, 0, 9, 10]);
    expect(document.activeElement).toBe(focusOwner);
    expect(selection.getRangeAt(0).toString()).toBe("audible");

    controller.clear();
    expect(environment.highlighted).toBeUndefined();
    controller.close();
    mapper.close();
  });

  it("holds sampling across chapter rendering and suppresses stale transitions", () => {
    const opening = locatedBlock(0, paragraph("Opening"), 7);
    const continuationBlock = paragraph("Continuation");
    const continuation = locatedBlock(1, continuationBlock, 12);
    const mapper = new SemanticDomRangeMapper();
    const environment = new ManualHighlightEnvironment();
    environment.range = { top: 24, bottom: 40 };
    const navigated: number[] = [];
    const settled: number[] = [];
    const resume = vi.fn();
    const controller = new SegmentHighlightController(
      [opening, continuation],
      mapper,
      {
        navigateToLocator: (locator) => {
          navigated.push(locator.spineItemIndex);
        },
        settleLocator: (locator) => {
          settled.push(locator.spineItemIndex);
        },
        suspendVisualSampling: () => resume,
      },
      environment,
    );
    const root = document.createElement("article");
    const continuationElement = document.createElement("p");
    continuationElement.textContent = "Continuation";
    document.body.append(root);
    controller.setRoot(root);
    const range = sourceRange(continuation, 0, 12);
    controller.accept(observation("segment-started", range, 1));
    controller.refresh();

    expect(navigated).toEqual([1]);
    expect(settled).toEqual([]);

    root.append(continuationElement);
    const unsubscribe = mapper.subscribe(() => controller.refresh());
    const unregister = mapper.registerBlock(continuationElement, continuation);

    expect(environment.highlighted?.toString()).toBe("Continuation");
    expect(settled).toEqual([1]);
    expect(resume).toHaveBeenCalledWith({ requestSample: false });

    controller.accept(
      observation("segment-completed", sourceRange(opening, 0, 7), 0),
    );
    expect(environment.highlighted?.toString()).toBe("Continuation");

    unregister();
    unsubscribe();
    controller.close();
    mapper.close();
    root.remove();
  });

  it("requests materialization when an audible range is missing in the current chapter", () => {
    const block = paragraph("Later passage");
    const located = locatedBlock(0, block, 13);
    const mapper = new SemanticDomRangeMapper();
    const environment = new ManualHighlightEnvironment();
    environment.range = { top: 24, bottom: 40 };
    const navigated: ReadingLocatorV1[] = [];
    const settled: ReadingLocatorV1[] = [];
    const resume = vi.fn();
    const controller = new SegmentHighlightController(
      [located],
      mapper,
      {
        navigateToLocator: (locator) => navigated.push(locator),
        settleLocator: (locator) => settled.push(locator),
        suspendVisualSampling: () => resume,
      },
      environment,
    );
    const root = document.createElement("article");
    const paragraphElement = document.createElement("p");
    paragraphElement.textContent = "Later passage";
    document.body.append(root);
    controller.setRoot(root);
    const unsubscribe = mapper.subscribe(() => controller.refresh());

    controller.accept(
      observation("segment-started", sourceRange(located, 0, 13)),
    );

    expect(navigated).toEqual([located.startLocator]);
    expect(environment.highlighted).toBeUndefined();
    expect(settled).toEqual([]);

    root.append(paragraphElement);
    const unregister = mapper.registerBlock(paragraphElement, located);

    expect(environment.highlighted?.toString()).toBe("Later passage");
    expect(settled).toEqual([located.startLocator]);
    expect(resume).toHaveBeenCalledWith({ requestSample: false });

    unregister();
    unsubscribe();
    controller.close();
    mapper.close();
    root.remove();
  });

  it("MPA-CI releases the paused highlight and pending follow when navigation starts", () => {
    const block = paragraph("Navigation");
    const located = locatedBlock(0, block, 10);
    const mapper = new SemanticDomRangeMapper();
    const element = document.createElement("p");
    element.textContent = "Navigation";
    document.body.append(element);
    mapper.registerBlock(element, located);
    const environment = new ManualHighlightEnvironment();
    const resume = vi.fn();
    const callbacks = {
      navigateToLocator: vi.fn(),
      settleLocator: vi.fn(),
      suspendVisualSampling: () => resume,
    };
    const controller = new SegmentHighlightController(
      [located],
      mapper,
      callbacks,
      environment,
    );
    controller.setRoot(element);
    controller.accept(
      observation("segment-started", sourceRange(located, 0, 10)),
    );
    const paused = narrationSnapshot("paused");
    controller.reconcile(paused);
    expect(environment.highlighted?.toString()).toBe("Navigation");
    expect(environment.scheduled).toHaveLength(1);
    const staleFollow = environment.scheduled[0]!;
    environment.scrolls.length = 0;

    controller.reconcile({
      ...paused,
      navigation: { ...paused.navigation, settling: true },
    });
    expect(environment.highlighted).toBeUndefined();
    expect(environment.scheduled).toHaveLength(0);
    expect(resume).toHaveBeenCalledExactlyOnceWith({ requestSample: false });
    // A mapper refresh or already queued callback cannot reclaim placement.
    controller.refresh();
    staleFollow();
    controller.reconcile(paused);
    controller.refresh();
    expect(environment.highlighted).toBeUndefined();
    expect(environment.scrolls).toHaveLength(0);
    expect(callbacks.navigateToLocator).not.toHaveBeenCalled();
    expect(callbacks.settleLocator).not.toHaveBeenCalled();

    controller.close();
    mapper.close();
    element.remove();
  });

  it("retains the latest heard highlight while paused or buffering and clears every terminal path", () => {
    const block = paragraph("Lifecycle");
    const located = locatedBlock(0, block, 9);
    const mapper = new SemanticDomRangeMapper();
    const element = document.createElement("p");
    element.textContent = "Lifecycle";
    document.body.append(element);
    mapper.registerBlock(element, located);
    const environment = new ManualHighlightEnvironment();
    environment.range = { top: 24, bottom: 40 };
    const controller = new SegmentHighlightController(
      [located],
      mapper,
      {
        navigateToLocator: vi.fn(),
        settleLocator: vi.fn(),
        suspendVisualSampling: vi.fn(),
      },
      environment,
    );
    controller.setRoot(element);
    const range = sourceRange(located, 0, 9);

    controller.accept(observation("segment-started", range));
    controller.reconcile(narrationSnapshot("paused"));
    expect(environment.highlighted?.toString()).toBe("Lifecycle");
    controller.reconcile(narrationSnapshot("buffering"));
    expect(environment.highlighted?.toString()).toBe("Lifecycle");

    controller.reconcile(narrationSnapshot("failed"));
    expect(environment.highlighted).toBeUndefined();

    controller.accept(observation("segment-started", range, 1));
    controller.reconcile(narrationSnapshot("stopped"));
    expect(environment.highlighted).toBeUndefined();

    controller.accept(observation("segment-started", range, 2));
    controller.reconcile(
      narrationSnapshot("playing", "narration-preparation-failed"),
    );
    expect(environment.highlighted).toBeUndefined();

    controller.accept(observation("segment-started", range, 3));
    controller.reconcile(narrationSnapshot(undefined));
    expect(environment.highlighted).toBeUndefined();

    controller.close();
    mapper.close();
    element.remove();
  });

  it("keeps highlight-only behavior when usable geometry is unavailable", () => {
    const block = paragraph("Geometry");
    const located = locatedBlock(0, block, 8);
    const mapper = new SemanticDomRangeMapper();
    const element = document.createElement("p");
    element.textContent = "Geometry";
    document.body.append(element);
    mapper.registerBlock(element, located);
    const environment = new ManualHighlightEnvironment();
    environment.range = undefined;
    const settled: ReadingLocatorV1[] = [];
    const controller = new SegmentHighlightController(
      [located],
      mapper,
      {
        navigateToLocator: vi.fn(),
        settleLocator: (locator) => settled.push(locator),
        suspendVisualSampling: vi.fn(),
      },
      environment,
    );
    controller.setRoot(element);

    controller.accept(
      observation("segment-started", sourceRange(located, 0, 8)),
    );

    expect(environment.highlighted?.toString()).toBe("Geometry");
    expect(environment.scrolls).toEqual([]);
    expect(settled).toEqual([]);
    controller.close();
    mapper.close();
    element.remove();
  });
});
