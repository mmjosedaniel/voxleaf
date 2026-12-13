import { mkdir, open, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  PIPER_CPU_FALLBACK_PROFILE_ID,
  PIPER_ENGLISH_CPU_PROFILE_ID,
  CHATTERBOX_BILINGUAL_PROFILE_ID,
} from "../tts-host/profiles.mjs";
import { buildOrientedRasterEpubFixture } from "../../tests/fixtures/oriented-raster-epub-fixture.mjs";
import {
  buildReaderImageLifecycleFixture,
  readerImageLifecycleCheckpoint,
} from "../../tests/fixtures/reader-image-lifecycle-fixture.mjs";
import {
  syntheticNarrationSentences,
  chatterboxPlaybackSpeedParagraph,
} from "./narration-fixture.mjs";
import { assert } from "./diagnostics.mjs";

async function createSizedDisposableFile(filePath, byteLength) {
  const handle = await open(filePath, "wx");
  try {
    await handle.truncate(byteLength);
  } finally {
    await handle.close();
  }
}

export async function prepareNativeFixtures({
  temporaryDirectory,
  desktopRoot,
  mode,
  tts: { ADAPTIVE_TTS_LANGUAGE, ADAPTIVE_TTS_PROFILE_ID },
  MAX_LOCAL_EPUB_FILE_BYTES,
}) {
  const profileDirectory = path.join(temporaryDirectory, "webview-profile");
  const fixturePath = path.join(temporaryDirectory, "synthetic.epub");
  const terminalFixturePath = path.join(
    temporaryDirectory,
    "terminal-scene.epub",
  );
  const imageLifecyclePath = path.join(
    temporaryDirectory,
    "synthetic-image-lifecycle.epub",
  );
  let imageLifecycleLocator;
  let novemberReaderLocator;
  const novemberRestorationPath = path.join(
    temporaryDirectory,
    "reader-restoration.epub",
  );
  const orientedFixturePath = path.join(
    temporaryDirectory,
    "synthetic-oriented.epub",
  );
  const dismissalFixturePath = path.join(
    temporaryDirectory,
    "invalid-replacement.epub",
  );
  const fileIngressFixturePaths = Object.freeze({
    exactLimit: path.join(temporaryDirectory, "exact-limit.epub"),
    overLimit: path.join(temporaryDirectory, "over-limit-file.epub"),
    primary: fixturePath,
    replacement: path.join(temporaryDirectory, "replacement.epub"),
  });
  const performanceFixturePaths = Object.freeze({
    dismissal: dismissalFixturePath,
    exact: path.join(temporaryDirectory, "exact.epub"),
    overLimit: path.join(temporaryDirectory, "over-limit.epub"),
    representative: path.join(temporaryDirectory, "representative.epub"),
  });
  const fixtureModuleUrl = pathToFileURL(
    path.resolve(
      desktopRoot,
      "..",
      "..",
      "packages",
      "epub",
      "test-support",
      "epub-fixture.ts",
    ),
  );
  const {
    buildEpubVersionEquivalenceFixture,
    buildMinimalEpubFixture,
    buildReaderLongChapterEpubFixture,
    buildReaderNavigationEpubFixture,
    buildReaderReflowEpubFixture,
    minimalPackageDocument,
  } = await import(fixtureModuleUrl.href);
  await mkdir(profileDirectory);
  if (mode === "--exercise-nov23-reader") {
    const [interactionBytes, restorationBytes] = await Promise.all([
      buildMinimalEpubFixture({
        chapterDocument: `<html xmlns="http://www.w3.org/1999/xhtml" dir="auto"><body><p>Reader <a href="#ending">Jump to ending</a>.</p>${"<p>Synthetic reader paragraph.</p>".repeat(320)}<h1 id="ending">Ending destination</h1></body></html>`,
      }),
      buildMinimalEpubFixture({
        chapterDocument: `<html xmlns="http://www.w3.org/1999/xhtml"><body><p>${"Synthetic text for measuring a wrapped reading position. ".repeat(120)}</p>${"<p>Synthetic control passage.</p>".repeat(20)}</body></html>`,
      }),
    ]);
    const { openEpubPublication } = await import("@voxleaf/epub");
    const opened = await openEpubPublication(restorationBytes);
    assert(opened.ok, "The synthetic reader fixture could not open.");
    try {
      novemberReaderLocator = opened.publication.resolveLocator({
        ...opened.publication.defaultStartLocator,
        textOffsetCodePoints: 2000,
      }).locator;
    } finally {
      await opened.publication.close();
    }
    await Promise.all([
      writeFile(fixturePath, interactionBytes, { flag: "wx" }),
      writeFile(novemberRestorationPath, restorationBytes, {
        flag: "wx",
      }),
    ]);
  } else if (mode === "--reader-performance") {
    const [exact, overLimit, representative] = await Promise.all([
      buildReaderLongChapterEpubFixture({
        semanticBlockCount: 10_000,
        deepTargetBlockIndex: 8_999,
        reflowTarget: true,
      }),
      buildReaderLongChapterEpubFixture({
        semanticBlockCount: 10_001,
      }),
      buildReaderNavigationEpubFixture(),
    ]);
    await Promise.all([
      writeFile(performanceFixturePaths.exact, exact, { flag: "wx" }),
      writeFile(performanceFixturePaths.overLimit, overLimit, {
        flag: "wx",
      }),
      writeFile(performanceFixturePaths.representative, representative, {
        flag: "wx",
      }),
    ]);
  } else if (mode === "--adaptive-tts-exact-host") {
    const fixtureLanguage = ADAPTIVE_TTS_LANGUAGE;
    const isEnglishFixture = fixtureLanguage === "en";
    const boundedSyntheticSentence =
      syntheticNarrationSentences(fixtureLanguage);
    const piperExpansionRegressionSentence = isEnglishFixture
      ? "Series 2026 2027 2028 2029, CPU GPU TTS, XIV XVI XVIII, $10.50 and 25%."
      : "Serie 2026 2027 2028 2029, CPU GPU TTS, XIV XVI XVIII, $10.50 y 25%.";
    const syntheticParagraph = [
      PIPER_CPU_FALLBACK_PROFILE_ID,
      PIPER_ENGLISH_CPU_PROFILE_ID,
    ].includes(ADAPTIVE_TTS_PROFILE_ID)
      ? `${piperExpansionRegressionSentence} ${Array.from(
          { length: 3 },
          (_, index) =>
            `${boundedSyntheticSentence} ${
              isEnglishFixture ? "Part" : "Parte"
            } ${String(index + 1)}.`,
        ).join(" ")}`
      : ADAPTIVE_TTS_PROFILE_ID === CHATTERBOX_BILINGUAL_PROFILE_ID
        ? chatterboxPlaybackSpeedParagraph(fixtureLanguage)
        : boundedSyntheticSentence;
    const chapterParagraphs = (chapter) =>
      Array.from(
        { length: 96 },
        (_, index) =>
          `<p>${syntheticParagraph} ${
            isEnglishFixture ? "Chapter" : "Cap&#237;tulo"
          } ${String(chapter)}, ${
            isEnglishFixture ? "section" : "secci&#243;n"
          } ${String(index + 1)}.</p>`,
      ).join("");
    const firstSectionTitle = isEnglishFixture
      ? "First section"
      : "Primera secci&#243;n";
    const secondSectionTitle = isEnglishFixture
      ? "Second section"
      : "Segunda secci&#243;n";
    const adaptiveFixture = await buildMinimalEpubFixture({
      packageDocument: `<package xmlns="http://www.idpf.org/2007/opf" xmlns:dc="http://purl.org/dc/elements/1.1/" version="3.0" unique-identifier="pub-id"><metadata><dc:identifier id="pub-id">urn:synthetic:adaptive-synchronization-${fixtureLanguage}</dc:identifier><dc:title>Synthetic synchronized narration ${fixtureLanguage}</dc:title><dc:language>${fixtureLanguage}</dc:language><meta property="dcterms:modified">2026-07-30T00:00:00Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="chapter-one" href="text/chapter.xhtml" media-type="application/xhtml+xml"/><item id="chapter-two" href="text/chapter-two.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="chapter-one"/><itemref idref="chapter-two"/></spine></package>`,
      navigationDocument:
        '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Contents</title></head><body><nav epub:type="toc"><h2>Contents</h2><ol><li><a href="text/chapter.xhtml#chapter-one">First synthetic section</a></li><li><a href="text/chapter-two.xhtml#chapter-two">Second synthetic section</a></li></ol></nav></body></html>',
      chapterDocument: `<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${fixtureLanguage}"><head><title>${firstSectionTitle}</title></head><body><h1 id="chapter-one">${firstSectionTitle}</h1>${chapterParagraphs(
        1,
      )}</body></html>`,
      additionalEntries: [
        Object.freeze({
          name: "EPUB/text/chapter-two.xhtml",
          content: `<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${fixtureLanguage}"><head><title>${secondSectionTitle}</title></head><body><h1 id="chapter-two">${secondSectionTitle}</h1>${chapterParagraphs(
            2,
          )}</body></html>`,
          compression: "deflate",
        }),
      ],
    });
    await writeFile(fixturePath, adaptiveFixture, { flag: "wx" });
    if (ADAPTIVE_TTS_PROFILE_ID.startsWith("piper-")) {
      const terminalFixture = await buildMinimalEpubFixture({
        packageDocument: minimalPackageDocument().replace(
          "<dc:language>en</dc:language>",
          `<dc:language>${fixtureLanguage}</dc:language>`,
        ),
        chapterDocument: `<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${fixtureLanguage}"><head><title>Terminal scene</title></head><body><p>${isEnglishFixture ? "The final scene begins." : "La escena final empieza."}</p><p>—</p><p>***</p><p>${isEnglishFixture ? "The story ends here." : "La historia termina aquí."}</p></body></html>`,
      });
      await writeFile(terminalFixturePath, terminalFixture, {
        flag: "wx",
      });
    }
  } else {
    const [primaryFixture, replacementFixture] = await Promise.all([
      buildEpubVersionEquivalenceFixture("2.0"),
      buildReaderReflowEpubFixture({
        paragraphCount: 4,
        preservedPassageIndex: 2,
      }),
    ]);
    await Promise.all([
      writeFile(fixturePath, primaryFixture, { flag: "wx" }),
      buildOrientedRasterEpubFixture().then((bytes) =>
        writeFile(orientedFixturePath, bytes, { flag: "wx" }),
      ),
      buildReaderImageLifecycleFixture().then(async (bytes) => {
        imageLifecycleLocator = await readerImageLifecycleCheckpoint(bytes);
        await writeFile(imageLifecyclePath, bytes, { flag: "wx" });
      }),
      writeFile(fileIngressFixturePaths.replacement, replacementFixture, {
        flag: "wx",
      }),
      createSizedDisposableFile(
        fileIngressFixturePaths.exactLimit,
        MAX_LOCAL_EPUB_FILE_BYTES,
      ),
      createSizedDisposableFile(
        fileIngressFixturePaths.overLimit,
        MAX_LOCAL_EPUB_FILE_BYTES + 1,
      ),
    ]);
  }
  await writeFile(dismissalFixturePath, "not-an-epub", { flag: "wx" });
  return {
    profileDirectory,
    fixturePath,
    terminalFixturePath,
    imageLifecyclePath,
    imageLifecycleLocator,
    novemberReaderLocator,
    novemberRestorationPath,
    orientedFixturePath,
    dismissalFixturePath,
    fileIngressFixturePaths,
    performanceFixturePaths,
  };
}
