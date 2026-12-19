import type { OpenedPublication, PublicationLocatedBlock } from "@voxleaf/epub";
import type { ReadingLocatorV1 } from "@voxleaf/shared";

import { locatorsEqual } from "../publication/book-identity";
import type { SemanticDomRangeMapper } from "./semantic-dom-range-mapper";

export const ACTIVE_VISUAL_LOCATOR_READING_LINE_INSET_PX = 24;

const CARET_INLINE_INSET_PX = 1;
const SETTLED_PLACEMENT_TOLERANCE_PX = 1;
const NOOP = (): void => undefined;

export interface VisualLocatorRect {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export interface ActiveVisualLocatorEnvironment {
  viewportRect(root: HTMLElement): VisualLocatorRect | undefined;
  blockRect(element: HTMLElement): VisualLocatorRect | undefined;
  textDirection(element: HTMLElement): "ltr" | "rtl";
  rangeAtPoint(document: Document, x: number, y: number): Range | undefined;
  schedule(root: HTMLElement, callback: () => void): () => void;
  observe(root: HTMLElement, callback: () => void): () => void;
}

export interface ActiveVisualLocatorTrackerOptions {
  readonly environment?: ActiveVisualLocatorEnvironment;
  readonly initialLocator?: ReadingLocatorV1;
  readonly onLocator: (locator: ReadingLocatorV1) => void;
}

export interface ActiveVisualLocatorResumeOptions {
  readonly requestSample?: boolean;
}

interface MeasuredVisualBlock {
  readonly element: HTMLElement;
  readonly locatedBlock: PublicationLocatedBlock;
  readonly rect: VisualLocatorRect;
}

interface ProtectedVisualPlacement {
  readonly element: HTMLElement;
  readonly block: VisualLocatorRect;
  readonly viewport: VisualLocatorRect;
  readonly automaticFollowScrollTop?: number;
}

function samePlacement(
  previous: ProtectedVisualPlacement,
  element: HTMLElement,
  block: VisualLocatorRect,
  viewport: VisualLocatorRect,
): boolean {
  const near = (left: number, right: number): boolean =>
    Math.abs(left - right) <= SETTLED_PLACEMENT_TOLERANCE_PX;
  return (
    previous.element === element &&
    near(
      previous.block.top - previous.viewport.top,
      block.top - viewport.top,
    ) &&
    near(
      previous.block.left - previous.viewport.left,
      block.left - viewport.left,
    ) &&
    near(
      previous.block.right - previous.block.left,
      block.right - block.left,
    ) &&
    near(
      previous.viewport.right - previous.viewport.left,
      viewport.right - viewport.left,
    ) &&
    near(
      previous.viewport.bottom - previous.viewport.top,
      viewport.bottom - viewport.top,
    )
  );
}

function finiteRect(
  top: number,
  right: number,
  bottom: number,
  left: number,
): VisualLocatorRect | undefined {
  if (
    !Number.isFinite(top) ||
    !Number.isFinite(right) ||
    !Number.isFinite(bottom) ||
    !Number.isFinite(left) ||
    bottom < top ||
    right < left
  ) {
    return undefined;
  }
  return Object.freeze({ top, right, bottom, left });
}

function browserViewportRect(root: HTMLElement): VisualLocatorRect | undefined {
  try {
    const rect = root.getBoundingClientRect();
    const top = rect.top + root.clientTop;
    const left = rect.left + root.clientLeft;
    const width = root.clientWidth;
    const height = root.clientHeight;
    if (width <= 0 || height <= 0) {
      return undefined;
    }
    return finiteRect(top, left + width, top + height, left);
  } catch {
    return undefined;
  }
}

function browserBlockRect(element: HTMLElement): VisualLocatorRect | undefined {
  const rect = element.getBoundingClientRect();
  return finiteRect(rect.top, rect.right, rect.bottom, rect.left);
}

function browserTextDirection(element: HTMLElement): "ltr" | "rtl" {
  return element.ownerDocument.defaultView?.getComputedStyle(element)
    .direction === "rtl"
    ? "rtl"
    : "ltr";
}

function browserRangeAtPoint(
  document: Document,
  x: number,
  y: number,
): Range | undefined {
  try {
    const position = document.caretPositionFromPoint?.(x, y);
    if (position !== null && position !== undefined) {
      const range = document.createRange();
      range.setStart(position.offsetNode, position.offset);
      range.collapse(true);
      return range;
    }
    const range = document.caretRangeFromPoint?.(x, y);
    if (range !== null && range !== undefined) {
      range.collapse(true);
      return range;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function scheduleBrowserFrame(
  root: HTMLElement,
  callback: () => void,
): () => void {
  const view = root.ownerDocument.defaultView;
  if (view === null) {
    return NOOP;
  }
  let active = true;
  if (typeof view.requestAnimationFrame === "function") {
    const frame = view.requestAnimationFrame(() => {
      if (active) {
        active = false;
        callback();
      }
    });
    return () => {
      if (!active) {
        return;
      }
      active = false;
      view.cancelAnimationFrame(frame);
    };
  }
  const timer = view.setTimeout(() => {
    if (active) {
      active = false;
      callback();
    }
  }, 0);
  return () => {
    if (!active) {
      return;
    }
    active = false;
    view.clearTimeout(timer);
  };
}

function observeBrowserChanges(
  root: HTMLElement,
  callback: () => void,
): () => void {
  const view = root.ownerDocument.defaultView;
  if (view === null) {
    return NOOP;
  }
  root.addEventListener("scroll", callback, { passive: true });
  view.addEventListener("resize", callback, { passive: true });
  view.visualViewport?.addEventListener("scroll", callback, { passive: true });
  view.visualViewport?.addEventListener("resize", callback, { passive: true });
  const resizeObserver =
    typeof view.ResizeObserver === "function"
      ? new view.ResizeObserver(callback)
      : undefined;
  resizeObserver?.observe(root);

  return () => {
    root.removeEventListener("scroll", callback);
    view.removeEventListener("resize", callback);
    view.visualViewport?.removeEventListener("scroll", callback);
    view.visualViewport?.removeEventListener("resize", callback);
    resizeObserver?.disconnect();
  };
}

export const BROWSER_ACTIVE_VISUAL_LOCATOR_ENVIRONMENT: ActiveVisualLocatorEnvironment =
  Object.freeze({
    viewportRect: browserViewportRect,
    blockRect: browserBlockRect,
    textDirection: browserTextDirection,
    rangeAtPoint: browserRangeAtPoint,
    schedule: scheduleBrowserFrame,
    observe: observeBrowserChanges,
  });

function isLeafBlock(locatedBlock: PublicationLocatedBlock): boolean {
  return (
    locatedBlock.block.kind === "heading" ||
    locatedBlock.block.kind === "paragraph"
  );
}

function sourceOrder(
  left: PublicationLocatedBlock,
  right: PublicationLocatedBlock,
): number {
  const spineDifference =
    left.startLocator.spineItemIndex - right.startLocator.spineItemIndex;
  return spineDifference === 0
    ? left.startLocator.anchor.anchorIndex -
        right.startLocator.anchor.anchorIndex
    : spineDifference;
}

function intersectsViewport(
  rect: VisualLocatorRect,
  viewport: VisualLocatorRect,
): boolean {
  return (
    rect.bottom >= viewport.top &&
    rect.top <= viewport.bottom &&
    rect.right >= viewport.left &&
    rect.left <= viewport.right
  );
}

function crossesReadingLine(
  rect: VisualLocatorRect,
  readingLine: number,
): boolean {
  return rect.top <= readingLine && rect.bottom >= readingLine;
}

function distanceFromReadingLine(
  rect: VisualLocatorRect,
  readingLine: number,
): number {
  if (readingLine < rect.top) {
    return rect.top - readingLine;
  }
  if (readingLine > rect.bottom) {
    return readingLine - rect.bottom;
  }
  return 0;
}

function firstInSourceOrder(
  blocks: readonly MeasuredVisualBlock[],
): MeasuredVisualBlock | undefined {
  let first: MeasuredVisualBlock | undefined;
  for (const block of blocks) {
    if (
      first === undefined ||
      sourceOrder(block.locatedBlock, first.locatedBlock) < 0
    ) {
      first = block;
    }
  }
  return first;
}

function nearestInSourceOrder(
  blocks: readonly MeasuredVisualBlock[],
  readingLine: number,
): MeasuredVisualBlock | undefined {
  let nearest: MeasuredVisualBlock | undefined;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (const block of blocks) {
    const distance = distanceFromReadingLine(block.rect, readingLine);
    if (
      distance < nearestDistance ||
      (distance === nearestDistance &&
        nearest !== undefined &&
        sourceOrder(block.locatedBlock, nearest.locatedBlock) < 0)
    ) {
      nearest = block;
      nearestDistance = distance;
    }
  }
  return nearest;
}

function selectMeasuredBlock(
  blocks: readonly MeasuredVisualBlock[],
  readingLine: number,
): MeasuredVisualBlock | undefined {
  const leaves = blocks.filter(({ locatedBlock }) => isLeafBlock(locatedBlock));
  const crossingLeaf = firstInSourceOrder(
    leaves.filter(({ rect }) => crossesReadingLine(rect, readingLine)),
  );
  if (crossingLeaf !== undefined) {
    return crossingLeaf;
  }
  if (leaves.length > 0) {
    return nearestInSourceOrder(leaves, readingLine);
  }
  const crossingStructural = firstInSourceOrder(
    blocks.filter(({ rect }) => crossesReadingLine(rect, readingLine)),
  );
  return crossingStructural ?? nearestInSourceOrder(blocks, readingLine);
}

/**
 * Owns transient viewport geometry for the active semantic document. It emits
 * only package-normalized logical locators and performs no focus or storage
 * work.
 */
export class ActiveVisualLocatorTracker {
  readonly #publication: OpenedPublication;
  readonly #mapper: SemanticDomRangeMapper;
  readonly #environment: ActiveVisualLocatorEnvironment;
  #onLocator: (locator: ReadingLocatorV1, measuredManual?: boolean) => void;
  readonly #locatedBlocksByElement = new Map<
    HTMLElement,
    PublicationLocatedBlock
  >();
  #leafElements: HTMLElement[] = [];
  #structuralElements: HTMLElement[] = [];
  #staleElementCount = 0;
  #root: HTMLElement | undefined;
  #cancelObservation: (() => void) | undefined;
  #cancelScheduledSample: (() => void) | undefined;
  #lastLocator: ReadingLocatorV1 | undefined;
  #protectedPlacement: ProtectedVisualPlacement | undefined;
  #suspensionDepth = 0;
  #dirty = false;
  #closed = false;
  #manualScroll:
    { top: number; readonly expires?: number; direction?: number } | undefined;
  #manualSampleTop: number | undefined;
  #manualPlacement:
    { remaining: number; onUnavailable: () => void } | undefined;

  public constructor(
    publication: OpenedPublication,
    mapper: SemanticDomRangeMapper,
    options: ActiveVisualLocatorTrackerOptions,
  ) {
    this.#publication = publication;
    this.#mapper = mapper;
    this.#environment =
      options.environment ?? BROWSER_ACTIVE_VISUAL_LOCATOR_ENVIRONMENT;
    this.#onLocator = options.onLocator;
    this.#lastLocator = options.initialLocator;
  }

  public setOnLocator(
    callback: (locator: ReadingLocatorV1, measuredManual?: boolean) => void,
  ): void {
    if (!this.#closed) this.#onLocator = callback;
  }

  public get registrationCount(): number {
    return this.#locatedBlocksByElement.size;
  }

  public get suspended(): boolean {
    return this.#suspensionDepth > 0;
  }

  public get manualMovementPending(): boolean {
    return this.#manualSampleTop !== undefined;
  }

  public get manualScrollPending(): boolean {
    const intent = this.#manualScroll;
    return (
      this.manualMovementPending ||
      (intent !== undefined &&
        (intent.expires === undefined || performance.now() <= intent.expires))
    );
  }

  public noteManualScrollIntent(untilPointerRelease = false): void {
    if (this.#root === undefined || this.#closed) return;
    this.#manualScroll = {
      top: this.#root.scrollTop,
      ...(untilPointerRelease ? {} : { expires: performance.now() + 500 }),
    };
  }

  public clearManualScrollIntent(preserveMeasuredSample = false): void {
    this.#manualScroll = undefined;
    if (!preserveMeasuredSample) this.#manualSampleTop = undefined;
  }

  // A held scrollbar can still move after a layout adjustment. Keep the
  // gesture but exclude the adjustment itself from the measured distance.
  public rebaseManualScrollIntent(): void {
    if (this.#manualScroll && this.#root)
      this.#manualScroll.top = this.#root.scrollTop;
  }

  // A measured movement can replace a suspended first placement. Give
  // transiently missing geometry two more frames before releasing playback.
  public requestManualPlacement(onUnavailable: () => void): void {
    this.#manualPlacement ??= { remaining: 3, onUnavailable };
    this.requestSample();
  }

  public cancelManualPlacement(): void {
    this.#manualPlacement = undefined;
  }

  public admitManualScrollMovement(): boolean {
    const intent = this.#manualScroll;
    if (intent === undefined || this.#root === undefined) return false;
    const top = this.#root.scrollTop;
    if (top === intent.top) return false;
    // A single keypress can animate past the initial passage over many frames.
    // Only a held scrollbar can change direction without a new input.
    if (intent.expires !== undefined) {
      const direction = Math.sign(top - intent.top);
      if (
        performance.now() > intent.expires ||
        (intent.direction !== undefined && direction !== intent.direction)
      ) {
        this.clearManualScrollIntent();
        return false;
      }
      intent.direction = direction;
    }
    intent.top = top;
    this.#manualSampleTop = top;
    return true;
  }

  public setRoot(root: HTMLElement | null): void {
    if (this.#closed || this.#root === (root ?? undefined)) {
      return;
    }
    this.#teardownRoot();
    this.#root = root ?? undefined;
    if (root === null) {
      this.#dirty = true;
      return;
    }

    this.#cancelObservation = this.#environment.observe(root, () =>
      this.requestSample(),
    );
    this.requestSample();
  }

  public registerBlock(
    element: HTMLElement,
    locatedBlock: PublicationLocatedBlock,
  ): () => void {
    if (this.#closed || !element.isConnected) {
      return NOOP;
    }
    const previous = this.#locatedBlocksByElement.get(element);
    if (previous === undefined) {
      // Remove the previous registration before this element becomes current again.
      // The stale counter keeps ordinary append and chapter teardown scan-free.
      this.#compactRegisteredElements();
      this.#insertInSourceOrder(
        isLeafBlock(locatedBlock)
          ? this.#leafElements
          : this.#structuralElements,
        element,
        locatedBlock,
      );
    } else if (isLeafBlock(previous) !== isLeafBlock(locatedBlock)) {
      this.#leafElements = this.#leafElements.filter(
        (candidate) => candidate !== element,
      );
      this.#structuralElements = this.#structuralElements.filter(
        (candidate) => candidate !== element,
      );
      this.#insertInSourceOrder(
        isLeafBlock(locatedBlock)
          ? this.#leafElements
          : this.#structuralElements,
        element,
        locatedBlock,
      );
    }
    this.#locatedBlocksByElement.set(element, locatedBlock);
    this.requestSample();
    return () => this.#remove(element, locatedBlock);
  }

  public requestSample(): void {
    if (this.#closed) {
      return;
    }
    this.#dirty = true;
    const root = this.#root;
    if (
      root === undefined ||
      this.#suspensionDepth > 0 ||
      this.#cancelScheduledSample !== undefined
    ) {
      return;
    }
    this.#cancelScheduledSample = this.#environment.schedule(root, () => {
      this.#cancelScheduledSample = undefined;
      if (
        this.#closed ||
        this.#suspensionDepth > 0 ||
        this.#root !== root ||
        !this.#dirty
      ) {
        return;
      }
      this.#dirty = false;
      this.#sample(root);
      const placement = this.#manualPlacement;
      if (placement === undefined) return;
      if (--placement.remaining === 0) {
        this.#manualPlacement = undefined;
        placement.onUnavailable();
        return;
      }
      this.#manualSampleTop = root.scrollTop;
      this.requestSample();
    });
  }

