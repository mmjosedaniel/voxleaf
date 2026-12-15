import assert from "node:assert/strict";
import test from "node:test";

import { openEpubPublication } from "@voxleaf/epub";
import { buildPortfolioSample } from "./portfolio-sample.mjs";

test("portfolio sample has stable bytes for reading-position restoration", async () => {
  assert.deepEqual(await buildPortfolioSample(), await buildPortfolioSample());
});

test("portfolio sample opens with exact English and Spanish destinations in spine order", async () => {
  const result = await openEpubPublication(await buildPortfolioSample());
  assert.equal(result.ok, true);
  try {
    assert.deepEqual(
      result.publication.navigation.map((item) => item.label),
      ["A Quiet Morning", "Una mañana tranquila"],
    );
    const { book, documents, navigation } = result.publication;
    assert.equal(book.spine.length, 2);
    for (const [index, item] of navigation.entries()) {
      assert.equal(item.kind, "link");
      const resolved = result.publication.resolveTarget(item.target);
      assert.equal(resolved.status, "exact");
      assert.equal(resolved.locator.spineItemId, book.spine[index].id);
      const chapter = documents.find(
        (doc) => doc.id === item.target.documentId,
      );
      assert.equal(chapter.language, ["en", "es"][index]);
    }
  } finally {
    await result.publication.close();
  }
});
