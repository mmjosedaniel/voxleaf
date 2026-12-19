import { isTauri } from "@tauri-apps/api/core";
import { useEffect, useLayoutEffect, useRef, type ReactElement } from "react";

import { ReaderIcon } from "../../ReaderIcon";
import type {
  HardwareCompatibilitySnapshotV1,
  HardwareProfileCompatibilityCoordinator,
} from "../hardware-profile-compatibility";
import {
  isNarrationLanguageV1,
  NARRATION_LANGUAGES_V2,
  type NarrationLanguageV1,
} from "../narration-language";
import { ADAPTIVE_BUFFER_AUTHORITY_V1 } from "../adaptive-buffer-authority";
import { useUi, type UiLanguage } from "../../ui-language";
import type { ProductNarrationCoordinator } from "../product-narration-coordinator";
import {
  playerAvailabilityMessage,
  productNarrationFailureMessage,
  productNarrationPhaseMessage,
} from "./product-narration-presentation";
import {
  isNarrationPlaybackRatePercentV3,
  NARRATION_PLAYBACK_RATES_V3,
} from "../narration-playback-rate";
import { useCoordinatorSnapshot } from "./use-coordinator-snapshot";

export interface ProductNarrationControlsProps {
  readonly coordinator: ProductNarrationCoordinator;
  readonly settingsPending?: boolean;
  readonly hardwareCompatibility?: HardwareProfileCompatibilityCoordinator;
  readonly onSelectLanguage?: (
    language: NarrationLanguageV1,
  ) => Promise<boolean>;
  readonly languageFailed?: boolean;
}

const noHardware = {
  subscribe: () => () => undefined,
  observe: () => undefined,
};

function rateText(percent: number, language: UiLanguage): string {
  const decimal = (percent / 100).toFixed(2);
  return (language === "es" ? decimal.replace(".", ",") : decimal) + "×";
}

function PlayerLanguage({
  hardware,
  onSelectLanguage,
  settingsPending,
}: Required<
  Pick<ProductNarrationControlsProps, "onSelectLanguage" | "settingsPending">
> & { readonly hardware: HardwareCompatibilitySnapshotV1 }) {
  const { t } = useUi();
  const disabled =
    settingsPending ||
    hardware.status === "checking" ||
    !hardware.canPersistLanguage;
  const restoreFocus = useRef<HTMLSelectElement | null>(null);
  useLayoutEffect(() => {
    if (disabled) return;
    if (document.activeElement === document.body)
      restoreFocus.current?.focus({ preventScroll: true });
    restoreFocus.current = null;
  }, [disabled]);
  return (
    <select
      className="player-language"
      aria-label={t("Narration language")}
      title={t("Narration language")}
      value={hardware.language}
      disabled={disabled}
      onChange={(event) => {
        const language = event.currentTarget.value;
        if (isNarrationLanguageV1(language)) {
          restoreFocus.current = event.currentTarget;
          void onSelectLanguage(language);
        }
      }}
    >
      {NARRATION_LANGUAGES_V2.map(({ value, label }) => (
        <option key={value} value={value}>
          {t(label)}
        </option>
      ))}
    </select>
  );
}

