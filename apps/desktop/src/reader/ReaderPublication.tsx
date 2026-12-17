import type {
  OpenedPublication,
  PublicationLocatedBlock,
  PublicationNavigationNode,
  SemanticDocumentTarget,
} from "@voxleaf/epub";
import type { ReadingLocatorV1 } from "@voxleaf/shared";
import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type {
  FocusEvent as ReactFocusEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactElement,
  ReactNode,
  RefObject,
} from "react";

import { useStrictModeSafeResourceCleanup } from "../strict-mode-resource-cleanup";
import {
  ActiveVisualLocatorTracker,
  type ActiveVisualLocatorEnvironment,
} from "./active-visual-locator";
import { PublicationRasterImageLoader } from "./images/publication-raster-image-loader";
import {
  DEFAULT_READER_PREFERENCES,
  type ReaderPreferencesV1,
} from "./reader-preferences";
import {
  BROWSER_READER_REFLOW_ENVIRONMENT,
  ReaderReflowRestorer,
  type ReaderReflowEnvironment,
  type ReaderReflowRestorationResult,
} from "./reader-reflow-restoration";
import {
  SegmentHighlightController,
  type ReaderNarrationSource,
  type SegmentHighlightEnvironment,
} from "./segment-highlight-controller";
import {
  ChapterTooLargeContent,
  SemanticDocumentContent,
} from "./SemanticDocument";
import {
  ReaderNavigationCoordinator,
  type NarrationPlacementRequest,
  type ReaderTargetAvailability,
  type ReaderNavigationSettlement,
  type ReaderNavigationState,
  type ReaderPlacementRequest,
} from "./reader-navigation";
import { ParagraphLeafController } from "./paragraph-leaf-controller";
import { ParagraphLeaf } from "./ParagraphLeaf";
import { SemanticDomRangeMapper } from "./semantic-dom-range-mapper";
import { useReaderViewportInput } from "./use-reader-viewport-input";

function unreachable(value: never): never {
  void value;
  throw new Error("Unsupported publication navigation value.");
}

interface NavigationTreeProps {
  readonly nodes: readonly PublicationNavigationNode[];
  readonly coordinator: ReaderNavigationCoordinator;
  readonly onNavigateTarget: (target: SemanticDocumentTarget) => void;
}

function NavigationTree({
  nodes,
  coordinator,
  onNavigateTarget,
}: NavigationTreeProps): ReactElement {
  return (
    <ol className="reader-toc-list">
      {nodes.map((node, index) => (
        <NavigationNodeElement
          key={index}
          node={node}
          coordinator={coordinator}
          onNavigateTarget={onNavigateTarget}
        />
      ))}
    </ol>
  );
}

const MemoizedNavigationTree = memo(NavigationTree);

interface NavigationNodeElementProps {
  readonly node: PublicationNavigationNode;
  readonly coordinator: ReaderNavigationCoordinator;
  readonly onNavigateTarget: (target: SemanticDocumentTarget) => void;
}

function NavigationNodeElement({
  node,
  coordinator,
  onNavigateTarget,
}: NavigationNodeElementProps): ReactElement {
  let label: ReactNode;

  switch (node.kind) {
    case "group":
      label = <span className="reader-toc-group">{node.label}</span>;
      break;
    case "link": {
      const availability = coordinator.targetAvailability(node.target);
      label =
        availability.status === "available" ? (
          <button
            type="button"
            className="reader-toc-link"
            onClick={() => onNavigateTarget(node.target)}
          >
            {node.label}
          </button>
        ) : (
          <span className="reader-toc-unavailable" aria-disabled="true">
            <span>{node.label}</span>
            <span className="reader-target-explanation">
              {" "}
              — {availability.explanation}
            </span>
          </span>
        );
      break;
    }
    default:
      return unreachable(node);
  }

  return (
    <li>
      {label}
      {node.children.length > 0 ? (
        <NavigationTree
          nodes={node.children}
          coordinator={coordinator}
          onNavigateTarget={onNavigateTarget}
        />
      ) : null}
    </li>
  );
}

export interface ReadyPublicationContentProps {
  readonly onNavigationSettlement?: (
    settlement: ReaderNavigationSettlement,
    reason: ReaderLocatorSettlementReason,
  ) => boolean | void;
  readonly publication: OpenedPublication;
  readonly initialPreferences?: ReaderPreferencesV1;
  readonly preferences?: ReaderPreferencesV1;
  readonly initialLocator?: ReadingLocatorV1;
  readonly restoreInitialLocator?: boolean;
  readonly onActiveLocatorChange?: (
    locator: ReadingLocatorV1,
    measuredManual?: boolean,
  ) => void;
  readonly onNavigationIntent?: (
    event: ReaderUserNavigationEvent,
  ) => void | Promise<void>;
  readonly onSettledLocatorChange?: (
    locator: ReadingLocatorV1,
    reason: ReaderLocatorSettlementReason,
  ) => void;
  readonly onInitialRestorationSettled?: (
    settlement: ReaderInitialRestorationSettlement,
  ) => void;
  readonly onDefaultPlacement?: (locator: ReadingLocatorV1) => void;
  readonly narrationSource?: ReaderNarrationSource;
}

export interface ReaderPublicationContentProps extends ReadyPublicationContentProps {
  readonly domRangeMapper?: SemanticDomRangeMapper;
  readonly visualLocatorEnvironment?: ActiveVisualLocatorEnvironment;
  readonly reflowEnvironment?: ReaderReflowEnvironment;
  readonly segmentHighlightEnvironment?: SegmentHighlightEnvironment;
}

export type ReaderUserNavigationEvent =
  "chapter-navigation" | "narration-boundary";

export type ReaderLocatorSettlementReason =
  ReaderUserNavigationEvent | "reflow";

