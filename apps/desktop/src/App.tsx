import type { OpenedPublication } from "@voxleaf/epub";
import type { ReadingLocatorV1 } from "@voxleaf/shared";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type ComponentType,
} from "react";

import {
  ApplicationBar,
  EmptyPublicationNotice,
  NarrationHandoffNotice,
  ShellWelcome,
  type LifecyclePresentation,
  type NarrationHandoff,
} from "./AppPresentation";
import { ReadyPublicationSection } from "./ReadyPublicationSection";
import {
  applyInitialRestorationSettlement,
  applyReaderRestorationResult,
  isReaderRestorationForPublication,
  toRestorationPresentation,
  type ReaderRestoration,
} from "./app-reader-restoration";
import { useStrictModeSafeResourceCleanup } from "./strict-mode-resource-cleanup";

import type { LocalPublicationOpenFlow } from "./publication/local-publication-open";
import {
  createReaderLifecycle,
  type ReaderLifecycleState,
} from "./publication/reader-lifecycle";

import { ReaderAppearanceWriter } from "./persistence/reader-appearance-writer";
import {
  createWebStorageReaderPositionRepository,
  type ReaderPositionRepository,
} from "./persistence/reader-position-repository";
import { bindNarrationPositionPersistence } from "./persistence/narration-position-save-bridge";
import { isProtectedPreferenceStatus } from "./persistence/preference-envelope";
import {
  createWebStorageNarrationStartPreferenceRepository,
  DEFAULT_NARRATION_START_PREFERENCE_V1,
  type NarrationStartPreferenceRepository,
  type NarrationStartPreferenceWriteResult,
} from "./persistence/narration-start-preference";
import {
  createWebStorageNarrationPlaybackPreferenceRepository,
  type NarrationPlaybackPreferenceRepository,
} from "./persistence/narration-playback-preference";
import { ReaderPositionRestoreCoordinator } from "./persistence/reader-position-restore-coordinator";
import {
  ReaderPositionSaveCoordinator,
  type ReaderPositionSaveEnvironment,
} from "./persistence/reader-position-save-coordinator";

import { ReaderErrorBoundary } from "./reader/ReaderErrorBoundary";
import type { ReaderNavigationSettlement } from "./reader/reader-navigation";
import {
  ReaderPublicationContent,
  type ReadyPublicationContentProps,
  type ReaderInitialRestorationSettlement,
  type ReaderLocatorSettlementReason,
  type ReaderUserNavigationEvent,
} from "./reader/ReaderPublication";
import {
  DEFAULT_READER_PREFERENCES,
  updateReaderPreference,
  type ReaderPreferenceName,
  type ReaderPreferencesV1,
} from "./reader/reader-preferences";

import { ReaderSettingsDialog } from "./settings/ReaderSettingsDialog";
import {
  applyReaderPreferenceWrite,
  bindNarrationStartPreferencePresentation,
  presentReaderPreferences,
  usePreferenceHydration,
  type NarrationStartPreferencePresentation,
  type ReaderPreferencePresentation,
} from "./settings/app-preference-effects";
import {
  createNarrationSettingsActions,
  runPendingSettingsAction,
} from "./settings/narration-settings-actions";

import { HardwareProfileCompatibilityCoordinator } from "./tts/hardware-profile-compatibility";
import { bindHardwareCompatibilityChecks } from "./tts/hardware-compatibility-check-binding";
import { ProductNarrationControls } from "./tts/controls/ProductNarrationControls";
import {
  ProductNarrationCoordinator,
  type ProductNarrationCloseOutcome,
} from "./tts/product-narration-coordinator";
import type { NarrationLanguageV1 } from "./tts/narration-language";
import type { AdaptiveBufferStartMode } from "./tts/adaptive-buffer-scheduler";
import { CHATTERBOX_BILINGUAL_PROFILE_ID } from "./tts/hardware-profile-registry";
import { OptionalChatterboxClient } from "./tts/transport/optional-chatterbox-client";

export interface AppProps {
  readonly openFlow?: LocalPublicationOpenFlow;
  readonly readerPositionRepository?: ReaderPositionRepository;
  readonly readerPositionSaveEnvironment?: ReaderPositionSaveEnvironment;
  readonly hardwareCompatibilityCoordinator?: HardwareProfileCompatibilityCoordinator;
  readonly narrationStartPreferenceRepository?: NarrationStartPreferenceRepository;
  readonly narrationPlaybackPreferenceRepository?: NarrationPlaybackPreferenceRepository;
  readonly createNarrationCoordinator?: typeof createDefaultNarrationCoordinator;
  readonly ReadyPublicationContent?: ComponentType<ReadyPublicationContentProps>;
}

