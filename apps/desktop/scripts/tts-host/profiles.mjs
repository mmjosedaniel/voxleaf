export const PIPER_SPANISH_CPU_PROFILE_ID =
  "piper-1-4-2-onnx-cpu-es-es-davefx-medium-v1";
export const PIPER_ENGLISH_CPU_PROFILE_ID =
  "piper-1-4-2-onnx-cpu-en-us-joe-medium-v1";
export const PIPER_ENVIRONMENT = Object.freeze([
  "VOXLEAF_TTS_PIPER_ENABLED",
  "VOXLEAF_TTS_PIPER_PYTHON",
  "VOXLEAF_TTS_PIPER_MODEL_ROOT",
]);
const PIPER_ENGLISH_ENVIRONMENT = Object.freeze([
  "VOXLEAF_TTS_PIPER_EN_ENABLED",
  "VOXLEAF_TTS_PIPER_EN_PYTHON",
  "VOXLEAF_TTS_PIPER_EN_MODEL_ROOT",
]);

function pair(profileId, language, requiredEnvironment) {
  return Object.freeze({ profileId, language, requiredEnvironment });
}

export const PIPER_PAIRS = Object.freeze([
  pair(PIPER_SPANISH_CPU_PROFILE_ID, "es", PIPER_ENVIRONMENT),
  pair(PIPER_ENGLISH_CPU_PROFILE_ID, "en", PIPER_ENGLISH_ENVIRONMENT),
]);

export const PORTFOLIO_PLAYBACK_RATE_PERCENTS = Object.freeze([
  100, 95, 90, 85, 80, 75,
]);
