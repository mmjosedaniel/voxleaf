import { useUi, type UiLanguage } from "../../ui-language";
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

function estimateText(
  estimatedWaitMs: number | undefined,
  language: UiLanguage,
): string {
  if (estimatedWaitMs === undefined)
    return language === "es"
      ? "Calculando el tiempo de preparación…"
      : "Calculating preparation time…";
  const wait = formatPreparationDuration(estimatedWaitMs, language);
  return language === "es"
    ? `Espera estimada de unos ${wait}.`
    : `Estimated wait: about ${wait}.`;
}

function primaryStatus(
  state: AdaptivePreparationUiState,
  language: UiLanguage,
): string {
  const ready = formatLoadedDuration(state.readyMs, language);
  const target = formatPreparationDuration(state.targetMs, language);
  const es = language === "es";
  if (state.canPlayAvailableAudio) {
    return es
      ? `Límite de memoria alcanzado. Se prepararon ${ready} de ${target}. Reproduce el audio disponible para continuar.`
      : `Preparation reached its memory capacity — ${ready} of ${target} ready. Play the available audio to continue.`;
  }
  switch (state.phase) {
    case "buffering":
      return es
        ? `Preparando más audio. Se prepararon ${ready} de ${target}. ${estimateText(state.estimatedWaitMs, language)}`
        : `Playback paused while VoxLeaf generates more audio — ${ready} of ${target} ready. ${estimateText(state.estimatedWaitMs, language)}`;
    case "complete":
      return es ? "Reproducción completada." : "Playback is complete.";
    case "failed":
      return es
        ? "Se detuvo la preparación por un error de procesamiento."
        : "Local audio preparation stopped because of a processing failure.";
    case "intentional-wait":
      return es
        ? "Pausa breve entre pasajes."
        : "Brief pause between narration passages.";
    case "paused":
      if (state.pauseContinuesPreparation)
        return es
          ? `En pausa. Se sigue preparando audio con una meta de ${target}.`
          : `Playback paused. Preparing audio with a goal of ${target}.`;
      return es
        ? `En pausa. Audio preparado para ${ready}.`
        : `Playback paused. ${ready} of audio is ready.`;
    case "playing":
      return es
        ? `La meta es mantener ${target} de audio en reserva para evitar pausas.`
        : `The goal is to keep ${target} of audio ready ahead of the voice.`;
    case "preparing":
      return es
        ? `Preparando audio. Se prepararon ${ready} de ${target}. ${estimateText(state.estimatedWaitMs, language)}`
        : `Preparing audio — ${ready} of ${target} ready. ${estimateText(state.estimatedWaitMs, language)}`;
    case "stopped":
      return es
        ? "Preparación de audio detenida."
        : "Local audio preparation is stopped.";
  }
}

export function AdaptivePreparationControls({
  state,
  startHint,
}: AdaptivePreparationControlsProps): ReactElement {
  const { language, t } = useUi();
  const completeTail =
    state?.allRemainingAudioReady &&
    state.canStop &&
    !state.canPlayAvailableAudio &&
    state.phase !== "intentional-wait";
  return (
    <section
      className="adaptive-preparation"
      aria-labelledby="adaptive-preparation-title"
      aria-busy={state?.phase === "preparing" || state?.phase === "buffering"}
    >
      <h3 id="adaptive-preparation-title">{t("Narration details")}</h3>
      {state === undefined ? (
        <>
          {startHint !== undefined && (
            <p className="adaptive-preparation-availability" aria-live="polite">
              {t(startHint)}
            </p>
          )}
          <p>
            {t(
              "Audio is generated only on this device and kept in bounded memory.",
            )}
          </p>
        </>
      ) : (
        <>
          <div
            className="adaptive-preparation-status"
            role="status"
            aria-live="off"
            aria-atomic="true"
          >
            <p>
              {completeTail
                ? t("All remaining audio is ready.")
                : primaryStatus(state, language)}
            </p>
            {state.lowBuffer ? (
              <p>
                {t(
                  "Audio is running low. Playback may pause while local speech catches up.",
                )}
              </p>
            ) : null}
            {state.resourceCeilingReached ? (
              <p>{t("Preparation paused at the in-memory limit.")}</p>
            ) : null}
          </div>

          <p className="adaptive-preparation-loaded">
            {loadedAudioStatusText(state, language)}
          </p>
        </>
      )}
    </section>
  );
}
