import { describe, expect, it } from "vitest";

import {
  PIPER_SPANISH_CPU_PROFILE_ID,
  PIPER_ENGLISH_CPU_PROFILE_ID,
} from "../hardware-profile-registry";
import {
  playerAvailabilityMessage,
  productNarrationAvailabilityMessage,
  productNarrationFailureMessage,
  productNarrationPhaseMessage,
  settingsVoiceFeedback,
} from "./product-narration-presentation";

type PhaseSnapshot = Parameters<typeof productNarrationPhaseMessage>[0];
type FailureSnapshot = Parameters<typeof productNarrationFailureMessage>[0];

function expectPhaseMessage(
  changes: Partial<PhaseSnapshot>,
  expected: string,
): void {
  expect(
    productNarrationPhaseMessage({
      availability: "unavailable",
      profileId: PIPER_SPANISH_CPU_PROFILE_ID,
      failure: undefined,
      hasConfirmedRendering: true,
      state: { phase: "preparing" },
      serviceState: "generating",
      recovery: { phase: "operational", action: undefined },
      ...changes,
    }),
  ).toBe(expected);
}

const availablePiper =
  "The selected local Piper CPU narration profile is available.";

describe("product narration presentation", () => {
  it("explains disabled playback only from the current voice and host evidence", () => {
    const snapshot = {
      language: "en",
      availability: "unavailable",
      profileId: PIPER_ENGLISH_CPU_PROFILE_ID,
    } as const;
    const hardware = {
      language: "en",
      status: "compatible",
      activeProfileId: snapshot.profileId,
      reason: undefined,
    } as const;
    expect(playerAvailabilityMessage(snapshot, hardware, false)).toMatch(
      /Windows app/,
    );
    expect(playerAvailabilityMessage(snapshot, hardware, true)).toMatch(
      /not configured/,
    );
    expect(
      playerAvailabilityMessage(
        {
          ...snapshot,
          serviceState: "stopped",
          failure: "tts-service-failed",
          recovery: {
            phase: "contained",
            action: undefined,
            failureCode: "cleanup-failed",
          },
        },
        hardware,
        true,
      ),
    ).toBe(
      "Could not finish stopping narration. Retry in Settings or restart VoxLeaf.",
    );
    expect(
      playerAvailabilityMessage(
        snapshot,
        { ...hardware, status: "unavailable", reason: "available-ram" },
        true,
      ),
    ).toMatch(/Device requirements/);
    expect(
      playerAvailabilityMessage(
        snapshot,
        { ...hardware, language: "es" },
        true,
      ),
    ).toBe("Checking voice…");
    expect(
      playerAvailabilityMessage(
        { ...snapshot, availability: "check-timeout" },
        hardware,
        true,
      ),
    ).toMatch(/timed out.*Settings/);
  });

  it("requires matching, current hardware and native results before reporting readiness", () => {
    const voice = {
      language: "en",
      availability: "available",
      profileId: PIPER_ENGLISH_CPU_PROFILE_ID,
    } as const;
    const hardware = {
      language: "en",
      status: "compatible",
      activeProfileId: voice.profileId,
      reason: undefined,
    } as const;
    expect(playerAvailabilityMessage(undefined, hardware, true)).toBe(
      "Checking voice…",
    );
    expect(playerAvailabilityMessage(voice, hardware, true, true)).toBe(
      "Checking voice…",
    );
    for (const status of ["checking", "failed", "unknown", "busy"] as const) {
      const message = playerAvailabilityMessage(
        voice,
        { ...hardware, status },
        true,
      );
      expect(message).toBe(
        {
          checking: "Checking voice…",
          failed: "Voice check failed. Retry in Settings.",
          unknown: "Voice check inconclusive. Retry in Settings.",
          busy: "Another compatibility check is in progress. Retry in Settings when it finishes.",
        }[status],
      );
    }
    expect(
      playerAvailabilityMessage(
        voice,
        {
          ...hardware,
          status: "unknown",
          reason: "total-ram",
          activeProfileId: undefined,
          profiles: [
            {
              profileId: voice.profileId,
              state: "incompatible",
              reason: "total-ram",
              supportState: "supported",
            },
            {
              profileId: PIPER_SPANISH_CPU_PROFILE_ID,
              state: "unknown",
              reason: "available-ram",
              supportState: "supported",
            },
          ],
        },
        true,
      ),
    ).toMatch(/Device requirements/);
    const spanish = {
      ...hardware,
      language: "es",
      activeProfileId: PIPER_SPANISH_CPU_PROFILE_ID,
    } as const;
    const current = {
      ...voice,
      language: "es",
      profileId: spanish.activeProfileId,
    } as const;
    expect(playerAvailabilityMessage(voice, spanish, true)).toBe(
      "Checking voice…",
    );
    expect(
      playerAvailabilityMessage({ ...voice, language: "es" }, spanish, true),
    ).toBe("Checking voice…");
    expect(playerAvailabilityMessage(current, spanish, true)).toBe("Ready");
    expect(settingsVoiceFeedback(current, spanish)).toEqual({
      message: undefined,
      retry: false,
    });
    const missing = { ...current, availability: "unavailable" } as const;
    expect(playerAvailabilityMessage(missing, spanish, true)).toBe(
      "Voice not configured. Choose another voice or check Settings.",
    );
    expect(settingsVoiceFeedback(missing, spanish)).toEqual({
      message: "Voice not configured. Choose another voice or retry.",
      retry: true,
    });
    expect(
      playerAvailabilityMessage(
        { ...current, serviceState: "stopping" },
        spanish,
        true,
      ),
    ).toMatch(/Cancelling/);
  });

  it.each([
    [PIPER_SPANISH_CPU_PROFILE_ID, availablePiper],
    [PIPER_ENGLISH_CPU_PROFILE_ID, availablePiper],
    [
      "other-local-profile",
      "The selected local narration profile is available.",
    ],
  ])("reports all availability states for %s", (profileId, expected) => {
    expect(productNarrationAvailabilityMessage("available", profileId)).toBe(
      expected,
    );
    expect(productNarrationAvailabilityMessage("checking", profileId)).toBe(
      "Checking the selected local narration profile.",
    );
    expect(productNarrationAvailabilityMessage("unavailable", profileId)).toBe(
      "The selected local narration profile is not configured on this device.",
    );
  });

  it.each<[PhaseSnapshot["recovery"]["phase"], string]>([
    ["invalidating", "Containing the local narration failure."],
    ["releasing", "Containing the local narration failure."],
    ["containing-service", "Containing the local narration failure."],
    ["verifying-cleanup", "Containing the local narration failure."],
    ["recovery-available", "Local narration can be restarted once."],
    ["recovering", "Restarting local narration."],
    ["unavailable", "Local narration recovery is unavailable."],
    ["contained", "Local narration is safely contained."],
  ])("recovery %s precedes failure and preparation", (phase, expected) => {
    expectPhaseMessage(
      {
        failure: "tts-profile-unavailable",
        recovery: { phase, action: undefined },
      },
      expected,
    );
  });

  it("reports profile selection instead of restart when recovery requires compatibility", () => {
    expectPhaseMessage(
      {
        recovery: {
          phase: "recovery-available",
          action: "select-compatible-profile",
        },
      },
      "Recheck device compatibility in Settings.",
    );
  });

  it.each<[NonNullable<PhaseSnapshot["failure"]>, string]>([
    ["tts-profile-unavailable", "Local narration compatibility changed."],
    ["tts-service-failed", "Local narration failed."],
  ])("failure %s precedes preparation", (failure, expected) => {
    expectPhaseMessage({ failure }, expected);
  });

  it.each<[PhaseSnapshot["serviceState"], string]>([
    ["stopped", "Checking local narration configuration."],
    ["starting", "Starting the local narration service and model."],
    ["handshaking", "Starting the local narration service and model."],
    ["unloaded", "Starting the local narration service and model."],
    ["loading", "Starting the local narration service and model."],
    ["warming", "Starting the local narration service and model."],
    ["ready", "Preparing narration."],
    ["generating", "Generating the first audio."],
    ["cancelling", "Preparing local narration."],
    ["stopping", "Cancelling local narration. Wait before starting again."],
    ["failed", "Preparing local narration."],
  ])("preparing service %s precedes availability", (serviceState, expected) => {
    expectPhaseMessage({ serviceState }, expected);
  });

  it.each<[NonNullable<PhaseSnapshot["state"]>["phase"], string]>([
    ["buffering", "Buffering generated narration."],
    ["complete", "Narration complete."],
    ["failed", "Local narration failed."],
    ["intentional-wait", "Narration is briefly waiting."],
    ["paused", "Narration paused."],
    ["playing", "Narration playing."],
    ["stopped", "Narration stopped."],
  ])("playback %s precedes service and availability", (phase, expected) => {
    expectPhaseMessage({ state: { phase } }, expected);
  });

  it.each<[PhaseSnapshot["availability"], string]>([
    ["available", availablePiper],
    ["checking", "Checking the selected local narration profile."],
    [
      "unavailable",
      "The selected local narration profile is not configured on this device.",
    ],
  ])("reports idle availability %s", (availability, expected) => {
    expectPhaseMessage({ availability, state: undefined }, expected);
  });

  it("preserves failure guidance precedence and both permitted restart actions", () => {
    function failureMessage(
      phase: FailureSnapshot["recovery"]["phase"],
      failure: FailureSnapshot["failure"] = "tts-profile-unavailable",
      canRecover = true,
      action: FailureSnapshot["recovery"]["action"] = "select-compatible-profile",
    ): string {
      const recovery = { phase, canRecover, action };
      return productNarrationFailureMessage({ failure, recovery });
    }
    const restartGuidance =
      "Restart resumes from the latest heard passage and does not reuse old audio.";
    expect(failureMessage("contained", "narration-preparation-failed")).toBe(
      "The current EPUB passage could not be prepared. Stop and choose another passage before trying again.",
    );
    expect(failureMessage("contained")).toBe(
      "Restart the application or check compatibility before trying again.",
    );
    expect(failureMessage("unavailable")).toBe(
      "Check compatibility or restart the application before trying again.",
    );
    expect(failureMessage("recovery-available")).toBe(
      "Check compatibility in Settings before trying again.",
    );
    expect(
      failureMessage(
        "recovery-available",
        "tts-profile-unavailable",
        true,
        "explicit-service-restart",
      ),
    ).toBe(restartGuidance);
    expect(
      failureMessage(
        "recovery-available",
        "audio-playback-failed",
        true,
        "explicit-playback-reinitialize",
      ),
    ).toBe(restartGuidance);
    expect(
      failureMessage("operational", "tts-profile-unavailable", false),
    ).toBe("Check compatibility before starting narration again.");
    expect(
      productNarrationFailureMessage({
        failure: "tts-service-failed",
        recovery: {
          phase: "verifying-cleanup",
          canRecover: false,
          action: undefined,
        },
      }),
    ).toBe("Local narration cleanup is in progress.");
  });
});

