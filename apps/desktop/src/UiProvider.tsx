import { useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import {
  UiContext,
  english,
  useUi,
  type Ui,
  type UiLanguage,
} from "./ui-language";
import { spanishMessages } from "./spanish-messages";
const spanish = (message: string) => spanishMessages[message] ?? message;
const LANGUAGE_KEY = "voxleaf.interface-language.v1";

function initialLanguage(): UiLanguage {
  try {
    return window.localStorage.getItem(LANGUAGE_KEY) === "es" ? "es" : "en";
  } catch {
    return "en";
  }
}

// This provider is outside the publication's lifetime. It only translates
// interface strings. The voice selector and EPUB text have their own language.
export function UiProvider({ children }: { readonly children: ReactNode }) {
  const [language, setLanguage] = useState(initialLanguage);
  const [saveFailed, setSaveFailed] = useState(false);
  useLayoutEffect(() => {
    const root = document.documentElement;
    const previous = root.lang;
    root.lang = language;
    return () => {
      root.lang = previous;
    };
  }, [language]);

  const value = useMemo<Ui>(
    () => ({
      language,
      saveFailed,
      t: language === "es" ? spanish : english,
      selectLanguage(next: UiLanguage) {
        setLanguage(next);
        try {
          window.localStorage.setItem(LANGUAGE_KEY, next);
          setSaveFailed(false);
        } catch {
          setSaveFailed(true);
        }
      },
    }),
    [language, saveFailed],
  );

  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}

export function InterfaceLanguageControl() {
  const { language, selectLanguage, saveFailed, t } = useUi();
  return (
    <>
      <label className="reader-preference">
        <span>{t("Interface language")}</span>
        <select
          name="interfaceLanguage"
          value={language}
          onChange={(event) =>
            selectLanguage(event.currentTarget.value === "es" ? "es" : "en")
          }
        >
          <option lang="en" value="en">
            English
          </option>
          <option lang="es" value="es">
            Español
          </option>
        </select>
      </label>
      {saveFailed && (
        <p role="status">
          {t("Interface language changed for this session only.")}
        </p>
      )}
    </>
  );
}
