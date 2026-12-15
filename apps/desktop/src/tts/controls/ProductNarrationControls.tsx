import { useEffect, useId, useState, type ReactElement } from "react";

import { AdaptivePreparationControls } from "./AdaptivePreparationControls";
import { ADAPTIVE_BUFFER_AUTHORITY_V1 } from "../adaptive-buffer-authority";
import { loadedAudioStatusText } from "./adaptive-preparation-presentation";
import { CHATTERBOX_BILINGUAL_PROFILE_ID } from "../hardware-profile-registry";
import type { ProductNarrationCoordinator } from "../product-narration-coordinator";
import {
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
}

export function ProductNarrationControls({
  coordinator,
  settingsPending = false,
}: ProductNarrationControlsProps): ReactElement {
  const [detailOpen, setDetailOpen] = useState(false);
  const detailId = useId();
  const snapshot = useCoordinatorSnapshot(coordinator);

  useEffect(() => {
    void coordinator.checkAvailability();
  }, [coordinator]);
  const startHint = productNarrationAvailabilityMessage(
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
  const showStart = state === undefined && operational;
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
  const showStop =
    (operational || recoveringStartup) &&
    state !== undefined &&
    (state.canStop || state.phase === "complete" || state.phase === "failed");
  const startupCanBeCancelled =
    showStop &&
    snapshot.navigation.resumeRequiresStart !== true &&
    (snapshot.failure === undefined || recoveringStartup) &&
    !snapshot.hasConfirmedRendering &&
    (state.phase === "preparing" ||
      state.phase === "buffering" ||
      state.phase === "playing" ||
      state.phase === "paused");
  const stopLabel = startupCanBeCancelled ? "Cancel start" : "Stop";
  const startupPolicy =
    snapshot.selection.kind === "quick"
      ? "Quick start"
      : `Prepared: ${snapshot.selection.targetMs / 60_000} minute${snapshot.selection.targetMs === 60_000 ? "" : "s"}`;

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
          <h3 id="product-narration-title">Local narration</h3>
          <p aria-live="polite" aria-atomic="true">
            {canRestart && restartDisabled
              ? !profileReady
                ? startHint
                : snapshot.navigation.settling
                  ? "Wait for the reading passage to settle before restarting narration."
                  : "Choose an available reading passage before restarting narration."
              : productNarrationPhaseMessage(snapshot)}
            {showResume && operational && resumeBlockedByProfile && startHint
              ? ` ${startHint}`
              : null}
          </p>
          {state === undefined ? null : (
            <p className="product-narration-loaded">
              {loadedAudioStatusText(state)}
            </p>
          )}
          <p className="product-narration-policy">{startupPolicy}</p>
          {snapshot.profileCleanupPending ? (
            <p role="status">
              The previous narration check did not confirm cleanup in time. You
              can try again.
            </p>
          ) : null}
          {snapshot.playbackRateFallback ? (
            <p role="status">
              The next playback speed could not be prepared. Playback will
              continue at 100%.
            </p>
          ) : null}
          {snapshot.playbackPreferenceStatus === "unavailable" ||
          (snapshot.playbackRateFallback &&
            snapshot.playbackPreferenceStatus === "malformed") ? (
            <p role="status">
              Playback speed could not be saved. The current speed still
              applies. Select a speed again to retry.
            </p>
          ) : snapshot.playbackPreferenceStatus === "over-limit" ? (
            <p role="status">
              The saved playback speed preference is too large to change.
            </p>
          ) : snapshot.playbackPreferenceStatus === "unsupported-version" ? (
            <p role="status">
              Playback speed preferences use a newer version. Use a compatible
              VoxLeaf version to change them.
            </p>
          ) : null}
          {snapshot.profileId === CHATTERBOX_BILINGUAL_PROFILE_ID &&
          !snapshot.hasConfirmedRendering &&
          (showStart || startupCanBeCancelled) ? (
            <p className="product-narration-policy">
              Chatterbox may take more than one minute to load. Narration and
              model controls can be temporarily unavailable and the computer may
              be less responsive, while visual reading remains available. Cancel
              start stops this work without keeping stale audio.
            </p>
          ) : null}
          {state?.hasUnfinishedAudioSection === true &&
          state.pendingPlaybackRatePercent !== null &&
          state.activePlaybackRatePercent !== null ? (
            <p className="product-narration-rate-pending" role="status">
              {(state.selectedPlaybackRatePercent / 100).toFixed(2)}× will apply
              after the current audio section.
            </p>
          ) : null}
          {state?.lowBuffer === true ? (
            <p className="product-narration-warning">
              Audio is running low and may briefly buffer.
            </p>
          ) : null}
          {snapshot.failure === undefined ? null : (
            <p className="product-narration-error">
              {productNarrationFailureMessage(snapshot)}
            </p>
          )}
        </div>
        <div
          className="product-narration-compact-actions"
          role="group"
          aria-label="Narration playback controls"
        >
          {state === undefined ? null : (
            <label className="product-narration-volume">
              <span className="visually-hidden">Narration volume</span>
              <span aria-hidden="true">Volume</span>
              <input
                type="range"
                min={ADAPTIVE_BUFFER_AUTHORITY_V1.playback.minimumVolumePercent}
                max={ADAPTIVE_BUFFER_AUTHORITY_V1.playback.maximumVolumePercent}
                step={ADAPTIVE_BUFFER_AUTHORITY_V1.playback.volumeStepPercent}
                value={state.volumePercent}
                aria-valuetext={`${state.volumePercent}%`}
                onChange={(event) =>
                  coordinator.setVolumePercent(
                    Number(event.currentTarget.value),
                  )
                }
              />
            </label>
          )}
          <label className="product-narration-speed">
            <span className="visually-hidden">Playback speed</span>
            <select
              value={snapshot.playbackRatePercent}
              disabled={
                settingsPending ||
                snapshot.playbackPreferenceStatus === "loading" ||
                !snapshot.canPersistPlaybackPreference
              }
              aria-label="Playback speed"
              onChange={(event) => {
                const playbackRatePercent = Number(event.currentTarget.value);
                if (isNarrationPlaybackRatePercentV3(playbackRatePercent)) {
                  void coordinator.setPlaybackRatePercent(playbackRatePercent);
                }
              }}
            >
              {NARRATION_PLAYBACK_RATES_V3.map((rate) => (
                <option key={rate.percent} value={rate.percent}>
                  {(rate.percent / 100).toFixed(2)}×
                </option>
              ))}
            </select>
          </label>
          {showStart ? (
            <button
              type="button"
              data-narration-action="play"
              disabled={!profileReady || snapshot.navigation.canStart === false}
              onClick={() => coordinator.startAtVisibleLocator()}
            >
              Play
            </button>
          ) : null}
          {showPause ? (
            <button
              type="button"
              data-narration-action="pause"
              onClick={() => coordinator.pause()}
            >
              Pause
            </button>
          ) : null}
          {showResume ? (
            <button
              type="button"
              data-narration-action="resume"
              disabled={
                resumeBlockedByProfile ||
                snapshot.navigation.canStart === false ||
                snapshot.navigation.settling ||
                !operational
              }
              onClick={() => coordinator.resume()}
            >
              Resume
            </button>
          ) : null}
          {operational && state?.canPlayAvailableAudio ? (
            <button
              type="button"
              data-narration-action="play-available"
              onClick={() => coordinator.playAvailableAudio()}
            >
              Play available audio
            </button>
          ) : null}
          {showStop ? (
            <button
              type="button"
              data-narration-action="stop"
              onClick={() => void coordinator.stop()}
            >
              {stopLabel}
            </button>
          ) : null}
          {canRestart ? (
            <button
              type="button"
              data-narration-action="recover"
              disabled={restartDisabled}
              onClick={() => coordinator.recover()}
            >
              Restart local narration
            </button>
          ) : null}
          <button
            type="button"
            data-narration-action="details-toggle"
            aria-expanded={detailOpen}
            aria-controls={detailId}
            onClick={() => setDetailOpen((open) => !open)}
          >
            {detailOpen ? "Hide narration details" : "Show narration details"}
          </button>
        </div>
      </div>
      {detailOpen ? (
        <div id={detailId} className="product-narration-detail">
          <AdaptivePreparationControls
            {...(state === undefined ? {} : { state })}
            {...(startHint === undefined ? {} : { startHint })}
          />
          <div
            className="product-narration-navigation"
            role="group"
            aria-label="Narration passage navigation"
          >
            <button
              type="button"
              data-narration-action="previous-passage"
              title={
                !snapshot.navigation.canGoPrevious
                  ? (passageCheckHint ??
                    "The preceding passage is not available in the prepared sequence.")
                  : undefined
              }
              disabled={
                !snapshot.navigation.canGoPrevious ||
                snapshot.navigation.settling
              }
              onClick={() => coordinator.goToPreviousBoundary()}
            >
              Previous narration passage
            </button>
            <button
              type="button"
              data-narration-action="next-passage"
              title={
                !snapshot.navigation.canGoNext
                  ? (passageCheckHint ??
                    "The following passage is not available in the prepared sequence.")
                  : undefined
              }
              disabled={
                !snapshot.navigation.canGoNext || snapshot.navigation.settling
              }
              onClick={() => coordinator.goToNextBoundary()}
            >
              Next narration passage
            </button>
            <button
              type="button"
              data-narration-action="visible-passage"
              title={!profileReady ? startHint : undefined}
              disabled={
                !profileReady ||
                snapshot.navigation.canStart === false ||
                !operational ||
                snapshot.navigation.settling
              }
              onClick={() => coordinator.startAtVisibleLocator()}
            >
              Start narration at visible passage
            </button>
          </div>
          {snapshot.navigation.feedback === undefined ? null : (
            <p role="status">{snapshot.navigation.feedback}</p>
          )}
        </div>
      ) : null}
    </section>
  );
}
