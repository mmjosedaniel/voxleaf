import {
  PIPER_CPU_FALLBACK_PROFILE_ID,
  PIPER_ENGLISH_CPU_PROFILE_ID,
} from "./hardware-profile-registry";
import type { NarrationLanguageV1 } from "./narration-language";

export const NARRATION_PROFILE_LANGUAGE_BINDINGS_V1 = Object.freeze([
  Object.freeze({
    profileId: PIPER_CPU_FALLBACK_PROFILE_ID,
    languages: Object.freeze(["es"] as const),
  }),
  Object.freeze({
    profileId: PIPER_ENGLISH_CPU_PROFILE_ID,
    languages: Object.freeze(["en"] as const),
  }),
]);

export function profileSupportsNarrationLanguageV1(
  profileId: string,
  language: NarrationLanguageV1,
): boolean {
  return (
    NARRATION_PROFILE_LANGUAGE_BINDINGS_V1.find(
      (binding) => binding.profileId === profileId,
    )?.languages.some((candidate) => candidate === language) === true
  );
}
