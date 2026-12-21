import { isTauri } from "@tauri-apps/api/core";
import { UiProvider } from "./UiProvider";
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
  type LifecyclePresentation,
} from "./AppPresentation";
import {
  NARRATION_HANDOFF_MESSAGES,
  type NarrationHandoff,
} from "./tts/controls/product-narration-presentation";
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

import {
  canChooseLibraryFile,
  chooseLibraryFile,
  type LocalEpubSource,
} from "./file-ingress/windows-library-file";
import { useBookLibrary } from "./persistence/use-book-library";
import { ReaderAppearanceWriter } from "./persistence/reader-appearance-writer";
import {
  createWebStorageReaderPositionRepository,
  type ReaderPositionRepository,
} from "./persistence/reader-position-repository";
import { bindNarrationPositionPersistence } from "./persistence/narration-position-save-bridge";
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
  type ReaderPreferencesV2,
} from "./reader/reader-preferences";

import { ReaderSettingsDialog } from "./settings/ReaderSettingsDialog";
import {
  applyReaderPreferenceWrite,
  presentReaderPreferences,
  usePreferenceHydration,
  type ReaderPreferencePresentation,
} from "./settings/app-preference-effects";
import {
  createNarrationSettingsActions,
  runPendingSettingsAction,
} from "./settings/narration-settings-actions";

import { HardwareProfileCompatibilityCoordinator } from "./tts/hardware-profile-compatibility";
import { bindHardwareCompatibilityChecks } from "./tts/hardware-compatibility-check-binding";
import { ProductNarrationControls } from "./tts/controls/ProductNarrationControls";
import { ProductNarrationCoordinator } from "./tts/product-narration-coordinator";
import type { NarrationLanguageV1 } from "./tts/narration-language";

export interface AppProps {
  readonly openFlow?: LocalPublicationOpenFlow;
  readonly readerPositionRepository?: ReaderPositionRepository;
  readonly readerPositionSaveEnvironment?: ReaderPositionSaveEnvironment;
  readonly hardwareCompatibilityCoordinator?: HardwareProfileCompatibilityCoordinator;
  readonly narrationPlaybackPreferenceRepository?: NarrationPlaybackPreferenceRepository;
  readonly createNarrationCoordinator?: typeof createDefaultNarrationCoordinator;
  readonly ReadyPublicationContent?: ComponentType<ReadyPublicationContentProps>;
}

const narrationSettingsActions = createNarrationSettingsActions();

function hasBlockingCloseFailure(state: ReaderLifecycleState): boolean {
  return state.status === "failure" && state.reason === "close-failed";
}

function createDefaultNarrationCoordinator(
  publication: OpenedPublication,
  initialLocator: ReadingLocatorV1,
  hardwareCompatibility: HardwareProfileCompatibilityCoordinator,
  narrationPlaybackPreference: NarrationPlaybackPreferenceRepository,
): ProductNarrationCoordinator {
  return new ProductNarrationCoordinator(publication, initialLocator, {
    profileCompatibility: hardwareCompatibility,
    playbackPreferenceRepository: narrationPlaybackPreference,
  });
}