const narrationSettingsActions = createNarrationSettingsActions(
  import.meta.env.DEV,
);

function hasBlockingCloseFailure(state: ReaderLifecycleState): boolean {
  return state.status === "failure" && state.reason === "close-failed";
}

function createDefaultNarrationCoordinator(
  publication: OpenedPublication,
  initialLocator: ReadingLocatorV1,
  hardwareCompatibility: HardwareProfileCompatibilityCoordinator,
  narrationStartPreference: NarrationStartPreferenceRepository,
  narrationPlaybackPreference: NarrationPlaybackPreferenceRepository,
): ProductNarrationCoordinator {
  return new ProductNarrationCoordinator(publication, initialLocator, {
    profileCompatibility: hardwareCompatibility,
    startPreferenceRepository: narrationStartPreference,
    playbackPreferenceRepository: narrationPlaybackPreference,
  });
}

export function App({
  openFlow: suppliedOpenFlow,
  readerPositionRepository: suppliedReaderPositionRepository,
  readerPositionSaveEnvironment,
  hardwareCompatibilityCoordinator: suppliedHardwareCompatibilityCoordinator,
  narrationStartPreferenceRepository:
    suppliedNarrationStartPreferenceRepository,
  narrationPlaybackPreferenceRepository:
    suppliedNarrationPlaybackPreferenceRepository,
  createNarrationCoordinator = createDefaultNarrationCoordinator,
  ReadyPublicationContent = ReaderPublicationContent,
}: AppProps) {
  // Application resources survive book replacement.
  const [readerLifecycle] = useState(() =>
    createReaderLifecycle({
      ...(suppliedOpenFlow === undefined ? {} : { openFlow: suppliedOpenFlow }),
    }),
  );
  const [readerPositionRepository] = useState(
    () =>
      suppliedReaderPositionRepository ??
      createWebStorageReaderPositionRepository(),
  );
  const [hardwareCompatibilityCoordinator] = useState(
    () =>
      suppliedHardwareCompatibilityCoordinator ??
      new HardwareProfileCompatibilityCoordinator(),
  );
  const [narrationStartPreferenceRepository] = useState(
    () =>
      suppliedNarrationStartPreferenceRepository ??
      createWebStorageNarrationStartPreferenceRepository(),
  );
  const [narrationPlaybackPreferenceRepository] = useState(
    () =>
      suppliedNarrationPlaybackPreferenceRepository ??
      createWebStorageNarrationPlaybackPreferenceRepository(),
  );
  const [optionalChatterbox] = useState(() => new OptionalChatterboxClient());
  const [readerPositionRestoreCoordinator] = useState(
    () => new ReaderPositionRestoreCoordinator(readerPositionRepository),
  );
  const [readerAppearanceWriter] = useState(
    () => new ReaderAppearanceWriter(readerPositionRepository),
  );
  useStrictModeSafeResourceCleanup(hardwareCompatibilityCoordinator);

  const subscribe = useCallback(
    (listener: () => void) => readerLifecycle.subscribe(listener),
    [readerLifecycle],
  );
  const getSnapshot = useCallback(
    () => readerLifecycle.state,
    [readerLifecycle],
  );
  const viewState = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const ready = viewState.status === "ready";
  const readyPublication = ready ? viewState.publication : undefined;
  const readyPublicationSequence = ready
    ? viewState.publicationSequence
    : undefined;

  // Appearance edits take effect immediately, before persistence settles.
  const [appearance, setAppearance] = useState(() =>
    presentReaderPreferences(DEFAULT_READER_PREFERENCES, "loading"),
  );
  const currentReaderPreferences = useRef<ReaderPreferencesV1>(
    DEFAULT_READER_PREFERENCES,
  );
  const [fallbackNarrationStart, setFallbackNarrationStart] =
    useState<NarrationStartPreferencePresentation>(() => ({
      selection: DEFAULT_NARRATION_START_PREFERENCE_V1,
      status: "loading",
      canPersist: true,
    }));
  const publishReaderPreferences = useCallback(
    (presentation: ReaderPreferencePresentation): void => {
      currentReaderPreferences.current = presentation.preferences;
      setAppearance(presentation);
    },
    [],
  );

  usePreferenceHydration({
    narrationStartPreferenceRepository,
    readerPositionRepository,
    readerPositionRestoreCoordinator,
    readerAppearanceWriter,
    defaultReaderPreferences: DEFAULT_READER_PREFERENCES,
    defaultNarrationStartPreference: DEFAULT_NARRATION_START_PREFERENCE_V1,
    setReaderPreferencePresentation: publishReaderPreferences,
    setFallbackNarrationStart,
  });

  const handleReaderPreferenceChange = useCallback(
    (preference: ReaderPreferenceName, value: string): void => {
      const previous = currentReaderPreferences.current;
      const preferences = updateReaderPreference(previous, preference, value);
      if (preferences === undefined || preferences === previous) {
        return;
      }
      currentReaderPreferences.current = preferences;
      readerPositionRestoreCoordinator.setPreferences(
        preferences,
        appearance.status === "loading" ? "unavailable" : appearance.status,
      );
      // The writer reports only the latest accepted edit while App is alive.
      readerAppearanceWriter.enqueue(preferences, (submitted, result) => {
        const presentation = applyReaderPreferenceWrite(
          readerPositionRestoreCoordinator,
          submitted,
          result,
        );
        publishReaderPreferences(presentation);
      });
      setAppearance((current) => ({
        ...current,
        preferences,
      }));
    },
    [
      readerAppearanceWriter,
      readerPositionRestoreCoordinator,
      appearance.status,
      publishReaderPreferences,
    ],
  );

  const [readerRestoration, setReaderRestoration] = useState<
    ReaderRestoration | undefined
  >(undefined);
  const activeRestoration = isReaderRestorationForPublication(
    readerRestoration,
    readyPublication,
    readyPublicationSequence,
  )
    ? readerRestoration
    : undefined;
  const readyRestoration =
    activeRestoration?.status === "ready" ? activeRestoration : undefined;
  const readyRestorationResult = readyRestoration?.result;

  // A new book can render while the previous narrator is still closing.
  const narrationCloseBarrier = useRef(Promise.resolve(true));
  const [pendingProfileCleanups, setPendingProfileCleanups] = useState(0);
  const pendingChatterboxRemoval = useRef<Promise<void> | undefined>(undefined);
  const narrationSelectionOperation = useRef(0);
  const pendingNarrationReset = useRef<Promise<boolean> | undefined>(undefined);
  const [narrationResetPending, setNarrationResetPending] = useState(false);
  const [narrationHandoff, setNarrationHandoff] =
    useState<NarrationHandoff>("ready");
  const narrationCoordinator = useMemo(
    () =>
      readyPublication === undefined ||
      readyRestorationResult === undefined ||
      narrationHandoff !== "ready"
        ? undefined
        : createNarrationCoordinator(
            readyPublication,
            readyRestorationResult.position.locator,
            hardwareCompatibilityCoordinator,
            narrationStartPreferenceRepository,
            narrationPlaybackPreferenceRepository,
          ),
    [
      createNarrationCoordinator,
      hardwareCompatibilityCoordinator,
      narrationStartPreferenceRepository,
      narrationPlaybackPreferenceRepository,
      readyPublication,
      readyRestorationResult,
      narrationHandoff,
    ],
  );

  useStrictModeSafeResourceCleanup(narrationCoordinator);

  useLayoutEffect(() => {
    // Even absent-to-created ownership invalidates selection for the same book.
    narrationSelectionOperation.current += 1;
  }, [narrationCoordinator]);

  const containNarrationForReplacement = useCallback((): void => {
    if (
      narrationCoordinator === undefined &&
      pendingChatterboxRemoval.current === undefined
    )
      return;
    setNarrationHandoff("pending");
    const close: Promise<ProductNarrationCloseOutcome> =
      narrationCoordinator?.close() ?? Promise.resolve("contained" as const);
    const barrier = Promise.all([
      narrationCloseBarrier.current,
      close,
      pendingChatterboxRemoval.current?.catch(() => undefined),
    ]).then(
      ([previousContained, current]) => {
        if (
          typeof current === "object" &&
          current !== null &&
          current.profileChecksRetired instanceof Promise
        ) {
          // This check cannot launch a child. Its own retirement clears the
          // notice independently of all subsequent book and voice changes.
          setPendingProfileCleanups((count) => count + 1);
          void current.profileChecksRetired.then(
            () => setPendingProfileCleanups((count) => count - 1),
            () => undefined,
          );
          return previousContained;
        }
        return previousContained && current === "contained";
      },
      () => false,
    );
    narrationCloseBarrier.current = barrier;
    void barrier.then((contained) => {
      if (narrationCloseBarrier.current === barrier) {
        setNarrationHandoff(contained ? "ready" : "failed");
      }
    });
  }, [narrationCoordinator]);

  useEffect(() => {
    if (narrationCoordinator === undefined) {
      return;
    }
    return bindNarrationStartPreferencePresentation(
      narrationCoordinator,
      setFallbackNarrationStart,
    );
  }, [narrationCoordinator]);

  useEffect(
    () =>
      bindHardwareCompatibilityChecks(
        hardwareCompatibilityCoordinator,
        document,
        async () => {
          await narrationCoordinator?.refreshSelectedProfile();
        },
      ),
    [hardwareCompatibilityCoordinator, narrationCoordinator],
  );

  // Restore only the publication that owns this opening sequence.
  useEffect(() => {
    if (
      readyPublication === undefined ||
      readyPublicationSequence === undefined
    ) {
      readerPositionRestoreCoordinator.cancel();
      let active = true;
      queueMicrotask(() => {
        if (!active) return;
        setReaderRestoration((current) => {
          const state = readerLifecycle.state;
          return state.status === "ready" &&
            isReaderRestorationForPublication(
              current,
              state.publication,
              state.publicationSequence,
            )
            ? current
            : undefined;
        });
      });
      return () => {
        active = false;
      };
    }

    const publication = readyPublication;
    const publicationSequence = readyPublicationSequence;
    let active = true;
    queueMicrotask(() => {
      if (!active) {
        return;
      }
      setReaderRestoration(
        Object.freeze({
          status: "loading",
          publication,
          publicationSequence,
        }),
      );
      void readerPositionRestoreCoordinator
        .restore(publication)
        .then((result) => {
          if (!active || result.status !== "ready") {
            return;
          }
          if (readerAppearanceWriter.canHydrate) {
            publishReaderPreferences(
              presentReaderPreferences(
                result.preferences,
                result.preferenceStatus,
              ),
            );
          }
          setReaderRestoration((current) =>
            applyReaderRestorationResult(
              current,
              publication,
              publicationSequence,
              result,
            ),
          );
        })
        .catch(() => {
          if (
            readerLifecycle.state.status === "ready" &&
            readerLifecycle.state.publication === publication
          ) {
            readerLifecycle.failRendering();
          }
        });
    });
    return () => {
      active = false;
      readerPositionRestoreCoordinator.cancel();
    };
  }, [
    publishReaderPreferences,
    readerAppearanceWriter,
    readerLifecycle,
    readerPositionRestoreCoordinator,
    readyPublication,
    readyPublicationSequence,
  ]);

  useEffect(() => {
    if (narrationCoordinator === undefined) return;
    let pending:
      { generation: number; language: NarrationLanguageV1 } | undefined;
    return optionalChatterbox.subscribe((installation) => {
      const current = narrationCoordinator.observe();
      if (installation?.phase === "started") {
        pending =
          current.availability === "unavailable" &&
          current.profileId === CHATTERBOX_BILINGUAL_PROFILE_ID
            ? {
                generation: installation.generation,
                language: current.language,
              }
            : undefined;
        return;
      }
      if (
        installation?.phase !== "completed" ||
        pending?.generation !== installation.generation
      )
        return;
      const language = pending.language;
      pending = undefined;
      if (
        current.availability === "unavailable" &&
        current.language === language &&
        readerLifecycle.state.status === "ready" &&
        readerLifecycle.state.publication === readyPublication &&
        current.profileId === CHATTERBOX_BILINGUAL_PROFILE_ID
      ) {
        void narrationCoordinator
          .refreshSelectedProfile()
          .catch(() => undefined);
      }
    });
  }, [
    narrationCoordinator,
    optionalChatterbox,
    readerLifecycle,
    readyPublication,
  ]);

  // Start the saver for this restoration before binding audible progress.
  const positionSaveCoordinator = useMemo(() => {
    if (readyPublication === undefined || readyRestorationResult === undefined)
      return undefined;
    return new ReaderPositionSaveCoordinator(
      readyPublication,
      readerPositionRepository,
      {
        ...(readerPositionSaveEnvironment === undefined
          ? {}
          : { environment: readerPositionSaveEnvironment }),
        initialLocator: readyRestorationResult.position.locator,
        persistInitialLocatorOnFlush: false,
        requireIntentBeforePassiveSave:
          readyRestorationResult.position.mode === "book-start",
      },
    );
  }, [
    readerPositionRepository,
    readerPositionSaveEnvironment,
    readyPublication,
    readyRestorationResult,
  ]);
  const closeActivePositionSaveCoordinator = useStrictModeSafeResourceCleanup(
    positionSaveCoordinator,
  );
  useEffect(() => {
    positionSaveCoordinator?.start();
  }, [positionSaveCoordinator]);

  useEffect(() => {
    if (
      narrationCoordinator === undefined ||
      positionSaveCoordinator === undefined
    ) {
      return;
    }
    return bindNarrationPositionPersistence(
      narrationCoordinator,
      positionSaveCoordinator,
    );
  }, [narrationCoordinator, positionSaveCoordinator]);

  useEffect(() => {
    if (
      positionSaveCoordinator !== undefined &&
      readyRestorationResult?.position.mode === "recovered" &&
      readyRestoration?.settlement === "settled"
    ) {
      positionSaveCoordinator.scheduleImmediate(
        readyRestorationResult.position.locator,
      );
    }
  }, [
    positionSaveCoordinator,
    readyRestoration?.settlement,
    readyRestorationResult,
  ]);

  const applicationGeneration = useRef(0);
  useEffect(() => {
    const owner = applicationGeneration.current + 1;
    applicationGeneration.current = owner;
    return () => {
      narrationSelectionOperation.current += 1;
      queueMicrotask(() => {
        if (applicationGeneration.current !== owner) return;
        readerAppearanceWriter.close();
        readerPositionRestoreCoordinator.close();
        closeActivePositionSaveCoordinator();
        void readerLifecycle.cleanup();
      });
    };
  }, [
    closeActivePositionSaveCoordinator,
    readerAppearanceWriter,
    readerLifecycle,
    readerPositionRestoreCoordinator,
  ]);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeSettings = useCallback((): void => {
    setSettingsOpen(false);
    settingsButtonRef.current?.focus({ preventScroll: true });
  }, []);

  const handleSelection = (event: ChangeEvent<HTMLInputElement>): void => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";

    // Browser picker cancellation is not an error and does not replace the
    // current publication or its visible state.
    if (
      file === undefined ||
      hasBlockingCloseFailure(readerLifecycle.state) ||
      pendingNarrationReset.current !== undefined
    ) {
      return;
    }

    setSettingsOpen(false);
    narrationSelectionOperation.current += 1;
    closeActivePositionSaveCoordinator();
    readerPositionRestoreCoordinator.cancel();
    containNarrationForReplacement();
    void readerLifecycle.open(file);
  };

  const handleRenderingFailure = useCallback((): void => {
    narrationSelectionOperation.current += 1;
    readerPositionRestoreCoordinator.cancel();
    closeActivePositionSaveCoordinator();
    containNarrationForReplacement();
    readerLifecycle.failRendering();
  }, [
    closeActivePositionSaveCoordinator,
    containNarrationForReplacement,
    readerLifecycle,
    readerPositionRestoreCoordinator,
  ]);

  // Reader placement and navigation.
  const handleActiveLocatorChange = useCallback(
    (locator: ReadingLocatorV1, measuredManual = false): void => {
      narrationCoordinator?.updateVisibleLocator(locator);
      positionSaveCoordinator?.schedulePassive(locator, measuredManual);
    },
    [narrationCoordinator, positionSaveCoordinator],
  );

  const handleNavigationIntent = useCallback(
    (event: ReaderUserNavigationEvent): void | Promise<void> =>
      event === "chapter-navigation"
        ? narrationCoordinator?.beginExternalNavigation("chapter-navigation")
        : undefined,
    [narrationCoordinator],
  );

  const handleSettledLocatorChange = useCallback(
    (
      locator: ReadingLocatorV1,
      reason: ReaderLocatorSettlementReason,
    ): void => {
      if (reason === "reflow") {
        narrationCoordinator?.preserveActiveLocator(locator);
        positionSaveCoordinator?.scheduleReflow();
      } else {
        positionSaveCoordinator?.scheduleImmediate(locator);
      }
    },
    [narrationCoordinator, positionSaveCoordinator],
  );

  const handleNavigationSettlement = useCallback(
    (settlement: ReaderNavigationSettlement): boolean | void =>
      narrationCoordinator?.settleReaderPlacement(settlement),
    [narrationCoordinator],
  );

  const handleInitialRestorationSettled = useCallback(
    (settlement: ReaderInitialRestorationSettlement): void => {
      setReaderRestoration((current) =>
        applyInitialRestorationSettlement(
          current,
          readyPublication,
          readyPublicationSequence,
          settlement.status,
        ),
      );
    },
    [readyPublication, readyPublicationSequence],
  );

  const handleDefaultPlacement = useCallback(
    (locator: ReadingLocatorV1): void => {
      const current = readerLifecycle.state;
      if (
        current.status === "ready" &&
        current.publication === readyPublication &&
        current.publicationSequence === readyPublicationSequence &&
        readyRestorationResult?.position.mode === "book-start" &&
        readyRestorationResult.position.reason === "missing"
      ) {
        positionSaveCoordinator?.confirmDefaultPlacement(locator);
      }
    },
    [
      positionSaveCoordinator,
      readerLifecycle,
      readyPublication,
      readyPublicationSequence,
      readyRestorationResult,
    ],
  );

  // Narration settings can remain pending after the dialog closes.
  const recordFallbackStartProtection = useCallback(
    (status: NarrationStartPreferenceWriteResult["status"]) => {
      if (isProtectedPreferenceStatus(status)) {
        setFallbackNarrationStart((current) => ({
          ...current,
          status,
          canPersist: false,
        }));
      }
    },
    [],
  );

  const handleFallbackNarrationStartChange = useCallback(
    async (selection: AdaptiveBufferStartMode): Promise<boolean> => {
      const result = await narrationStartPreferenceRepository.write(selection);
      if (result.status !== "saved") {
        recordFallbackStartProtection(result.status);
        return false;
      }
      setFallbackNarrationStart({
        selection,
        status: "ready",
        canPersist: true,
      });
      return true;
    },
    [narrationStartPreferenceRepository, recordFallbackStartProtection],
  );

  const handleHardwareProfileSelection = useCallback(
    (profileId: string): Promise<boolean> => {
      const operation = ++narrationSelectionOperation.current;
      return narrationSettingsActions.selectProfile(
        profileId,
        hardwareCompatibilityCoordinator,
        narrationCoordinator,
        optionalChatterbox,
        () =>
          narrationSelectionOperation.current === operation &&
          readerLifecycle.state.status === "ready" &&
          readerLifecycle.state.publication === readyPublication,
      );
    },
    [
      hardwareCompatibilityCoordinator,
      narrationCoordinator,
      optionalChatterbox,
      readyPublication,
      readerLifecycle,
    ],
  );

  const handleChatterboxRemoval = useCallback(
    () =>
      runPendingSettingsAction(pendingChatterboxRemoval, () =>
        narrationSettingsActions.removeChatterbox(
          narrationCoordinator,
          optionalChatterbox,
          narrationCoordinator === undefined
            ? containNarrationForReplacement
            : undefined,
        ),
      ),
    [containNarrationForReplacement, narrationCoordinator, optionalChatterbox],
  );

  const handleNarrationLanguageSelection = useCallback(
    (language: NarrationLanguageV1): Promise<boolean> => {
      const operation = ++narrationSelectionOperation.current;
      return narrationSettingsActions.selectLanguage(
        language,
        hardwareCompatibilityCoordinator,
        narrationCoordinator,
        () =>
          narrationSelectionOperation.current === operation &&
          readerLifecycle.state === viewState,
      );
    },
    [
      hardwareCompatibilityCoordinator,
      narrationCoordinator,
      readerLifecycle,
      viewState,
    ],
  );

  const handleNarrationSettingsReset = useCallback(
    () =>
      runPendingSettingsAction(
        pendingNarrationReset,
        () =>
          narrationSettingsActions.reset({
            hardware: hardwareCompatibilityCoordinator,
            coordinator: narrationCoordinator,
            startPreference: {
              reset: async () => {
                const result = await narrationStartPreferenceRepository.reset();
                recordFallbackStartProtection(result.status);
                return result;
              },
            },
            playbackPreference: narrationPlaybackPreferenceRepository,
            onStartPreferenceReset: () => {
              setFallbackNarrationStart({
                selection: DEFAULT_NARRATION_START_PREFERENCE_V1,
                status: "ready",
                canPersist: true,
              });
            },
          }),
        (pending) => {
          if (pending) narrationSelectionOperation.current += 1;
          setNarrationResetPending(pending);
        },
      ),
    [
      hardwareCompatibilityCoordinator,
      narrationCoordinator,
      narrationStartPreferenceRepository,
      narrationPlaybackPreferenceRepository,
      recordFallbackStartProtection,
    ],
  );

  const isRestoringReader =
    ready &&
    (readyRestoration === undefined ||
      readyRestoration.settlement === "pending");
  const isBusy = viewState.status === "opening" || isRestoringReader;
  const openDisabled =
    hasBlockingCloseFailure(viewState) || narrationResetPending;
  const lifecyclePresentation: LifecyclePresentation =
    viewState.status === "failure"
      ? { status: "failure", reason: viewState.reason }
      : { status: viewState.status };
  const restorationPresentation = toRestorationPresentation(
    activeRestoration,
    appearance,
  );
  const reader =
    ready && readyRestorationResult !== undefined ? (
      <ReadyPublicationContent
        publication={viewState.publication}
        initialPreferences={readyRestorationResult.preferences}
        preferences={appearance.preferences}
        {...(readyRestorationResult.position.mode === "book-start"
          ? { restoreInitialLocator: false }
          : {
              restoreInitialLocator: true,
              initialLocator: readyRestorationResult.position.locator,
            })}
        onActiveLocatorChange={handleActiveLocatorChange}
        onNavigationIntent={handleNavigationIntent}
        onSettledLocatorChange={handleSettledLocatorChange}
        onNavigationSettlement={handleNavigationSettlement}
        onInitialRestorationSettled={handleInitialRestorationSettled}
        onDefaultPlacement={handleDefaultPlacement}
        {...(narrationCoordinator === undefined
          ? {}
          : { narrationSource: narrationCoordinator })}
      />
    ) : null;
  const narrationControls =
    narrationCoordinator === undefined ? null : (
      <ProductNarrationControls
        coordinator={narrationCoordinator}
        settingsPending={narrationResetPending}
      />
    );

  return (
    <main className={ready ? "app-shell app-shell-reader" : "app-shell"}>
      <section
        className={ready ? "shell-card shell-card-reader" : "shell-card"}
        aria-labelledby="shell-title"
        aria-busy={isBusy}
      >
        <ApplicationBar
          lifecycle={lifecyclePresentation}
          restoration={restorationPresentation}
          openDisabled={openDisabled}
          onSelection={handleSelection}
          settingsOpen={settingsOpen}
          settingsButtonRef={settingsButtonRef}
          onOpenSettings={() => setSettingsOpen(true)}
        />
        {ready ? null : <ShellWelcome />}
        <NarrationHandoffNotice
          status={narrationHandoff}
          hasPendingProfileCleanup={pendingProfileCleanups > 0}
        />
        {ready ? (
          <ReaderErrorBoundary
            key={viewState.publicationSequence}
            onFailure={handleRenderingFailure}
          >
            <ReadyPublicationSection
              summary={viewState.summary}
              restoration={restorationPresentation}
              reader={reader}
              narrationControls={narrationControls}
            />
          </ReaderErrorBoundary>
        ) : null}
        {viewState.status === "empty" ? <EmptyPublicationNotice /> : null}
        <ReaderSettingsDialog
          open={ready && settingsOpen}
          onClose={closeSettings}
          appearance={appearance}
          onReaderPreferenceChange={handleReaderPreferenceChange}
          hardwareCompatibility={hardwareCompatibilityCoordinator}
          {...(narrationCoordinator === undefined
            ? {}
            : { narrationCoordinator })}
          fallbackNarrationStart={{
            ...fallbackNarrationStart,
            onSelectionChange: handleFallbackNarrationStartChange,
          }}
          onSelectProfile={handleHardwareProfileSelection}
          onSelectLanguage={handleNarrationLanguageSelection}
          onResetNarrationSettings={handleNarrationSettingsReset}
          narrationSettingsPending={narrationResetPending}
          onRecoveryEpisodeReset={() =>
            narrationCoordinator?.resetRecoveryEpisode()
          }
          optionalChatterbox={optionalChatterbox}
          onRemoveChatterbox={handleChatterboxRemoval}
        />
      </section>
    </main>
  );
}
