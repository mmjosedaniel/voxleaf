import { useUi } from "./ui-language";
import { useState, type ReactElement, type ReactNode } from "react";

import {
  RestorationNotice,
  type RestorationPresentation,
} from "./AppPresentation";

interface ReadyPublicationSectionProps {
  readonly restoration: RestorationPresentation | undefined;
  readonly positionSaveFailed: boolean;
  readonly reader: ReactElement | null;
  readonly narrationControls: ReactNode;
}

export function ReadyPublicationSection({
  restoration,
  positionSaveFailed,
  reader,
  narrationControls,
}: ReadyPublicationSectionProps) {
  const { t } = useUi();
  const [dismissed, setDismissed] = useState(false);

  return (
    <section
      className="publication-summary"
      aria-labelledby="publication-title"
    >
      {reader === null ? (
        <p className="reader-restoring-state">
          {t("Preparing the saved reader state.")}
        </p>
      ) : (
        <>
          <RestorationNotice
            restoration={restoration}
            dismissed={dismissed}
            onDismiss={() => setDismissed(true)}
          />
          {positionSaveFailed ? (
            <p role="status" className="reader-restoration-notice">
              {t(
                "Your reading position could not be saved. You can keep reading.",
              )}
            </p>
          ) : null}
          {reader}
          {narrationControls}
        </>
      )}
    </section>
  );
}
