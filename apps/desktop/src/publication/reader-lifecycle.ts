import type { OpenedPublication } from "@voxleaf/epub";
import type {
  LibraryToken,
  LocalEpubSource,
} from "../file-ingress/windows-library-file";

import {
  createLocalPublicationOpenFlow,
  type LocalPublicationCloseResult,
  type LocalPublicationOpenFailureReason,
  type LocalPublicationOpenFlow,
  type LocalPublicationOpenResult,
} from "./local-publication-open";

export interface ReaderPublicationSummary {
  readonly title: string;
  readonly authors: readonly string[];
}

export type ReaderFailureReason =
  | LocalPublicationOpenFailureReason
  | "rendering-failed"
  | "open-interrupted"
  | "library-file-unreadable"
  | "book-mismatch";

export interface IdleReaderState {
  readonly status: "idle";
}

export interface OpeningReaderState {
  readonly status: "opening";
}

export interface ReadyReaderState {
  readonly status: "ready";
  readonly publication: OpenedPublication;
  readonly publicationSequence: number;
  readonly summary: ReaderPublicationSummary;
  readonly token?: LibraryToken;
}

export interface EmptyReaderState {
  readonly status: "empty";
}

export interface FailedReaderState {
  readonly status: "failure";
  readonly reason: ReaderFailureReason;
  readonly expectedId?: string;
  readonly candidate?: ReaderPublicationSummary;
}

export type ReaderLifecycleState =
  | EmptyReaderState
  | FailedReaderState
  | IdleReaderState
  | OpeningReaderState
  | ReadyReaderState;

export interface ReaderLifecycleOptions {
  readonly openFlow?: LocalPublicationOpenFlow;
}

export interface ReaderLifecycle {
  readonly state: ReaderLifecycleState;
  subscribe(listener: () => void): () => void;
  open(file: LocalEpubSource, expectedId?: string): Promise<void>;
  acceptCandidate(failure: FailedReaderState): void;
  closeBook(): Promise<void>;
  failRendering(): void;
  cleanup(): Promise<void>;
}

const IDLE_STATE: IdleReaderState = Object.freeze({ status: "idle" });
const OPENING_STATE: OpeningReaderState = Object.freeze({ status: "opening" });
const EMPTY_STATE: EmptyReaderState = Object.freeze({ status: "empty" });
const CLOSE_FAILURE_RESULT: LocalPublicationCloseResult = Object.freeze({
  status: "rejected",
  reason: "internal-failure",
});

function failed(reason: ReaderFailureReason): FailedReaderState {
  return Object.freeze({ status: "failure", reason });
}

function summary(publication: OpenedPublication): ReaderPublicationSummary {
  return Object.freeze({
    title: publication.book.metadata.title,
    authors: Object.freeze([...publication.book.metadata.authors]),
  });
}

async function closeSafely(
  openFlow: LocalPublicationOpenFlow,
): Promise<LocalPublicationCloseResult> {
  try {
    return await openFlow.close();
  } catch {
    return CLOSE_FAILURE_RESULT;
  }
}

/**
 * Owns the presentation-independent publication lifecycle visible to the
 * reader shell. State values expose publication data only while fully ready;
 * every other state drops that reference.
 */
class DesktopReaderLifecycle implements ReaderLifecycle {
  readonly #openFlow: LocalPublicationOpenFlow;
  readonly #listeners = new Set<() => void>();
  #state: ReaderLifecycleState = IDLE_STATE;
  #intentVersion = 0;
  #publicationSequence = 0;
  // The open flow still owns this session while the reader compares books.
  // Do not expose it to restoration, narration or the catalog until accepted.
  #candidate:
    | { publication: OpenedPublication; token: LibraryToken | undefined }
    | undefined;

  public constructor(openFlow: LocalPublicationOpenFlow) {
    this.#openFlow = openFlow;
    Object.freeze(this);
  }

  public get state(): ReaderLifecycleState {
    return this.#state;
  }

  public subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  public async open(file: LocalEpubSource, expectedId?: string): Promise<void> {
    const intentVersion = ++this.#intentVersion;
    this.#candidate = undefined;
    this.setState(OPENING_STATE);
    if (intentVersion !== this.#intentVersion) return;

    let result: LocalPublicationOpenResult;
    try {
      result = await this.#openFlow.open(file);
    } catch {
      result = Object.freeze({
        status: "rejected",
        reason: "internal-failure",
      });
    }

    if (intentVersion !== this.#intentVersion) {
      return;
    }

    if (result.status !== "ready") {
      const reason =
        result.status === "cancelled" ? "open-interrupted" : result.reason;
      if (expectedId === undefined || reason === "close-failed") {
        this.setState(failed(reason));
      } else {
        this.setState(
          Object.freeze({
            status: "failure",
            reason:
              reason === "file-read-failed"
                ? "library-file-unreadable"
                : reason,
            expectedId,
          }),
        );
      }
      return;
    }

    const { publication } = result;
    if (publication.defaultStartLocator === undefined) {
      const closed = await closeSafely(this.#openFlow);
      if (intentVersion === this.#intentVersion) {
        this.setState(
          closed.status !== "closed"
            ? failed("close-failed")
            : expectedId === undefined
              ? EMPTY_STATE
              : Object.freeze({
                  status: "failure",
                  reason: "invalid-epub",
                  expectedId,
                }),
        );
      }
      return;
    }

    const token = typeof file === "string" ? file : undefined;
    if (
      expectedId !== undefined &&
      publication.book.identity.value !== expectedId
    ) {
      this.#candidate = { publication, token };
      this.setState(
        Object.freeze({
          status: "failure",
          reason: "book-mismatch",
          expectedId,
          candidate: summary(publication),
        }),
      );
      return;
    }
    this.activate(publication, token);
  }

  public acceptCandidate(failure: FailedReaderState): void {
    const pending = this.#candidate;
    if (this.#state !== failure || !pending || pending.publication.closed)
      return;
    this.#candidate = undefined;
    this.activate(pending.publication, pending.token);
  }

  private activate(publication: OpenedPublication, token?: LibraryToken) {
    this.setState(
      Object.freeze({
        status: "ready",
        publication,
        publicationSequence: ++this.#publicationSequence,
        summary: summary(publication),
        ...(token === undefined ? {} : { token }),
      }),
    );
  }

  public closeBook(): Promise<void> {
    return this.closeTo(IDLE_STATE);
  }

  public failRendering(): void {
    if (this.#state.status === "ready") {
      void this.closeTo(failed("rendering-failed"));
    }
  }

  private async closeTo(
    state: IdleReaderState | FailedReaderState,
  ): Promise<void> {
    const intentVersion = ++this.#intentVersion;
    this.#candidate = undefined;
    const closing = closeSafely(this.#openFlow);
    this.setState(state);
    const result = await closing;
    if (intentVersion === this.#intentVersion && result.status === "rejected") {
      this.setState(failed("close-failed"));
    }
  }

  public async cleanup(): Promise<void> {
    this.#intentVersion += 1;
    this.#candidate = undefined;
    this.#state = IDLE_STATE;
    await closeSafely(this.#openFlow);
  }

  private setState(state: ReaderLifecycleState): void {
    this.#state = state;
    for (const listener of [...this.#listeners]) {
      try {
        listener();
      } catch {
        // A presentation subscriber cannot interrupt lifecycle cleanup.
      }
    }
  }
}

export function createReaderLifecycle(
  options: ReaderLifecycleOptions = {},
): ReaderLifecycle {
  return new DesktopReaderLifecycle(
    options.openFlow ?? createLocalPublicationOpenFlow(),
  );
}
