import { useUi } from "../../ui-language";
import type { ChangeEvent, ReactElement } from "react";

import { ADAPTIVE_BUFFER_AUTHORITY_V1 } from "../adaptive-buffer-authority";
import type { AdaptiveBufferStartMode } from "../adaptive-buffer-scheduler";
import { formatPreparationDuration } from "./adaptive-preparation-presentation";

const PREPARED_TARGETS =
  ADAPTIVE_BUFFER_AUTHORITY_V1.thresholds.preparedTargetMs;

export interface NarrationStartPreferenceControlsProps {
  readonly selection: AdaptiveBufferStartMode;
  readonly disabled?: boolean;
  readonly active?: boolean;
  readonly onSelectionChange: (selection: AdaptiveBufferStartMode) => void;
}

export function NarrationStartPreferenceControls({
  selection,
  disabled = false,
  active = false,
  onSelectionChange,
}: NarrationStartPreferenceControlsProps): ReactElement {
  const { language, t } = useUi();
  const targetMs =
    selection.kind === "prepared" ? selection.targetMs : PREPARED_TARGETS[0];
  const handleModeChange = (event: ChangeEvent<HTMLInputElement>): void => {
    onSelectionChange(
      event.currentTarget.value === "quick"
        ? Object.freeze({ kind: "quick" })
        : Object.freeze({ kind: "prepared", targetMs }),
    );
  };
  const handleTargetChange = (event: ChangeEvent<HTMLSelectElement>): void => {
    const nextTarget = Number(event.currentTarget.value);
    const selected = PREPARED_TARGETS.find((target) => target === nextTarget);
    if (selected !== undefined) {
      onSelectionChange(
        Object.freeze({ kind: "prepared", targetMs: selected }),
      );
    }
  };

  return (
    <fieldset
      className="adaptive-preparation-mode"
      disabled={active || disabled}
    >
      <legend>{t("How should playback start?")}</legend>
      <label>
        <input
          type="radio"
          name="adaptive-preparation-mode"
          value="quick"
          checked={selection.kind === "quick"}
          onChange={handleModeChange}
        />
        <span>
          <strong>{t("Quick start")}</strong>
          <small>{t("Begin after about 15 seconds of audio is ready.")}</small>
        </span>
      </label>
      <label>
        <input
          type="radio"
          name="adaptive-preparation-mode"
          value="prepared"
          checked={selection.kind === "prepared"}
          onChange={handleModeChange}
        />
        <span>
          <strong>{t("Prepared playback")}</strong>
          <small>
            {t("Choose how much audio to prepare before playback.")}
          </small>
        </span>
      </label>
      {selection.kind === "prepared" && (
        <label className="adaptive-preparation-target">
          <span>{t("Prepared audio target")}</span>
          <select value={targetMs} onChange={handleTargetChange}>
            {PREPARED_TARGETS.map((target) => (
              <option key={target} value={target}>
                {formatPreparationDuration(target, language)}
              </option>
            ))}
          </select>
        </label>
      )}
    </fieldset>
  );
}
