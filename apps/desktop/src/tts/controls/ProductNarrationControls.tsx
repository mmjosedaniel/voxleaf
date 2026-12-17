import { isTauri } from "@tauri-apps/api/core";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
} from "react";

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
import { AdaptivePreparationControls } from "./AdaptivePreparationControls";
import { ADAPTIVE_BUFFER_AUTHORITY_V1 } from "../adaptive-buffer-authority";
import {
  compactAudioTime,
  rateText,
  loadedAudioStatusText,
} from "./adaptive-preparation-presentation";
import { useUi } from "../../ui-language";
import type { ProductNarrationCoordinator } from "../product-narration-coordinator";
import {
  playerAvailabilityMessage,
  productNarrationAvailabilityMessage,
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
  const [detailOpen, setDetailOpen] = useState(false);
  const { language, t } = useUi();
  const hardware = useCoordinatorSnapshot<
    HardwareCompatibilitySnapshotV1 | undefined
  >(
    typeof hardwareCompatibility?.subscribe === "function" &&
      typeof hardwareCompatibility.observe === "function"
      ? hardwareCompatibility
      : noHardware,
  );
  const detailId = useId();
  const detailToggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!detailOpen) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.key !== "Escape") return;
      event.preventDefault();
      setDetailOpen(false);
      detailToggle.current?.focus();
    };
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [detailOpen]);
  const snapshot = useCoordinatorSnapshot(coordinator);

  useEffect(() => {
    void coordinator.checkAvailability();
  }, [coordinator]);
  const desktop = !hardware || isTauri();
  const availability = playerAvailabilityMessage(snapshot, hardware, desktop);
  const startHint =
    snapshot.availability !== "available"
      ? availability
      : productNarrationAvailabilityMessage(
          snapshot.availability,
          snapshot.profileId,
        );
  const state = snapshot.state;
  const operational = snapshot.recovery.phase === "operational";
  const profileReady = snapshot.availability === "available";
  const passageCheckHint =
    snapshot.navigation.playIntent === "playing" &&
    !profileReady &&
    snapshot.availability !== "unavailable"
      ? startHint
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
  const showStart = state === undefined && operational && !canCancelRestart;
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
  const startupPolicy =
    snapshot.selection.kind === "quick"
      ? t("Quick start")
      : language === "es"
        ? `Preparado: ${snapshot.selection.targetMs / 60_000} min`
        : `Prepared: ${snapshot.selection.targetMs / 60_000} minute${snapshot.selection.targetMs === 60_000 ? "" : "s"}`;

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
    else if (showStart) status = availability;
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
  const actions = useRef<HTMLDivElement>(null);
  const activated = useRef<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    // A transport action can replace its own button. Keep keyboard focus
    // in the player unless the reader has already moved somewhere else.
    const previous = activated.current;
    if (!previous || previous.isConnected) return;
    if (document.activeElement === document.body) {
      const next = actions.current?.querySelector<HTMLButtonElement>(
        ".player-primary:enabled, [data-narration-action=stop]:enabled, [data-narration-action=recover]:enabled",
      );
      // Cleanup may temporarily remove all transport buttons.
      if (!next && !showStart && operational) return;
      (next ?? detailToggle.current)?.focus({ preventScroll: true });
    }
    activated.current = null;
  }, [
    showStart,
    showPause,
    showResume,
    canStopPlayer,
    canRestart,
    canCancelRestart,
    operational,
    profileReady,
    blocked,
  ]);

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
  const detailLabel = t(
    detailOpen ? "Hide narration details" : "Show narration details",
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
      <div className="product-narration-compact">
        <div className="product-narration-summary">
          <h3 className="visually-hidden" id="product-narration-title">
            {t("Local narration")}
          </h3>
          <ReaderIcon name="wave" />
          <div className="product-narration-info">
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
            <div className="product-narration-timing">
              {state === undefined ? (
                <p className="product-narration-policy">{startupPolicy}</p>
              ) : (
                <p
                  className="product-narration-loaded"
                  title={loadedAudioStatusText(state, language)}
                >
                  {compactAudioTime(state, language)}
                </p>
              )}
            </div>
          </div>
        </div>
        <div
          className="product-narration-compact-actions"
          ref={actions}
          onClickCapture={(event) => {
            const target = (event.target as Element).closest("button");
            activated.current =
              target === document.activeElement ? target : null;
          }}
          role="group"
          aria-label={t("Narration playback controls")}
        >
          {state !== undefined ? previousPassage : null}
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

          {state !== undefined ? nextPassage : null}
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

          <button
            ref={detailToggle}
            type="button"
            data-narration-action="details-toggle"
            title={detailLabel}
            aria-expanded={detailOpen}
            aria-controls={detailId}
            onClick={() => setDetailOpen((open) => !open)}
          >
            <ReaderIcon name={detailOpen ? "close" : "more"} />
            <span className="visually-hidden">{detailLabel}</span>
          </button>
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
      {detailOpen ? (
        <div
          id={detailId}
          className="product-narration-detail"
          role="group"
          aria-labelledby="adaptive-preparation-title"
          tabIndex={0}
        >
          <AdaptivePreparationControls
            {...(state === undefined ? {} : { state })}
            {...(startHint === undefined ? {} : { startHint })}
          />
          {state !== undefined ? (
            <p className="product-narration-policy">{startupPolicy}</p>
          ) : null}
          <div
            className="product-narration-navigation"
            role="group"
            aria-label={t("Narration passage navigation")}
          >
            {state === undefined ? (
              <>
                {previousPassage}
                {nextPassage}
              </>
            ) : null}
            <button
              type="button"
              data-narration-action="visible-passage"
              title={!profileReady ? t(availability) : undefined}
              disabled={
                !profileReady ||
                snapshot.navigation.canStart === false ||
                !operational ||
                snapshot.navigation.settling
              }
              onClick={() => coordinator.startAtVisibleLocator()}
            >
              {t("Start narration at visible passage")}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
