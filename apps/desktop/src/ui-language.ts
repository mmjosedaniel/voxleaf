import { createContext, useContext } from "react";
export type UiLanguage = "en" | "es";
export type Ui = {
  language: UiLanguage;
  selectLanguage: (language: UiLanguage) => void;
  saveFailed: boolean;
  t: (message: string) => string;
};

export const english = (message: string) => message;
export const UiContext = createContext<Ui>({
  language: "en",
  selectLanguage: () => undefined,
  saveFailed: false,
  t: english,
});

export function useUi(): Ui {
  return useContext(UiContext);
}
