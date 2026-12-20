import {
  jpegDensityExifSegment,
  syntheticJpegBytes,
} from "../fixtures/jpeg-fixture";
import { expect, test, type Page } from "@playwright/test";

import { closeSettings, openSettings } from "./settings-helpers";

const LOCAL_ORIGIN = "http://127.0.0.1:4173";
const TEST_STORAGE_KEY = "voxleaf.browser-smoke";
const READER_POSITIONS_STORAGE_KEY = "voxleaf.reader.positions";
const READER_PREFERENCES_STORAGE_KEY = "voxleaf.reader.preferences";
const NARRATION_LANGUAGE_STORAGE_KEY = "voxleaf.narration.language-preference";
const NARRATION_PLAYBACK_STORAGE_KEY = "voxleaf.narration.playback-preference";
const NARRATION_START_STORAGE_KEY = "voxleaf.narration.start-preference";

test("RIA-02 observes density rounding/fallback in Chromium and admits the physical bounded image", async ({
  page,
}) => {
  await page.goto("/");
  for (const littleEndian of [true, false]) {
    for (const orientation of [1, 6]) {
      const exif = jpegDensityExifSegment(orientation, littleEndian);
      for (const mode of [
        "density",
        "rounding",
        "inconsistent",
        "zero-denominator",
      ] as const) {
        const candidate = exif.slice();
        const tiff = new DataView(candidate.buffer, 10);
        if (mode === "rounding") tiff.setUint32(74, 120, littleEndian); // 1.8 -> 2
        if (mode === "inconsistent") tiff.setUint32(100, 1, littleEndian);
        if (mode === "zero-denominator") tiff.setUint32(78, 0, littleEndian);
        const dimensions = await page.evaluate(
          async (bytes) => {
            const url = URL.createObjectURL(
              new Blob([new Uint8Array(bytes)], { type: "image/jpeg" }),
            );
            const image = new Image();
            try {
              image.src = url;
              await image.decode();
              return [image.naturalWidth, image.naturalHeight];
            } finally {
              image.removeAttribute("src");
              URL.revokeObjectURL(url);
            }
          },
          Array.from(syntheticJpegBytes(candidate)),
        );
        const physical = mode === "inconsistent" || mode === "zero-denominator";
        expect(dimensions).toEqual(
          orientation === 1
            ? physical
              ? [3, 2]
              : [2, 1]
            : physical
              ? [2, 3]
              : [1, 2],
        );
      }
    }
  }
  const fixture = await import(
    new URL("../fixtures/oriented-raster-epub-fixture.mjs", import.meta.url)
      .href
  );
  await page.getByLabel("Open a book").setInputFiles({
    name: "synthetic-density.epub",
    mimeType: "application/epub+zip",
    buffer: Buffer.from(await fixture.buildOrientedRasterEpubFixture()),
  });
  for (const [name, dimensions] of [
    ["Synthetic density", [2, 1]],
    ["Synthetic density six", [1, 2]],
  ] as const) {
    await page
      .getByRole("img", { name: new RegExp(`^${name}(\\.|$)`) })
      .locator("..")
      .scrollIntoViewIfNeeded();
    const image = page.getByRole("img", { name, exact: true });
    await image.scrollIntoViewIfNeeded();
    await expect(image).toHaveAttribute("src", /^blob:/u);
    expect(
      await image.evaluate((element: HTMLImageElement) => [
        element.naturalWidth,
        element.naturalHeight,
      ]),
    ).toEqual(dimensions);
  }
});

test("SAC-09/SAC-13/R8-01 decodes oriented JPEGs and PNGs and resolves opaque local fragments", async ({
  page,
}) => {
  const fixture = (await import(
    new URL("../fixtures/oriented-raster-epub-fixture.mjs", import.meta.url)
      .href
  )) as {
    buildOrientedRasterEpubFixture(): Promise<Uint8Array>;
  };
  const externalRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).hostname === "example.invalid")
      externalRequests.push(request.url());
  });
  await page.goto("/");
  await page.getByLabel("Open a book").setInputFiles({
    name: "synthetic-oriented.epub",
    mimeType: "application/epub+zip",
    buffer: Buffer.from(await fixture.buildOrientedRasterEpubFixture()),
  });
  for (const name of [
    "Synthetic orientation six",
    "Synthetic orientation eight",
    "Synthetic PNG orientation six",
    "Synthetic PNG orientation eight",
  ]) {
    const image = page.getByRole("img", { name, exact: true });
    await expect(image).toBeVisible();
    await expect(image).toHaveAttribute("src", /^blob:/u);
    expect(
      await image.evaluate((element: HTMLImageElement) => [
        element.naturalWidth,
        element.naturalHeight,
      ]),
    ).toEqual([2, 3]);
  }
  for (const name of ["Literal fragment", "Encoded fragment"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Opaque fragment target" }),
    ).toBeFocused();
    await expect(page).toHaveURL(`${LOCAL_ORIGIN}/`);
  }
  await expect(page.getByRole("button", { name: "Query blocked" })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: "External blocked" }),
  ).toHaveCount(0);
  expect(externalRequests).toEqual([]);
  await page.getByLabel("Open a book").setInputFiles({
    name: "invalid.epub",
    mimeType: "application/epub+zip",
    buffer: Buffer.from("invalid"),
  });
  await expect(
    page.getByRole("img", { name: "Synthetic orientation six" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("img", { name: "Synthetic orientation eight" }),
  ).toHaveCount(0);
});