export function ProductNarrationControls({
  coordinator,
  settingsPending = false,
  hardwareCompatibility,
  onSelectLanguage,
  languageFailed,
}: ProductNarrationControlsProps): ReactElement {
  const { language, t } = useUi();
  const hardware = useCoordinatorSnapshot<
    HardwareCompatibilitySnapshotV1 | undefined
  >(
    typeof hardwareCompatibility?.subscribe === "function" &&
      typeof hardwareCompatibility.observe === "function"
      ? hardwareCompatibility
      : noHardware,
  );
  const snapshot = useCoordinatorSnapshot(coordinator);

  useEffect(() => {
    void coordinator.checkAvailability();
  }, [coordinator]);
  const desktop = !hardware || isTauri();
  const availability = playerAvailabilityMessage(
    snapshot,
    hardware,
    desktop,
    settingsPending,
  );
  const state = snapshot.state;
  const operational = snapshot.recovery.phase === "operational";
  const profileReady = snapshot.availability === "available";
  const passageCheckHint =
    snapshot.navigation.playIntent === "playing" &&
    !profileReady &&
    snapshot.availability !== "unavailable"
      ? availability
      : undefined;
  const canRestart =
    snapshot.recovery.canRecover &&
    snapshot.recovery.action !== "select-compatible-profile";
  const restartDisabled =
    !profileReady ||
    snapshot.navigation.canStart === false ||
    snapshot.navigation.settling;
  const canCancelRestart =
    operational && snapshot.navigation.canCancelRestart === true;
  const showStart =
    (state === undefined || state.phase === "complete") &&
    operational &&
    !canCancelRestart;
  const showPassages =
    state !== undefined ||
    snapshot.navigation.playIntent !== "inactive" ||
    snapshot.navigation.canGoPrevious ||
    snapshot.navigation.canGoNext;
  // Returning to the spoken range is a separate viewport-only action.
  // A paused navigation can have a Resume target but no live highlight.
  const showReadHere =
    snapshot.navigation.browsing === true &&
    !showStart &&
    !canCancelRestart &&
    operational &&
    (snapshot.navigation.playIntent === "paused" ||
      (snapshot.navigation.playIntent === "playing" &&
        snapshot.hasConfirmedRendering));
  const showPause = state?.canPause === true;
  const showResume = state?.canResume === true;
  const resumeBlockedByProfile =
    snapshot.navigation.resumeRequiresStart !== false && !profileReady;
  const recoveringStartup =
    snapshot.recovery.phase === "recovering" &&
    snapshot.navigation.playIntent === "playing" &&
    !snapshot.hasConfirmedRendering &&
    state?.canStop === true &&
    (state.phase === "preparing" ||
      state.phase === "buffering" ||
      state.phase === "playing");
  const canStopPlayer =
    (operational || recoveringStartup) &&
    state !== undefined &&
    (state.canStop || state.phase === "complete" || state.phase === "failed");
  const startupCanBeCancelled =
    canStopPlayer &&
    !canCancelRestart &&
    snapshot.navigation.resumeRequiresStart !== true &&
    (snapshot.failure === undefined || recoveringStartup) &&
    !snapshot.hasConfirmedRendering &&
    (state.phase === "preparing" ||
      state.phase === "buffering" ||
      state.phase === "playing" ||
      state.phase === "paused");
  const stopLabel = t(startupCanBeCancelled ? "Cancel start" : "Stop");

  const blocked =
    (showStart || showResume || canRestart) &&
    (snapshot.navigation.canStart === false || snapshot.navigation.settling);
  let status = productNarrationPhaseMessage(snapshot);
  if (canRestart && restartDisabled) {
    status = !profileReady
      ? availability
      : snapshot.navigation.settling
        ? "Wait for the reading passage to settle before restarting narration."
        : "Choose an available reading passage before restarting narration.";
  } else if (
    operational &&
    !snapshot.failure &&
    snapshot.serviceState !== "stopping"
  ) {
    if (showStart && !profileReady) status = availability;
    else if (blocked)
      status = snapshot.navigation.settling
        ? "Waiting for the passage…"
        : "Choose a readable passage to listen.";
    else if (showStart && state === undefined) status = availability;
    else if (
      state?.phase === "preparing" &&
      ["starting", "handshaking", "unloaded", "loading", "warming"].includes(
        snapshot.serviceState,
      )
    )
      status = "Starting voice…";
    else if (state?.phase === "buffering") status = "Buffering…";
  }

  const placementMessage = snapshot.navigation.feedback;
  const showPlacementInStatus =
    showStart && profileReady && placementMessage !== undefined;
  const player = useRef<HTMLDivElement>(null);
  const focusedControl = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    // A transition can replace or disable the focused action without a click
    // (for example, completion while Read from here has focus).
    const previous = focusedControl.current;
    if (!previous || (previous.isConnected && !previous.matches(":disabled")))
      return;
    if (
      document.activeElement !== document.body &&
      document.activeElement !== previous
    ) {
      focusedControl.current = null;
      return;
    }
    const next = player.current?.querySelector<HTMLElement>(
      ".player-primary:enabled, [data-narration-action=stop]:enabled, [data-narration-action=recover]:enabled, [data-narration-action=play-available]:enabled",
    );
    // Cleanup can briefly remove every transport action before Play returns.
    if (!next && !showStart && operational) return;
    const shell = player.current?.closest(".app-shell");
    const fallback = shell?.hasAttribute("data-focus-mode")
      ? shell.querySelector<HTMLElement>(".reader-focus-mode")
      : player.current?.querySelector<HTMLElement>(
          "button:enabled, select:enabled",
        );
    (next ?? fallback)?.focus();
  });

  const previousPassage = (
    <button
      type="button"
      data-narration-action="previous-passage"
      title={t(
        !snapshot.navigation.canGoPrevious
          ? (passageCheckHint ??
              "The preceding passage is not available in the prepared sequence.")
          : "Previous narration passage",
      )}
      disabled={
        !snapshot.navigation.canGoPrevious || snapshot.navigation.settling
      }
      onClick={() => coordinator.goToPreviousBoundary()}
    >
      <ReaderIcon name="skipback" />
      <span className="visually-hidden">{t("Previous narration passage")}</span>
    </button>
  );
  const nextPassage = (
    <button
      type="button"
      data-narration-action="next-passage"
      title={t(
        !snapshot.navigation.canGoNext
          ? (passageCheckHint ??
              "The following passage is not available in the prepared sequence.")
          : "Next narration passage",
      )}
      disabled={!snapshot.navigation.canGoNext || snapshot.navigation.settling}
      onClick={() => coordinator.goToNextBoundary()}
    >
      <ReaderIcon name="skipforward" />
      <span className="visually-hidden">{t("Next narration passage")}</span>
    </button>
  );
  return (
    <section
      className="product-narration"
      aria-labelledby="product-narration-title"
      data-narration-availability={snapshot.availability}
      data-narration-profile={snapshot.profileId}
      data-narration-phase={snapshot.state?.phase ?? "idle"}
      data-narration-failure={snapshot.failure ?? "none"}
      data-narration-preparation-failure={snapshot.preparationFailure ?? "none"}
      data-narration-recovery-phase={snapshot.recovery.phase}
      data-narration-recovery-code={snapshot.recovery.failureCode ?? "none"}
      data-narration-playable-ms={snapshot.state?.readyMs ?? 0}
      data-narration-initial-playback-lead-ms={
        snapshot.metrics.initialPlaybackLeadMs ?? ""
      }
      data-narration-active-refill-index={snapshot.metrics.activeRefillIndex}
      data-narration-refill-playback-index={
        snapshot.metrics.refillPlaybackIndex
      }
      data-narration-completed-refill-index={
        snapshot.metrics.lastCompletedRefill?.index
      }
      data-narration-completed-refill-ms={
        snapshot.metrics.lastCompletedRefill?.elapsedMs
      }
      data-narration-active-synthesis-index={
        snapshot.metrics.activeSynthesisIndex
      }
      data-narration-stop-index={snapshot.metrics.stopIndex}
      data-narration-cancelled-stop-index={
        snapshot.metrics.lastStopCancellation?.stopIndex
      }
      data-narration-cancelled-synthesis-index={
        snapshot.metrics.lastStopCancellation?.synthesisIndex
      }
      data-narration-terminal-cancellation-ms={
        snapshot.metrics.lastStopCancellation?.elapsedMs
      }
      data-narration-target-ms={snapshot.state?.targetMs ?? 0}
      data-narration-service-state={snapshot.serviceState}
      data-narration-underruns={snapshot.metrics.underrunCount}
      data-narration-buffering-ms={snapshot.metrics.bufferingMs}
      data-narration-intentional-wait-ms={snapshot.metrics.intentionalWaitMs}
      data-narration-playback-ms={snapshot.metrics.playbackMs}
      data-narration-command-to-audible-ms={
        snapshot.metrics.commandToAudibleMs ?? ""
      }
      data-narration-accepted-units={snapshot.metrics.acceptedAudioUnitCount}
      data-narration-accepted-sample-frames={
        snapshot.metrics.acceptedAudioSampleFrames
      }
      data-narration-retained-units={snapshot.metrics.retainedAudioUnitCount}
      data-narration-discarded-units={snapshot.metrics.discardedAudioUnitCount}
      data-narration-play-intent={snapshot.navigation.playIntent}
      data-narration-navigation-settling={String(snapshot.navigation.settling)}
      data-narration-selected-rate-percent={snapshot.playbackRatePercent}
      data-narration-active-rate-percent={
        snapshot.state?.activePlaybackRatePercent ?? "none"
      }
      data-narration-pending-rate-percent={
        snapshot.state?.pendingPlaybackRatePercent ?? "none"
      }
      data-narration-rate-transition-sequence={
        snapshot.metrics.lastPlaybackRateTransition?.sequence
      }
      data-narration-rate-transition-percent={
        snapshot.metrics.lastPlaybackRateTransition?.ratePercent
      }
      data-narration-rate-preparation-ms={
        snapshot.metrics.lastPlaybackRateTransition?.preparationMs
      }
      data-narration-rate-handoff-ms={
        snapshot.metrics.lastPlaybackRateTransition?.handoffMs
      }
      data-narration-rate-activation-ms={
        snapshot.metrics.lastPlaybackRateTransition?.activationMs
      }
    >
      <div
        className="product-narration-compact"
        ref={player}
        onFocusCapture={(event) => {
          // Language restores its own selection after a pending change.
          focusedControl.current = event.target.matches(".player-language")
            ? null
            : event.target;
        }}
        onBlurCapture={(event) => {
          if (event.target.isConnected && !event.target.matches(":disabled"))
            focusedControl.current = null;
        }}
      >
        <div className="product-narration-summary">
          <h3 className="visually-hidden" id="product-narration-title">
            {t("Local narration")}
          </h3>
          <ReaderIcon name="wave" />
          <div className="product-narration-status">
            {hardware && onSelectLanguage ? (
              <PlayerLanguage
                hardware={hardware}
                onSelectLanguage={onSelectLanguage}
                settingsPending={settingsPending}
              />
            ) : null}
            <p
              className="product-narration-phase"
              aria-live="polite"
              aria-atomic="true"
            >
              {t(showPlacementInStatus ? placementMessage : status)}
              {showResume && operational && resumeBlockedByProfile
                ? ` ${t(availability)}`
                : null}
            </p>
          </div>
        </div>
        <div
          className="product-narration-compact-actions"
          role="group"
          aria-label={t("Narration playback controls")}
        >
          {showPassages ? previousPassage : null}
          {showStart ? (
            <button
              type="button"
              className="player-primary"
              title={t("Play")}
              data-narration-action="play"
              disabled={!profileReady || blocked}
              onClick={() => coordinator.startAtVisibleLocator()}
            >
              <ReaderIcon name="play" />
              <span className="visually-hidden">{t("Play")}</span>
            </button>
          ) : null}
          {showPause ? (
            <button
              type="button"
              className="player-primary"
              title={t("Pause")}
              data-narration-action="pause"
              onClick={() => coordinator.pause()}
            >
              <ReaderIcon name="pause" />
              <span className="visually-hidden">{t("Pause")}</span>
            </button>
          ) : null}
          {showResume ? (
            <button
              type="button"
              className="player-primary"
              title={t("Resume")}
              data-narration-action="resume"
              disabled={
                resumeBlockedByProfile ||
                snapshot.navigation.canStart === false ||
                snapshot.navigation.settling ||
                !operational
              }
              onClick={() => coordinator.resume()}
            >
              <ReaderIcon name="play" />
              <span className="visually-hidden">{t("Resume")}</span>
            </button>
          ) : null}

          {showPassages ? nextPassage : null}
          {operational && state?.canPlayAvailableAudio ? (
            <button
              type="button"
              data-narration-action="play-available"
              onClick={() => coordinator.playAvailableAudio()}
            >
              {t("Play available audio")}
            </button>
          ) : null}
          {canStopPlayer || canCancelRestart ? (
            <button
              type="button"
              data-narration-action="stop"
              title={stopLabel}
              onClick={() => void coordinator.stop()}
            >
              <ReaderIcon name="stop" />
              <span
                className={
                  startupCanBeCancelled ? undefined : "visually-hidden"
                }
              >
                {stopLabel}
              </span>
            </button>
          ) : null}
          {showReadHere && !startupCanBeCancelled ? (
            <button
              type="button"
              data-narration-action="visible-passage"
              title={!profileReady ? t(availability) : undefined}
              disabled={restartDisabled}
              onClick={() => coordinator.startAtVisibleLocator()}
            >
              {t("Read from here")}
            </button>
          ) : null}
          {canRestart ? (
            <button
              type="button"
              data-narration-action="recover"
              disabled={restartDisabled}
              onClick={() => coordinator.recover()}
            >
              {t("Restart local narration")}
            </button>
          ) : null}
        </div>
        <div className="product-narration-tools">
          <label className="product-narration-speed">
            <span className="visually-hidden">{t("Playback speed")}</span>
            <select
              value={snapshot.playbackRatePercent}
              disabled={
                settingsPending ||
                snapshot.playbackPreferenceStatus === "loading" ||
                !snapshot.canPersistPlaybackPreference
              }
              aria-label={t("Playback speed")}
              onChange={(event) => {
                const playbackRatePercent = Number(event.currentTarget.value);
                if (isNarrationPlaybackRatePercentV3(playbackRatePercent)) {
                  void coordinator.setPlaybackRatePercent(playbackRatePercent);
                }
              }}
            >
              {NARRATION_PLAYBACK_RATES_V3.map((rate) => (
                <option key={rate.percent} value={rate.percent}>
                  {rateText(rate.percent, language)}
                </option>
              ))}
            </select>
          </label>

          {state === undefined ? null : (
            <label className="product-narration-volume">
              <span className="visually-hidden">{t("Narration volume")}</span>
              <ReaderIcon name="speaker" />
              <input
                type="range"
                min={ADAPTIVE_BUFFER_AUTHORITY_V1.playback.minimumVolumePercent}
                max={ADAPTIVE_BUFFER_AUTHORITY_V1.playback.maximumVolumePercent}
                step={ADAPTIVE_BUFFER_AUTHORITY_V1.playback.volumeStepPercent}
                value={state.volumePercent}
                aria-valuetext={`${state.volumePercent}${language === "es" ? "\u00a0" : ""}%`}
                onChange={(event) =>
                  coordinator.setVolumePercent(
                    Number(event.currentTarget.value),
                  )
                }
              />
            </label>
          )}
        </div>
        <div className="product-narration-notices">
          {!showPlacementInStatus && placementMessage !== undefined ? (
            <p role="status">{t(placementMessage)}</p>
          ) : null}
          {languageFailed ? (
            <p role="status">
              {t(
                "The voice could not be changed. Check Settings and try again.",
              )}
            </p>
          ) : null}
          {snapshot.profileCleanupPending ? (
            <p role="status">
              {t(
                "The previous narration check did not confirm cleanup in time. You can try again.",
              )}
            </p>
          ) : null}
          {snapshot.playbackRateFallback ? (
            <p role="status">
              {t(
                "The next playback speed could not be prepared. Playback will continue at 100%.",
              )}
            </p>
          ) : null}
          {snapshot.playbackPreferenceStatus === "unavailable" ||
          (snapshot.playbackRateFallback &&
            snapshot.playbackPreferenceStatus === "malformed") ? (
            <p role="status">
              {t(
                "Playback speed could not be saved. The current speed still applies. Select a speed again to retry.",
              )}
            </p>
          ) : snapshot.playbackPreferenceStatus === "over-limit" ? (
            <p role="status">
              {t("The saved playback speed preference is too large to change.")}
            </p>
          ) : snapshot.playbackPreferenceStatus === "unsupported-version" ? (
            <p role="status">
              {t(
                "Playback speed preferences use a newer version. Use a compatible VoxLeaf version to change them.",
              )}
            </p>
          ) : null}
          {state?.hasUnfinishedAudioSection === true &&
          state.pendingPlaybackRatePercent !== null &&
          state.activePlaybackRatePercent !== null ? (
            <p className="product-narration-rate-pending" role="status">
              {rateText(state.selectedPlaybackRatePercent, language)}
              {language === "es"
                ? " se aplicará después de este tramo de audio."
                : " will apply after the current audio section."}
            </p>
          ) : null}
          {state?.canPlayAvailableAudio || state?.resourceCeilingReached ? (
            <p className="product-narration-warning" role="status">
              {t(
                state.canPlayAvailableAudio && operational
                  ? "Memory limit reached. Play the available audio to continue."
                  : "Preparation paused at the in-memory limit.",
              )}
            </p>
          ) : null}
          {state?.lowBuffer === true ? (
            <p className="product-narration-warning" role="status">
              {t("Audio is running low and may briefly buffer.")}
            </p>
          ) : null}
          {snapshot.failure === undefined ? null : (
            <p className="product-narration-error" role="alert">
              {t(productNarrationFailureMessage(snapshot))}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
