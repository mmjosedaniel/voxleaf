import { useLayoutEffect, useMemo, useState } from "react";

import type { ActiveVisualLocatorTracker } from "./active-visual-locator";
import {
  READER_FONT_LABELS,
  type ReaderFontFamily,
} from "./reader-preferences";

const FONT_LOAD_TIMEOUT_MS = 3000;
const MAX_MANUAL_SETTLE_FRAMES = 30;

// Keep the current metrics until both variable faces are usable. CSS never
// references a pending face, so even a load that outlives the timeout cannot
// replace text behind the restorer's back.
export function useReaderFont(
  requested: ReaderFontFamily,
  tracker: ActiveVisualLocatorTracker,
): ReaderFontFamily | undefined {
  const system =
    requested === "georgia" ||
    typeof document === "undefined" ||
    !document.fonts;
  // Returning to a previously failed family starts a fresh attempt.
  const attempt = useMemo(() => ({ requested }), [requested]);
  const [loaded, setLoaded] = useState<{
    attempt: typeof attempt;
    family: ReaderFontFamily;
  }>();
  useLayoutEffect(() => {
    if (system) return;
    let active = true;
    let frame: number | undefined;
    const apply = (next: ReaderFontFamily, attempts = 0): void => {
      if (!active) return;
      // Allow a pending wheel, key or scrollbar movement to update the
      // semantic locator before the preference transaction captures it.
      if (attempts < MAX_MANUAL_SETTLE_FRAMES && tracker.manualScrollPending) {
        frame = requestAnimationFrame(() => apply(next, attempts + 1));
        return;
      }
      setLoaded({ attempt, family: next });
    };
    let expired = false;
    const timeout = window.setTimeout(() => {
      expired = true;
      apply("georgia");
    }, FONT_LOAD_TIMEOUT_MS);
    const load = async (): Promise<void> => {
      const name = READER_FONT_LABELS[requested];
      try {
        const faces = await Promise.all([
          document.fonts.load(`16px "${name}"`),
          document.fonts.load(`italic 16px "${name}"`),
        ]);
        if (!expired)
          apply(
            faces.every((matches) => matches.length > 0)
              ? requested
              : "georgia",
          );
      } catch {
        if (!expired) apply("georgia");
      } finally {
        window.clearTimeout(timeout);
      }
    };
    void load();
    return () => {
      active = false;
      window.clearTimeout(timeout);
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [attempt, requested, system, tracker]);
  if (system) return "georgia";
  return loaded?.attempt === attempt ? loaded.family : undefined;
}
