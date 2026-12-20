import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { ReaderIcon } from "./ReaderIcon";
import { sortLibraryBooks, type LibraryBook } from "./persistence/book-library";
import type {
  ReaderFailureReason,
  ReaderPublicationSummary,
} from "./publication/reader-lifecycle";
import { useUi } from "./ui-language";

interface LibraryRecovery {
  readonly expected: LibraryBook;
  readonly candidate?: ReaderPublicationSummary;
  readonly reason: ReaderFailureReason;
}

export interface LibraryPresentation {
  readonly books: readonly LibraryBook[];
  readonly warning: keyof typeof warnings | undefined;
  readonly returning: boolean;
  readonly onReturn: () => void;
  readonly onRemove: (id: string) => Promise<boolean>;
  readonly onChooseFile: ((expectedId?: string) => void) | undefined;
  readonly onOpenSaved: (book: LibraryBook) => void;
  readonly recovery: LibraryRecovery | undefined;
  readonly onDismissRecovery: () => void;
  readonly onAcceptCandidate: () => void;
  readonly selectionFailed: boolean;
}

export const FILE_SELECTION_FAILED =
  "Couldn’t select that file. Choose an EPUB stored on this computer.";
const PAGE_SIZE = 8;
const warnings = {
  "link-failed":
    "Couldn’t save this location. You may need to locate the EPUB again.",
  full: "Your library is full. Remove an entry and open the new book again to add it.",
  unavailable:
    "Some books may be missing from the library or saved only for this session. You can still open a book.",
  "remove-failed": "Couldn’t remove the book from the library. Try again.",
  "session-removal":
    "Removed for this session only. The book may reappear when you restart VoxLeaf.",
};

// Count matching labels across page boundaries. The content identity that
// breaks the tie in the sort stays private.
function distinguishBooks(books: readonly LibraryBook[]) {
  const counts = new Map<string, number>();
  const rows = books.map((book) => {
    const key = JSON.stringify([book.title, book.author]);
    const ordinal = (counts.get(key) ?? 0) + 1;
    counts.set(key, ordinal);
    return { book, key, ordinal };
  });
  return rows.map(({ book, key, ordinal }) => ({
    ...book,
    number: counts.get(key) === 1 ? undefined : ordinal,
  }));
}