test("CLB-04 opens primary content and follows an auxiliary link without changing its locator", async ({
  page,
}) => {
  const fixtureModule = await import("@voxleaf/epub/testing");
  const buffer = Buffer.from(
    await fixtureModule.buildPrimaryStartEpubFixture(),
  );
  await page.goto("/");
  await page.getByLabel("Open a book").setInputFiles({
    name: "primary-start.epub",
    mimeType: "application/epub+zip",
    buffer,
  });
  await expect(
    page.getByRole("heading", { name: "Primary opening" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Visit auxiliary" }).click();
  await expect(
    page.getByRole("heading", { name: "Auxiliary section" }),
  ).toBeVisible();
  await expect
    .poll(async () =>
      page.evaluate(
        (key) => localStorage.getItem(key),
        READER_POSITIONS_STORAGE_KEY,
      ),
    )
    .toContain('"spineItemIndex":0');
  await page.reload();
  await page.getByLabel("Open a book").setInputFiles({
    name: "primary-start.epub",
    mimeType: "application/epub+zip",
    buffer,
  });
  await expect(
    page.getByRole("heading", { name: "Auxiliary section" }),
  ).toBeVisible();
});

async function buildNavigationFixture(): Promise<Uint8Array> {
  const fixtureModule = await import("@voxleaf/epub/testing");
  return fixtureModule.buildReaderNavigationEpubFixture();
}

async function buildEpub2EquivalenceFixture(): Promise<Uint8Array> {
  const fixtureModule = await import("@voxleaf/epub/testing");
  return fixtureModule.buildEpubVersionEquivalenceFixture("2.0");
}

test(
  "opens an EPUB 2 book and follows its nested NCX target without external requests",
  { tag: "@ci-short-ncx" },
  async ({ context, page }) => {
    let unexpectedRequestCount = 0;
    await context.route("**/*", async (route) => {
      const requestUrl = new URL(route.request().url());
      if (requestUrl.origin === LOCAL_ORIGIN) {
        await route.continue();
        return;
      }
      unexpectedRequestCount += 1;
      await route.abort("blockedbyclient");
    });
    await page.addInitScript(
      (keys) => {
        for (const key of keys) {
          localStorage.removeItem(key);
        }
      },
      [READER_POSITIONS_STORAGE_KEY, READER_PREFERENCES_STORAGE_KEY],
    );

    await page.goto("/");
    const fileInput = page.getByLabel("Open a book");
    await fileInput.setInputFiles({
      name: "private-epub2-smoke.epub",
      mimeType: "application/epub+zip",
      buffer: Buffer.from(await buildEpub2EquivalenceFixture()),
    });
    await expect(page.getByRole("status")).toHaveText(
      "The EPUB opened successfully.",
    );
    await expect(
      page.getByRole("heading", { level: 1, name: "Opening" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Show table of contents" }).click();
    const toc = page.getByRole("navigation", { name: "Table of contents" });
    await expect(toc.locator("button.reader-toc-link")).toHaveText([
      "Part One",
      "Continuation",
      "Appendix",
    ]);
    await toc.getByRole("button", { name: "Continuation" }).click();
    const continuation = page.getByRole("heading", {
      level: 1,
      name: "Continuation",
    });
    await expect(continuation).toBeVisible();
    await expect(continuation).toBeFocused();

    await expect
      .poll(() =>
        page.evaluate(
          (key) => localStorage.getItem(key),
          READER_POSITIONS_STORAGE_KEY,
        ),
      )
      .not.toBeNull();
    const persisted = await page.evaluate(
      (key) => localStorage.getItem(key) ?? "",
      READER_POSITIONS_STORAGE_KEY,
    );
    for (const forbidden of [
      "private-epub2-smoke.epub",
      "Synthetic EPUB version equivalence",
      "First Synthetic Author",
      "toc.ncx",
      ".xhtml",
      "2.0",
      "prose",
      "path",
      "title",
    ]) {
      expect(persisted).not.toContain(forbidden);
    }
    expect(unexpectedRequestCount).toBe(0);
  },
);

test("remembers a library by content across restarts, pages by title and verifies the chosen file", async ({
  page,
}) => {
  const { buildMinimalEpubFixture, minimalPackageDocument } =
    await import("@voxleaf/epub/testing");
  const fixture = async (title: string, author: string) => ({
    name: "private-name.epub",
    mimeType: "application/epub+zip",
    buffer: Buffer.from(
      await buildMinimalEpubFixture({
        packageDocument: minimalPackageDocument()
          .replace("Synthetic minimal publication", title)
          .replace(
            "</dc:title>",
            `</dc:title><dc:creator>${author}</dc:creator>`,
          ),
      }),
    ),
  });
  const books = await Promise.all(
    [
      "Zorro",
      "Libro 10",
      "Libro&#x85;2",
      "Faro",
      "Brisa",
      "Cobre",
      "Duna",
      "Estrella",
      "Álamo",
    ].map((title) => fixture(title, "Eva&#x85;Ríos")),
  );
  const input = page.getByLabel("Open a book");
  const libraryButton = page.getByRole("button", {
    name: "Library",
    exact: true,
  });
  const rows = page.locator(".library-locate");
  const article = page.locator(".semantic-document");
  await page.goto("/");
  for (const file of books) {
    await input.setInputFiles(file);
    await expect(article).toBeVisible();
    await libraryButton.click();
    await expect(input).toBeEnabled();
  }
  // The picker waits for position writes. Catalog commits finish separately.
  const counter = page.locator(".library-heading");
  await expect(counter).toContainText("9 books");
  await page.reload();
  await expect(counter).toContainText("9 books");
  await expect(rows).toHaveCount(8);
  await expect(rows.first()).toContainText("Álamo");
  await expect(rows.nth(6)).toContainText("Libro 2");
  await expect(rows.nth(6)).toContainText("Eva Ríos");
  await expect(rows.last()).toContainText("Libro 10");
  await expect(page.locator("body")).not.toContainText("private-name");
  const next = page.getByRole("button", { name: "Next page", exact: true });
  await next.press("Enter");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Zorro");

  const cancelled = page.waitForEvent("filechooser");
  await rows.first().press("Enter");
  await (await cancelled).setFiles([]);
  await input.dispatchEvent("cancel");
  await expect(rows.first()).toBeFocused();
  await input.setInputFiles(books[1]!);
  await expect(page.locator("#publication-title")).toHaveText("Libro 10");
  await libraryButton.click();
  await expect(rows.first()).toContainText("Zorro");

  const locate = async (file: (typeof books)[number]) => {
    const chooser = page.waitForEvent("filechooser");
    await rows.first().press("Enter");
    await (await chooser).setFiles(file);
  };
  await page.evaluate(() => {
    const read = FileReader.prototype.readAsArrayBuffer;
    FileReader.prototype.readAsArrayBuffer = function () {
      FileReader.prototype.readAsArrayBuffer = read;
      throw new DOMException("Unavailable", "NotReadableError");
    };
  });
  await locate(books[0]!);
  const dialog = page.getByRole("dialog");
  const retry = async (name: string, file: (typeof books)[number]) => {
    const chooser = page.waitForEvent("filechooser");
    await dialog.getByRole("button", { name, exact: true }).click();
    await (await chooser).setFiles(file);
  };
  await expect(dialog).toContainText("Zorro");
  await retry("Locate file", books[1]!);
  await expect(dialog).toContainText("Zorro");
  await expect(dialog).toContainText("Libro 10");
  await expect(article).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(rows.first()).toBeFocused();
  await locate(books[1]!);
  await dialog.getByRole("button", { name: "Open as another book" }).click();
  await expect(page.locator("#publication-title")).toHaveText("Libro 10");
  await libraryButton.click();
  await expect(counter).toContainText("9 books");
  await expect(rows.first()).toContainText("Zorro");
  await locate(books[1]!);
  await retry("Try again", { ...books[0]!, name: "renamed.epub" });
  await expect(article).toBeVisible();
  await expect(input).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Focus mode" })).toBeFocused();
  await libraryButton.click();
  await expect(rows).toHaveCount(1);
  await page.setViewportSize({ width: 320, height: 480 });
  await page.locator('select[name="interfaceLanguage"]').selectOption("es");
  await expect(page.getByRole("heading", { name: "Biblioteca" })).toBeVisible();
  await expect(rows.first()).toContainText("Zorro");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.locator(".library-remove").first().click();
  await page.getByRole("button", { name: "Quitar", exact: true }).click();
  await expect(rows).toHaveCount(8);
  await expect(
    page.getByRole("button", { name: "Página siguiente" }),
  ).toHaveCount(0);
  await page.reload();
  await expect(rows).toHaveCount(8);
  await expect(page.getByText("Zorro", { exact: true })).toHaveCount(0);
});

async function allowLibraryFailure(page: Page) {
  await page.addInitScript(() => {
    const database = window.indexedDB;
    Object.defineProperty(window, "indexedDB", {
      get: () => {
        if (sessionStorage.getItem("deny-library"))
          throw new DOMException("Denied", "SecurityError");
        return database;
      },
    });
  });
}

test("removing a temporary library entry after storage recovers also forgets its saved copy", async ({
  page,
}) => {
  const { buildMinimalEpubFixture } = await import("@voxleaf/epub/testing");
  const file = {
    name: "example.epub",
    mimeType: "application/epub+zip",
    buffer: Buffer.from(await buildMinimalEpubFixture()),
  };
  const enterLibrary = async () => {
    await page.getByLabel("Open a book").setInputFiles(file);
    await expect(page.locator(".semantic-document")).toBeVisible();
    await page.getByRole("button", { name: "Library", exact: true }).click();
    await expect(page.locator(".library-locate")).toHaveCount(1);
  };
  await page.goto("/");
  await enterLibrary();
  // Reopen a saved book while both loading and updating its row fail.
  await allowLibraryFailure(page);
  await page.evaluate(() => sessionStorage.setItem("deny-library", "1"));
  await page.reload();
  await expect(page.locator(".library-warning")).toBeVisible();
  await enterLibrary();
  await page.evaluate(() => sessionStorage.removeItem("deny-library"));
  await page.getByRole("button", { name: "Remove from library" }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.locator(".library-locate")).toHaveCount(0);
  await expect(page.locator(".library-warning")).toHaveCount(0);
  // Check the committed deletion independently of the current React view.
  const count = await page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open("voxleaf.library");
        open.onerror = () => reject(new Error("Could not open the catalog"));
        open.onsuccess = () => {
          const db = open.result;
          const query = db.transaction("books").objectStore("books").count();
          query.onsuccess = () => resolve(query.result);
          query.onerror = () => reject(new Error("Could not count books"));
          db.close();
        };
      }),
  );
  expect(count).toBe(0);
});

test("library recovery restores missing rows and warns until the last temporary book is saved", async ({
  page,
}) => {
  const { buildMinimalEpubFixture, minimalPackageDocument } =
    await import("@voxleaf/epub/testing");
  const open = async (title: string) => {
    await page.getByLabel("Open a book").setInputFiles({
      name: "example.epub",
      mimeType: "application/epub+zip",
      buffer: Buffer.from(
        await buildMinimalEpubFixture({
          packageDocument: minimalPackageDocument().replace(
            "Synthetic minimal publication",
            title,
          ),
        }),
      ),
    });
    await expect(page.locator(".semantic-document")).toBeVisible();
    await page.getByRole("button", { name: "Library", exact: true }).click();
    await expect(
      page.locator(".library-locate").filter({ hasText: title }),
    ).toBeVisible();
  };
  await allowLibraryFailure(page);
  const rows = page.locator(".library-locate");
  const warning = page.locator(".library-warning");
  await page.goto("/");
  await open("Aster");
  await open("Birch");
  await page.evaluate(() => sessionStorage.setItem("deny-library", "1"));
  await page.reload();
  await expect(warning).toBeVisible();
  await open("Birch");
  await page.getByRole("button", { name: "Remove from library" }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(warning).toContainText("this session only");
  await open("Cedar");
  await open("Dahlia");
  await page.evaluate(() => sessionStorage.removeItem("deny-library"));
  await open("Cedar");
  await expect(rows).toContainText(["Aster", "Cedar", "Dahlia"]);
  await expect(rows).toHaveCount(3);
  await expect(warning).toContainText("still open a book");
  await open("Dahlia");
  await expect(warning).toHaveCount(0);
  await expect(rows).toHaveCount(3);
  await page.reload();
  await expect(rows).toContainText(["Aster", "Birch", "Cedar", "Dahlia"]);
});

test("a library without storage distinguishes matching titles and can forget session entries", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", {
      get: () => {
        throw new DOMException("Denied", "SecurityError");
      },
    });
  });
  const { buildMinimalEpubFixture } = await import("@voxleaf/epub/testing");
  await page.goto("/");
  for (const title of ["First", "Second"]) {
    await page.getByLabel("Open a book").setInputFiles({
      name: "synthetic.epub",
      mimeType: "application/epub+zip",
      buffer: Buffer.from(
        await buildMinimalEpubFixture({
          chapterDocument: `<html xmlns="http://www.w3.org/1999/xhtml"><body><h1 id="chapter-one">${title}</h1></body></html>`,
        }),
      ),
    });
    await expect(page.locator(".semantic-document")).toBeVisible();
    await page.getByRole("button", { name: "Library", exact: true }).click();
  }
  await expect(page.getByRole("alert")).toContainText("still open a book");
  await expect(
    page.getByRole("button", { name: /Locate EPUB.*Entry 1/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Locate EPUB.*Entry 2/ }),
  ).toBeVisible();
  const remove = page.getByRole("button", { name: "Remove from library" });
  await remove.last().click();
  await expect(page.locator(".library-confirm")).toContainText("Entry 2");
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(remove).toHaveCount(1);
  await remove.click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByLabel("Open a book")).toBeFocused();
  await expect(page.locator(".book-library")).toHaveCount(0);
  await expect(page.getByRole("alert")).toContainText("this session only");
});

