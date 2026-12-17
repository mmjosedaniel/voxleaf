import type { PublicationLocatedBlock } from "@voxleaf/epub";
import type { LocatorRangeV1, ReadingLocatorV1 } from "@voxleaf/shared";

import { sameBookIdentity } from "../publication/book-identity";
import type {
  ProductNarrationAudibleProgressObservation,
  ProductNarrationSnapshot,
} from "../tts/product-narration-coordinator";
import type { ActiveVisualLocatorResumeOptions } from "./active-visual-locator";
import type {
  NarrationPlacementRequest,
  ReaderNavigationSettlement,
  ReaderPlacementRequest,
} from "./reader-navigation";
import { SemanticDomRangeMapper } from "./semantic-dom-range-mapper";
import {
  isFiniteSynchronizationRect,
  SYNCHRONIZATION_AUTHORITY_V1,
  synchronizationFollowGeometry,
  type SynchronizationRect,
} from "./synchronization-authority";

const NOOP = (): void => undefined;
const FOLLOW_LAYOUT_CORRECTION_LIMIT = 1;

export interface ReaderNarrationSource {
  subscribe(listener: () => void): () => void;
  observe(): ProductNarrationSnapshot;
  subscribeAudibleProgress(
    listener: (observation: ProductNarrationAudibleProgressObservation) => void,
  ): () => void;
  subscribeNavigationRequests?(
    listener: (request: NarrationPlacementRequest) => void,
  ): () => void;
  startAtLocator?(locator: ReadingLocatorV1): boolean;
  updateVisibleLocator?(
    locator: ReadingLocatorV1,
    measuredManual?: boolean,
  ): void;
  beginReaderPlacement?(request?: ReaderPlacementRequest): void;
  settleReaderPlacement?(
    settlement: ReaderNavigationSettlement,
  ): boolean | void;
}

export type SegmentHighlightRect = SynchronizationRect;

export interface SegmentHighlightEnvironment {
  replaceHighlight(name: string, range: Range): boolean;
  clearHighlight(name: string): void;
  viewportRect(root: HTMLElement): SegmentHighlightRect | undefined;
  rangeRect(range: Range): SegmentHighlightRect | undefined;
  scrollBy(root: HTMLElement, top: number): void;
  schedule(root: HTMLElement, callback: () => void): () => void;
}

export interface SegmentHighlightControllerCallbacks {
  readonly onReturnTarget?: (key: string | undefined) => void;
  readonly navigateToLocator: (locator: ReadingLocatorV1) => void;
  readonly settleLocator: (locator: ReadingLocatorV1) => void;
  readonly recordAutomaticFollowPlacement?: (locator: ReadingLocatorV1) => void;
  readonly admitManualScrollMovement?: () => boolean;
  readonly suspendVisualSampling: () => (
    options?: ActiveVisualLocatorResumeOptions,
  ) => void;
}

interface ActiveSegmentProjection {
  readonly sessionId: string;
  readonly generationId: string;
  readonly segmentId: string;
  readonly sequence: number;
  readonly sourceRange: LocatorRangeV1;
  navigationRequested: boolean;
  followEligible: boolean;
  followMeasured: boolean;
  completed: boolean;
}

function finiteRect(
  value: SegmentHighlightRect,
): SegmentHighlightRect | undefined {
  return isFiniteSynchronizationRect(value)
    ? Object.freeze({ top: value.top, bottom: value.bottom })
    : undefined;
}

function browserViewportRect(
  root: HTMLElement,
): SegmentHighlightRect | undefined {
  try {
    const rect = root.getBoundingClientRect();
    const top = rect.top + root.clientTop;
    if (root.clientHeight <= 0) {
      return undefined;
    }
    return finiteRect({ top, bottom: top + root.clientHeight });
  } catch {
    return undefined;
  }
}

function browserRangeRect(range: Range): SegmentHighlightRect | undefined {
  try {
    const rect = range.getBoundingClientRect();
    return finiteRect(rect);
  } catch {
    return undefined;
  }
}

