import { useState, type ReactElement, type ReactNode } from "react";

import {
  PublicationHeading,
  RestorationNotice,
  type RestorationPresentation,
} from "./AppPresentation";
import type { ReaderPublicationSummary } from "./publication/reader-lifecycle";

interface ReadyPublicationSectionProps {
  readonly summary: ReaderPublicationSummary;
  readonly restoration: RestorationPresentation | undefined;
  readonly reader: ReactElement | null;
  readonly narrationControls: ReactNode;
}

export function ReadyPublicationSection({
  summary,
  restoration,
  reader,
  narrationControls,
}: ReadyPublicationSectionProps) {
  const [dismissed, setDismissed] = useState(false);

  return (
    <section
      className="publication-summary"
      aria-labelledby="publication-title"
    >
      <PublicationHeading summary={summary} />
      {reader === null ? (
        <p className="reader-restoring-state">
          Preparing the saved reader state.
        </p>
      ) : (
        <>
          <RestorationNotice
            restoration={restoration}
            dismissed={dismissed}
            onDismiss={() => setDismissed(true)}
          />
          {narrationControls}
          {reader}
        </>
      )}
    </section>
  );
}
