import { useEffect } from "react";

import { isProtectedPreferenceStatus } from "../persistence/preference-envelope";
import type { ReaderAppearanceWriter } from "../persistence/reader-appearance-writer";
import type {
  NarrationStartPreferenceRepository,
  NarrationStartPreferenceReadResult,
} from "../persistence/narration-start-preference";
import type {
  ReaderPositionRepository,
  ReaderPreferencesReadResult,
  ReaderRepositoryWriteResult,
} from "../persistence/reader-position-repository";
import type { ReaderPositionRestoreCoordinator } from "../persistence/reader-position-restore-coordinator";
import type { ReaderPreferencesV1 } from "../reader/reader-preferences";
import type { AdaptiveBufferStartMode } from "../tts/adaptive-buffer-scheduler";
import type { ProductNarrationSnapshot } from "../tts/product-narration-coordinator";

type ReaderPreferenceStatus = "loading" | ReaderPreferencesReadResult["status"];
type NarrationStartPreferenceStatus =
  "loading" | NarrationStartPreferenceReadResult["status"];

export interface ReaderPreferencePresentation {
  readonly preferences: ReaderPreferencesV1;
  readonly status: ReaderPreferenceStatus;
  readonly canPersist: boolean;
  readonly saveFailed?: true;
}

export function presentReaderPreferences(
  preferences: ReaderPreferencesV1,
  status: ReaderPreferenceStatus,
): ReaderPreferencePresentation {
  return { preferences, status, canPersist: status !== "unsupported-version" };
}

export function applyReaderPreferenceWrite(
  restorer: Pick<ReaderPositionRestoreCoordinator, "setPreferences">,
  preferences: ReaderPreferencesV1,
  result: ReaderRepositoryWriteResult,
): ReaderPreferencePresentation {
  const status = result.status === "saved" ? "ready" : result.status;
  restorer.setPreferences(preferences, status);
  const presentation = presentReaderPreferences(preferences, status);
  return result.status === "saved"
    ? presentation
    : { ...presentation, saveFailed: true };
}

export interface NarrationStartPreferencePresentation {
  readonly selection: AdaptiveBufferStartMode;
  readonly status: NarrationStartPreferenceStatus;
  readonly canPersist: boolean;
}

interface PreferenceHydrationOptions {
  readonly readerAppearanceWriter: Pick<ReaderAppearanceWriter, "canHydrate">;
  readonly readerPositionRepository: Pick<
    ReaderPositionRepository,
    "readPreferences"
  >;
  readonly narrationStartPreferenceRepository:
    Pick<NarrationStartPreferenceRepository, "read"> | undefined;
  readonly readerPositionRestoreCoordinator: Pick<
    ReaderPositionRestoreCoordinator,
    "setPreferences"
  >;
  readonly defaultReaderPreferences: ReaderPreferencesV1;
  readonly defaultNarrationStartPreference: AdaptiveBufferStartMode;
  readonly setReaderPreferencePresentation: (
    presentation: ReaderPreferencePresentation,
  ) => void;
  readonly setFallbackNarrationStart: (
    presentation: NarrationStartPreferencePresentation,
  ) => void;
}

export function usePreferenceHydration({
  readerAppearanceWriter,
  readerPositionRepository,
  narrationStartPreferenceRepository,
  readerPositionRestoreCoordinator,
  defaultReaderPreferences,
  defaultNarrationStartPreference,
  setReaderPreferencePresentation,
  setFallbackNarrationStart,
}: PreferenceHydrationOptions): void {
  useEffect(() => {
    let active = true;
    // A local edit takes precedence over both late results and read failures.
    const canHydrateReader = () => active && readerAppearanceWriter.canHydrate;
    void readerPositionRepository
      .readPreferences()
      .then((result) => {
        if (!canHydrateReader()) {
          return;
        }
        const preferences =
          result.status === "ready"
            ? result.preferences
            : defaultReaderPreferences;
        readerPositionRestoreCoordinator.setPreferences(
          preferences,
          result.status,
        );
        setReaderPreferencePresentation(
          presentReaderPreferences(preferences, result.status),
        );
      })
      .catch(() => {
        if (canHydrateReader()) {
          setReaderPreferencePresentation(
            presentReaderPreferences(defaultReaderPreferences, "unavailable"),
          );
        }
      });
    void narrationStartPreferenceRepository
      ?.read()
      .then((result) => {
        if (active) {
          setFallbackNarrationStart({
            selection: result.selection,
            status: result.status,
            canPersist: !isProtectedPreferenceStatus(result.status),
          });
        }
      })
      .catch(() => {
        if (active) {
          setFallbackNarrationStart({
            selection: defaultNarrationStartPreference,
            status: "unavailable",
            canPersist: true,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [
    defaultNarrationStartPreference,
    defaultReaderPreferences,
    narrationStartPreferenceRepository,
    readerAppearanceWriter,
    readerPositionRepository,
    readerPositionRestoreCoordinator,
    setFallbackNarrationStart,
    setReaderPreferencePresentation,
  ]);
}

interface NarrationStartPreferenceSource {
  observe(): Pick<
    ProductNarrationSnapshot,
    "selection" | "startPreferenceStatus" | "canPersistStartPreference"
  >;
  subscribe(listener: () => void): () => void;
}

export function bindNarrationStartPreferencePresentation(
  source: NarrationStartPreferenceSource,
  publish: (
    update: (
      current: NarrationStartPreferencePresentation,
    ) => NarrationStartPreferencePresentation,
  ) => void,
): () => void {
  const reconcile = (): void => {
    const {
      selection,
      startPreferenceStatus: status,
      canPersistStartPreference: canPersist,
    } = source.observe();
    // Hydration and reset can replace the fallback between notifications.
    publish((current) => {
      const previous = current.selection;
      const sameSelection =
        selection.kind === "quick"
          ? previous.kind === "quick"
          : previous.kind === "prepared" &&
            previous.targetMs === selection.targetMs;
      return sameSelection &&
        current.status === status &&
        current.canPersist === canPersist
        ? current
        : { selection, status, canPersist };
    });
  };
  reconcile();
  return source.subscribe(reconcile);
}
