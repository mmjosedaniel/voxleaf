export const EXACT_QWEN_SERENA_PROFILE_ID =
  "qwen3-tts-1-7b-customvoice-cuda-bf16-serena-es-v8";
export const EXACT_QWEN_AIDEN_PROFILE_ID =
  "qwen3-tts-1-7b-customvoice-cuda-bf16-aiden-en-v8";
export const PIPER_CPU_FALLBACK_PROFILE_ID =
  "piper-1-4-2-onnx-cpu-es-es-davefx-medium-v1";
export const PIPER_ENGLISH_CPU_PROFILE_ID =
  "piper-1-4-2-onnx-cpu-en-us-joe-medium-v1";
export const CHATTERBOX_BILINGUAL_PROFILE_ID =
  "chatterbox-multilingual-v3-cuda-bf16-default-v4";

export const QWEN_ENVIRONMENT = Object.freeze([
  "VOXLEAF_TTS_DEV_ENABLED",
  "VOXLEAF_TTS_DEV_PYTHON",
  "VOXLEAF_TTS_DEV_MODEL_ROOT",
]);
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
const CHATTERBOX_ENVIRONMENT = Object.freeze([
  "VOXLEAF_TTS_CHATTERBOX_ENABLED",
  "VOXLEAF_TTS_CHATTERBOX_PYTHON",
  "VOXLEAF_TTS_CHATTERBOX_MODEL_ROOT",
]);

function pair(profileId, language, requiredEnvironment) {
  return Object.freeze({ profileId, language, requiredEnvironment });
}

export const PIPER_PAIRS = Object.freeze([
  pair(PIPER_CPU_FALLBACK_PROFILE_ID, "es", PIPER_ENVIRONMENT),
  pair(PIPER_ENGLISH_CPU_PROFILE_ID, "en", PIPER_ENGLISH_ENVIRONMENT),
]);
export const CHATTERBOX_PAIRS = Object.freeze([
  pair(CHATTERBOX_BILINGUAL_PROFILE_ID, "es", CHATTERBOX_ENVIRONMENT),
  pair(CHATTERBOX_BILINGUAL_PROFILE_ID, "en", CHATTERBOX_ENVIRONMENT),
]);
export const QWEN_PAIRS = Object.freeze([
  pair(EXACT_QWEN_SERENA_PROFILE_ID, "es", QWEN_ENVIRONMENT),
  pair(EXACT_QWEN_AIDEN_PROFILE_ID, "en", QWEN_ENVIRONMENT),
]);
export const BILINGUAL_PAIRS = Object.freeze([
  ...PIPER_PAIRS,
  ...CHATTERBOX_PAIRS,
  ...QWEN_PAIRS,
]);

export const PORTFOLIO_PLAYBACK_RATE_PERCENTS = Object.freeze([
  100, 95, 90, 85, 80, 75,
]);