export function App({
  openFlow: suppliedOpenFlow,
  readerPositionRepository: suppliedReaderPositionRepository,
  readerPositionSaveEnvironment,
  hardwareCompatibilityCoordinator: suppliedHardwareCompatibilityCoordinator,
  narrationPlaybackPreferenceRepository:
    suppliedNarrationPlaybackPreferenceRepository,
  createNarrationCoordinator = createDefaultNarrationCoordinator,
  ReadyPublicationContent = ReaderPublicationContent,
}: AppProps) {
  const desktop = isTauri();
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
  const [narrationPlaybackPreferenceRepository] = useState(
    () =>
      suppliedNarrationPlaybackPreferenceRepository ??
      createWebStorageNarrationPlaybackPreferenceRepository(),
  );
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
  const [readerFontFallback, setReaderFontFallback] = useState(false);
  const currentReaderPreferences = useRef<ReaderPreferencesV2>(
    DEFAULT_READER_PREFERENCES,
  );
  const publishReaderPreferences = useCallback(
    (presentation: ReaderPreferencePresentation): void => {
      currentReaderPreferences.current = presentation.preferences;
      setAppearance(presentation);
    },
    [],
  );

  usePreferenceHydration({
    readerPositionRepository,
    readerPositionRestoreCoordinator,
    readerAppearanceWriter,
    defaultReaderPreferences: DEFAULT_READER_PREFERENCES,
    setReaderPreferencePresentation: publishReaderPreferences,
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
  const narrationSelectionOperation = useRef(0);
  const languageBusy = useRef(false);
  const [languagePending, setLanguagePending] = useState(false);
  const [languageFailed, setLanguageFailed] = useState(false);
  const pendingNarrationReset = useRef<Promise<boolean> | undefined>(undefined);
  const [narrationResetPending, setNarrationResetPending] = useState(false);
  const [narrationHandoff, setNarrationHandoff] =
    useState<NarrationHandoff>("ready");
  const narrationCoordinator = useMemo(
    () =>
      !desktop ||
      readyPublication === undefined ||
      readyRestorationResult === undefined ||
      narrationHandoff !== "ready"
        ? undefined
        : createNarrationCoordinator(
            readyPublication,
            readyRestorationResult.position.locator,
            hardwareCompatibilityCoordinator,
            narrationPlaybackPreferenceRepository,
          ),
    [
      createNarrationCoordinator,
      desktop,
      hardwareCompatibilityCoordinator,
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
    if (narrationCoordinator === undefined) return;
    setNarrationHandoff("pending");
    const close = narrationCoordinator.close();
    const barrier = Promise.all([narrationCloseBarrier.current, close]).then(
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
    if (!desktop) return;
    return bindHardwareCompatibilityChecks(
      hardwareCompatibilityCoordinator,
      document,
      async () => {
        await narrationCoordinator?.refreshSelectedProfile();
      },
    );
  }, [desktop, hardwareCompatibilityCoordinator, narrationCoordinator]);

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

  // Start the saver for this restoration before binding audible progress.
  const [failedSaveSequence, setFailedSaveSequence] = useState<number>();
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
        onWriteResult: (saved) => {
          const current = readerLifecycle.state;
          if (
            current.status === "ready" &&
            current.publicationSequence === readyPublicationSequence
          ) {
            setFailedSaveSequence(
              saved ? undefined : current.publicationSequence,
            );
          }
        },
        persistInitialLocatorOnFlush: false,
        requireIntentBeforePassiveSave:
          readyRestorationResult.position.mode === "book-start",
      },
    );
  }, [
    readerPositionRepository,
    readerPositionSaveEnvironment,
    readerLifecycle,
    readyPublication,
    readyPublicationSequence,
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

  const fileIntent = useRef(0);
  const [selectionFailed, setSelectionFailed] = useState(false);
  const applicationGeneration = useRef(0);
  useEffect(() => {
    const owner = applicationGeneration.current + 1;
    applicationGeneration.current = owner;
    return () => {
      fileIntent.current += 1;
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
  const [contentsHost, setContentsHost] = useState<HTMLDivElement | null>(null);
  const [focusMode, setFocusMode] = useState(false);

  // Escape bubbles here only when no dialog or reader overlay consumed it.
  useEffect(() => {
    if (!focusMode) return;
    const exit = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      setFocusMode(false);
    };
    window.addEventListener("keydown", exit);
    return () => window.removeEventListener("keydown", exit);
  }, [focusMode]);
  const settingsButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeSettings = useCallback((): void => {
    setSettingsOpen(false);
    settingsButtonRef.current?.focus({ preventScroll: true });
  }, []);

  const [returning, setReturning] = useState(false);
  const closingBook = useRef(false);
  const library = useBookLibrary(
    readerLifecycle,
    ready && readyRestorationResult ? viewState : undefined,
  );

  const leaveReader = () => {
    setSettingsOpen(false);
    setFocusMode(false);
    setLanguageFailed(false);
    narrationSelectionOperation.current += 1;
    closeActivePositionSaveCoordinator();
    readerPositionRestoreCoordinator.cancel();
    containNarrationForReplacement();
  };

  const returnToLibrary = (): void => {
    if (
      readerLifecycle.state !== viewState ||
      !ready ||
      closingBook.current ||
      pendingNarrationReset.current !== undefined
    )
      return;
    fileIntent.current += 1;
    setSelectionFailed(false);
    closingBook.current = true;
    setReturning(true);
    leaveReader();
    // After close, flush joins the existing drain. Do not allow an immediate
    // reopen to restore an older checkpoint while that write is outstanding.
    void Promise.all([
      readerLifecycle.closeBook(),
      positionSaveCoordinator?.flush(),
    ]).then(() => {
      closingBook.current = false;
      setReturning(false);
    });
  };

  const openSource = (file: LocalEpubSource, expectedId?: string) => {
    if (
      closingBook.current ||
      hasBlockingCloseFailure(readerLifecycle.state) ||
      pendingNarrationReset.current !== undefined
    )
      return;

    fileIntent.current += 1;
    setSelectionFailed(false);
    leaveReader();
    void readerLifecycle.open(file, expectedId);
  };

  const handleSelection = (
    event: ChangeEvent<HTMLInputElement>,
    expectedId?: string,
  ): void => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (file) openSource(file, expectedId);
  };

  const chooseFile = async (expectedId?: string) => {
    const intent = ++fileIntent.current;
    setSelectionFailed(false);
    const token = await chooseLibraryFile();
    // A cancelled picker leaves the reader or comparison dialog untouched.
    if (intent !== fileIntent.current || token === null) return;
    if (token === "unavailable") {
      setSelectionFailed(true);
      return;
    }
    openSource(token, expectedId);
  };

  const expectedBook =
    viewState.status === "failure" && viewState.expectedId
      ? library.books.find((book) => book.id === viewState.expectedId)
      : undefined;

  const dismissRecovery = () => {
    if (readerLifecycle.state !== viewState || !expectedBook) return;
    fileIntent.current += 1;
    setSelectionFailed(false);
    void readerLifecycle.closeBook();
  };

  const handleRenderingFailure = useCallback((): void => {
    fileIntent.current += 1;
    setFocusMode(false);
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
  const handleNarrationLanguageSelection = useCallback(
    async (language: NarrationLanguageV1): Promise<boolean> => {
      if (languageBusy.current || pendingNarrationReset.current !== undefined)
        return false;
      languageBusy.current = true;
      setLanguagePending(true);
      setLanguageFailed(false);
      const operation = ++narrationSelectionOperation.current;
      const isCurrent = () =>
        narrationSelectionOperation.current === operation &&
        readerLifecycle.state === viewState;
      try {
        const selected = await narrationSettingsActions.selectLanguage(
          language,
          hardwareCompatibilityCoordinator,
          narrationCoordinator,
          isCurrent,
        );
        if (isCurrent()) setLanguageFailed(!selected);
        return selected;
      } catch {
        if (isCurrent()) setLanguageFailed(true);
        return false;
      } finally {
        languageBusy.current = false;
        setLanguagePending(false);
      }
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
            playbackPreference: narrationPlaybackPreferenceRepository,
          }),
        (pending) => {
          if (pending) {
            narrationSelectionOperation.current += 1;
            setLanguageFailed(false);
          }
          setNarrationResetPending(pending);
        },
      ),
    [
      hardwareCompatibilityCoordinator,
      narrationCoordinator,
      narrationPlaybackPreferenceRepository,
    ],
  );

  const isRestoringReader =
    ready &&
    (readyRestoration === undefined ||
      readyRestoration.settlement === "pending");
  const isBusy =
    returning || viewState.status === "opening" || isRestoringReader;
  const openDisabled =
    returning || hasBlockingCloseFailure(viewState) || narrationResetPending;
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
        contentsHost={contentsHost}
        focusMode={focusMode}
        publication={viewState.publication}
        initialPreferences={readyRestorationResult.preferences}
        preferences={appearance.preferences}
        onFontFallbackChange={setReaderFontFallback}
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
        settingsPending={narrationResetPending || languagePending}
        hardwareCompatibility={hardwareCompatibilityCoordinator}
        onSelectLanguage={handleNarrationLanguageSelection}
        languageFailed={languageFailed}
      />
    );

  return (
    <UiProvider>
      <main
        data-reader-theme={appearance.preferences.theme}
        data-focus-mode={(ready && focusMode) || undefined}
        className={ready ? "app-shell app-shell-reader" : "app-shell"}
      >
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
            library={{
              ...library,
              returning,
              onReturn: returnToLibrary,
              selectionFailed,
              onChooseFile: canChooseLibraryFile() ? chooseFile : undefined,
              onOpenSaved: (book) => {
                if (book.token) openSource(book.token, book.id);
              },
              recovery:
                expectedBook && viewState.status === "failure"
                  ? {
                      expected: expectedBook,
                      reason: viewState.reason,
                      ...(viewState.candidate
                        ? { candidate: viewState.candidate }
                        : {}),
                    }
                  : undefined,
              onDismissRecovery: dismissRecovery,
              onAcceptCandidate: () => {
                if (viewState.status !== "failure" || !viewState.candidate)
                  return;
                fileIntent.current += 1;
                setSelectionFailed(false);
                readerLifecycle.acceptCandidate(viewState);
              },
              onRemove: async (id) => {
                fileIntent.current += 1;
                const removed = await library.onRemove(id);
                if (removed && expectedBook?.id === id) dismissRecovery();
                return removed;
              },
            }}
            settingsOpen={settingsOpen}
            contentsHost={setContentsHost}
            summary={ready ? viewState.summary : undefined}
            focusMode={focusMode}
            onToggleFocus={() => setFocusMode((current) => !current)}
            onOpenSettings={(trigger) => {
              settingsButtonRef.current = trigger;
              setSettingsOpen(true);
            }}
          />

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
                desktop={desktop}
                positionSaveFailed={
                  failedSaveSequence === viewState.publicationSequence
                }
                restoration={restorationPresentation}
                reader={reader}
                narrationControls={narrationControls}
              />
            </ReaderErrorBoundary>
          ) : null}
          {viewState.status === "empty" ? <EmptyPublicationNotice /> : null}
          <ReaderSettingsDialog
            desktop={desktop}
            handoffMessage={NARRATION_HANDOFF_MESSAGES[narrationHandoff]}
            languageFailed={languageFailed}
            open={ready && settingsOpen}
            onClose={closeSettings}
            appearance={appearance}
            readerFontFallback={readerFontFallback}
            onReaderPreferenceChange={handleReaderPreferenceChange}
            hardwareCompatibility={hardwareCompatibilityCoordinator}
            {...(narrationCoordinator === undefined
              ? {}
              : { narrationCoordinator })}
            onSelectLanguage={handleNarrationLanguageSelection}
            onResetNarrationSettings={handleNarrationSettingsReset}
            narrationSettingsPending={narrationResetPending || languagePending}
            onRecoveryEpisodeReset={() => {
              const recovery = narrationCoordinator?.observe().recovery;
              // An admission check may unblock the player's one restart.
              // Keep that attempt and its listening position intact.
              if (
                recovery?.canRecover &&
                recovery.action !== "select-compatible-profile"
              ) {
                void narrationCoordinator?.refreshSelectedProfile();
              } else {
                narrationCoordinator?.resetRecoveryEpisode();
              }
            }}
          />
        </section>
      </main>
    </UiProvider>
  );
}
