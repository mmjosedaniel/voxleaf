import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ReaderLifecycle,
  ReadyReaderState,
} from "../publication/reader-lifecycle";
import {
  bookLibrary,
  libraryBook,
  MAX_LIBRARY_BOOKS,
  type LibraryBook,
} from "./book-library";

// A slow initial read or removal must not overwrite a later successful open.
// Only plain catalog entries enter this queue. The reader and File never do.
export function useBookLibrary(
  lifecycle: ReaderLifecycle,
  opening: ReadyReaderState | undefined,
) {
  const [books, setBooks] = useState<readonly LibraryBook[]>([]);
  const [warning, setWarning] = useState<
    "unavailable" | "full" | "remove-failed" | "session-removal" | "link-failed"
  >();
  const stored = useRef(new Map<string, LibraryBook>());
  const temporary = useRef(new Map<string, LibraryBook>());
  const hidden = useRef(new Set<string>());
  const displaced = useRef(new Set<string>());
  const uncertain = useRef(false);
  const pending = useRef(Promise.resolve());

  // Publish one snapshot from the serialized operations. React may defer
  // rendering it until after another operation has already changed the maps.
  const publish = useCallback(() => {
    // Committed rows take precedence. Retain only the IDs of displaced
    // temporary rows so a later unrelated success cannot hide their warning.
    for (const id of temporary.current.keys()) {
      if (stored.current.size + temporary.current.size <= MAX_LIBRARY_BOOKS)
        break;
      temporary.current.delete(id);
      displaced.current.add(id);
    }
    setBooks([...stored.current.values(), ...temporary.current.values()]);
  }, []);

  // At most one read per explicit operation after a failure. A failed
  // refresh must not undo a confirmed write or turn a deletion into a retry.
  const reconcile = useCallback(async () => {
    if (uncertain.current) {
      try {
        const entries = await bookLibrary.list();
        const confirmed = new Map<string, LibraryBook>();
        for (const entry of entries) {
          if (hidden.current.has(entry.id)) continue;
          confirmed.set(entry.id, entry);
          temporary.current.delete(entry.id);
          displaced.current.delete(entry.id);
        }
        stored.current = confirmed;
        uncertain.current =
          temporary.current.size > 0 || displaced.current.size > 0;
      } catch {
        // Keep the last known rows and the warning.
      }
    }
    publish();
    setWarning(uncertain.current ? "unavailable" : undefined);
  }, [publish]);

  const enqueue = useCallback((operation: () => Promise<void | boolean>) => {
    const result = pending.current.then(operation).then(
      (completed) => completed !== false,
      () => {
        uncertain.current = true;
        setWarning("unavailable");
        return false;
      },
    );
    pending.current = result.then(() => undefined);
    return result;
  }, []);

  useEffect(() => {
    let active = true;
    void enqueue(async () => {
      if (!active) return;
      const entries = await bookLibrary.list();
      if (active) {
        stored.current = new Map(entries.map((entry) => [entry.id, entry]));
        publish();
      }
    });
    return () => {
      active = false;
    };
  }, [enqueue, publish]);

  useEffect(() => {
    if (!opening || opening !== lifecycle.state) return;
    const book: LibraryBook = {
      ...libraryBook(opening.publication),
      ...(opening.token ? { token: opening.token } : {}),
    };
    void enqueue(async () => {
      let saved;
      try {
        saved = await bookLibrary.remember(book);
        if (saved === "full") {
          if (uncertain.current) await reconcile();
          setWarning("full");
          return;
        }
      } catch {
        uncertain.current = true;
        const existing = stored.current.get(book.id);
        setWarning(
          existing && book.token && existing.token !== book.token
            ? "link-failed"
            : "unavailable",
        );
        if (existing) return;
        if (
          !temporary.current.has(book.id) &&
          (stored.current.size + temporary.current.size >= MAX_LIBRARY_BOOKS ||
            (!displaced.current.has(book.id) &&
              temporary.current.size + displaced.current.size >=
                MAX_LIBRARY_BOOKS))
        ) {
          setWarning("full");
          return;
        }
        hidden.current.delete(book.id);
        displaced.current.delete(book.id);
        temporary.current.set(book.id, book);
        publish();
        return;
      }
      hidden.current.delete(book.id);
      if (
        stored.current.size === MAX_LIBRARY_BOOKS &&
        !stored.current.has(book.id)
      ) {
        // Another window freed a slot since our snapshot.
        uncertain.current = true;
      } else {
        stored.current.set(book.id, saved);
        temporary.current.delete(book.id);
        displaced.current.delete(book.id);
      }
      await reconcile();
    });
  }, [enqueue, lifecycle, opening, publish, reconcile]);

  const onRemove = useCallback(
    (id: string) =>
      enqueue(async () => {
        // A failed startup read can hide a saved copy of a temporary entry.
        // Always attempt the deletion, even if this window only saw it in memory.
        try {
          await bookLibrary.remove(id);
        } catch {
          uncertain.current = true;
          if (
            stored.current.has(id) ||
            hidden.current.size >= MAX_LIBRARY_BOOKS
          ) {
            setWarning("remove-failed");
            return false;
          }
          hidden.current.add(id);
          temporary.current.delete(id);
          setWarning("session-removal");
          publish();
          return true;
        }
        stored.current.delete(id);
        temporary.current.delete(id);
        await reconcile();
        return true;
      }),
    [enqueue, publish, reconcile],
  );

  return {
    books,
    warning,
    onRemove,
  } as const;
}
