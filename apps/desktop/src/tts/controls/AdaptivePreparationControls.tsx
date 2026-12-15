import type { ReactElement } from "react";

import type { AdaptivePreparationUiState } from "../adaptive-preparation";
import {
  formatLoadedDuration,
  formatPreparationDuration,
  loadedAudioStatusText,
} from "./adaptive-preparation-presentation";

interface AdaptivePreparationControlsProps {
  readonly state?: AdaptivePreparationUiState;
  readonly startHint?: string;
}

function estimateText(estimatedWaitMs: number | undefined): string {
  return estimatedWaitMs === undefined
    ? "Calculating preparation time…"
    : `Estimated wait: about ${formatPreparationDuration(estimatedWaitMs)}.`;
}

function primaryStatus(state: AdaptivePreparationUiState): string {
  const ready = formatLoadedDuration(state.readyMs);
  const target = formatPreparationDuration(state.targetMs);
  if (state.canPlayAvailableAudio) {
    return `Preparation reached its memory capacity — ${ready} of ${target} ready. Play the available audio to continue.`;
  }
  switch (state.phase) {
    case "buffering":
      return `Playback paused while VoxLeaf generates more audio — ${ready} of 1 minute ready. ${estimateText(state.estimatedWaitMs)}`;
    case "complete":
      return "Playback is complete.";
    case "failed":
      return "Local audio preparation stopped because of a processing failure.";
    case "intentional-wait":
      return "Brief pause between narration passages.";
    case "paused":
      return state.pauseContinuesPreparation
        ? `Playback paused. Preparing up to ${target} of audio.`
        : `Playback paused. ${ready} of audio is ready.`;
    case "playing":
      return `Playing local audio. ${ready} is ready ahead.`;
    case "preparing":
      return `Preparing audio — ${ready} of ${target} ready. ${estimateText(state.estimatedWaitMs)}`;
    case "stopped":
      return "Local audio preparation is stopped.";
  }
}

export function AdaptivePreparationControls({
  state,
  startHint,
}: AdaptivePreparationControlsProps): ReactElement {
  return (
    <section
      className="adaptive-preparation"
      aria-labelledby="adaptive-preparation-title"
      aria-busy={state?.phase === "preparing" || state?.phase === "buffering"}
    >
      <h3 id="adaptive-preparation-title">Narration details</h3>
      <p>Audio is generated only on this device and kept in bounded memory.</p>

      {state === undefined ? (
        startHint === undefined ? null : (
          <p className="adaptive-preparation-availability" aria-live="polite">
            {startHint}
          </p>
        )
      ) : (
        <>
          <div
            className="adaptive-preparation-status"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            <p>{primaryStatus(state)}</p>
            {state.lowBuffer ? (
              <p>
                Audio is running low. Playback may pause while local speech
                catches up.
              </p>
            ) : null}
            {state.resourceCeilingReached ? (
              <p>Preparation paused at the in-memory limit.</p>
            ) : null}
            {state.allRemainingAudioReady ? (
              <p>All remaining audio is ready.</p>
            ) : null}
          </div>

          <p className="adaptive-preparation-loaded">
            {loadedAudioStatusText(state)}
          </p>
        </>
      )}
    </section>
  );
}
