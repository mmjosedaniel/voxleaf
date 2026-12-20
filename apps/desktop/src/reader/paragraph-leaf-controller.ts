import type { OpenedPublication, PublicationLocatedBlock } from "@voxleaf/epub";
import type { ReadingLocatorV1 } from "@voxleaf/shared";

import { sameBookIdentity } from "../publication/book-identity";
import type {
  ProductNarrationAudibleProgressObservation,
  ProductNarrationSnapshot,
} from "../tts/product-narration-coordinator";
import type { AdaptivePreparationUiPhase } from "../tts/adaptive-preparation";
import type { ReaderExperienceLeafState } from "./reader-experience-authority";

interface LeafMarkers {
  readonly preparing: PublicationLocatedBlock | undefined;
  readonly audible: PublicationLocatedBlock | undefined;
  readonly checkpoint: PublicationLocatedBlock | undefined;
}

export interface ParagraphLeafSnapshot extends LeafMarkers {
  readonly locatedBlock: PublicationLocatedBlock | undefined;
  readonly disabled: boolean;
}

export function leafStateFor(
  markers: LeafMarkers,
  block: PublicationLocatedBlock,
): ReaderExperienceLeafState {
  if (block === markers.preparing) return "preparing";
  if (block === markers.audible) return "audible";
  if (block === markers.checkpoint) return "checkpoint";
  return "preview";
}

const EMPTY_SNAPSHOT: ParagraphLeafSnapshot = Object.freeze({
  locatedBlock: undefined,
  disabled: false,
  preparing: undefined,
  audible: undefined,
  checkpoint: undefined,
});

function segmentKey(
  observation: Pick<
    ProductNarrationAudibleProgressObservation,
    "generationId" | "segmentId" | "sequence" | "sessionId"
  >,
): string {
  return `${observation.sessionId}\u0000${observation.generationId}\u0000${observation.segmentId}\u0000${String(observation.sequence)}`;
}

/**
 * Keeps the paragraph leaf projection bounded to one canonical block per
 * authority state. It stores no text, rendered coordinates, or second
 * persisted reading position.
 */
export class ParagraphLeafController {
  readonly #publication: OpenedPublication;
  readonly #listeners = new Set<() => void>();
  #available = false;
  #disabled = false;
  #preview: PublicationLocatedBlock | undefined;
  #preparing: PublicationLocatedBlock | undefined;
  #audible: PublicationLocatedBlock | undefined;
  #checkpoint: PublicationLocatedBlock | undefined;
  #phase: AdaptivePreparationUiPhase | "inactive" = "inactive";
  #activeSegmentKey: string | undefined;
  #snapshot: ParagraphLeafSnapshot = EMPTY_SNAPSHOT;
  #closed = false;

  public constructor(
    publication: OpenedPublication,
    initialCheckpoint?: ReadingLocatorV1,
  ) {
    this.#publication = publication;
    this.#checkpoint =
      initialCheckpoint === undefined
        ? undefined
        : this.#canonicalBlock(initialCheckpoint);
  }

  public subscribe = (listener: () => void): (() => void) => {
    if (this.#closed) {
      return () => undefined;
    }
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  public getSnapshot = (): ParagraphLeafSnapshot => this.#snapshot;

  public setPreviewLocator(locator: ReadingLocatorV1): void {
    if (this.#closed) {
      return;
    }
    const preview = this.#canonicalBlock(locator);
    if (preview === this.#preview) {
      return;
    }
    this.#preview = preview;
    this.#project();
  }

  public beginPreparation(locator: ReadingLocatorV1): boolean {
    if (this.#closed || !this.#available) {
      return false;
    }
    const preparing = this.#canonicalBlock(locator);
    if (preparing === undefined) {
      return false;
    }
    this.#preparing = preparing;
    this.#audible = undefined;
    this.#activeSegmentKey = undefined;
    this.#phase = "preparing";
    this.#project();
    return true;
  }

  public reconcile(snapshot: ProductNarrationSnapshot): void {
    if (this.#closed) {
      return;
    }
    this.#available = snapshot.availability === "available";
    // Keep the loaded run's leaf mounted while a replacement is blocked.
    this.#disabled =
      !this.#available &&
      snapshot.availability !== "unavailable" &&
      (snapshot.navigation.playIntent === "playing" ||
        snapshot.navigation.resumeRequiresStart === false);
    const phase =
      snapshot.navigation.playIntent === "inactive"
        ? "inactive"
        : (snapshot.state?.phase ?? "preparing");
    this.#phase = phase;
    if (phase === "preparing") {
      this.#audible = undefined;
      this.#activeSegmentKey = undefined;
    }
    if (
      snapshot.navigation.playIntent !== "inactive" &&
      this.#preparing === undefined
    ) {
      this.#preparing = this.#preview;
    }
    if (
      phase === "inactive" ||
      phase === "complete" ||
      phase === "failed" ||
      phase === "paused" ||
      phase === "stopped"
    ) {
      this.#preparing = undefined;
      this.#activeSegmentKey = undefined;
    }
    this.#project();
  }

  public accept(observation: ProductNarrationAudibleProgressObservation): void {
    if (this.#closed) {
      return;
    }
    if (observation.kind === "progress") {
      return;
    }
    const key = segmentKey(observation);
    if (
      observation.kind === "segment-completed" &&
      key !== this.#activeSegmentKey
    ) {
      return;
    }
    const checkpointLocator =
      observation.kind === "segment-started"
        ? observation.sourceRange.start
        : observation.sourceRange.end;
    const checkpoint = this.#canonicalBlock(checkpointLocator);
    if (checkpoint === undefined) {
      return;
    }
    this.#checkpoint = checkpoint;
    if (observation.kind === "segment-started") {
      this.#activeSegmentKey = key;
      this.#audible = checkpoint;
      this.#preparing = undefined;
    } else {
      this.#activeSegmentKey = undefined;
    }
    this.#project();
  }

  public close(): void {
    if (this.#closed) {
      return;
    }
    this.#closed = true;
    this.#available = false;
    this.#preview = undefined;
    this.#preparing = undefined;
    this.#audible = undefined;
    this.#checkpoint = undefined;
    this.#activeSegmentKey = undefined;
    this.#snapshot = EMPTY_SNAPSHOT;
    this.#listeners.clear();
  }

  #canonicalBlock(
    locator: ReadingLocatorV1,
  ): PublicationLocatedBlock | undefined {
    if (
      !sameBookIdentity(locator.bookIdentity, this.#publication.book.identity)
    ) {
      return undefined;
    }
    try {
      return this.#publication.resolveLocator(locator).locatedBlock;
    } catch {
      return undefined;
    }
  }

  #project(): void {
    const locatedBlock =
      this.#available || this.#disabled ? this.#preview : undefined;
    const markers = {
      preparing: this.#phase === "preparing" ? this.#preparing : undefined,
      audible:
        this.#phase === "playing" || this.#phase === "intentional-wait"
          ? this.#audible
          : undefined,
      checkpoint: this.#checkpoint,
    };
    const previous = this.#snapshot;
    if (
      previous.locatedBlock === locatedBlock &&
      previous.disabled === this.#disabled &&
      previous.preparing === markers.preparing &&
      previous.audible === markers.audible &&
      previous.checkpoint === markers.checkpoint
    )
      return;
    this.#snapshot = Object.freeze({
      ...markers,
      locatedBlock,
      disabled: this.#disabled,
    });
    for (const listener of this.#listeners) {
      listener();
    }
  }
}