  public suspend(): (options?: ActiveVisualLocatorResumeOptions) => void {
    if (this.#closed) {
      return NOOP;
    }
    this.#suspensionDepth += 1;
    this.#dirty = true;
    this.#cancelScheduledSample?.();
    this.#cancelScheduledSample = undefined;
    let resumed = false;
    return (options = {}) => {
      if (resumed) {
        return;
      }
      resumed = true;
      if (this.#closed || this.#suspensionDepth === 0) {
        return;
      }
      this.#suspensionDepth -= 1;
      if (
        this.#suspensionDepth === 0 &&
        (options.requestSample !== false || this.#manualSampleTop !== undefined)
      ) {
        this.requestSample();
      }
    };
  }

  public setCurrentLocator(locator: ReadingLocatorV1): void {
    if (!this.#closed) {
      this.#lastLocator = locator;
      this.#protectedPlacement = this.#measurePlacement(locator);
    }
  }

  public recordAutomaticFollowPlacement(locator: ReadingLocatorV1): void {
    this.clearManualScrollIntent();
    const root = this.#root;
    if (this.#closed || root === undefined) return;
    const placement = this.#measurePlacement(locator);
    this.#protectedPlacement =
      placement === undefined
        ? undefined
        : { ...placement, automaticFollowScrollTop: root.scrollTop };
  }

  #measurePlacement(
    locator: ReadingLocatorV1,
  ): ProtectedVisualPlacement | undefined {
    const root = this.#root;
    if (root === undefined) return;
    try {
      const { locatedBlock } = this.#publication.resolveLocator(locator);
      const element = this.#mapper.elementFor(locatedBlock);
      if (element === undefined) return;
      const viewport = this.#environment.viewportRect(root);
      const block = this.#environment.blockRect(element);
      if (viewport !== undefined && block !== undefined) {
        return { element, block, viewport };
      }
    } catch {
      // Missing geometry cannot prevent later genuine progress sampling.
    }
    return undefined;
  }

  public close(): void {
    if (this.#closed) {
      return;
    }
    this.#closed = true;
    this.#teardownRoot();
    this.#locatedBlocksByElement.clear();
    this.#leafElements = [];
    this.#structuralElements = [];
    this.#staleElementCount = 0;
    this.#suspensionDepth = 0;
    this.#dirty = false;
  }

  #sample(root: HTMLElement): void {
    // The compositor can advance between scroll and the animation frame.
    // Revalidate a pending movement against the same live gesture.
    const measuredManual =
      this.#manualSampleTop !== undefined &&
      (this.#manualSampleTop === root.scrollTop ||
        this.admitManualScrollMovement());
    this.#manualSampleTop = undefined;
    const viewport = this.#environment.viewportRect(root);
    if (viewport === undefined) {
      return;
    }
    const placement = this.#protectedPlacement;
    if (placement?.automaticFollowScrollTop !== undefined) {
      // An unfinished follow may leave the reading line in another block.
      // Compare its actual placement before choosing a passive candidate.
      if (
        root.scrollTop === placement.automaticFollowScrollTop &&
        this.#locatedBlocksByElement.has(placement.element)
      ) {
        const block = this.#environment.blockRect(placement.element);
        if (
          block !== undefined &&
          samePlacement(placement, placement.element, block, viewport)
        )
          return;
      }
      this.#protectedPlacement = undefined;
    }
    const readingLine = Math.min(
      viewport.bottom,
      viewport.top + ACTIVE_VISUAL_LOCATOR_READING_LINE_INSET_PX,
    );
    this.#compactRegisteredElements();
    const visibleLeaves = this.#measureVisibleLeaves(
      root,
      viewport,
      readingLine,
    );
    const selected =
      selectMeasuredBlock(visibleLeaves, readingLine) ??
      selectMeasuredBlock(
        this.#measureVisibleLinear(this.#structuralElements, root, viewport),
        readingLine,
      );
    if (selected === undefined) {
      return;
    }

