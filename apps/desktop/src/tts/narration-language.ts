export type NarrationLanguageV1 = "es" | "en";

// V2 defaults to English and preserves valid V1 Spanish and English choices.
export const DEFAULT_NARRATION_LANGUAGE_V2: NarrationLanguageV1 = "en";

export const NARRATION_LANGUAGES_V2 = Object.freeze([
  Object.freeze({ value: "en" as const, label: "English" }),
  Object.freeze({ value: "es" as const, label: "Spanish" }),
]);

export function isNarrationLanguageV1(
  value: unknown,
): value is NarrationLanguageV1 {
  return value === "es" || value === "en";
}
