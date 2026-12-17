import type { AdaptivePreparationUiState } from "../adaptive-preparation";
import { ADAPTIVE_BUFFER_AUTHORITY_V1 } from "../adaptive-buffer-authority";
import type { UiLanguage } from "../../ui-language";

function quantity(n: number, unit: "minute" | "second", language: UiLanguage) {
  const label =
    language === "en" ? unit : unit === "minute" ? "minuto" : "segundo";
  return `${n} ${label}${n === 1 ? "" : "s"}`;
}

export function formatPreparationDuration(
  durationMs: number,
  language: UiLanguage = "en",
): string {
  return durationMs < 60_000
    ? quantity(Math.max(0, Math.ceil(durationMs / 1000)), "second", language)
    : quantity(Math.ceil(durationMs / 60_000), "minute", language);
}

export function formatLoadedDuration(
  durationMs: number,
  language: UiLanguage = "en",
): string {
  const seconds = Math.max(0, Math.floor(durationMs / 1_000));
  const minutes = Math.floor(seconds / 60);
  const tail = quantity(seconds % 60, "second", language);
  if (!minutes) return tail;
  const head = quantity(minutes, "minute", language);
  return seconds % 60 === 0 ? head : `${head} ${tail}`;
}

export function rateText(percent: number, language: UiLanguage): string {
  const decimal = (percent / 100).toFixed(2);
  return (language === "es" ? decimal.replace(".", ",") : decimal) + "×";
}

function shortDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const minutes = `${Math.floor(seconds / 60)} min`;
  return seconds % 60 ? `${minutes} ${seconds % 60} s` : minutes;
}

// Terse labels stay separate from progress through the book. The buffer
// may contain segments at different speeds, so no single rate labels it.
export function compactAudioTime(
  state: AdaptivePreparationUiState,
  language: UiLanguage,
): string {
  const es = language === "es";
  const time = shortDuration(Math.max(0, Math.floor(state.readyMs / 1000)));
  const ready = es ? `Audio listo ${time}` : `${time} ready`;
  if (!state.canStop || state.canPlayAvailableAudio) return ready;
  if (state.allRemainingAudioReady)
    return es ? `Quedan ${time} · todo listo` : `${time} left · all ready`;
  if (state.phase === "buffering") {
    const resume = shortDuration(
      Math.ceil(ADAPTIVE_BUFFER_AUTHORITY_V1.thresholds.refillResumeMs / 1000),
    );
    return es
      ? `${ready} · reanuda con ${resume}`
      : `${ready} · resumes at ${resume}`;
  }
  const target = shortDuration(Math.ceil(state.targetMs / 1000));
  if (state.phase === "preparing")
    return es
      ? `${ready} · inicio con ${target}`
      : `${ready} · starts at ${target}`;
  return es ? `${ready} · meta ${target}` : `${ready} · goal ${target} ahead`;
}

export function loadedAudioStatusText(
  state: AdaptivePreparationUiState,
  language: UiLanguage = "en",
): string {
  const loaded = formatLoadedDuration(state.readyMs, language);
  const target = formatPreparationDuration(state.targetMs, language);
  const rate = rateText(state.selectedPlaybackRatePercent, language);
  const mixed =
    state.activePlaybackRatePercent !== null &&
    state.activePlaybackRatePercent !== state.selectedPlaybackRatePercent;
  const resume = formatPreparationDuration(
    ADAPTIVE_BUFFER_AUTHORITY_V1.thresholds.refillResumeMs,
    language,
  );
  // During playback the status already explains the reserve goal.
  const durationOnly =
    state.phase === "playing" ||
    state.allRemainingAudioReady ||
    state.canPlayAvailableAudio;
  if (language === "es") {
    const time = mixed
      ? `${loaded} de escucha disponible`
      : `${loaded} a ${rate}`;
    if (durationOnly) return `Audio disponible: ${time}.`;
    if (state.phase === "buffering")
      return `Audio disponible: ${time}. Se reanuda con ${resume}. Objetivo: ${target}.`;
    return state.phase === "preparing"
      ? `Audio disponible: ${time}. Empieza con ${target}.`
      : `Audio disponible: ${time}. Objetivo: ${target}.`;
  }
  const loadedAtRate = mixed
    ? `${loaded} of available listening time`
    : `${loaded} ready at ${rate}`;
  if (durationOnly) return `Playable audio loaded: ${loadedAtRate}.`;
  if (state.phase === "buffering")
    return `Playable audio loaded: ${loadedAtRate}. Resumes at ${resume}. Production target: ${target}.`;
  return state.phase === "preparing"
    ? `Playable audio loaded: ${loadedAtRate}. Starts at ${target}.`
    : `Playable audio loaded: ${loadedAtRate}. Active target: ${target}.`;
}
