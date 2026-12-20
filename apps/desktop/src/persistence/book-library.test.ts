import { VALID_SYNTHETIC_DOCUMENT_FIXTURE } from "@voxleaf/shared/testing";
import { describe, expect, it } from "vitest";

import { libraryBook, sortLibraryBooks } from "./book-library";

describe("book library", () => {
  it("keeps only the identity and bounded display fields without splitting characters", () => {
    const book = VALID_SYNTHETIC_DOCUMENT_FIXTURE.book;
    const project = (authors: string[]) =>
      libraryBook({
        book: { ...book, metadata: { title: "Title", authors } },
      });
    expect(project(["One", "Two"])).toEqual({
      id: book.identity.value,
      title: "Title",
      author: "One, Two",
    });
    expect(project([]).author).toBe("");
    const author = "📚".repeat(1024);
    expect(project([author, "Extra"]).author).toBe(author);
  });

  it("sorts by localized numeric title, author and exact id without mutating the catalog", () => {
    const books = [
      { title: "Libro 10", author: "", id: "z" },
      { title: "Libro 2", author: "Z", id: "x" },
      { title: "libro 2", author: "A", id: "b" },
      { title: "Libro 2", author: "A", id: "a" },
      { title: "Ña", author: "", id: "ñ" },
      { title: "No", author: "", id: "n" },
    ];
    const ids = (language: "es" | "en") =>
      sortLibraryBooks(books, language).map((book) => book.id);
    expect(ids("es")).toEqual(["a", "b", "x", "z", "n", "ñ"]);
    expect(ids("en")).toEqual(["a", "b", "x", "z", "ñ", "n"]);
    expect(books[0]?.id).toBe("z");
  });
});
