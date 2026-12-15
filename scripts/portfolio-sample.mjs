import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { buildMinimalEpubFixture } from "@voxleaf/epub/testing";

const source = new URL("../docs/portfolio/sample/", import.meta.url);

export async function buildPortfolioSample() {
  const [packageDocument, navigationDocument, chapterDocument, spanish] =
    await Promise.all(
      ["package.opf", "nav.xhtml", "chapter.xhtml", "spanish.xhtml"].map(
        (name) => readFile(new URL(name, source), "utf8"),
      ),
    );
  return buildMinimalEpubFixture({
    packageDocument,
    navigationDocument,
    chapterDocument,
    additionalEntries: [{ name: "EPUB/text/spanish.xhtml", content: spanish }],
  });
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const destination = new URL(
    "../tmp/portfolio/voxleaf-sample.epub",
    import.meta.url,
  );
  const bytes = await buildPortfolioSample();
  await mkdir(dirname(fileURLToPath(destination)), { recursive: true });
  await writeFile(destination, bytes);
  console.log(
    "Created tmp/portfolio/voxleaf-sample.epub (original demo text).",
  );
}