export interface ReaderInitialRestorationSettlement {
  readonly status: "settled" | "superseded" | "unavailable";
  readonly locator: ReadingLocatorV1;
}

interface PendingPlacement {
  readonly request: ReaderPlacementRequest;
  readonly reason: ReaderUserNavigationEvent;
  // Containment must finish before a destination revision can be admitted.
  navigationRevision: number | undefined;
}

function requiresExactPassage(pending: PendingPlacement | undefined): boolean {
  const narration = pending?.request.narration;
  return narration !== undefined && narration.event !== "paragraph-leaf";
}

function displayedPlacement(
  state: ReaderNavigationState,
  locator = state.activeLocator,
): ReaderNavigationSettlement {
  return state.contentStatus === "chapter-too-large"
    ? { status: "unavailable", reason: "chapter-too-large" }
    : { status: "settled", locator };
}

function resumeAfterPlacement(
  ref: RefObject<ReturnType<ActiveVisualLocatorTracker["suspend"]> | undefined>,
): void {
  const resume = ref.current;
  ref.current = undefined;
  resume?.({ requestSample: false });
}

export function ReaderPublicationContent({
  publication,
  initialPreferences = DEFAULT_READER_PREFERENCES,
  preferences,
  initialLocator,
  restoreInitialLocator = false,
  onActiveLocatorChange,
  onNavigationIntent,
  onSettledLocatorChange,
  onNavigationSettlement,
  onInitialRestorationSettled,
  onDefaultPlacement,
  domRangeMapper,
  visualLocatorEnvironment,
  reflowEnvironment,
  narrationSource,
  segmentHighlightEnvironment,
}: ReaderPublicationContentProps): ReactElement {
  const readerCallbacks = {
    narrationSource,
    onActiveLocatorChange,
    onNavigationSettlement,
    onSettledLocatorChange,
    onInitialRestorationSettled,
    onDefaultPlacement,
  };
  const externalCallbacks = useRef(readerCallbacks);
  useLayoutEffect(() => {
    externalCallbacks.current = readerCallbacks;
  });
  const [coordinator] = useState(
    () =>
      new ReaderNavigationCoordinator(publication, {
        ...(initialLocator === undefined ? {} : { initialLocator }),
        preferences: initialPreferences,
      }),
  );
  const placementRevision = useRef(0);
  const pendingPlacement = useRef<PendingPlacement | undefined>(undefined);
  const [paragraphPlacementPending, setParagraphPlacementPending] =
    useState(false);
  const settlePlacement = useCallback(
    (
      settlement: ReaderNavigationSettlement,
      reason: ReaderLocatorSettlementReason,
    ): boolean | void => {
      const callbacks = externalCallbacks.current;
      return callbacks.onNavigationSettlement !== undefined
        ? callbacks.onNavigationSettlement(settlement, reason)
        : callbacks.narrationSource?.settleReaderPlacement?.(settlement);
    },
    [],
  );
  const notifySettlement = useCallback(
    (
      reason: ReaderLocatorSettlementReason,
      outcome = displayedPlacement(coordinator.state),
    ): void => {
      const request = pendingPlacement.current?.request;
      if (reason === "reflow" && request !== undefined) return;
      pendingPlacement.current = undefined;
      setParagraphPlacementPending(false);
      const settlement =
        request === undefined ? outcome : { ...outcome, request };
      const accepted = settlePlacement(settlement, reason);
      if (accepted === false) return;
      if (settlement.status === "settled")
        externalCallbacks.current.onSettledLocatorChange?.(
          settlement.locator,
          reason,
        );
    },
    [coordinator, settlePlacement],
  );
  useEffect(() => {
    if (
      coordinator.state.navigationRevision === 0 &&
      coordinator.state.contentStatus === "chapter-too-large"
    ) {
      notifySettlement("reflow");
    }
  }, [coordinator, notifySettlement]);
  const rasterImageLoader = useMemo(
    () => new PublicationRasterImageLoader(publication),
    [publication],
  );
  useStrictModeSafeResourceCleanup(rasterImageLoader);
  const [ownedDomRangeMapper] = useState(() => new SemanticDomRangeMapper());
  const activeDomRangeMapper = domRangeMapper ?? ownedDomRangeMapper;
  const [paragraphLeafController] = useState(
    () => new ParagraphLeafController(publication, initialLocator),
  );
  useStrictModeSafeResourceCleanup(paragraphLeafController);
  const initialRestorationRequired =
    restoreInitialLocator && initialLocator !== undefined;
  const [visualLocatorTracker] = useState(
    () =>
      new ActiveVisualLocatorTracker(publication, activeDomRangeMapper, {
        ...(visualLocatorEnvironment === undefined
          ? {}
          : { environment: visualLocatorEnvironment }),
        initialLocator: coordinator.state.activeLocator,
        onLocator: () => undefined,
      }),
  );
  useStrictModeSafeResourceCleanup(visualLocatorTracker);
  const [initialVisualLocatorResume] = useState(() =>
    initialRestorationRequired ? visualLocatorTracker.suspend() : undefined,
  );
  const initialVisualLocatorResumeRef = useRef(initialVisualLocatorResume);
  const initialRestoration = useRef<"waiting" | "restoring" | "done">(
    initialRestorationRequired ? "waiting" : "done",
  );
  const defaultPlacementReported = useRef(false);
  const failedPreparation = useRef<number | undefined>(undefined);
  const waitingForDestination = useRef<number | undefined>(undefined);
  const [initialRestorationPending, setInitialRestorationPending] = useState(
    initialRestorationRequired,
  );
  const completeInitialRestoration = useCallback(
    (settlement: ReaderInitialRestorationSettlement): void => {
      if (initialRestoration.current === "done") return;
      initialRestoration.current = "done";
      const narration = externalCallbacks.current.narrationSource;
      if (settlement.status === "settled")
        narration?.updateVisibleLocator?.(settlement.locator);
      if (settlement.status !== "superseded")
        narration?.settleReaderPlacement?.(
          settlement.status === "unavailable"
            ? {
                status: "unavailable",
                reason:
                  coordinator.state.contentStatus === "chapter-too-large"
                    ? "chapter-too-large"
                    : "placement",
              }
            : { status: "settled", locator: settlement.locator },
        );
      setInitialRestorationPending(false);
      resumeAfterPlacement(initialVisualLocatorResumeRef);
      externalCallbacks.current.onInitialRestorationSettled?.(settlement);
    },
    [coordinator],
  );
  const [pendingRestoration, setPendingRestoration] = useState<
    | {
        readonly result: ReaderReflowRestorationResult;
        readonly navigationRevision: number;
      }
    | undefined
  >(undefined);
  const [reflowRestorer] = useState(
    () =>
      new ReaderReflowRestorer(
        publication,
        activeDomRangeMapper,
        visualLocatorTracker,
        {
          ...(reflowEnvironment === undefined
            ? {}
            : { environment: reflowEnvironment }),
          currentLocator: () => coordinator.state.activeLocator,
        },
      ),
  );
  const readerViewportRef = useRef<HTMLDivElement | null>(null);
  const destinationRef = useRef<HTMLElement | null>(null);
  const environment = reflowEnvironment ?? BROWSER_READER_REFLOW_ENVIRONMENT;
  const measurePlacement = useCallback(
    (result: ReaderReflowRestorationResult) => {
      const resolved = publication.resolveLocator(result.locator);
      const root = readerViewportRef.current;
      const viewport =
        root === null ? undefined : environment.viewportRect(root);
      if (
        result.reason === "preference" &&
        result.placement === "block-start"
      ) {
        const block = destinationRef.current;
        const rect =
          block === null ? undefined : environment.elementRect(block);
        return { resolved, viewport, rect };
      }
      const range =
        resolved === undefined
          ? undefined
          : activeDomRangeMapper.rangeFor(
              resolved.locatedBlock,
              result.locator.textOffsetCodePoints,
            );
      const rect =
        range === undefined ? undefined : environment.rangeRect(range);
      return { resolved, viewport, rect };
    },
    [activeDomRangeMapper, environment, publication],
  );
  useLayoutEffect(() => {
    reflowRestorer.setOnRestored((result) => {
      if (result.reason === "preference") {
        if (result.placement === "unavailable") return;
        if (!result.aligned) {
          const { rect, viewport } = measurePlacement(result);
          if (
            rect === undefined ||
            viewport === undefined ||
            rect.bottom <= viewport.top ||
            rect.top >= viewport.bottom
          )
            return;
        }
        notifySettlement(
          "reflow",
          displayedPlacement(coordinator.state, result.locator),
        );
      } else if (result.reason === "restoration") {
        setPendingRestoration({
          result,
          navigationRevision: coordinator.state.navigationRevision,
        });
      }
    });
  }, [coordinator, measurePlacement, notifySettlement, reflowRestorer]);
  useStrictModeSafeResourceCleanup(reflowRestorer);
  const subscribe = useCallback(
    (listener: () => void) => coordinator.subscribe(listener),
    [coordinator],
  );
  const getSnapshot = useCallback(() => coordinator.state, [coordinator]);
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  useLayoutEffect(() => {
    waitingForDestination.current = undefined;
    if (narrationSource === undefined) return;
    if (
      initialRestoration.current !== "done" ||
      pendingPlacement.current !== undefined
    ) {
      narrationSource.beginReaderPlacement?.(pendingPlacement.current?.request);
      return;
    }
    // Capacity alone cannot establish placement during Auto or a progressive render.
    if (coordinator.state.contentStatus === "render") {
      if (failedPreparation.current === coordinator.state.navigationRevision) {
        settlePlacement(
          { status: "unavailable", reason: "placement" },
          "reflow",
        );
        return;
      }
      if (destinationRef.current === null) {
        waitingForDestination.current = coordinator.state.navigationRevision;
        narrationSource.beginReaderPlacement?.();
        return;
      }
      narrationSource.updateVisibleLocator?.(coordinator.state.activeLocator);
    }
    settlePlacement(displayedPlacement(coordinator.state), "reflow");
  }, [coordinator, narrationSource, settlePlacement]);
  const leafSnapshot = useSyncExternalStore(
    paragraphLeafController.subscribe,
    paragraphLeafController.getSnapshot,
    paragraphLeafController.getSnapshot,
  );
  const navigationId = useId();
  const contentId = useId();
  const [contentsOpen, setContentsOpen] = useState(false);
  const activeLocatedBlocks = useMemo(
    () =>
      publication.locators.filter(
        (locatedBlock) => locatedBlock.documentId === state.activeDocument.id,
      ),
    [publication.locators, state.activeDocument.id],
  );
  const readerDocumentRef = useRef<HTMLElement | null>(null);
  const [readerContentRoot, setReaderContentRoot] =
    useState<HTMLDivElement | null>(null);
  const paragraphLeafPlacement = useRef<{
    hovered: PublicationLocatedBlock | undefined;
    focused: PublicationLocatedBlock | undefined;
  }>({ hovered: undefined, focused: undefined });
  const setReaderContentRef = useCallback((root: HTMLDivElement | null) => {
    paragraphLeafPlacement.current = { hovered: undefined, focused: undefined };
    setReaderContentRoot(root);
  }, []);
  const navigationRef = useRef<HTMLElement | null>(null);
  const contentsTriggerRef = useRef<HTMLButtonElement | null>(null);
  const closeContents = useCallback(() => {
    setContentsOpen(false);
    contentsTriggerRef.current?.focus({ preventScroll: true });
  }, []);
  const focusContentsAfterOpen = useRef(false);
  const handledNavigationRevision = useRef(0);
  const resumeProgrammaticNavigationRef = useRef<
    ReturnType<ActiveVisualLocatorTracker["suspend"]> | undefined
  >(undefined);
  const [segmentHighlightController] = useState(
    () =>
      new SegmentHighlightController(
        publication.locators,
        activeDomRangeMapper,
        undefined,
        segmentHighlightEnvironment,
      ),
  );
  useStrictModeSafeResourceCleanup(segmentHighlightController);
  const { bindViewportInput, onTouchMove, onKeyDown, onScroll } =
    useReaderViewportInput(
      readerViewportRef,
      visualLocatorTracker,
      reflowRestorer,
      segmentHighlightController,
    );
  useLayoutEffect(() => {
    visualLocatorTracker.setOnLocator((locator, measuredManual) => {
      // A measured movement can recover an unavailable narrator even if the
      // locator is unchanged. App independently admits the passive save.
      if (measuredManual && pendingPlacement.current === undefined) {
        externalCallbacks.current.narrationSource?.updateVisibleLocator?.(
          locator,
          true,
        );
      }
      const changed = coordinator.updateActiveVisualLocator(locator);
      if (changed) {
        segmentHighlightController.manualInspection(measuredManual === true);
      }
      if (measuredManual)
        externalCallbacks.current.onActiveLocatorChange?.(locator, true);
      else if (changed)
        externalCallbacks.current.onActiveLocatorChange?.(locator);
    });
  }, [coordinator, visualLocatorTracker, segmentHighlightController]);
  useStrictModeSafeResourceCleanup(
    domRangeMapper === undefined ? ownedDomRangeMapper : undefined,
  );
  useLayoutEffect(() => {
    const callbacks = {
      navigateToLocator: (locator: ReadingLocatorV1) => {
        reflowRestorer.cancel();
        completeInitialRestoration(
          Object.freeze({
            status: "superseded",
            locator: coordinator.state.activeLocator,
          }),
        );
        if (pendingPlacement.current !== undefined)
          pendingPlacement.current.navigationRevision = undefined;
        const previousRevision = coordinator.state.navigationRevision;
        coordinator.navigateToLocator(locator);
        if (coordinator.state.navigationRevision !== previousRevision) {
          handledNavigationRevision.current =
            coordinator.state.navigationRevision;
        }
        if (coordinator.state.contentStatus === "chapter-too-large") {
          notifySettlement("narration-boundary");
        }
      },
      settleLocator: (locator: ReadingLocatorV1) => {
        // Audible settlement supersedes the older preference capture. Hold
        // sampling while cancel() releases its own suspension.
        const resume = visualLocatorTracker.suspend();
        const current = coordinator.state.activeLocator;
        if (
          current.spineItemIndex !== locator.spineItemIndex ||
          current.anchor.anchorIndex !== locator.anchor.anchorIndex ||
          current.textOffsetCodePoints !== locator.textOffsetCodePoints
        ) {
          reflowRestorer.cancel();
        }
        visualLocatorTracker.setCurrentLocator(locator);
        coordinator.updateActiveVisualLocator(locator);
        narrationSource?.updateVisibleLocator?.(locator);
        resume({ requestSample: false });
      },
      recordAutomaticFollowPlacement: (locator: ReadingLocatorV1) =>
        visualLocatorTracker.recordAutomaticFollowPlacement(locator),
      admitManualScrollMovement: () => {
        const moved = visualLocatorTracker.admitManualScrollMovement();
        if (moved) visualLocatorTracker.requestSample();
        return moved;
      },
      suspendVisualSampling: () => visualLocatorTracker.suspend(),
    };
    segmentHighlightController.setCallbacks(callbacks);
    return () => segmentHighlightController.setCallbacks(undefined);
  }, [
    completeInitialRestoration,
    coordinator,
    narrationSource,
    notifySettlement,
    reflowRestorer,
    segmentHighlightController,
    visualLocatorTracker,
  ]);
  const attemptInitialRestoration = useCallback((): void => {
    if (
      readerDocumentRef.current === null ||
      readerViewportRef.current === null ||
      destinationRef.current === null
    ) {
      return;
    }
    if (
      initialLocator === undefined &&
      !defaultPlacementReported.current &&
      coordinator.state.navigationRevision === 0 &&
      coordinator.state.contentStatus === "render" &&
      pendingPlacement.current === undefined
    ) {
      defaultPlacementReported.current = true;
      externalCallbacks.current.onDefaultPlacement?.(
        coordinator.state.activeLocator,
      );
    }
    if (
      waitingForDestination.current === coordinator.state.navigationRevision &&
      pendingPlacement.current === undefined
    ) {
      waitingForDestination.current = undefined;
      externalCallbacks.current.narrationSource?.updateVisibleLocator?.(
        coordinator.state.activeLocator,
      );
      settlePlacement(displayedPlacement(coordinator.state), "reflow");
    }
    if (initialRestoration.current !== "waiting") return;
    initialRestoration.current = "restoring";
    if (
      !reflowRestorer.preserve(coordinator.state.activeLocator, "restoration")
    ) {
      completeInitialRestoration(
        Object.freeze({
          status: "unavailable",
          locator: coordinator.state.activeLocator,
        }),
      );
    }
  }, [
    completeInitialRestoration,
    coordinator,
    initialLocator,
    reflowRestorer,
    settlePlacement,
  ]);
  const setReaderViewportRef = useCallback(
    (element: HTMLDivElement | null): void => {
      bindViewportInput(element);
      if (
        element === null &&
        initialRestoration.current !== "done" &&
        reflowRestorer.restoring
      ) {
        // Detaching the viewport cancels this placement. A ref replay can
        // retry it when the viewport, document and destination reconnect.
        initialRestoration.current = "waiting";
      }
      readerViewportRef.current = element;
      visualLocatorTracker.setRoot(element);
      reflowRestorer.setRoot(element);
      segmentHighlightController.setRoot(element);
      attemptInitialRestoration();
    },
    [
      attemptInitialRestoration,
      bindViewportInput,
      reflowRestorer,
      segmentHighlightController,
      visualLocatorTracker,
    ],
  );
  const setReaderDocumentRef = useCallback(
    (element: HTMLElement | null): void => {
      readerDocumentRef.current = element;
      attemptInitialRestoration();
    },
    [attemptInitialRestoration],
  );
  const finishProgrammaticNavigation = useCallback(
    (outcome?: ReaderNavigationSettlement): void => {
      visualLocatorTracker.setCurrentLocator(coordinator.state.activeLocator);
      const pending = pendingPlacement.current;
      if (
        pending?.navigationRevision === coordinator.state.navigationRevision
      ) {
        notifySettlement(pending.reason, outcome);
      }
      resumeAfterPlacement(resumeProgrammaticNavigationRef);
    },
    [coordinator, notifySettlement, visualLocatorTracker],
  );
  const onPreparationFailed = useCallback(() => {
    const revision = state.navigationRevision;
    if (
      coordinator.state.navigationRevision !== revision ||
      failedPreparation.current === revision
    )
      return;
    failedPreparation.current = revision;
    waitingForDestination.current = undefined;
    const pending = pendingPlacement.current;
    // A replacement can already own the suspension while awaiting containment.
    if (pending !== undefined && pending.navigationRevision !== revision)
      return;
    reflowRestorer.cancel();
    const unavailable = { status: "unavailable", reason: "placement" } as const;
    if (initialRestoration.current !== "done") {
      completeInitialRestoration({
        status: "unavailable",
        locator: coordinator.state.activeLocator,
      });
    } else if (pending !== undefined) {
      handledNavigationRevision.current = revision;
      finishProgrammaticNavigation(unavailable);
    } else {
      settlePlacement(unavailable, "reflow");
    }
  }, [
    state.navigationRevision,
    coordinator,
    reflowRestorer,
    completeInitialRestoration,
    finishProgrammaticNavigation,
    settlePlacement,
  ]);
  useLayoutEffect(() => {
    if (pendingRestoration === undefined) return;
    const { result, navigationRevision } = pendingRestoration;
    if (navigationRevision !== coordinator.state.navigationRevision) return;
    if (
      navigationRevision !== 0 &&
      pendingPlacement.current?.navigationRevision !== navigationRevision
    )
      return;
    const strictPassage = requiresExactPassage(pendingPlacement.current);
    if (
      navigationRevision !== 0 &&
      result.placement === "unavailable" &&
      !strictPassage
    ) {
      finishProgrammaticNavigation({
        status: "unavailable",
        reason: "placement",
      });
      return;
    }
    // A mounted block is not proof of exact placement. Preserve a visible
    // interior range even when bottom-of-document clamping prevents alignment.
    const { resolved, rect, viewport } = measurePlacement(result);
    const visible =
      rect !== undefined &&
      viewport !== undefined &&
      rect.top >= viewport.top &&
      rect.bottom <= viewport.bottom;
    const exact =
      result.placement === "exact-range" && (result.aligned || visible);
    if (resolved !== undefined && !exact) {
      coordinator.updateActiveVisualLocator(resolved.locatedBlock.startLocator);
      // The restorer already aligned a successful block fallback to the reading
      // line. A second element scroll would replace that measured placement.
      if (!result.aligned)
        destinationRef.current?.scrollIntoView?.({ block: "start" });
    }
    if (navigationRevision === 0) {
      visualLocatorTracker.setCurrentLocator(coordinator.state.activeLocator);
      completeInitialRestoration({
        status: result.placement === "unavailable" ? "unavailable" : "settled",
        locator: coordinator.state.activeLocator,
      });
      return;
    }
    if (!strictPassage) {
      finishProgrammaticNavigation();
      return;
    }
    const block = destinationRef.current;
    const blockRect =
      block === null ? undefined : environment.elementRect(block);
    const blockVisible =
      blockRect !== undefined &&
      viewport !== undefined &&
      blockRect.bottom >= viewport.top &&
      blockRect.top <= viewport.bottom;
    const exactBlock =
      result.locator.textOffsetCodePoints === 0 &&
      result.placement === "block-start" &&
      (result.aligned || blockVisible);
    const locator = coordinator.state.activeLocator;
    if (exact || exactBlock) {
      finishProgrammaticNavigation({ status: "settled", locator });
    } else if (result.placement !== "unavailable" && blockVisible) {
      finishProgrammaticNavigation({ status: "approximate", locator });
    } else {
      finishProgrammaticNavigation({
        status: "unavailable",
        reason: "placement",
      });
    }
  }, [
    completeInitialRestoration,
    coordinator,
    environment,
    finishProgrammaticNavigation,
    measurePlacement,
    pendingRestoration,
    visualLocatorTracker,
  ]);
  const focusDestination = useCallback(
    (destination: HTMLElement): void => {
      destination.scrollIntoView?.({ block: "start" });
      if (state.destinationBlock.kind === "heading") {
        destination.focus({ preventScroll: true });
        return;
      }
      readerDocumentRef.current?.focus({ preventScroll: true });
    },
    [state.destinationBlock.kind],
  );
  const setDestinationRef = useCallback(
    (element: HTMLElement | null) => {
      destinationRef.current = element;
      attemptInitialRestoration();
      if (
        element !== null &&
        state.navigationRevision > 0 &&
        coordinator.state.navigationRevision === state.navigationRevision &&
        (pendingPlacement.current === undefined ||
          pendingPlacement.current.navigationRevision ===
            state.navigationRevision) &&
        handledNavigationRevision.current !== state.navigationRevision
      ) {
        handledNavigationRevision.current = state.navigationRevision;
        const strictPassage = requiresExactPassage(pendingPlacement.current);
        if (
          strictPassage &&
          coordinator.state.activeLocator.textOffsetCodePoints === 0
        )
          focusDestination(element);
        if (
          coordinator.state.activeLocator.textOffsetCodePoints > 0 ||
          strictPassage
        ) {
          if (
            reflowRestorer.preserve(
              coordinator.state.activeLocator,
              "restoration",
            )
          )
            return;
          if (strictPassage) {
            finishProgrammaticNavigation({
              status: "unavailable",
              reason: "placement",
            });
            return;
          }
        }
        focusDestination(element);
        finishProgrammaticNavigation();
      }
    },
    [
      attemptInitialRestoration,
      finishProgrammaticNavigation,
      focusDestination,
      coordinator,
      reflowRestorer,
      state.navigationRevision,
    ],
  );
  const targetAvailability = useCallback(
    (target: SemanticDocumentTarget): ReaderTargetAvailability =>
      coordinator.targetAvailability(target),
    [coordinator],
  );
  const runProgrammaticNavigation = useCallback(
    (
      navigate: () => void,
      reason: ReaderUserNavigationEvent,
      narration?: NarrationPlacementRequest,
    ): void => {
      if (reason === "chapter-navigation") {
        segmentHighlightController.clear();
      }
      const request: ReaderPlacementRequest = {
        publication: publication.book.identity,
        revision: ++placementRevision.current,
        ...(narration === undefined ? {} : { narration }),
      };
      const pending: PendingPlacement = {
        request,
        reason,
        navigationRevision: undefined,
      };
      pendingPlacement.current = pending;
      waitingForDestination.current = undefined;
      setParagraphPlacementPending(true);
      visualLocatorTracker.clearManualScrollIntent();
      narrationSource?.beginReaderPlacement?.(request);
      // Retire the older reader operation at admission, even if containing the
      // new intent subsequently fails. Its delayed restoration cannot succeed.
      const resume = visualLocatorTracker.suspend();
      reflowRestorer.cancel();
      completeInitialRestoration({
        status: "superseded",
        locator: coordinator.state.activeLocator,
      });
      resumeAfterPlacement(resumeProgrammaticNavigationRef);
      resumeProgrammaticNavigationRef.current = resume;
      const rejectNavigation = (): void => {
        if (pendingPlacement.current !== pending) return;
        notifySettlement(reason, { status: "rejected" });
        resumeAfterPlacement(resumeProgrammaticNavigationRef);
      };
      const continueNavigation = (): void => {
        if (pendingPlacement.current !== pending) return;
        // Layout can start another reflow while audio containment is awaited.
        // It belongs to the old document and must release sampling before commit.
        reflowRestorer.cancel();
        const revision = coordinator.state.navigationRevision;
        // A destination ref can settle synchronously during navigate().
        pending.navigationRevision = revision + 1;
        navigate();
        if (pendingPlacement.current !== pending) return;
        const nextRevision = coordinator.state.navigationRevision;
        if (nextRevision === revision) {
          finishProgrammaticNavigation();
          notifySettlement(reason, { status: "rejected" });
        } else if (handledNavigationRevision.current !== nextRevision) {
          pending.navigationRevision = nextRevision;
        }
      };
      let invalidation: void | Promise<void>;
      try {
        invalidation = onNavigationIntent?.(reason);
      } catch {
        rejectNavigation();
        return;
      }
      if (invalidation === undefined) {
        continueNavigation();
      } else {
        void invalidation.then(continueNavigation).catch(rejectNavigation);
      }
    },
    [
      coordinator,
      completeInitialRestoration,
      finishProgrammaticNavigation,
      onNavigationIntent,
      narrationSource,
      notifySettlement,
      reflowRestorer,
      segmentHighlightController,
      visualLocatorTracker,
      publication,
    ],
  );
  const activateTarget = useCallback(
    (target: SemanticDocumentTarget) => {
      if (navigationRef.current?.hidden === false) closeContents();
      runProgrammaticNavigation(
        () => coordinator.navigateToTarget(target),
        "chapter-navigation",
      );
    },
    [coordinator, runProgrammaticNavigation, closeContents],
  );
  const activateParagraphLeaf = useCallback(
    (locatedBlock: PublicationLocatedBlock): void => {
      if (
        pendingPlacement.current !== undefined ||
        initialRestoration.current !== "done"
      )
        return;
      const target = locatedBlock.startLocator;
      if (narrationSource?.startAtLocator?.(target) === true) {
        paragraphLeafController.beginPreparation(target);
      }
    },
    [narrationSource, paragraphLeafController],
  );
  const projectParagraphLeafPreview = useCallback((): void => {
    const current = coordinator.state;
    const placement = paragraphLeafPlacement.current;
    const ownsCurrentOccurrence = (
      block: PublicationLocatedBlock | undefined,
    ): boolean =>
      block !== undefined &&
      current.contentStatus !== "chapter-too-large" &&
      block.documentId === current.activeDocument.id &&
      block.startLocator.spineItemIndex ===
        current.activeLocator.spineItemIndex;
    if (!ownsCurrentOccurrence(placement.hovered))
      placement.hovered = undefined;
    if (!ownsCurrentOccurrence(placement.focused))
      placement.focused = undefined;
    paragraphLeafController.setPreviewLocator(
      (placement.focused ?? placement.hovered)?.startLocator ??
        current.activeLocator,
    );
  }, [coordinator, paragraphLeafController]);
  const releaseParagraphLeafHover = useCallback((): void => {
    paragraphLeafPlacement.current.hovered = undefined;
    projectParagraphLeafPreview();
  }, [projectParagraphLeafPreview]);
  const updateParagraphLeafFocus = useCallback(
    (event: ReactFocusEvent<HTMLDivElement>): void => {
      if (!event.target.classList.contains("paragraph-leaf")) return;
      paragraphLeafPlacement.current.focused =
        event.type === "focus"
          ? paragraphLeafController.getSnapshot().locatedBlock
          : undefined;
      projectParagraphLeafPreview();
    },
    [paragraphLeafController, projectParagraphLeafPreview],
  );
  const previewParagraphLeafAtPointer = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): void => {
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }
      const targetElement =
        target instanceof Element ? target : target.parentElement;
      if (
        targetElement !== null &&
        targetElement.closest(".paragraph-leaf-host") !== null
      ) {
        return;
      }
      const locatedBlock = activeDomRangeMapper.locatedBlockForNode(target);
      if (
        locatedBlock?.block.kind === "heading" ||
        locatedBlock?.block.kind === "paragraph"
      ) {
        paragraphLeafPlacement.current.hovered = locatedBlock;
        projectParagraphLeafPreview();
      }
    },
    [activeDomRangeMapper, projectParagraphLeafPreview],
  );
  useLayoutEffect(() => {
    if (initialRestorationPending || preferences === undefined) return;
    const intent = coordinator.setPreferences(preferences);
    if (intent !== undefined) {
      visualLocatorTracker.clearManualScrollIntent();
      const revision = coordinator.state.navigationRevision;
      if (failedPreparation.current === revision) return;
      const pendingNavigation =
        pendingPlacement.current?.navigationRevision === revision;
      // The destination ref owns a progressively rendered jump until its
      // block mounts. Reflow cannot finish that jump on a frame deadline.
      if (pendingNavigation && handledNavigationRevision.current !== revision)
        return;
      // Reflow replaces the pending placement, so retain its navigation
      // settlement and sampling release when a passage is still settling.
      reflowRestorer.preserve(
        intent.locator,
        pendingNavigation ? "restoration" : "preference",
      );
    }
  }, [
    coordinator,
    initialRestorationPending,
    preferences,
    reflowRestorer,
    visualLocatorTracker,
  ]);
  const focusReaderContent = useCallback(
    (event: ReactMouseEvent<HTMLAnchorElement>): void => {
      event.preventDefault();
      readerDocumentRef.current?.focus({ preventScroll: true });
    },
    [],
  );
  const focusTableOfContents = useCallback(
    (event: ReactMouseEvent<HTMLAnchorElement>): void => {
      event.preventDefault();
      if (contentsOpen) {
        navigationRef.current?.focus({ preventScroll: true });
      } else {
        focusContentsAfterOpen.current = true;
        setContentsOpen(true);
      }
    },
    [contentsOpen],
  );
  useLayoutEffect(() => {
    if (contentsOpen && focusContentsAfterOpen.current) {
      focusContentsAfterOpen.current = false;
      navigationRef.current?.focus({ preventScroll: true });
    }
  }, [contentsOpen]);

  useEffect(() => {
    const unsubscribe = activeDomRangeMapper.subscribe(() => {
      segmentHighlightController.refresh();
    });
    segmentHighlightController.refresh();
    return unsubscribe;
  }, [activeDomRangeMapper, segmentHighlightController]);
  useLayoutEffect(() => {
    projectParagraphLeafPreview();
  }, [
    projectParagraphLeafPreview,
    readerContentRoot,
    state.activeDocument.id,
    state.activeLocator,
    state.contentStatus,
  ]);
  useEffect(() => {
    if (narrationSource === undefined) {
      return;
    }
    const reconcile = (): void => {
      paragraphLeafController.reconcile(narrationSource.observe());
    };
    const unsubscribeState = narrationSource.subscribe(reconcile);
    const unsubscribeProgress = narrationSource.subscribeAudibleProgress(
      (observation) => paragraphLeafController.accept(observation),
    );
    reconcile();
    return () => {
      unsubscribeProgress();
      unsubscribeState();
    };
  }, [narrationSource, paragraphLeafController]);
  useEffect(() => {
    if (narrationSource === undefined) {
      segmentHighlightController.clear();
      return;
    }
    const reconcile = (): void => {
      segmentHighlightController.reconcile(narrationSource.observe());
    };
    const unsubscribeState = narrationSource.subscribe(reconcile);
    const unsubscribeProgress = narrationSource.subscribeAudibleProgress(
      (observation) => {
        segmentHighlightController.accept(observation);
      },
    );
    reconcile();
    return () => {
      unsubscribeProgress();
      unsubscribeState();
      segmentHighlightController.clear();
    };
  }, [narrationSource, segmentHighlightController]);
  useEffect(() => {
    if (narrationSource?.subscribeNavigationRequests === undefined) {
      return;
    }
    return narrationSource.subscribeNavigationRequests((request) => {
      runProgrammaticNavigation(
        () => coordinator.navigateToLocator(request.locator),
        "narration-boundary",
        request,
      );
    });
  }, [coordinator, narrationSource, runProgrammaticNavigation]);
  useLayoutEffect(() => {
    segmentHighlightController.refresh();
  }, [
    segmentHighlightController,
    state.activeDocument.id,
    state.contentStatus,
    state.preferences,
  ]);
  useEffect(
    () => () => {
      placementRevision.current += 1;
      pendingPlacement.current = undefined;
      resumeAfterPlacement(initialVisualLocatorResumeRef);
      resumeProgrammaticNavigationRef.current?.();
      resumeProgrammaticNavigationRef.current = undefined;
    },
    [],
  );

  useLayoutEffect(() => {
    if (
      initialRestoration.current !== "done" &&
      state.contentStatus === "chapter-too-large"
    ) {
      completeInitialRestoration(
        Object.freeze({
          status: "unavailable",
          locator: state.activeLocator,
        }),
      );
      return;
    }
    if (
      state.navigationRevision === 0 ||
      (pendingPlacement.current !== undefined &&
        pendingPlacement.current.navigationRevision !==
          state.navigationRevision) ||
      handledNavigationRevision.current === state.navigationRevision
    ) {
      return;
    }

    if (state.contentStatus === "chapter-too-large") {
      handledNavigationRevision.current = state.navigationRevision;
      readerDocumentRef.current?.focus({ preventScroll: true });
      finishProgrammaticNavigation();
      return;
    }

    const destination = destinationRef.current;
    if (destination !== null) {
      handledNavigationRevision.current = state.navigationRevision;
      focusDestination(destination);
      finishProgrammaticNavigation();
    }
  }, [
    completeInitialRestoration,
    finishProgrammaticNavigation,
    focusDestination,
    state.contentStatus,
    state.activeLocator,
    state.navigationRevision,
  ]);

  return (
    <div
      className="semantic-reader"
      data-reader-mode="continuous"
      data-reader-text-scale={state.preferences.textScale}
      data-reader-line-spacing={state.preferences.lineSpacing}
      data-reader-content-width={state.preferences.contentWidth}
      data-reader-theme={state.preferences.theme}
      aria-busy={initialRestorationPending || undefined}
    >
      <a
        className="reader-skip-link"
        href={`#${contentId}`}
        onClick={focusReaderContent}
      >
        Skip to reader content
      </a>
      <div className="reader-toolbar">
        <button
          type="button"
          aria-expanded={contentsOpen}
          ref={contentsTriggerRef}
          aria-controls={navigationId}
          onClick={() => setContentsOpen((open) => !open)}
        >
          {contentsOpen ? "Hide table of contents" : "Show table of contents"}
        </button>
        <div
          className="reader-chapter-controls"
          aria-label="Chapter navigation"
        >
          <button
            type="button"
            data-reader-action="previous-chapter"
            disabled={!state.canGoPrevious}
            onClick={() =>
              runProgrammaticNavigation(
                () => coordinator.goPrevious(),
                "chapter-navigation",
              )
            }
          >
            Previous chapter
          </button>
          <button
            type="button"
            data-reader-action="next-chapter"
            disabled={!state.canGoNext}
            onClick={() =>
              runProgrammaticNavigation(
                () => coordinator.goNext(),
                "chapter-navigation",
              )
            }
          >
            Next chapter
          </button>
        </div>
        <p
          className="reader-navigation-status"
          aria-live="polite"
          aria-atomic="true"
        >
          {state.message}
        </p>
        <a
          className="reader-return-link"
          href={`#${navigationId}`}
          onClick={focusTableOfContents}
        >
          Back to table of contents
        </a>
      </div>
      <div className="reader-workspace">
        {contentsOpen ? (
          <button
            type="button"
            className="reader-toc-backdrop"
            aria-label="Close table of contents"
            onClick={closeContents}
          />
        ) : null}
        <nav
          ref={navigationRef}
          id={navigationId}
          className="reader-toc"
          data-open={contentsOpen || undefined}
          aria-label="Table of contents"
          tabIndex={-1}
          hidden={!contentsOpen}
        >
          <div className="reader-toc-heading">
            <h3>Table of contents</h3>
            <button type="button" onClick={closeContents}>
              Close contents
            </button>
          </div>
          {publication.navigation.length === 0 ? (
            <p className="reader-toc-empty">
              No table of contents is available.
            </p>
          ) : (
            <MemoizedNavigationTree
              nodes={publication.navigation}
              coordinator={coordinator}
              onNavigateTarget={activateTarget}
            />
          )}
        </nav>
        <div
          ref={setReaderViewportRef}
          className="reader-viewport"
          data-reader-scroll-owner="true"
          role="region"
          tabIndex={-1}
          aria-label="Publication reading viewport"
          onFocusCapture={() => {
            if (contentsOpen) setContentsOpen(false);
          }}
          onTouchMove={onTouchMove}
          onKeyDown={onKeyDown}
          onScroll={onScroll}
        >
          <div className="reader-layout">
            <div className="reader-reading-pane">
              <div
                ref={setReaderContentRef}
                id={contentId}
                className="reader-content"
                onPointerOver={previewParagraphLeafAtPointer}
                onPointerLeave={releaseParagraphLeafHover}
                onPointerCancel={releaseParagraphLeafHover}
                onFocus={updateParagraphLeafFocus}
                onBlur={updateParagraphLeafFocus}
              >
                <ParagraphLeaf
                  contentRoot={readerContentRoot}
                  domRangeMapper={activeDomRangeMapper}
                  locatedBlock={leafSnapshot.locatedBlock}
                  state={leafSnapshot.state}
                  disabled={leafSnapshot.disabled}
                  placementPending={
                    paragraphPlacementPending || initialRestorationPending
                  }
                  layoutRevision={[
                    state.activeDocument.id,
                    state.preferences.textScale,
                    state.preferences.lineSpacing,
                    state.preferences.contentWidth,
                  ].join(":")}
                  onActivate={activateParagraphLeaf}
                />
                {state.contentStatus === "chapter-too-large" ? (
                  <ChapterTooLargeContent readerRef={setReaderDocumentRef} />
                ) : (
                  <SemanticDocumentContent
                    key={state.activeLocator.spineItemIndex}
                    document={state.activeDocument}
                    onPreparationFailed={onPreparationFailed}
                    targetAvailability={targetAvailability}
                    onActivateTarget={activateTarget}
                    destinationBlock={state.destinationBlock}
                    destinationRef={setDestinationRef}
                    readerRef={setReaderDocumentRef}
                    rasterImageLoader={rasterImageLoader}
                    domRangeMapper={activeDomRangeMapper}
                    visualLocatorTracker={visualLocatorTracker}
                    locatedBlocks={activeLocatedBlocks}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