test("controls the browser boundary and exposes the local EPUB open shell", async ({
  context,
  page,
}) => {
  let unexpectedRequestCount = 0;
  const speechKeys = [
    NARRATION_LANGUAGE_STORAGE_KEY,
    NARRATION_PLAYBACK_STORAGE_KEY,
    NARRATION_START_STORAGE_KEY,
  ];
  const readSpeechPreferences = () =>
    page.evaluate(
      (keys) => keys.map((key) => localStorage.getItem(key)),
      speechKeys,
    );

  await context.route("**/*", async (route) => {
    const requestUrl = new URL(route.request().url());
    if (requestUrl.origin === LOCAL_ORIGIN) {
      await route.continue();
      return;
    }

    unexpectedRequestCount += 1;
    await route.abort("blockedbyclient");
  });
  await page.addInitScript(
    (keys) => {
      for (const key of keys) {
        localStorage.removeItem(key);
      }
    },
    [
      TEST_STORAGE_KEY,
      READER_POSITIONS_STORAGE_KEY,
      READER_PREFERENCES_STORAGE_KEY,
      ...speechKeys,
    ],
  );
  await page.addInitScript(() => {
    const originalRevoke = URL.revokeObjectURL.bind(URL);
    let revokedObjectUrlCount = 0;
    Object.defineProperty(globalThis, "__voxleafRevokedObjectUrlCount", {
      configurable: false,
      get: () => revokedObjectUrlCount,
    });
    URL.revokeObjectURL = (objectUrl: string): void => {
      revokedObjectUrlCount += 1;
      originalRevoke(objectUrl);
    };
  });

  try {
    expect(page.viewportSize()).toEqual({ width: 1_280, height: 720 });
    await page.goto("/");

    const main = page.getByRole("main");
    const shell = page.getByRole("region", {
      name: "VoxLeaf",
    });
    const heading = page.getByRole("heading", {
      level: 1,
      name: "VoxLeaf",
    });
    const fileInput = page.getByLabel("Open a book");

    await expect(main).toBeVisible();
    await expect(shell).toBeVisible();
    await expect(heading).toBeVisible();
    await expect(page.getByRole("status")).toHaveText("No local EPUB is open.");
    await expect(fileInput).toHaveAttribute(
      "accept",
      ".epub,application/epub+zip",
    );
    await expect(page.getByRole("button", { name: "Settings" })).toHaveCount(0);
    expect(
      await page.evaluate(() => {
        const card = document.querySelector(".shell-card");
        const action = document.querySelector(".file-picker-button");
        const input = action?.querySelector('input[type="file"]');
        if (
          !(card instanceof HTMLElement) ||
          !(action instanceof HTMLElement) ||
          !(input instanceof HTMLInputElement)
        ) {
          return false;
        }
        const cardBounds = card.getBoundingClientRect();
        const actionBounds = action.getBoundingClientRect();
        return (
          actionBounds.width > 0 &&
          actionBounds.left >= cardBounds.left &&
          actionBounds.right <= cardBounds.right &&
          getComputedStyle(input).opacity === "0" &&
          document.documentElement.scrollWidth <= window.innerWidth
        );
      }),
    ).toBe(true);

    await fileInput.focus();
    await expect(fileInput).toBeFocused();

    await fileInput.setInputFiles({
      name: "private-browser-smoke.epub",
      mimeType: "application/epub+zip",
      buffer: Buffer.from("not-an-epub"),
    });
    await expect(page.getByRole("status")).toHaveText(
      "That file is not a valid supported EPUB.",
    );
    await expect(fileInput).toHaveValue("");
    await expect(page.getByText("private-browser-smoke.epub")).toHaveCount(0);

    const publicationBytes = await buildNavigationFixture();
    await fileInput.setInputFiles({
      name: "private-navigation-smoke.epub",
      mimeType: "application/epub+zip",
      buffer: Buffer.from(publicationBytes),
    });
    await expect(page.getByRole("status")).toHaveText(
      "The EPUB opened successfully.",
    );
    await expect(page.getByRole("button", { name: "Settings" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Close EPUB" })).toHaveCount(
      0,
    );

    const initialSettings = await openSettings(page);
    await expect(
      initialSettings.getByText("Open the Windows app to listen."),
    ).toBeVisible();
    await expect(
      initialSettings.locator(".hardware-compatibility"),
    ).toHaveCount(0);
    await expect(
      initialSettings.getByRole("radio", {
        name: /Quick start|Prepared playback/,
      }),
    ).toHaveCount(0);
    await expect(
      initialSettings.getByRole("button", { name: "Reset narration settings" }),
    ).toHaveCount(0);
    await initialSettings.getByText("About", { exact: true }).click();
    await expect(initialSettings).not.toContainText(
      /to uninstall|version unavailable|compatibility check failed/i,
    );
    expect(await readSpeechPreferences()).toEqual([null, null, null]);
    await closeSettings(page, initialSettings);

    const reader = page.locator(".semantic-reader");
    const readerViewport = page.getByRole("region", {
      name: "Publication reading viewport",
    });
    await expect(page.locator('[data-reader-scroll-owner="true"]')).toHaveCount(
      1,
    );
    await expect(readerViewport).toHaveAttribute(
      "data-reader-scroll-owner",
      "true",
    );
    expect(
      await readerViewport.evaluate((element) => ({
        overflowY: getComputedStyle(element).overflowY,
        containsArticle: element.querySelector(".semantic-document") !== null,
      })),
    ).toEqual({ overflowY: "auto", containsArticle: true });
    await expect(page.getByRole("progressbar")).toHaveCount(0);
    await expect(page.locator(".paragraph-leaf")).toHaveCount(0);
    const listeningNote = page.locator(".browser-listening-note");
    await expect(listeningNote).toHaveText("Open the Windows app to listen.");
    await expect(listeningNote).toBeVisible();
    await expect(
      page.locator(
        ".product-narration, .player-language, [data-narration-action]",
      ),
    ).toHaveCount(0);
    await expect(
      listeningNote.locator("button, input, select, a, [tabindex]"),
    ).toHaveCount(0);
    await expect(page.getByLabel("Playback speed")).toHaveCount(0);

    const savedSpeechPreferences = [
      JSON.stringify({ schemaVersion: 2, language: "es" }),
      JSON.stringify({ schemaVersion: 1, playbackRatePercent: 75 }),
      JSON.stringify({
        schemaVersion: 1,
        mode: "prepared",
        preparedTargetMs: 120000,
      }),
    ];
    await page.evaluate(
      ({ keys, values }) => {
        keys.forEach((key, i) => localStorage.setItem(key, values[i]!));
      },
      { keys: speechKeys, values: savedSpeechPreferences },
    );
    const readerSettings = await openSettings(page);
    const appearance = readerSettings.getByRole("group", {
      name: "Theme",
      exact: true,
    });
    await expect(appearance).toBeVisible();
    await expect(readerSettings.getByLabel("Font")).toHaveValue("georgia");
    await expect(readerSettings.getByLabel("Text size")).toHaveValue(
      "standard",
    );
    await expect(readerSettings.getByLabel("Line spacing")).toHaveValue(
      "comfortable",
    );
    await expect(readerSettings.getByLabel("Content width")).toHaveValue(
      "standard",
    );
    await expect(
      appearance.getByRole("radio", { name: "System", exact: true }),
    ).toBeChecked();
    await expect(reader).toHaveAttribute("data-reader-mode", "continuous");

    await readerSettings.getByLabel("Text size").selectOption("extra-large");
    await readerSettings.getByLabel("Line spacing").selectOption("spacious");
    await readerSettings.getByLabel("Content width").selectOption("wide");
    await appearance.getByRole("radio", { name: "Dark", exact: true }).check();
    await expect(reader).toHaveAttribute(
      "data-reader-text-scale",
      "extra-large",
    );
    await expect(reader).toHaveAttribute(
      "data-reader-line-spacing",
      "spacious",
    );
    await expect(reader).toHaveAttribute("data-reader-content-width", "wide");
    await expect(reader).toHaveAttribute("data-reader-theme", "dark");
    expect(
      await reader.evaluate((element) => ({
        colorScheme: getComputedStyle(element).colorScheme,
        inlineStyle: element.getAttribute("style"),
      })),
    ).toEqual({ colorScheme: "dark", inlineStyle: null });

    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await appearance
      .getByRole("radio", { name: "System", exact: true })
      .check();
    expect(
      await reader.evaluate((element) => ({
        colorScheme: getComputedStyle(element).colorScheme,
        transitionDuration: getComputedStyle(element).transitionDuration,
      })),
    ).toEqual({ colorScheme: "dark", transitionDuration: "0s" });
    await appearance.getByRole("radio", { name: "Light", exact: true }).check();
    await expect
      .poll(() =>
        reader.evaluate((element) => getComputedStyle(element).colorScheme),
      )
      .toBe("light");

    await page.emulateMedia({ forcedColors: "active" });
    await page.keyboard.press("Tab");
    const about = readerSettings.getByText("About", { exact: true });
    for (const control of [
      readerSettings.getByLabel("Text size"),
      appearance.getByRole("radio", { name: "Light", exact: true }),
      about,
    ]) {
      await control.focus();
      await expect(control).toBeFocused();
      const focus = await control.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          forcedColors: matchMedia("(forced-colors: active)").matches,
          outlineStyle: style.outlineStyle,
          outlineWidth: Number.parseFloat(style.outlineWidth),
        };
      });
      expect(focus.forcedColors).toBe(true);
      expect(focus.outlineStyle).not.toBe("none");
      expect(focus.outlineWidth).toBeGreaterThan(0);
    }

    // Give the summary non-default motion so a missing media rule fails.
    await page.emulateMedia({
      forcedColors: "active",
      reducedMotion: "no-preference",
    });
    const originalStyle = await about.evaluate((element: HTMLElement) => {
      const previous = element.style.cssText;
      element.style.transition = "opacity 1s";
      element.style.scrollBehavior = "smooth";
      return previous;
    });
    try {
      await expect(about).toHaveCSS("transition-duration", "1s");
      await expect(about).toHaveCSS("scroll-behavior", "smooth");
      await page.emulateMedia({
        forcedColors: "active",
        reducedMotion: "reduce",
      });
      await expect(about).toHaveCSS("transition-duration", "0s");
      await expect(about).toHaveCSS("scroll-behavior", "auto");
    } finally {
      await about.evaluate((element: HTMLElement, style) => {
        element.style.cssText = style;
      }, originalStyle);
    }
    await closeSettings(page, readerSettings);
    await page.evaluate(() => {
      const root = document.querySelector(".reader-content");
      if (root === null) {
        return;
      }
      const sentinel = document.createElement("button");
      const host = document.createElement("div");
      const leaf = document.createElement("button");
      sentinel.dataset.browserLeafSentinel = "true";
      sentinel.type = "button";
      sentinel.style.position = "absolute";
      sentinel.style.opacity = "0";
      host.className = "paragraph-leaf-host";
      leaf.className = "paragraph-leaf";
      leaf.dataset.browserLeafProbe = "true";
      leaf.dataset.leafState = "audible";
      leaf.type = "button";
      leaf.setAttribute("aria-label", "Restart paragraph 1, narrating");
      leaf.setAttribute("aria-current", "true");
      host.append(leaf);
      root.prepend(host);
      root.prepend(sentinel);
    });
    await page.locator("[data-browser-leaf-sentinel]").focus();
    await page.keyboard.press("Tab");
    const leafProbe = page.locator("[data-browser-leaf-probe]");
    await expect(leafProbe).toBeFocused();
    const forcedColorLeaf = await leafProbe.evaluate((leaf) => {
      const style = getComputedStyle(leaf);
      return {
        ariaCurrent: leaf.getAttribute("aria-current"),
        borderStyle: style.borderStyle,
        forcedColors: matchMedia("(forced-colors: active)").matches,
        minimumHeight: Number.parseFloat(style.minHeight),
        minimumWidth: Number.parseFloat(style.minWidth),
        outlineStyle: style.outlineStyle,
        outlineWidth: Number.parseFloat(style.outlineWidth),
        touchAction: style.touchAction,
      };
    });
    await page.evaluate(() => {
      document
        .querySelector("[data-browser-leaf-probe]")
        ?.parentElement?.remove();
      document.querySelector("[data-browser-leaf-sentinel]")?.remove();
    });
    expect(forcedColorLeaf).toMatchObject({
      ariaCurrent: "true",
      forcedColors: true,
      touchAction: "manipulation",
    });
    expect(forcedColorLeaf.borderStyle).not.toBe("none");
    expect(forcedColorLeaf.minimumHeight).toBeGreaterThanOrEqual(40);
    expect(forcedColorLeaf.minimumWidth).toBeGreaterThanOrEqual(40);
    expect(forcedColorLeaf.outlineStyle).not.toBe("none");
    expect(forcedColorLeaf.outlineWidth).toBeGreaterThan(0);
    await page.emulateMedia({ forcedColors: "none" });

    await expect
      .poll(() =>
        page.evaluate((key) => {
          const serialized = localStorage.getItem(key);
          return serialized === null ? null : JSON.parse(serialized);
        }, READER_PREFERENCES_STORAGE_KEY),
      )
      .toEqual({
        schemaVersion: 2,
        fontFamily: "georgia",
        textScale: "extra-large",
        lineSpacing: "spacious",
        contentWidth: "wide",
        theme: "light",
      });

    const contents = page.getByRole("button", {
      name: "Show table of contents",
    });
    const toc = page.getByRole("navigation", { name: "Table of contents" });
    await contents.click();
    await expect(toc).toBeFocused();
    await expect(toc).toHaveCSS("outline-style", "none");
    await page.keyboard.press("Escape");
    await expect(contents).toBeFocused();
    await page.emulateMedia({ forcedColors: "active" });
    await page.keyboard.press("Enter");
    await expect(toc).toBeFocused();
    await expect(toc).not.toHaveCSS("outline-style", "none");
    const backdrop = page.locator(".reader-toc-backdrop");
    const canvas = await toc.evaluate(
      (el) => getComputedStyle(el).backgroundColor,
    );
    await expect(backdrop).toHaveCSS("background-color", canvas);
    await backdrop.hover();
    await expect(backdrop).toHaveCSS("background-color", canvas);
    await page.keyboard.press("Tab");
    const closeContents = toc.getByRole("button", { name: "Close contents" });
    await expect(closeContents).toBeFocused();
    await expect(closeContents).not.toHaveCSS("outline-style", "none");
    await page.keyboard.press("Escape");
    await expect(contents).toBeFocused();
    await page.emulateMedia({ forcedColors: "none" });
    await contents.click();
    await expect(toc.getByText("Part One", { exact: true })).toBeVisible();
    await expect(toc.getByRole("button", { name: "Part One" })).toHaveCount(0);
    await page.locator(".semantic-raster-host").scrollIntoViewIfNeeded();
    const publicationImage = page.getByRole("img", {
      name: "Synthetic cover",
      exact: true,
    });
    await expect(publicationImage).toBeVisible();
    await expect(publicationImage).toHaveAttribute("src", /^blob:/u);
    expect(
      await publicationImage.evaluate((image: HTMLImageElement) => ({
        naturalWidth: image.naturalWidth,
        naturalHeight: image.naturalHeight,
      })),
    ).toEqual({ naturalWidth: 1, naturalHeight: 1 });
    expect(
      await page.evaluate(
        () =>
          (
            globalThis as typeof globalThis & {
              __voxleafRevokedObjectUrlCount: number;
            }
          ).__voxleafRevokedObjectUrlCount,
      ),
    ).toBe(0);
    await expect(page.locator(".semantic-reader")).not.toContainText(
      "images/cover.png",
    );

    await toc.getByRole("button", { name: "Continuation" }).click();
    const continuationHeading = page.getByRole("heading", {
      level: 1,
      name: "Continuation",
    });
    await expect(continuationHeading).toBeVisible();
    await expect(continuationHeading).toBeFocused();
    await expect(page).toHaveURL(`${LOCAL_ORIGIN}/`);
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (
              globalThis as typeof globalThis & {
                __voxleafRevokedObjectUrlCount: number;
              }
            ).__voxleafRevokedObjectUrlCount,
        ),
      )
      .toBeGreaterThanOrEqual(1);

    await page.getByRole("button", { name: "Previous chapter" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Opening" }),
    ).toBeFocused();
    await page.locator(".semantic-raster-host").scrollIntoViewIfNeeded();
    await expect(publicationImage).toBeVisible();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(continuationHeading).toBeFocused();

    await page.getByRole("button", { name: "Next chapter" }).click();
    await expect(
      page.getByRole("heading", { level: 2, name: "Appendix" }),
    ).toBeFocused();
    await expect(
      page.getByRole("button", { name: "Next chapter" }),
    ).toBeDisabled();
    await expect(
      page.getByRole("link", { name: "Skip to reader content" }),
    ).toHaveAttribute("href", /^#_r_/u);
    await expect(
      page.getByRole("link", { name: "Back to table of contents" }),
    ).toHaveAttribute("href", /^#_r_/u);
    await expect(page.locator(".semantic-reader a")).toHaveCount(2);
    await expect(
      page.locator(
        '.semantic-reader a[href*="opening"], .semantic-reader a[href*="continuation"], .semantic-reader a[href*="appendix"]',
      ),
    ).toHaveCount(0);
    await expect(page.getByText("private-navigation-smoke.epub")).toHaveCount(
      0,
    );
    await page.getByRole("button", { name: "Previous chapter" }).click();
    await expect(continuationHeading).toBeFocused();
    await expect(
      page.locator(".semantic-document code", {
        hasText: "synthetic_unbroken_code_token_",
      }),
    ).toBeVisible();

    await expect
      .poll(() =>
        page.evaluate((key) => localStorage.getItem(key), TEST_STORAGE_KEY),
      )
      .toBeNull();
    await page.evaluate(({ key, value }) => localStorage.setItem(key, value), {
      key: TEST_STORAGE_KEY,
      value: "controlled",
    });
    await expect
      .poll(() =>
        page.evaluate((key) => localStorage.getItem(key), TEST_STORAGE_KEY),
      )
      .toBe("controlled");

    for (const viewport of [
      { width: 1_280, height: 720 },
      { width: 768, height: 720 },
      { width: 320, height: 640 },
      { width: 360, height: 640 },
    ]) {
      await page.setViewportSize(viewport);
      const layout = await shell.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        const reader = document.querySelector(".semantic-reader");
        const article = document.querySelector(".semantic-document");
        const note = document.querySelector(".browser-listening-note");
        const longCode = document.querySelector(".semantic-document code");
        const targetBounds = [reader, article, note, longCode].flatMap(
          (target) => (target === null ? [] : [target.getBoundingClientRect()]),
        );
        return {
          left: bounds.left,
          right: bounds.right,
          documentWidth: document.documentElement.scrollWidth,
          viewportWidth: window.innerWidth,
          targetsWithinViewport: targetBounds.every(
            (target) =>
              target.left >= -0.5 && target.right <= window.innerWidth + 0.5,
          ),
        };
      });

      expect(layout.left).toBeGreaterThanOrEqual(-0.5);
      expect(layout.right).toBeLessThanOrEqual(layout.viewportWidth + 0.5);
      expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewportWidth);
      expect(layout.targetsWithinViewport).toBe(true);
    }

    await page.setViewportSize({ width: 640, height: 720 });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });
    const zoomedLayout = await page.evaluate(() => ({
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
      articleRight:
        document.querySelector(".semantic-document")?.getBoundingClientRect()
          .right ?? Number.POSITIVE_INFINITY,
    }));
    expect(zoomedLayout.documentWidth).toBeLessThanOrEqual(
      zoomedLayout.viewportWidth,
    );
    expect(zoomedLayout.articleRight).toBeLessThanOrEqual(
      zoomedLayout.viewportWidth + 0.5,
    );
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "";
    });
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );

    const stableChromeBeforeScroll = await page.evaluate(() => {
      const bounds = (selector: string): number => {
        const element = document.querySelector(selector);
        return element?.getBoundingClientRect().top ?? Number.NaN;
      };
      return {
        application: bounds(".application-bar"),
        publication: bounds(".publication-header"),
        note: bounds(".browser-listening-note"),
      };
    });
    await readerViewport.focus();
    await page.keyboard.press("End");
    await expect
      .poll(() => readerViewport.evaluate((element) => element.scrollTop))
      .toBeGreaterThan(0);
    const viewportBounds = await readerViewport.boundingBox();
    if (viewportBounds !== null) {
      await page.mouse.move(
        viewportBounds.x + viewportBounds.width / 2,
        viewportBounds.y + viewportBounds.height / 2,
      );
      await page.mouse.wheel(0, -120);
    }
    await readerViewport.dispatchEvent("touchstart", {
      touches: [],
      changedTouches: [],
      targetTouches: [],
    });
    expect(
      await page.evaluate((before) => {
        const bounds = (selector: string): number => {
          const element = document.querySelector(selector);
          return element?.getBoundingClientRect().top ?? Number.NaN;
        };
        return {
          applicationStable:
            Math.abs(bounds(".application-bar") - before.application) < 0.5,
          publicationStable:
            Math.abs(bounds(".publication-header") - before.publication) < 0.5,
          noteStable:
            Math.abs(bounds(".browser-listening-note") - before.note) < 0.5,
          applicationScrollTop: window.scrollY,
          readerScrollOwnerCount: document.querySelectorAll(
            '[data-reader-scroll-owner="true"]',
          ).length,
        };
      }, stableChromeBeforeScroll),
    ).toEqual({
      applicationStable: true,
      publicationStable: true,
      noteStable: true,
      applicationScrollTop: 0,
      readerScrollOwnerCount: 1,
    });

    expect(await readSpeechPreferences()).toEqual(savedSpeechPreferences);
    await fileInput.setInputFiles({
      name: "synthetic-reopen.epub",
      mimeType: "application/epub+zip",
      buffer: Buffer.from(publicationBytes),
    });
    await expect(listeningNote).toBeVisible();
    await expect(
      page.locator(".product-narration, [data-narration-action]"),
    ).toHaveCount(0);
    expect(await readSpeechPreferences()).toEqual(savedSpeechPreferences);

    await page.evaluate(
      (key) => localStorage.removeItem(key),
      TEST_STORAGE_KEY,
    );
    await expect
      .poll(() =>
        page.evaluate((key) => localStorage.getItem(key), TEST_STORAGE_KEY),
      )
      .toBeNull();
    expect(unexpectedRequestCount).toBe(0);
  } finally {
    if (!page.isClosed() && page.url().startsWith(LOCAL_ORIGIN)) {
      await page.evaluate(
        (keys) => {
          for (const key of keys) {
            localStorage.removeItem(key);
          }
        },
        [
          TEST_STORAGE_KEY,
          READER_POSITIONS_STORAGE_KEY,
          READER_PREFERENCES_STORAGE_KEY,
          ...speechKeys,
        ],
      );
    }
    await context.unroute("**/*");
  }
});