export function BookLibrary({
  library,
  home,
  disabled,
  picker,
  onLocate,
  failureMessage,
}: {
  readonly library: LibraryPresentation;
  readonly home: boolean;
  readonly disabled: boolean;
  readonly picker: RefObject<HTMLInputElement | null>;
  readonly onLocate: (id: string, trigger: HTMLButtonElement) => void;
  readonly failureMessage: string | undefined;
}) {
  const { language, t } = useUi();
  const { recovery } = library;
  const books = useMemo(
    () => distinguishBooks(sortLibraryBooks(library.books, language)),
    [library.books, language],
  );
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(books.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const offset = (current - 1) * PAGE_SIZE;
  const [confirm, setConfirm] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const returning = useRef(false);
  const focusRow = useRef<number | null>(null);
  const recoveryRow = useRef<string | null>(null);
  const blocked = disabled || removing;

  // Keep the page across reader sessions, but collapse an inline prompt when
  // leaving the library. Removing a page's last entry may shrink the range.
  if (page !== current) setPage(current);
  if (!home && confirm !== null) setConfirm(null);

  useLayoutEffect(() => {
    if (!home || library.returning) {
      // An unlinked Windows row goes straight to the native picker. Its
      // button unmounts only on selection, so cancellation keeps row focus.
      if (
        recoveryRow.current ||
        (!home &&
          !returning.current &&
          document.activeElement === document.body)
      )
        picker.current?.focus({ preventScroll: true });
      recoveryRow.current = null;
      returning.current = true;
      focusRow.current = null;
      return;
    }
    if (recovery) {
      recoveryRow.current = recovery.expected.id;
      returning.current = false;
      return;
    }
    if (blocked) return;
    if (recoveryRow.current) {
      // The original row unmounted while the file was being validated.
      const index = books.findIndex((book) => book.id === recoveryRow.current);
      if (index >= 0) focusRow.current = index - offset;
      recoveryRow.current = null;
    }
    if (returning.current) {
      returning.current = false;
      (heading.current ?? picker.current)?.focus();
    } else if (focusRow.current !== null) {
      const rows =
        list.current?.querySelectorAll<HTMLButtonElement>(".library-locate");
      const index = focusRow.current;
      focusRow.current = null;
      (rows?.[index] ?? rows?.[rows.length - 1] ?? picker.current)?.focus();
    }
  }, [home, library.returning, recovery, blocked, books, offset, picker]);

  const warning = library.warning ? (
    <p role="alert" className="library-warning">
      {t(warnings[library.warning])}
    </p>
  ) : null;
  if (!home) return library.warning === "link-failed" ? warning : null;
  if (!books.length) return warning;

  function goTo(next: number) {
    setConfirm(null);
    focusRow.current = 0;
    setPage(next);
  }

  async function remove(id: string, index: number) {
    setRemoving(true);
    const removed = await library.onRemove(id);
    if (removed) setConfirm(null);
    if (!returning.current) focusRow.current = index;
    setRemoving(false);
  }

  return (
    <section className="book-library" aria-labelledby="library-title">
      <div className="library-heading">
        <div>
          <h2 id="library-title" ref={heading} tabIndex={-1}>
            {t("Library")}
          </h2>
          <span>
            {books.length} {t(books.length === 1 ? "book" : "books")}
          </span>
        </div>
        {pages > 1 && (
          <nav aria-label={t("Library pages")}>
            <button
              type="button"
              aria-label={t("Previous page")}
              title={t("Previous page")}
              disabled={blocked || current === 1}
              onClick={() => goTo(current - 1)}
            >
              <ReaderIcon name="previous" />
            </button>
            <span aria-live="polite">
              <span className="library-page-label">{t("Page")} </span>
              {current} {t("of")} {pages}
            </span>
            <button
              type="button"
              aria-label={t("Next page")}
              title={t("Next page")}
              disabled={blocked || current === pages}
              onClick={() => goTo(current + 1)}
            >
              <ReaderIcon name="next" />
            </button>
          </nav>
        )}
      </div>
      <p>
        {t(
          library.onChooseFile
            ? "VoxLeaf remembers book locations on this computer. Select a book to open it."
            : "VoxLeaf remembers titles and authors. To read a book again, locate its original EPUB.",
        )}
      </p>
      {warning}
      <ul ref={list} role="list">
        {books.slice(offset, offset + PAGE_SIZE).map((book, index) => {
          const titleId = `library-book-${index}`;
          const linked = !!(library.onChooseFile && book.token);
          const action = t(linked ? "Open book" : "Locate EPUB");
          const closePrompt = () => {
            setConfirm(null);
            const buttons =
              list.current?.querySelectorAll<HTMLButtonElement>(
                ".library-remove",
              );
            buttons?.[index]?.focus();
          };
          return (
            <li
              key={book.id}
              onKeyDown={(event) => {
                if (event.key === "Escape" && confirm === book.id && !blocked)
                  closePrompt();
              }}
            >
              <button
                type="button"
                className="library-locate"
                disabled={blocked}
                aria-labelledby={`locate-${index} ${titleId}`}
                onClick={(event) => {
                  setConfirm(null);
                  if (linked) {
                    picker.current?.focus({ preventScroll: true });
                    library.onOpenSaved(book);
                  } else onLocate(book.id, event.currentTarget);
                }}
              >
                <ReaderIcon name="book" />
                <span id={titleId} className="library-book">
                  <bdi dir="auto" title={book.title}>
                    {book.title}
                  </bdi>
                  <bdi dir="auto" title={book.author}>
                    {book.number && (
                      <span>
                        {t("Entry")} {book.number} ·{" "}
                      </span>
                    )}
                    {book.author || t("Author not provided")}
                  </bdi>
                </span>
                <span className="library-action" title={action}>
                  <ReaderIcon name={linked ? "next" : "folder"} />
                  <span id={`locate-${index}`}>{action}</span>
                </span>
              </button>
              <button
                type="button"
                className="library-remove"
                disabled={blocked}
                aria-label={t("Remove from library")}
                title={t("Remove from library")}
                aria-describedby={titleId}
                aria-expanded={confirm === book.id}
                onClick={() => setConfirm(confirm === book.id ? null : book.id)}
              >
                <ReaderIcon name="close" />
              </button>
              {confirm === book.id && (
                <div
                  className="library-confirm"
                  role="group"
                  aria-labelledby="library-confirm-text"
                  aria-describedby={titleId}
                >
                  <p id="library-confirm-text">
                    {book.number && (
                      <strong>
                        {t("Entry")} {book.number}.{" "}
                      </strong>
                    )}
                    {t(
                      "Remove from the library? Your EPUB and reading progress will be kept.",
                    )}
                  </p>
                  <button
                    type="button"
                    autoFocus
                    disabled={blocked}
                    onClick={closePrompt}
                  >
                    {t("Cancel")}
                  </button>
                  <button
                    type="button"
                    disabled={blocked}
                    onClick={() => void remove(book.id, index)}
                  >
                    {t("Remove")}
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {recovery && (
        <RecoveryDialog
          library={library}
          recovery={recovery}
          disabled={blocked}
          message={failureMessage}
          onLocate={onLocate}
          onRemove={() => {
            const id = recovery.expected.id;
            void remove(id, books.findIndex((book) => book.id === id) - offset);
          }}
        />
      )}
    </section>
  );
}

function RecoveryDialog({
  library,
  recovery: { expected, candidate, reason },
  disabled,
  message,
  onLocate,
  onRemove,
}: {
  readonly library: LibraryPresentation;
  readonly recovery: LibraryRecovery;
  readonly disabled: boolean;
  readonly message: string | undefined;
  readonly onLocate: (id: string, trigger: HTMLButtonElement) => void;
  readonly onRemove: () => void;
}) {
  const { t } = useUi();
  const dialog = useRef<HTMLDialogElement>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const retry = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  useLayoutEffect(() => {
    if (!disabled) (confirmRemove ? cancel : retry).current?.focus();
  }, [confirmRemove, disabled]);

  const title = confirmRemove
    ? "Remove from library?"
    : candidate
      ? "This EPUB doesn’t match the selected book."
      : "Couldn’t open the book";
  const explanation = confirmRemove
    ? "Your EPUB and reading progress will be kept."
    : candidate
      ? "Opening this EPUB separately keeps the original book and its progress."
      : reason === "library-file-unreadable"
        ? "The file may have moved, been renamed or been deleted. You may also need permission to read it."
        : message;

  return (
    <dialog
      className="library-recovery"
      ref={dialog}
      aria-labelledby="library-recovery-title"
      aria-describedby="library-recovery-message"
      onCancel={(event) => {
        event.preventDefault();
        if (!disabled) library.onDismissRecovery();
      }}
    >
      <h2 id="library-recovery-title">{t(title)}</h2>
      <p id="library-recovery-message">{explanation && t(explanation)}</p>
      <dl>
        <div>
          <dt>{t("In your library")}</dt>
          <dd>
            <bdi dir="auto">{expected.title}</bdi>
            <bdi dir="auto">{expected.author || t("Author not provided")}</bdi>
          </dd>
        </div>
        {candidate && (
          <div>
            <dt>{t("Selected EPUB")}</dt>
            <dd>
              <bdi dir="auto">{candidate.title}</bdi>
              <bdi dir="auto">
                {candidate.authors.join(", ") || t("Author not provided")}
              </bdi>
            </dd>
          </div>
        )}
      </dl>
      {confirmRemove && library.warning === "remove-failed" ? (
        <p role="alert">{t(warnings["remove-failed"])}</p>
      ) : library.selectionFailed && !confirmRemove ? (
        <p role="alert">{t(FILE_SELECTION_FAILED)}</p>
      ) : null}
      <div className="library-recovery-actions">
        {!confirmRemove && (
          <button
            ref={retry}
            className="library-retry"
            type="button"
            disabled={disabled}
            onClick={(event) => onLocate(expected.id, event.currentTarget)}
          >
            <ReaderIcon name="folder" />
            {t(candidate ? "Try again" : "Locate file")}
          </button>
        )}
        {candidate ? (
          <button
            type="button"
            disabled={disabled}
            onClick={library.onAcceptCandidate}
          >
            {t("Open as another book")}
          </button>
        ) : (
          <button
            type="button"
            className="library-forget"
            disabled={disabled}
            onClick={confirmRemove ? onRemove : () => setConfirmRemove(true)}
          >
            {t(confirmRemove ? "Remove" : "Remove from library")}
          </button>
        )}
        <button
          type="button"
          ref={cancel}
          disabled={disabled}
          onClick={library.onDismissRecovery}
        >
          {t("Cancel")}
        </button>
      </div>
    </dialog>
  );
}