    const { element, locatedBlock, rect } = selected;
    // Scroll anchoring and delayed layout notifications can leave the exact
    // same passage on the reading line. Sampling the line's first caret would
    // then replace a settled interior offset even though reading did not move.
    // Retain that checkpoint only while its measured placement is unchanged.
    if (
      !measuredManual &&
      this.#protectedPlacement !== undefined &&
      samePlacement(this.#protectedPlacement, element, rect, viewport)
    )
      return;
    this.#protectedPlacement = undefined;
    let candidate = locatedBlock.startLocator;
    if (isLeafBlock(locatedBlock) && crossesReadingLine(rect, readingLine)) {
      const left = Math.max(rect.left, viewport.left);
      const right = Math.min(rect.right, viewport.right);
      if (right >= left) {
        const x =
          this.#environment.textDirection(element) === "rtl"
            ? Math.max(left, right - CARET_INLINE_INSET_PX)
            : Math.min(right, left + CARET_INLINE_INSET_PX);
        const range = this.#environment.rangeAtPoint(
          root.ownerDocument,
          x,
          readingLine,
        );
        const position =
          range === undefined ? undefined : this.#mapper.positionFor(range);
        if (
          position?.locatedBlock === locatedBlock &&
          position.textOffsetCodePoints <= locatedBlock.textLengthCodePoints
        ) {
          candidate = Object.freeze({
            ...locatedBlock.startLocator,
            textOffsetCodePoints: position.textOffsetCodePoints,
          });
        }
      }
    }

