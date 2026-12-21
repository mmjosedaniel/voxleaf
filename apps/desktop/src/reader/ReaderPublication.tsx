import { useUi } from "../ui-language";
import { createPortal } from "react-dom";
import { ReaderIcon } from "../ReaderIcon";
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
  type ReaderPreferencesV2,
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
import { useReaderFont } from "./use-reader-font";
import { useReaderViewportInput } from "./use-reader-viewport-input";
import { indexReadingProgress } from "./reading-progress";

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
  const { t } = useUi();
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
              — {t(availability.explanation)}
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
  readonly contentsHost?: HTMLDivElement | null;
  readonly focusMode?: boolean;
  readonly onNavigationSettlement?: (
    settlement: ReaderNavigationSettlement,
    reason: ReaderLocatorSettlementReason,
  ) => boolean | void;
  readonly publication: OpenedPublication;
  readonly initialPreferences?: ReaderPreferencesV2;
  readonly preferences?: ReaderPreferencesV2;
  readonly onFontFallbackChange?: (fallback: boolean) => void;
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
  contentsHost,
  focusMode = false,
  publication,
  initialPreferences = DEFAULT_READER_PREFERENCES,
  preferences,
  onFontFallbackChange,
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
  const { t, language } = useUi();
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
        preferences: { ...initialPreferences, fontFamily: "georgia" },
      }),
  );
  const placementRevision = useRef(0);
  const pendingPlacement = useRef<PendingPlacement | undefined>(undefined);
  // A requested locator can exist before Auto direction or incremental
  // rendering has produced a destination. Only display a measured or
  // settled position for this navigation, independently of narration.
  const [positionRevision, setPositionRevision] = useState<number>();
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
      if (settlement.status === "unavailable") setPositionRevision(undefined);
      else if (
        settlement.status === "settled" ||
        settlement.status === "approximate"
      )
        setPositionRevision(coordinator.state.navigationRevision);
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
  const requestedPreferences = preferences ?? initialPreferences;
  const loadedFont = useReaderFont(
    requestedPreferences.fontFamily,
    visualLocatorTracker,
  );
  const fontFallback =
    requestedPreferences.fontFamily !== "georgia" && loadedFont === "georgia";
  useLayoutEffect(() => {
    if (!fontFallback || !onFontFallbackChange) return;
    onFontFallbackChange(true);
    return () => onFontFallbackChange(false);
  }, [fontFallback, onFontFallbackChange]);
  const initialFontPlacement = useRef<"loading" | "aligning" | undefined>(
    initialRestorationRequired && loadedFont === undefined
      ? "loading"
      : undefined,
  );
  const initialVisualLocatorResumeRef = useRef<
    ReturnType<ActiveVisualLocatorTracker["suspend"]> | undefined
  >(undefined);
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
      initialFontPlacement.current = undefined;
      visualLocatorTracker.cancelManualPlacement();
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
    [coordinator, visualLocatorTracker],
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
        (result.reason === "preference" || result.reason === "font") &&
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
      if (result.reason === "preference" || result.reason === "font") {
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
        if (
          coordinator.state.navigationRevision === 0 &&
          result.placement !== "unavailable"
        )
          setPositionRevision(0);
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
  const fontFamily = loadedFont ?? state.preferences.fontFamily;
  useLayoutEffect(() => {
    visualLocatorTracker.rebaseManualScrollIntent();
  }, [state.preferences.fontFamily, visualLocatorTracker]);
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
  const [returnKey, setReturnKey] = useState<string>();
  const returnActionRef = useCallback((button: HTMLButtonElement | null) => {
    if (!button) return;
    // A new segment or Stop can remove this action before activation.
    return () => {
      if (button === document.activeElement)
        readerViewportRef.current?.focus({ preventScroll: true });
    };
  }, []);
  const progress = useMemo(
    () => indexReadingProgress(publication.locators),
    [publication.locators],
  );
  const percent =
    positionRevision === state.navigationRevision &&
    state.contentStatus === "render" &&
    !initialRestorationPending &&
    !paragraphPlacementPending
      ? progress.percent(state.activeLocator)
      : undefined;
  const activeLocatedBlocks = useMemo(
    () =>
      publication.locators.filter(
        (locatedBlock) =>
          locatedBlock.documentId === state.activeDocument.id &&
          locatedBlock.startLocator.spineItemIndex ===
            state.activeLocator.spineItemIndex,
      ),
    [
      publication.locators,
      state.activeDocument.id,
      state.activeLocator.spineItemIndex,
    ],
  );
  const [leafHelpHost, setLeafHelpHost] = useState<HTMLDivElement | null>(null);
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
  useEffect(() => {
    if (!contentsOpen) return;
    // The settings dialog has first refusal in window capture. Close the
    // contents panel before focus mode can see this key.
    const dismiss = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      closeContents();
    };
    document.addEventListener("keydown", dismiss, true);
    return () => document.removeEventListener("keydown", dismiss, true);
  }, [contentsOpen, closeContents]);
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
  useLayoutEffect(() => {
    const viewport = readerViewportRef.current;
    if (
      !viewport ||
      !readerContentRoot ||
      typeof ResizeObserver === "undefined"
    )
      return;
    const observer = new ResizeObserver(() =>
      segmentHighlightController.updateReturnTarget(),
    );
    observer.observe(viewport);
    observer.observe(readerContentRoot);
    return () => observer.disconnect();
  }, [readerContentRoot, segmentHighlightController]);
  // A cold font can arrive between the user's input and the compositor's
  // first scroll. Yield the saved alignment only on measured movement.
  const yieldFontPlacement = useCallback(() => {
    reflowRestorer.cancelViewportRestoration();
    if (initialFontPlacement.current === undefined || pendingPlacement.current)
      return;
    reflowRestorer.cancel();
    resumeAfterPlacement(initialVisualLocatorResumeRef);
    visualLocatorTracker.requestManualPlacement(() =>
      completeInitialRestoration({
        status: "unavailable",
        locator: coordinator.state.activeLocator,
      }),
    );
  }, [
    completeInitialRestoration,
    coordinator,
    reflowRestorer,
    visualLocatorTracker,
  ]);
  const { bindViewportInput, onTouchMove, onKeyDown, onScroll } =
    useReaderViewportInput(
      readerViewportRef,
      visualLocatorTracker,
      reflowRestorer,
      segmentHighlightController,
      yieldFontPlacement,
    );
  useLayoutEffect(() => {
    visualLocatorTracker.setOnLocator((locator, measuredManual) => {
      // A measured movement can recover an unavailable narrator even if the
      // locator is unchanged. App independently admits the passive save.
      if (measuredManual && pendingPlacement.current === undefined) {
        if (initialFontPlacement.current !== undefined) {
          // The saved offset was superseded. Only the measured position is
          // eligible for playback and for the ordinary manual save below.
          completeInitialRestoration({ status: "superseded", locator });
          settlePlacement({ status: "settled", locator }, "reflow");
        }
        setPositionRevision(coordinator.state.navigationRevision);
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
  }, [
    completeInitialRestoration,
    coordinator,
    settlePlacement,
    visualLocatorTracker,
    segmentHighlightController,
  ]);
  useStrictModeSafeResourceCleanup(
    domRangeMapper === undefined ? ownedDomRangeMapper : undefined,
  );
  useLayoutEffect(() => {
    const callbacks = {
      onReturnTarget: setReturnKey,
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
        setPositionRevision(coordinator.state.navigationRevision);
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
    if (
      initialRestoration.current !== "waiting" ||
      initialFontPlacement.current === "loading"
    )
      return;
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
  // A cold reopen must settle its exact offset on the final metrics. Leave
  // navigation free to supersede this placement while the faces are loading.
  useLayoutEffect(() => {
    if (
      !initialRestorationPending ||
      initialFontPlacement.current !== "loading" ||
      loadedFont === undefined
    )
      return;
    if (state.preferences.fontFamily !== fontFamily) {
      coordinator.setPreferences({ ...state.preferences, fontFamily });
      return;
    }
    initialFontPlacement.current = "aligning";
    attemptInitialRestoration();
  }, [
    attemptInitialRestoration,
    coordinator,
    fontFamily,
    loadedFont,
    initialRestorationPending,
    state.preferences,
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
      // A render initializer can run twice for one tracker in StrictMode.
      // Acquire a single suspension per attached viewport and release it
      // on settlement or ref replay, before another placement can begin.
      if (element === null) resumeAfterPlacement(initialVisualLocatorResumeRef);
      else if (initialRestoration.current !== "done")
        initialVisualLocatorResumeRef.current ??=
          visualLocatorTracker.suspend();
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
    setPositionRevision(undefined);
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
      if (
        element &&
        state.navigationRevision === 0 &&
        !initialRestorationRequired
      )
        setPositionRevision(0);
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
      initialRestorationRequired,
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
      const current = coordinator.state;
      if (
        pendingPlacement.current !== undefined ||
        initialRestoration.current !== "done" ||
        current.contentStatus !== "render" ||
        current.activeDocument.id !== locatedBlock.documentId ||
        current.activeLocator.spineItemIndex !==
          locatedBlock.startLocator.spineItemIndex ||
        !activeDomRangeMapper.leafElementFor(locatedBlock)
      )
        return;
      const target = locatedBlock.startLocator;
      if (narrationSource?.startAtLocator?.(target) === true) {
        paragraphLeafController.beginPreparation(target);
      }
    },
    [
      activeDomRangeMapper,
      coordinator,
      narrationSource,
      paragraphLeafController,
    ],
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
      (placement.hovered ?? placement.focused)?.startLocator ??
        current.activeLocator,
    );
  }, [coordinator, paragraphLeafController]);
  const releaseParagraphLeafHover = useCallback((): void => {
    paragraphLeafPlacement.current.hovered = undefined;
    projectParagraphLeafPreview();
  }, [projectParagraphLeafPreview]);
  const updateParagraphLeafFocus = useCallback(
    (block: PublicationLocatedBlock | undefined): void => {
      paragraphLeafPlacement.current.focused = block;
      if (block) paragraphLeafPlacement.current.hovered = undefined;
      projectParagraphLeafPreview();
    },
    [projectParagraphLeafPreview],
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
      const touch = event.pointerType === "touch";
      if (touch && event.type !== "pointerup") return;
      // The pointer can already be over a line when keyboard focus leaves
      // its shared leaf. A deliberate click or tap reselects that line.
      if (
        event.type === "pointerup" &&
        (event.button !== 0 ||
          !event.isPrimary ||
          targetElement?.closest("button, a") ||
          target.ownerDocument?.getSelection()?.isCollapsed === false)
      )
        return;
      // A tap in the margin may select a dense line. Only a leaf click starts audio.
      const bounds = touch
        ? readerDocumentRef.current?.getBoundingClientRect()
        : undefined;
      const hit =
        touch && bounds && event.clientX < bounds.left
          ? document.elementFromPoint(bounds.left + 1, event.clientY)
          : target;
      const locatedBlock = hit && activeDomRangeMapper.locatedBlockForNode(hit);
      if (locatedBlock && activeDomRangeMapper.leafElementFor(locatedBlock)) {
        paragraphLeafPlacement.current.hovered = locatedBlock;
        projectParagraphLeafPreview();
      }
    },
    [activeDomRangeMapper, projectParagraphLeafPreview],
  );
  useLayoutEffect(() => {
    if (initialRestorationPending) return;
    const intent = coordinator.setPreferences(
      requestedPreferences.fontFamily === fontFamily
        ? requestedPreferences
        : { ...requestedPreferences, fontFamily },
    );
    if (intent !== undefined) {
      // A held scrollbar alone does not establish a new reading position.
      if (
        intent.preference === "fontFamily" &&
        visualLocatorTracker.manualMovementPending &&
        pendingPlacement.current === undefined
      ) {
        visualLocatorTracker.requestSample();
        return;
      }
      if (intent.preference !== "fontFamily")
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
        pendingNavigation
          ? "restoration"
          : intent.preference === "fontFamily"
            ? "font"
            : "preference",
      );
    }
  }, [
    coordinator,
    initialRestorationPending,
    fontFamily,
    requestedPreferences,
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

  const chapterNumber = state.presentedChapterIndex + 1;
  const bookPercent =
    percent === undefined
      ? undefined
      : language === "es"
        ? `${percent}\u00a0%`
        : `${percent}%`;
  const contentsLabel = t(
    contentsOpen ? "Hide table of contents" : "Show table of contents",
  );
  const trigger = (
    <button
      type="button"
      className="reader-contents-toggle"
      aria-expanded={contentsOpen}
      ref={contentsTriggerRef}
      aria-controls={navigationId}
      aria-label={contentsLabel}
      title={contentsLabel}
      onClick={() => {
        if (contentsOpen) closeContents();
        else {
          focusContentsAfterOpen.current = true;
          setContentsOpen(true);
        }
      }}
    >
      <ReaderIcon name="contents" />
      <span>{t("Contents")}</span>
    </button>
  );
  return (
    <div
      className="semantic-reader"
      data-reader-mode="continuous"
      data-reader-font-family={state.preferences.fontFamily}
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
        {t("Skip to reader content")}
      </a>
      <div className="reader-toolbar">
        {contentsHost ? createPortal(trigger, contentsHost) : trigger}
        <div className="reader-progress" ref={setLeafHelpHost}>
          <div className="reader-progress-full">
            <span>
              {language === "es"
                ? `Capítulo ${chapterNumber} de ${progress.chapterCount}`
                : `Chapter ${chapterNumber} of ${progress.chapterCount}`}
            </span>
            {bookPercent !== undefined ? (
              <span>
                {language === "es"
                  ? `${bookPercent} del libro`
                  : `${bookPercent} of book`}
              </span>
            ) : null}
          </div>
          <div className="reader-progress-compact" aria-hidden="true">
            {`${chapterNumber}/${progress.chapterCount}`}
            {bookPercent !== undefined ? ` · ${bookPercent}` : null}
          </div>
        </div>

        {returnKey !== undefined &&
        !paragraphPlacementPending &&
        !contentsOpen ? (
          <button
            className="reader-return-spoken"
            ref={returnActionRef}
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={(event) => {
              if (pendingPlacement.current !== undefined) return;
              // The button disappears when the spoken range is visible.
              // Pointer activation leaves the current focus and selection alone.
              if (event.currentTarget === document.activeElement)
                readerViewportRef.current?.focus({ preventScroll: true });
              visualLocatorTracker.clearManualScrollIntent();
              segmentHighlightController.returnToSpoken(returnKey);
            }}
          >
            {t("Return to narration")}
          </button>
        ) : null}

        <div
          className="reader-chapter-controls"
          aria-label={t("Chapter navigation")}
        >
          <button
            type="button"
            title={t("Previous chapter")}
            data-reader-action="previous-chapter"
            disabled={!state.canGoPrevious}
            onClick={() =>
              runProgrammaticNavigation(
                () => coordinator.goPrevious(),
                "chapter-navigation",
              )
            }
          >
            <ReaderIcon name="previous" />
            <span className="visually-hidden">{t("Previous chapter")}</span>
          </button>
          <button
            type="button"
            title={t("Next chapter")}
            data-reader-action="next-chapter"
            disabled={!state.canGoNext}
            onClick={() =>
              runProgrammaticNavigation(
                () => coordinator.goNext(),
                "chapter-navigation",
              )
            }
          >
            <ReaderIcon name="next" />
            <span className="visually-hidden">{t("Next chapter")}</span>
          </button>
        </div>
        <a
          className="reader-return-link"
          href={`#${navigationId}`}
          onClick={focusTableOfContents}
        >
          {t("Back to table of contents")}
        </a>
      </div>
      <p
        className={
          state.message === "Moved to the requested reading location."
            ? "reader-navigation-status visually-hidden"
            : "reader-navigation-status"
        }
        aria-live="polite"
        aria-atomic="true"
      >
        {state.message && t(state.message)}
      </p>

      <div className="reader-workspace">
        {contentsOpen ? (
          <button
            type="button"
            className="reader-toc-backdrop"
            tabIndex={-1}
            aria-label={t("Close table of contents")}
            onClick={closeContents}
          />
        ) : null}
        <nav
          ref={navigationRef}
          id={navigationId}
          className="reader-toc"
          data-open={contentsOpen || undefined}
          aria-label={t("Table of contents")}
          tabIndex={-1}
          hidden={!contentsOpen}
        >
          <div className="reader-toc-heading">
            <h3>{t("Table of contents")}</h3>
            <button
              type="button"
              title={t("Close contents")}
              onClick={closeContents}
            >
              <ReaderIcon name="close" />
              <span className="visually-hidden">{t("Close contents")}</span>
            </button>
          </div>
          {publication.navigation.length === 0 ? (
            <p className="reader-toc-empty">
              {t("No table of contents is available.")}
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
          aria-label={t("Publication reading viewport")}
          onFocusCapture={() => {
            if (contentsOpen) setContentsOpen(false);
          }}
          onTouchMove={onTouchMove}
          onKeyDown={onKeyDown}
          onScroll={(event) => {
            onScroll(event);
            segmentHighlightController.updateReturnTarget();
          }}
        >
          <div>
            <div>
              <div
                ref={setReaderContentRef}
                id={contentId}
                className="reader-content"
                onPointerOver={previewParagraphLeafAtPointer}
                onPointerUp={previewParagraphLeafAtPointer}
                onPointerLeave={(event) => {
                  if (event.pointerType !== "touch")
                    releaseParagraphLeafHover();
                }}
                onPointerCancel={releaseParagraphLeafHover}
              >
                <ParagraphLeaf
                  key={`leaves-${state.activeLocator.spineItemIndex}`}
                  contentRoot={readerContentRoot}
                  domRangeMapper={activeDomRangeMapper}
                  blocks={activeLocatedBlocks}
                  snapshot={leafSnapshot}
                  focusMode={focusMode}
                  helpHost={leafHelpHost}
                  onFocusTarget={updateParagraphLeafFocus}
                  placementPending={
                    paragraphPlacementPending || initialRestorationPending
                  }
                  layoutRevision={[
                    state.activeDocument.id,
                    state.activeLocator.spineItemIndex,
                    state.preferences.fontFamily,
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