function replaceBrowserHighlight(name: string, range: Range): boolean {
  if (typeof CSS === "undefined") {
    return false;
  }
  const registry = (
    CSS as typeof CSS & {
      highlights?: HighlightRegistry;
    }
  ).highlights;
  if (registry === undefined || typeof globalThis.Highlight !== "function") {
    return false;
  }
  try {
    registry.set(name, new Highlight(range));
    return true;
  } catch {
    return false;
  }
}

function clearBrowserHighlight(name: string): void {
  if (typeof CSS === "undefined") {
    return;
  }
  try {
    (
      CSS as typeof CSS & {
        highlights?: HighlightRegistry;
      }
    ).highlights?.delete(name);
  } catch {
    // Highlight cleanup cannot make publication rendering unavailable.
  }
}

function browserScrollBy(root: HTMLElement, top: number): void {
  if (!Number.isFinite(top)) {
    return;
  }
  try {
    root.scrollBy({ top, left: 0, behavior: "auto" });
  } catch {
    // Missing geometry or scrolling support leaves highlight-only behavior.
  }
}

function scheduleBrowserFrame(
  root: HTMLElement,
  callback: () => void,
): () => void {
  const view = root.ownerDocument.defaultView;
  if (view === null) {
    return NOOP;
  }
  let active = true;
  if (typeof view.requestAnimationFrame === "function") {
    let frame = view.requestAnimationFrame(() => {
      if (!active) {
        return;
      }
      // WebView2 may deliver the scroll observation after the frame that
      // performed instant placement. Keep passive sampling suspended through
      // a second frame so that late programmatic callbacks cannot become
      // user-navigation seeks.
      frame = view.requestAnimationFrame(() => {
        if (active) {
          active = false;
          callback();
        }
      });
    });
    return () => {
      if (active) {
        active = false;
        view.cancelAnimationFrame(frame);
      }
    };
  }
  const timer = view.setTimeout(() => {
    if (active) {
      active = false;
      callback();
    }
  }, 0);
  return () => {
    if (active) {
      active = false;
      view.clearTimeout(timer);
    }
  };
}

export const BROWSER_SEGMENT_HIGHLIGHT_ENVIRONMENT: SegmentHighlightEnvironment =
  Object.freeze({
    replaceHighlight: replaceBrowserHighlight,
    clearHighlight: clearBrowserHighlight,
    viewportRect: browserViewportRect,
    rangeRect: browserRangeRect,
    scrollBy: browserScrollBy,
    schedule: scheduleBrowserFrame,
  });

function sameStructuralAnchor(
  left: ReadingLocatorV1,
  right: ReadingLocatorV1,
): boolean {
  return (
    sameBookIdentity(left.bookIdentity, right.bookIdentity) &&
    left.spineItemId === right.spineItemId &&
    left.spineItemIndex === right.spineItemIndex &&
    left.anchor.kind === right.anchor.kind &&
    left.anchor.formatVersion === right.anchor.formatVersion &&
    left.anchor.value === right.anchor.value &&
    left.anchor.anchorIndex === right.anchor.anchorIndex
  );
}

function segmentKey(
  value: Pick<
    ProductNarrationAudibleProgressObservation,
    "generationId" | "segmentId" | "sequence" | "sessionId"
  >,
): string {
  return `${value.sessionId}\u0000${value.generationId}\u0000${value.segmentId}\u0000${String(value.sequence)}`;
}

/**
 * Owns one content-free structural audible projection and one CSS Custom
 * Highlight entry. It never retains narration text, PCM, DOM geometry, or
 * more than one scheduled follow operation.
 */
