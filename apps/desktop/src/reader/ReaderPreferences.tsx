import { useUi } from "../ui-language";
import { useId, type ChangeEvent, type ReactElement } from "react";

import {
  READER_FONT_FAMILIES,
  READER_FONT_LABELS,
  type ReaderPreferenceName,
  type ReaderPreferencesV2,
} from "./reader-preferences";

interface ReaderPreferenceOption {
  readonly label: string;
  readonly value: string;
}

const FONT_OPTIONS: readonly ReaderPreferenceOption[] =
  READER_FONT_FAMILIES.map((value) => ({
    value,
    label: READER_FONT_LABELS[value],
  }));
const TEXT_SCALE_OPTIONS: readonly ReaderPreferenceOption[] = Object.freeze([
  Object.freeze({ value: "small", label: "Small" }),
  Object.freeze({ value: "standard", label: "Standard" }),
  Object.freeze({ value: "large", label: "Large" }),
  Object.freeze({ value: "extra-large", label: "Extra large" }),
]);
const LINE_SPACING_OPTIONS: readonly ReaderPreferenceOption[] = Object.freeze([
  Object.freeze({ value: "compact", label: "Compact" }),
  Object.freeze({ value: "comfortable", label: "Comfortable" }),
  Object.freeze({ value: "spacious", label: "Spacious" }),
]);
const CONTENT_WIDTH_OPTIONS: readonly ReaderPreferenceOption[] = Object.freeze([
  Object.freeze({ value: "narrow", label: "Narrow" }),
  Object.freeze({ value: "standard", label: "Standard" }),
  Object.freeze({ value: "wide", label: "Wide" }),
]);
const THEME_OPTIONS: readonly ReaderPreferenceOption[] = Object.freeze([
  Object.freeze({ value: "system", label: "System" }),
  Object.freeze({ value: "light", label: "Light" }),
  Object.freeze({ value: "dark", label: "Dark" }),
]);

interface ReaderSettingsSectionProps {
  readonly disabled?: boolean;
  readonly preferences: ReaderPreferencesV2;
  readonly onChange: (preference: ReaderPreferenceName, value: string) => void;
}

interface PreferenceSelectProps {
  readonly describedBy?: string | undefined;
  readonly label: string;
  readonly name: ReaderPreferenceName;
  readonly options: readonly ReaderPreferenceOption[];
  readonly value: string;
  readonly onChange: (preference: ReaderPreferenceName, value: string) => void;
}

function PreferenceSelect({
  describedBy,
  label,
  name,
  options,
  value,
  onChange,
}: PreferenceSelectProps): ReactElement {
  const { t } = useUi();
  const handleChange = (event: ChangeEvent<HTMLSelectElement>): void => {
    onChange(name, event.currentTarget.value);
  };

  return (
    <label className="reader-preference">
      <span>{t(label)}</span>
      <select
        name={name}
        value={value}
        onChange={handleChange}
        aria-describedby={describedBy}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {t(option.label)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ReaderReadingSettingsControls({
  disabled = false,
  readerFontFallback = false,
  preferences,
  onChange,
}: ReaderSettingsSectionProps & {
  readonly readerFontFallback?: boolean;
}): ReactElement {
  const { t } = useUi();
  const fontStatusId = useId();
  return (
    <fieldset className="reader-preferences" disabled={disabled}>
      <legend>{t("Reading")}</legend>
      <div className="reader-preference-grid">
        <PreferenceSelect
          label="Font"
          name="fontFamily"
          describedBy={readerFontFallback ? fontStatusId : undefined}
          options={FONT_OPTIONS}
          value={preferences.fontFamily}
          onChange={onChange}
        />
        {readerFontFallback && (
          <p id={fontStatusId} role="status" className="reader-font-fallback">
            {t("This font couldn’t load. The book is using the default font.")}
          </p>
        )}
        <PreferenceSelect
          label="Text size"
          name="textScale"
          options={TEXT_SCALE_OPTIONS}
          value={preferences.textScale}
          onChange={onChange}
        />
        <PreferenceSelect
          label="Line spacing"
          name="lineSpacing"
          options={LINE_SPACING_OPTIONS}
          value={preferences.lineSpacing}
          onChange={onChange}
        />
        <PreferenceSelect
          label="Content width"
          name="contentWidth"
          options={CONTENT_WIDTH_OPTIONS}
          value={preferences.contentWidth}
          onChange={onChange}
        />
      </div>
    </fieldset>
  );
}

export function ReaderAppearanceSettingsControls({
  disabled = false,
  preferences,
  onChange,
}: ReaderSettingsSectionProps): ReactElement {
  const { t } = useUi();
  return (
    <fieldset className="settings-theme" disabled={disabled}>
      <legend>{t("Theme")}</legend>
      <div className="settings-choices">
        {THEME_OPTIONS.map(({ label, value }) => (
          <label key={value}>
            <input
              type="radio"
              name="theme"
              value={value}
              checked={preferences.theme === value}
              onChange={() => onChange("theme", value)}
            />
            <span className="theme-swatch" aria-hidden="true" />
            {t(label)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
