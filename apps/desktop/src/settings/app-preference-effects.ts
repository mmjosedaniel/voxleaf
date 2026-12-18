import { useEffect } from "react";

import type { ReaderAppearanceWriter } from "../persistence/reader-appearance-writer";
import type {
  ReaderPositionRepository,
  ReaderPreferencesReadResult,
  ReaderRepositoryWriteResult,
} from "../persistence/reader-position-repository";
import type { ReaderPositionRestoreCoordinator } from "../persistence/reader-position-restore-coordinator";
import type { ReaderPreferencesV1 } from "../reader/reader-preferences";

type ReaderPreferenceStatus = "loading" | ReaderPreferencesReadResult["status"];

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

interface PreferenceHydrationOptions {
  readonly readerAppearanceWriter: Pick<ReaderAppearanceWriter, "canHydrate">;
  readonly readerPositionRepository: Pick<
    ReaderPositionRepository,
    "readPreferences"
  >;
  readonly readerPositionRestoreCoordinator: Pick<
    ReaderPositionRestoreCoordinator,
    "setPreferences"
  >;
  readonly defaultReaderPreferences: ReaderPreferencesV1;
  readonly setReaderPreferencePresentation: (
    presentation: ReaderPreferencePresentation,
  ) => void;
}

export function usePreferenceHydration({
  readerAppearanceWriter,
  readerPositionRepository,
  readerPositionRestoreCoordinator,
  defaultReaderPreferences,
  setReaderPreferencePresentation,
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
    return () => {
      active = false;
    };
  }, [
    defaultReaderPreferences,
    readerAppearanceWriter,
    readerPositionRepository,
    readerPositionRestoreCoordinator,
    setReaderPreferencePresentation,
  ]);
}