    let locator: ReadingLocatorV1;
    try {
      locator = this.#publication.resolveLocator(candidate).locator;
    } catch {
      return;
    }
    if (
      !measuredManual &&
      this.#lastLocator !== undefined &&
      locatorsEqual(this.#lastLocator, locator)
    ) {
      return;
    }
    this.#lastLocator = locator;
    if (measuredManual) {
      this.#manualPlacement = undefined;
      this.#onLocator(locator, true);
    } else this.#onLocator(locator);
  }

  #teardownRoot(): void {
    this.cancelManualPlacement();
    this.clearManualScrollIntent();
    this.#protectedPlacement = undefined;
    this.#cancelScheduledSample?.();
    this.#cancelScheduledSample = undefined;
    this.#cancelObservation?.();
    this.#cancelObservation = undefined;
    this.#root = undefined;
  }

  #remove(element: HTMLElement, locatedBlock: PublicationLocatedBlock): void {
    if (this.#locatedBlocksByElement.get(element) !== locatedBlock) {
      return;
    }
    this.#locatedBlocksByElement.delete(element);
    if (
      this.#protectedPlacement?.element === element &&
      this.#protectedPlacement.automaticFollowScrollTop !== undefined
    ) {
      this.#protectedPlacement = undefined;
    }
    this.#staleElementCount += 1;
    if (this.#locatedBlocksByElement.size === 0) {
      this.#leafElements = [];
      this.#structuralElements = [];
      this.#staleElementCount = 0;
    }
    this.requestSample();
  }

  #insertInSourceOrder(
    elements: HTMLElement[],
    element: HTMLElement,
    locatedBlock: PublicationLocatedBlock,
  ): void {
    const last = elements.at(-1);
    const lastBlock =
      last === undefined ? undefined : this.#locatedBlocksByElement.get(last);
    if (lastBlock === undefined || sourceOrder(lastBlock, locatedBlock) <= 0) {
      elements.push(element);
      return;
    }

    let low = 0;
    let high = elements.length;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      const middleBlock = this.#locatedBlocksByElement.get(elements[middle]!);
      if (
        middleBlock === undefined ||
        sourceOrder(middleBlock, locatedBlock) <= 0
      ) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    elements.splice(low, 0, element);
  }

  #compactRegisteredElements(): void {
    if (this.#staleElementCount === 0) {
      return;
    }
    const isCurrent = (element: HTMLElement): boolean =>
      this.#locatedBlocksByElement.has(element);
    this.#leafElements = this.#leafElements.filter(isCurrent);
    this.#structuralElements = this.#structuralElements.filter(isCurrent);
    this.#staleElementCount = 0;
  }

  #measure(
    element: HTMLElement,
    root: HTMLElement,
  ): MeasuredVisualBlock | undefined {
    const locatedBlock = this.#locatedBlocksByElement.get(element);
    if (
      locatedBlock === undefined ||
      !element.isConnected ||
      !root.contains(element)
    ) {
      return undefined;
    }
    const rect = this.#environment.blockRect(element);
    return rect === undefined ? undefined : { element, locatedBlock, rect };
  }

  #measureVisibleLeaves(
    root: HTMLElement,
    viewport: VisualLocatorRect,
    readingLine: number,
  ): readonly MeasuredVisualBlock[] {
    const elements = this.#leafElements;
    let low = 0;
    let high = elements.length;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      const measured = this.#measure(elements[middle]!, root);
      if (measured === undefined) {
        return this.#measureVisibleLinear(elements, root, viewport);
      }
      if (measured.rect.bottom < readingLine) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }

    const visible: MeasuredVisualBlock[] = [];
    for (let index = low - 1; index >= 0; index -= 1) {
      const measured = this.#measure(elements[index]!, root);
      if (measured === undefined) {
        return this.#measureVisibleLinear(elements, root, viewport);
      }
      if (measured.rect.bottom < viewport.top) {
        break;
      }
      if (intersectsViewport(measured.rect, viewport)) {
        visible.unshift(measured);
      }
    }
    for (let index = low; index < elements.length; index += 1) {
      const measured = this.#measure(elements[index]!, root);
      if (measured === undefined) {
        return this.#measureVisibleLinear(elements, root, viewport);
      }
      if (measured.rect.top > viewport.bottom) {
        break;
      }
      if (intersectsViewport(measured.rect, viewport)) {
        visible.push(measured);
      }
    }
    return visible;
  }

  #measureVisibleLinear(
    elements: readonly HTMLElement[],
    root: HTMLElement,
    viewport: VisualLocatorRect,
  ): readonly MeasuredVisualBlock[] {
    const visible: MeasuredVisualBlock[] = [];
    for (const element of elements) {
      const measured = this.#measure(element, root);
      if (
        measured !== undefined &&
        intersectsViewport(measured.rect, viewport)
      ) {
        visible.push(measured);
      }
    }
    return visible;
  }
}
