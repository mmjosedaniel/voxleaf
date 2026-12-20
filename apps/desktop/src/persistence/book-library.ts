import type { OpenedPublication } from "@voxleaf/epub";

import { isRecord } from "./preference-envelope";

export interface LibraryBook {
  readonly id: string;
  readonly title: string;
  readonly author: string;
}

export interface BookLibrary {
  list(): Promise<readonly LibraryBook[]>;
  remember(book: LibraryBook): Promise<"saved" | "full">;
  remove(id: string): Promise<void>;
}

const STORE = "books";
// Bound the catalog we load for locale-aware sorting independently of the
// much smaller position history. Never evict a reader's books to make room.
export const MAX_LIBRARY_BOOKS = 4096;
const MAX_TEXT_LENGTH = 1024;
const BOOK_ID = /^[a-f0-9]{64}$/;

function boundedText(text: string): string {
  // OPF metadata may contain C1 controls such as NEXT LINE (U+0085).
  // Keep the words apart in the single-line catalog label.
  const label = text.replace(/\p{Cc}+/gu, " ");
  return Array.from(label).slice(0, MAX_TEXT_LENGTH).join("").trim();
}

export function libraryBook(
  publication: Pick<OpenedPublication, "book">,
): LibraryBook {
  const { identity, metadata } = publication.book;
  return {
    id: identity.value,
    title: boundedText(metadata.title) || "…",
    author: boundedText(metadata.authors.join(", ")),
  };
}

export function sortLibraryBooks(
  books: readonly LibraryBook[],
  language: "es" | "en",
): LibraryBook[] {
  const collator = new Intl.Collator(language, {
    numeric: true,
    sensitivity: "base",
  });
  return [...books].sort(
    (a, b) =>
      collator.compare(a.title, b.title) ||
      collator.compare(a.author, b.author) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
}

function validText(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 2 * MAX_TEXT_LENGTH &&
    value === boundedText(value)
  );
}

function isLibraryBook(value: unknown): value is LibraryBook {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    BOOK_ID.test(value.id) &&
    validText(value.title) &&
    value.title.length > 0 &&
    validText(value.author)
  );
}

function unavailable(): Error {
  return new Error("library-unavailable");
}

// Use a short-lived connection per operation. A successful request may still
// roll back (for example, at quota), so only report success after commit.
async function run<T>(
  mode: "readonly" | "readwrite",
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = indexedDB.open("voxleaf.library", 1);
      let blocked = false;
      const fail = () => reject(unavailable());
      request.onblocked = () => {
        blocked = true;
        fail();
      };
      request.onerror = fail;
      request.onupgradeneeded = () => {
        request.result.createObjectStore(STORE, { keyPath: "id" });
      };
      request.onsuccess = () => {
        const db = request.result;
        try {
          if (blocked) return;
          const transaction = db.transaction(STORE, mode);
          transaction.onabort = fail;
          const result = operation(transaction.objectStore(STORE));
          transaction.oncomplete = () => resolve(result.result);
        } catch {
          fail();
        } finally {
          db.close();
        }
      };
    });
  } catch {
    throw unavailable();
  }
}

export const bookLibrary: BookLibrary = {
  async list() {
    const records: unknown[] = await run("readonly", (store) =>
      store.getAll(undefined, MAX_LIBRARY_BOOKS),
    );
    return records
      .filter(isLibraryBook)
      .map(({ id, title, author }) => ({ id, title, author }));
  },
  async remember(book) {
    if (!isLibraryBook(book)) throw unavailable();
    const { id, title, author } = book;
    let full = false;
    await run("readwrite", (store) => {
      // Requests complete in order in the same transaction, so simultaneous
      // windows cannot both claim the last free slot.
      const count = store.count();
      const existing = store.getKey(id);
      existing.onsuccess = () => {
        full =
          existing.result === undefined && count.result >= MAX_LIBRARY_BOOKS;
        if (!full) store.put({ id, title, author });
      };
      return existing;
    });
    return full ? "full" : "saved";
  },
  async remove(id) {
    if (typeof id !== "string" || !BOOK_ID.test(id)) throw unavailable();
    await run("readwrite", (store) => store.delete(id));
  },
};