export class SegmentHighlightController {
  readonly #mapper: SemanticDomRangeMapper;
  readonly #blocksBySpineAndAnchor = new Map<
    number,
    Map<number, PublicationLocatedBlock>
  >();
  readonly #environment: SegmentHighlightEnvironment;
  #callbacks: SegmentHighlightControllerCallbacks | undefined;
  #root: HTMLElement | undefined;
  #active: ActiveSegmentProjection | undefined;
  #activeKey: string | undefined;
  #returnKey: string | undefined;
  #resumeVisualSampling:
    ((options?: ActiveVisualLocatorResumeOptions) => void) | undefined;
  #cancelScheduledSettle: (() => void) | undefined;
  #closed = false;
  #inspectedWhilePaused = false;
  #lastPhase:
    NonNullable<ProductNarrationSnapshot["state"]>["phase"] | undefined;

  public constructor(
    locatedBlocks: readonly PublicationLocatedBlock[],
    mapper: SemanticDomRangeMapper,
    callbacks?: SegmentHighlightControllerCallbacks,
    environment: SegmentHighlightEnvironment = BROWSER_SEGMENT_HIGHLIGHT_ENVIRONMENT,
  ) {
    this.#mapper = mapper;
    this.#callbacks = callbacks;
    this.#environment = environment;
    for (const block of locatedBlocks) {
      let byAnchor = this.#blocksBySpineAndAnchor.get(
        block.startLocator.spineItemIndex,
      );
      if (byAnchor === undefined) {
        byAnchor = new Map();
        this.#blocksBySpineAndAnchor.set(
          block.startLocator.spineItemIndex,
          byAnchor,
        );
      }
      byAnchor.set(block.startLocator.anchor.anchorIndex, block);
    }
  }

  public setCallbacks(
    callbacks: SegmentHighlightControllerCallbacks | undefined,
  ): void {
    if (this.#closed || this.#callbacks === callbacks) {
      return;
    }
    this.#cancelPendingFollow();
    this.#callbacks = callbacks;
    this.refresh();
  }

  public setRoot(root: HTMLElement | null): void {
    if (this.#closed || this.#root === (root ?? undefined)) {
      return;
    }
    this.#root = root ?? undefined;
    this.#environment.clearHighlight(
      SYNCHRONIZATION_AUTHORITY_V1.highlighting.name,
    );
    if (root !== null) {
      this.refresh();
    }
  }

  public accept(observation: ProductNarrationAudibleProgressObservation): void {
    if (this.#closed) {
      return;
    }
    if (observation.kind === "progress") {
      return;
    }
    const key = segmentKey(observation);
    if (observation.kind === "segment-completed") {
      const active = this.#active;
      if (key !== this.#activeKey || active === undefined || active.completed)
        return;
      const settleEnd = active.followEligible && active.followMeasured;
      active.completed = true;
      active.followEligible = false;
      if (settleEnd) {
        this.#settleActive(observation.sourceRange.end);
      }
      return;
    }
    this.#cancelPendingFollow();
    this.#setReturnKey(undefined);
    this.#active = {
      sessionId: observation.sessionId,
      generationId: observation.generationId,
      segmentId: observation.segmentId,
      sequence: observation.sequence,
      sourceRange: observation.sourceRange,
      navigationRequested: false,
      followEligible: !this.#inspectedWhilePaused,
      followMeasured: false,
      completed: false,
    };
    this.#activeKey = key;
    this.refresh();
  }

  public manualInspection(measured = true): void {
    if (measured && this.#lastPhase === "paused")
      this.#inspectedWhilePaused = true;
    if (this.#active !== undefined) this.#active.followEligible = false;
    this.#cancelPendingFollow();
  }

  public reconcile(snapshot: ProductNarrationSnapshot): void {
    const phase = snapshot.state?.phase;
    const resumed = this.#lastPhase === "paused" && phase === "playing";
    this.#lastPhase = phase;
    // Explicit Resume can enter buffering before a new unit is audible.
    if (snapshot.navigation.playIntent === "playing" && phase !== "paused")
      this.#inspectedWhilePaused = false;
    if (phase === "complete" && this.#active !== undefined) {
      this.#setReturnKey(undefined);
      this.#active.followEligible = false;
      this.#cancelPendingFollow();
    }
    if (
      snapshot.failure !== undefined ||
      snapshot.navigation.settling ||
      phase === "failed" ||
      phase === "stopped" ||
      (phase === undefined && this.#active !== undefined)
    ) {
      this.clear();
    } else if (
      resumed &&
      this.#active !== undefined &&
      !this.#active.completed
    ) {
      this.#active.followEligible = true;
      this.refresh();
    }
  }

  #mappedRange(active: ActiveSegmentProjection): Range | undefined {
    const { start, end } = active.sourceRange;
    const locatedBlock = this.#blocksBySpineAndAnchor
      .get(start.spineItemIndex)
      ?.get(start.anchor.anchorIndex);
    if (
      locatedBlock === undefined ||
      !sameStructuralAnchor(locatedBlock.startLocator, start) ||
      !sameStructuralAnchor(start, end) ||
      start.textOffsetCodePoints >= end.textOffsetCodePoints ||
      end.textOffsetCodePoints > locatedBlock.textLengthCodePoints
    ) {
      this.clear();
      return;
    }

    return this.#mapper.rangeBetween(
      locatedBlock,
      start.textOffsetCodePoints,
      end.textOffsetCodePoints,
    );
  }

  #setReturnKey(key: string | undefined): void {
    if (this.#returnKey === key) return;
    this.#returnKey = key;
    this.#callbacks?.onReturnTarget?.(key);
  }

  public updateReturnTarget(): void {
    const active = this.#active;
    const root = this.#root;
    if (!active || !root || this.#lastPhase === "complete") {
      this.#setReturnKey(undefined);
      return;
    }
    const range = this.#mappedRange(active);
    const offscreen =
      range &&
      !range.collapsed &&
      this.#followGeometry(root, range)?.visible === false;
    this.#setReturnKey(offscreen ? this.#activeKey : undefined);
  }

  /** Only move the view. Never reissue a placement request to the player. */
  public returnToSpoken(key: string): void {
    const active = this.#active;
    const root = this.#root;
    if (!root || !active || this.#returnKey !== key || this.#activeKey !== key)
      return;
    const range = this.#mappedRange(active);
    if (!range || range.collapsed) {
      this.#setReturnKey(undefined);
      return;
    }
    const geometry = this.#followGeometry(root, range);
    if (!geometry || geometry.visible) {
      this.#setReturnKey(undefined);
      return;
    }
    this.#cancelPendingFollow();
    this.#ensureVisualSamplingSuspended();
    const locator = active.sourceRange.start;
    this.#scrollFollow(root, geometry.scrollBy, locator);
    if (this.#active === active && this.#followGeometry(root, range)?.visible) {
      this.#setReturnKey(undefined);
      this.#settleActive(locator);
    } else {
      this.#cancelPendingFollow();
    }
  }

  public refresh(): void {
    const active = this.#active;
    if (this.#closed || active === undefined) {
      return;
    }
    active.followMeasured = false;
    const callbacks = this.#callbacks;
    if (callbacks === undefined) {
      return;
    }
    const { start } = active.sourceRange;
    const range = this.#mappedRange(active);
    if (this.#active !== active) return;
    if (range === undefined || range.collapsed) {
      if (!active.followEligible) return;
      this.#ensureVisualSamplingSuspended();
      if (!active.navigationRequested) {
        active.navigationRequested = true;
        callbacks.navigateToLocator(start);
      }
      return;
    }
    const root = this.#root;
    if (root === undefined) {
      return;
    }
    if (!active.followEligible) {
      this.#environment.replaceHighlight(
        SYNCHRONIZATION_AUTHORITY_V1.highlighting.name,
        range,
      );
      this.updateReturnTarget();
      return;
    }
    if (
      !this.#environment.replaceHighlight(
        SYNCHRONIZATION_AUTHORITY_V1.highlighting.name,
        range,
      )
    ) {
      this.#cancelPendingFollow();
      return;
    }

    const geometry = this.#followGeometry(root, range);
    if (geometry === undefined) {
      this.#cancelPendingFollow();
      return;
    }
    if (geometry.scrollBy === 0) {
      this.#settleActive(start);
      return;
    }

    this.#ensureVisualSamplingSuspended();
    this.#cancelScheduledSettle?.();
    this.#scrollFollow(root, geometry.scrollBy, start);
    const expectedKey = this.#activeKey;
    this.#scheduleFollowSettlement(
      root,
      range,
      start,
      expectedKey,
      FOLLOW_LAYOUT_CORRECTION_LIMIT,
    );
  }

  public clear(): void {
    if (this.#closed && this.#active === undefined) {
      return;
    }
    this.#active = undefined;
    this.#activeKey = undefined;
    this.#setReturnKey(undefined);
    this.#lastPhase = undefined;
    this.#inspectedWhilePaused = false;
    this.#environment.clearHighlight(
      SYNCHRONIZATION_AUTHORITY_V1.highlighting.name,
    );
    this.#cancelPendingFollow();
  }

  public close(): void {
    if (this.#closed) {
      return;
    }
    this.clear();
    this.#closed = true;
    this.#root = undefined;
    this.#blocksBySpineAndAnchor.clear();
  }

  #ensureVisualSamplingSuspended(): void {
    this.#resumeVisualSampling ??= this.#callbacks?.suspendVisualSampling();
  }

  #followGeometry(root: HTMLElement, range: Range) {
    return synchronizationFollowGeometry(
      this.#environment.viewportRect(root),
      this.#environment.rangeRect(range),
    );
  }

  #scrollFollow(
    root: HTMLElement,
    top: number,
    locator: ReadingLocatorV1,
  ): void {
    const before = root.scrollTop;
    this.#environment.scrollBy(root, top);
    if (root.scrollTop !== before) {
      this.#callbacks?.recordAutomaticFollowPlacement?.(locator);
    }
  }

  #scheduleFollowSettlement(
    root: HTMLElement,
    range: Range,
    locator: ReadingLocatorV1,
    expectedKey: string | undefined,
    correctionsRemaining: number,
  ): void {
    this.#cancelScheduledSettle = this.#environment.schedule(root, () => {
      this.#cancelScheduledSettle = undefined;
      if (this.#activeKey !== expectedKey || !this.#active?.followEligible) {
        return;
      }
      if (this.#callbacks?.admitManualScrollMovement?.()) {
        this.manualInspection();
        return;
      }
      const geometry = this.#followGeometry(root, range);
      if (geometry === undefined) {
        this.#cancelPendingFollow();
        return;
      }
      if (correctionsRemaining > 0 && geometry.scrollBy !== 0) {
        this.#scrollFollow(root, geometry.scrollBy, locator);
        this.#scheduleFollowSettlement(
          root,
          range,
          locator,
          expectedKey,
          correctionsRemaining - 1,
        );
        return;
      }
      if (geometry.visible) {
        this.#settleActive(locator);
      } else {
        this.#cancelPendingFollow();
      }
    });
  }

  #settleActive(locator: ReadingLocatorV1): void {
    this.#cancelScheduledSettle?.();
    this.#cancelScheduledSettle = undefined;
    if (this.#active !== undefined) this.#active.followMeasured = true;
    this.#callbacks?.settleLocator(locator);
    const resume = this.#resumeVisualSampling;
    this.#resumeVisualSampling = undefined;
    resume?.({ requestSample: false });
  }

  #cancelPendingFollow(): void {
    if (this.#active !== undefined) this.#active.followMeasured = false;
    this.#cancelScheduledSettle?.();
    this.#cancelScheduledSettle = undefined;
    const resume = this.#resumeVisualSampling;
    this.#resumeVisualSampling = undefined;
    resume?.({ requestSample: false });
  }
}