describe("Settings voice feedback", () => {
  const voice = {
    language: "en",
    profileId: PIPER_ENGLISH_CPU_PROFILE_ID,
    availability: "available",
  } as const;
  const hardware = {
    language: "en",
    activeProfileId: voice.profileId,
    status: "compatible",
    reason: undefined,
  } as const;
  it("keeps pending and stale selections quiet until the matching check settles", () => {
    for (const feedback of [
      settingsVoiceFeedback(voice, hardware, true),
      settingsVoiceFeedback(undefined, hardware),
      settingsVoiceFeedback({ ...voice, availability: "checking" }, hardware),
      settingsVoiceFeedback(
        { ...voice, language: "es", availability: "check-failed" },
        hardware,
      ),
      settingsVoiceFeedback(voice, {
        ...hardware,
        activeProfileId: PIPER_SPANISH_CPU_PROFILE_ID,
      }),
      settingsVoiceFeedback(voice, { ...hardware, status: "checking" }),
    ])
      expect(feedback).toEqual({ message: "Checking voice…", retry: false });
  });

  it("can recover storage without presenting a different voice's stale result", () => {
    const oldVoice = {
      language: "es",
      profileId: PIPER_SPANISH_CPU_PROFILE_ID,
      availability: "check-failed",
    } as const;
    const fallback = {
      ...hardware,
      languagePreferenceStatus: "unavailable",
    } as const;
    expect(settingsVoiceFeedback(oldVoice, fallback)).toEqual({
      message: undefined,
      retry: true,
    });
    expect(playerAvailabilityMessage(oldVoice, fallback, true)).toBe(
      "Checking voice…",
    );
    expect(
      settingsVoiceFeedback({ ...oldVoice, availability: "checking" }, fallback)
        .retry,
    ).toBe(false);
    expect(
      settingsVoiceFeedback(
        {
          ...oldVoice,
          recovery: { phase: "verifying-cleanup", action: undefined },
        },
        fallback,
      ).retry,
    ).toBe(false);
  });

  it("offers Retry for failed checks and temporary storage errors, preserving protected preferences", () => {
    for (const availability of [
      "check-failed",
      "check-timeout",
      "check-cancelled",
      "busy",
      "unavailable",
    ] as const) {
      const feedback = settingsVoiceFeedback(
        { ...voice, availability },
        hardware,
      );
      expect(feedback.message).toBeTruthy();
      expect(feedback.retry).toBe(true);
    }
    for (const status of ["failed", "unknown", "busy"] as const)
      expect(
        settingsVoiceFeedback(undefined, { ...hardware, status }).retry,
      ).toBe(true);
    for (const languagePreferenceStatus of [
      "unavailable",
      "unsupported-version",
      "over-limit",
    ] as const)
      expect(
        settingsVoiceFeedback(voice, { ...hardware, languagePreferenceStatus }),
      ).toEqual({
        message: undefined,
        retry: languagePreferenceStatus === "unavailable",
      });
  });

  it("distinguishes recoverable resource pressure from permanent incompatibility", () => {
    const lowMemory = {
      ...hardware,
      status: "unavailable",
      activeProfileId: undefined,
      reason: "total-ram",
      languagePreferenceStatus: "unavailable",
    } as const;
    expect(settingsVoiceFeedback(voice, lowMemory)).toEqual({
      message: "Device requirements not met.",
      retry: true,
    });
    expect(settingsVoiceFeedback(voice, lowMemory, true).retry).toBe(false);
    for (const reason of [
      "available-ram",
      "application-volume-storage",
      "operating-system",
      "architecture",
      "total-ram",
    ] as const) {
      expect(
        settingsVoiceFeedback(undefined, {
          ...hardware,
          status: "unavailable",
          reason,
        }),
      ).toEqual({
        message: "Device requirements not met.",
        retry:
          reason === "available-ram" || reason === "application-volume-storage",
      });
    }
    for (const reason of [
      "contract-version",
      "registry-entry-invalid",
      "evidence-invalid",
      "probe-incomplete",
    ] as const)
      expect(
        settingsVoiceFeedback(undefined, {
          ...hardware,
          status: "unknown",
          reason,
        }),
      ).toEqual({
        message: "Voice check inconclusive.",
        retry: reason === "probe-incomplete",
      });
  });

  it("keeps Stop containment recoverable after cleanup and leaves the single restart with the player", () => {
    const contained = {
      ...voice,
      availability: "unavailable",
      recovery: {
        phase: "contained",
        action: undefined,
        failureCode: "cleanup-failed",
      },
    } as const;
    expect(
      settingsVoiceFeedback({ ...voice, serviceState: "stopping" }, hardware)
        .retry,
    ).toBe(false);
    expect(
      settingsVoiceFeedback(
        { ...contained, serviceState: "stopping" },
        hardware,
      ).retry,
    ).toBe(true);
    expect(
      settingsVoiceFeedback(
        { ...contained, serviceState: "stopped" },
        hardware,
      ),
    ).toEqual({
      message:
        "Could not finish stopping narration. Retry in Settings or restart VoxLeaf.",
      retry: true,
    });
    for (const phase of [
      "invalidating",
      "releasing",
      "verifying-cleanup",
      "containing-service",
      "recovering",
      "contained",
      "unavailable",
    ] as const) {
      const feedback = settingsVoiceFeedback(
        { ...voice, recovery: { phase, action: undefined } },
        hardware,
      );
      expect(feedback.message).toBeTruthy();
      expect(feedback.retry).toBe(
        phase === "contained" || phase === "unavailable",
      );
    }
    for (const action of [
      "explicit-service-restart",
      "explicit-playback-reinitialize",
      "select-compatible-profile",
    ] as const) {
      const recovery = { phase: "recovery-available", action } as const;
      expect(
        settingsVoiceFeedback({ ...voice, recovery }, hardware).retry,
      ).toBe(action === "select-compatible-profile");
      expect(
        settingsVoiceFeedback(
          { ...voice, recovery },
          { ...hardware, status: "busy" },
        ).retry,
      ).toBe(true);
      if (action !== "select-compatible-profile")
        expect(
          settingsVoiceFeedback(
            { ...voice, recovery, availability: "check-timeout" },
            hardware,
          ),
        ).toEqual({ message: "The narration check timed out.", retry: true });
    }
  });
});
