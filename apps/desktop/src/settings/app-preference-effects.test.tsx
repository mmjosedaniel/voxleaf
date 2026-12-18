import { act, cleanup, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  ReaderPositionRepository,
  ReaderPreferencesReadResult,
} from "../persistence/reader-position-repository";
import { DEFAULT_READER_PREFERENCES } from "../reader/reader-preferences";
import {
  usePreferenceHydration,
  type ReaderPreferencePresentation,
} from "./app-preference-effects";

afterEach(() => cleanup());

const savedReader = Object.freeze({
  ...DEFAULT_READER_PREFERENCES,
  theme: "dark" as const,
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

function hydrationFixture() {
  const readerRead = deferred<ReaderPreferencesReadResult>();
  const events: string[] = [];
  const mutation = vi.fn();
  const reader = {
    readPreferences: vi.fn<ReaderPositionRepository["readPreferences"]>(() => {
      events.push("read-reader");
      return readerRead.promise;
    }),
    writePreferences: mutation,
  };
  const restore = {
    setPreferences: vi.fn<
      (preferences: typeof DEFAULT_READER_PREFERENCES) => void
    >(() => {
      events.push("restore");
    }),
    close: mutation,
    cancel: mutation,
  };
  const publishReader = vi.fn<
    (presentation: ReaderPreferencePresentation) => void
  >(() => {
    events.push("publish-reader");
  });
  const options = {
    readerAppearanceWriter: { canHydrate: true },
    readerPositionRepository: reader,
    readerPositionRestoreCoordinator: restore,
    defaultReaderPreferences: DEFAULT_READER_PREFERENCES,
    setReaderPreferencePresentation: publishReader,
  };
  return {
    options,
    readerRead,
    reader,
    restore,
    publishReader,
    mutation,
    events,
  };
}

describe("preference hydration connection", () => {
  it.each([
    "ready",
    "missing",
    "malformed",
    "over-limit",
    "unavailable",
    "unsupported-version",
  ] as const)(
    "projects %s results after restoring preferences without mutations",
    async (status) => {
      const f = hydrationFixture();
      const defaultReader = {
        ...DEFAULT_READER_PREFERENCES,
        theme: "light" as const,
      };
      renderHook(() =>
        usePreferenceHydration({
          ...f.options,
          defaultReaderPreferences: defaultReader,
        }),
      );
      expect(f.events).toEqual(["read-reader"]);
      expect(f.reader.readPreferences.mock.contexts).toEqual([f.reader]);
      expect(f.publishReader).not.toHaveBeenCalled();
      await act(async () => {
        f.readerRead.resolve(
          status === "ready"
            ? { status, preferences: savedReader }
            : { status },
        );
      });
      const preferences = status === "ready" ? savedReader : defaultReader;
      expect(f.restore.setPreferences).toHaveBeenCalledExactlyOnceWith(
        preferences,
        status,
      );
      expect(f.restore.setPreferences.mock.contexts).toEqual([f.restore]);
      expect(f.publishReader).toHaveBeenCalledExactlyOnceWith({
        preferences,
        status,
        canPersist: status !== "unsupported-version",
      });
      expect(f.events).toEqual(["read-reader", "restore", "publish-reader"]);
      expect(f.mutation).not.toHaveBeenCalled();
    },
  );

  it.each(["resolve", "reject"] as const)(
    "suppresses exact sinks and setters after unmount before %s",
    async (outcome) => {
      const f = hydrationFixture();
      const view = renderHook(() => usePreferenceHydration(f.options));
      view.unmount();
      await act(async () => {
        if (outcome === "resolve") {
          f.readerRead.resolve({ status: "ready", preferences: savedReader });
        } else {
          f.readerRead.reject(new Error("Synthetic obsolete reader failure"));
        }
      });
      expect(f.restore.setPreferences).not.toHaveBeenCalled();
      expect(f.publishReader).not.toHaveBeenCalled();
      expect(f.mutation).not.toHaveBeenCalled();
    },
  );

  it.each(["resolve", "reject"] as const)(
    "StrictMode suppresses obsolete %s and retains the current execution",
    async (outcome) => {
      const f = hydrationFixture();
      const oldReader = deferred<ReaderPreferencesReadResult>();
      f.reader.readPreferences.mockReturnValueOnce(oldReader.promise);
      renderHook(() => usePreferenceHydration(f.options), {
        wrapper: StrictMode,
      });
      expect(f.reader.readPreferences).toHaveBeenCalledTimes(2);
      await act(async () => {
        if (outcome === "resolve") {
          oldReader.resolve({ status: "ready", preferences: savedReader });
        } else {
          oldReader.reject(new Error("Synthetic obsolete reader failure"));
        }
      });
      expect(f.restore.setPreferences).not.toHaveBeenCalled();
      expect(f.publishReader).not.toHaveBeenCalled();
      await act(async () => {
        f.readerRead.resolve({ status: "ready", preferences: savedReader });
      });
      expect(f.restore.setPreferences).toHaveBeenCalledExactlyOnceWith(
        savedReader,
        "ready",
      );
      expect(f.publishReader).toHaveBeenCalledExactlyOnceWith({
        preferences: savedReader,
        status: "ready",
        canPersist: true,
      });
      expect(f.mutation).not.toHaveBeenCalled();
    },
  );

  it("uses supplied rejection defaults and keeps stable members across fresh options objects", async () => {
    const f = hydrationFixture();
    const defaultReader = {
      ...DEFAULT_READER_PREFERENCES,
      textScale: "small" as const,
    };
    const options = {
      ...f.options,
      defaultReaderPreferences: defaultReader,
    };
    const view = renderHook(() => usePreferenceHydration({ ...options }));
    view.rerender();
    expect(f.reader.readPreferences).toHaveBeenCalledOnce();
    await act(async () => {
      f.readerRead.reject(new Error("Synthetic reader failure"));
    });
    expect(f.publishReader).toHaveBeenCalledExactlyOnceWith({
      preferences: defaultReader,
      status: "unavailable",
      canPersist: true,
    });
    expect(f.restore.setPreferences).not.toHaveBeenCalled();
    view.rerender();
    expect(f.reader.readPreferences).toHaveBeenCalledOnce();
    expect(f.publishReader).toHaveBeenCalledOnce();
    expect(f.mutation).not.toHaveBeenCalled();
  });
});
