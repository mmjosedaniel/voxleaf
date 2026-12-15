import { decodeHostProfileCompatibilityReportV1 } from "@voxleaf/shared";
import { describe, expect, it, vi } from "vitest";
import { createWebStorageNarrationLanguagePreferenceRepository } from "../persistence/narration-language-preference";

import { createNarrationSettingsActions } from "./narration-settings-actions";
import { HardwareProfileCompatibilityCoordinator } from "../tts/hardware-profile-compatibility";
import {
  PIPER_CPU_FALLBACK_PROFILE_ID,
  PIPER_ENGLISH_CPU_PROFILE_ID,
} from "../tts/hardware-profile-registry";

function supportedDevelopmentHost() {
  const known = (value: number) => ({ status: "known", value });
  const unknown = { status: "unknown" };
  const cpu = {
    availability: "available",
    deviceClass: "cpu",
    dedicatedMemoryMiB: known(0),
    availableDedicatedMemoryMiB: known(0),
    precisions: {
      float32: "available",
      float16: "unknown",
      bfloat16: "unknown",
      int8: "unknown",
    },
  };
  const unavailable = {
    availability: "unavailable",
    deviceClass: "unknown",
    dedicatedMemoryMiB: unknown,
    availableDedicatedMemoryMiB: unknown,
    precisions: {
      float32: "unavailable",
      float16: "unavailable",
      bfloat16: "unavailable",
      int8: "unavailable",
    },
  };
  return decodeHostProfileCompatibilityReportV1({
    schemaVersion: 1,
    probeStatus: "complete",
    platform: { operatingSystem: "windows", architecture: "x86_64" },
    processor: { logicalProcessorCount: known(12) },
    memory: {
      totalPhysicalMiB: known(24_576),
      availablePhysicalMiB: known(16_384),
    },
    storage: { applicationVolumeAvailableMiB: known(40_960) },
    cudaComputeCapability: { status: "known", major: 12, minor: 0 },
    providers: {
      cpu,
      cuda: {
        availability: "available",
        deviceClass: "discrete-gpu",
        dedicatedMemoryMiB: known(12_288),
        availableDedicatedMemoryMiB: known(9_216),
        precisions: {
          float32: "available",
          float16: "available",
          bfloat16: "available",
          int8: "unknown",
        },
      },
      directml: unavailable,
      rocm: unavailable,
      metal: unavailable,
    },
  });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

function fixture() {
  const events: string[] = [];
  const call = <T>(name: string, value: T) =>
    vi.fn(() => {
      events.push(name);
      return Promise.resolve(value);
    });
  const steps = {
    stop: vi.fn<() => Promise<"contained" | "failed">>(() => {
      events.push("stop");
      return Promise.resolve("contained");
    }),
    refresh: call("refresh", undefined),
    start: call("start", true),
    playback: call("playback", true),
    language: call("language", true),
    hardwareCheck: call(
      "hardware-check",
      new HardwareProfileCompatibilityCoordinator().observe(),
    ),
    languageReset: call("language-reset", true),
    repositoryStart: call("repository-start", { status: "saved" as const }),
    repositoryPlayback: call("repository-playback", {
      status: "saved" as const,
    }),
    notify: vi.fn(() => events.push("presentation")),
  };
  const coordinator = {
    stopForConfigurationChange: steps.stop,
    refreshSelectedProfile: steps.refresh,
    resetStartPreference: steps.start,
    resetPlaybackPreference: steps.playback,
  };
  const hardware = {
    selectLanguage: steps.language,
    check: steps.hardwareCheck,
    resetLanguage: steps.languageReset,
  };
  const reset = {
    hardware,
    coordinator,
    startPreference: { reset: steps.repositoryStart },
    playbackPreference: { reset: steps.repositoryPlayback },
    onStartPreferenceReset: steps.notify,
  };
  const actions = createNarrationSettingsActions();
  const run = {
    language: () => actions.selectLanguage("es", hardware, coordinator),
    reset: () => actions.reset(reset),
  };
  return {
    actions,
    events,
    steps,
    coordinator,
    hardware,
    reset,
    run,
  };
}

describe("narration settings actions", () => {
  it("EXP-0016 F01 keeps Piper running until language storage recovers", async () => {
    const f = fixture();
    const detect = vi.fn(async () => supportedDevelopmentHost());
    let unavailable = true;
    let stored: string | null = null;
    const language = createWebStorageNarrationLanguagePreferenceRepository(
      () => ({
        getItem: () => {
          if (unavailable) throw new Error("synthetic read failure");
          return stored;
        },
        setItem: (_key, value) => {
          f.events.push("save");
          stored = value;
        },
      }),
    );
    const write = vi.fn(language.write);
    const hardware = new HardwareProfileCompatibilityCoordinator({
      detector: { detect },
      languagePreferenceRepository: { ...language, write },
    });
    const coordinator = {
      ...f.coordinator,
      beginConfigurationChange: vi.fn(() => vi.fn()),
    };
    const select = () => f.actions.selectLanguage("es", hardware, coordinator);
    try {
      const initial = await hardware.ensureChecked();
      expect(initial).toMatchObject({
        language: "en",
        activeProfileId: PIPER_ENGLISH_CPU_PROFILE_ID,
        languagePreferenceStatus: "unavailable",
      });
      await expect(select()).resolves.toBe(false);
      expect.soft(coordinator.beginConfigurationChange).not.toHaveBeenCalled();
      expect.soft(f.events).toEqual([]);
      expect.soft(write).not.toHaveBeenCalled();

      detect.mockRejectedValueOnce(new Error("synthetic probe failure"));
      expect.soft(await hardware.check("explicit-recheck")).toMatchObject({
        status: "failed",
        canPersistLanguage: false,
      });
      unavailable = false;
      await hardware.check("explicit-recheck");
      await expect(select()).resolves.toBe(true);
      expect(f.events).toEqual(["stop", "save", "refresh"]);
      expect(hardware.observe()).toMatchObject({
        language: "es",
        activeProfileId: PIPER_CPU_FALLBACK_PROFILE_ID,
      });

      // A failure first discovered by the writer cannot prevent the prior stop.
      unavailable = true;
      await expect(
        f.actions.selectLanguage("en", hardware, coordinator),
      ).resolves.toBe(false);
      expect(f.events).toEqual(["stop", "save", "refresh", "stop"]);
      expect(hardware.observe().language).toBe("es");
    } finally {
      hardware.close();
    }
  });

  it.each(["language", "reset"] as const)(
    "%s awaits stop and propagates rejection",
    async (kind) => {
      const f = fixture();
      const stop = deferred<"contained">();
      f.steps.stop.mockReturnValue(stop.promise);
      const pending = f.run[kind]();
      expect(f.events).toEqual([]);
      expect(f.steps.stop.mock.contexts).toEqual([f.coordinator]);
      const error = new Error("stop rejected");
      const rejected = expect(pending).rejects.toBe(error);
      stop.reject(error);
      await rejected;
      expect(f.events).toEqual([]);
    },
  );

  it.each([undefined, null])(
    "RCF-05 rejects missing containment result %s",
    async (value) => {
      const f = fixture();
      f.steps.stop.mockReturnValue(Promise.resolve(value) as never);
      await expect(f.run.language()).rejects.toThrow(
        "Narration cleanup did not complete.",
      );
      expect(f.events).toEqual([]);
    },
  );

  it("selects language without a coordinator", async () => {
    const f = fixture();
    await expect(
      f.actions.selectLanguage("es", f.hardware, undefined),
    ).resolves.toBe(true);
    expect(f.events).toEqual(["language", "hardware-check"]);
  });

  it.each(["language"] as const)(
    "%s awaits stop, selection and refresh; false does not refresh",
    async (kind) => {
      const f = fixture();
      const stop = deferred<"contained">();
      const selected = deferred<boolean>();
      const refresh = deferred<undefined>();
      const snapshot = new HardwareProfileCompatibilityCoordinator().observe();
      const hardwareCheck = deferred<typeof snapshot>();
      f.steps.stop.mockReturnValueOnce(stop.promise);
      f.steps[kind]
        .mockReturnValueOnce(selected.promise)
        .mockResolvedValueOnce(false);
      f.steps.refresh.mockReturnValue(refresh.promise);
      f.steps.hardwareCheck.mockReturnValue(hardwareCheck.promise);
      const pending = f.run[kind]();
      expect(f.steps[kind]).not.toHaveBeenCalled();
      stop.resolve("contained");
      await vi.waitFor(() => expect(f.steps[kind]).toHaveBeenCalledOnce());
      expect(f.steps[kind].mock.contexts).toEqual([f.hardware]);
      expect(f.steps[kind]).toHaveBeenCalledWith("es");
      let settled = false;
      void pending.then(() => {
        settled = true;
      });
      selected.resolve(true);
      await vi.waitFor(() =>
        expect(f.steps.hardwareCheck).toHaveBeenCalledExactlyOnceWith(
          "explicit-recheck",
        ),
      );
      expect(f.steps.refresh).not.toHaveBeenCalled();
      expect(settled).toBe(false);
      hardwareCheck.resolve(snapshot);
      await vi.waitFor(() => expect(f.steps.refresh).toHaveBeenCalledOnce());
      expect(settled).toBe(false);
      refresh.resolve(undefined);
      await expect(pending).resolves.toBe(true);
      await expect(f.run[kind]()).resolves.toBe(false);
      expect(f.steps.refresh).toHaveBeenCalledOnce();
      expect(f.steps.hardwareCheck).toHaveBeenCalledOnce();
    },
  );

  it.each(["language", "refresh"] as const)(
    "propagates %s rejection without subsequent work",
    async (stage) => {
      const f = fixture();
      const error = new Error(stage);
      f.steps[stage].mockRejectedValue(error);
      await expect(f.run.language()).rejects.toBe(error);
      expect(f.events).toEqual(
        stage === "refresh" ? ["stop", "language", "hardware-check"] : ["stop"],
      );
    },
  );

  it.each([true, false])(
    "reset awaits playback before presentation, language=%s",
    async (language) => {
      const f = fixture();
      const playback = deferred<boolean>();
      f.steps.languageReset.mockResolvedValue(language);
      f.steps.playback.mockReturnValue(playback.promise);
      const pending = f.run.reset();
      await vi.waitFor(() => expect(f.steps.playback).toHaveBeenCalledOnce());
      expect(f.steps.notify).not.toHaveBeenCalled();
      playback.resolve(false);
      await expect(pending).resolves.toBe(false);
      expect(f.events).toEqual([
        "stop",
        "start",
        "presentation",
        ...(language ? ["hardware-check", "refresh"] : []),
      ]);
      expect(f.steps.hardwareCheck).toHaveBeenCalledTimes(language ? 1 : 0);
      expect(f.steps.start.mock.contexts).toEqual([f.coordinator]);
      expect(f.steps.playback.mock.contexts).toEqual([f.coordinator]);
    },
  );

  it.each([
    "languageReset",
    "start",
    "playback",
    "hardwareCheck",
    "refresh",
  ] as const)(
    "reset propagates %s rejection at its original boundary",
    async (stage) => {
      const f = fixture();
      const error = new Error(stage);
      f.steps[stage].mockRejectedValue(error);
      const release = vi.fn();
      await expect(
        f.actions.reset({
          ...f.reset,
          coordinator: {
            ...f.coordinator,
            beginConfigurationChange: () => release,
          },
        }),
      ).rejects.toBe(error);
      const expected = ["stop"];
      if (stage !== "languageReset") expected.push("language-reset");
      if (
        stage === "playback" ||
        stage === "hardwareCheck" ||
        stage === "refresh"
      )
        expected.push("start");
      if (stage === "hardwareCheck" || stage === "refresh")
        expected.push("playback", "presentation");
      if (stage === "refresh") expected.push("hardware-check");
      expect(f.events).toEqual(expected);
      expect(release).toHaveBeenCalledOnce();
      if (stage === "hardwareCheck")
        expect(f.steps.hardwareCheck).toHaveBeenCalledExactlyOnceWith(
          "explicit-recheck",
        );
    },
  );

  it.each([true, false])("reset aggregates start=%s", async (start) => {
    const f = fixture();
    f.steps.start.mockResolvedValue(start);
    await expect(f.run.reset()).resolves.toBe(start);
    expect(f.events).toEqual([
      "stop",
      "language-reset",
      "playback",
      ...(start ? ["presentation"] : []),
      "hardware-check",
      "refresh",
    ]);
    expect(f.steps.repositoryStart).not.toHaveBeenCalled();
    expect(f.steps.repositoryPlayback).not.toHaveBeenCalled();
  });

  it.each([
    ["saved", "saved", true],
    ["unavailable", "saved", false],
    ["saved", "unsupported-version", false],
  ] as const)(
    "absent coordinator accepts only repository saved (start=%s, playback=%s)",
    async (start, playback, expected) => {
      const f = fixture();
      const startPreference = { reset: vi.fn(async () => ({ status: start })) };
      const playbackPreference = {
        reset: vi.fn(async () => ({ status: playback })),
      };
      await expect(
        f.actions.reset({
          ...f.reset,
          coordinator: undefined,
          startPreference,
          playbackPreference,
        }),
      ).resolves.toBe(expected);
      expect(startPreference.reset.mock.contexts).toEqual([startPreference]);
      expect(playbackPreference.reset.mock.contexts).toEqual([
        playbackPreference,
      ]);
      expect(f.events).toEqual([
        "language-reset",
        ...(start === "saved" ? ["presentation"] : []),
        "hardware-check",
      ]);
    },
  );
});
