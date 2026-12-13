import { pngExifChunk, syntheticPngBytes } from "../fixtures/png-fixture";
import {
  jpegDensityExifSegment,
  syntheticJpegBytes,
} from "../fixtures/jpeg-fixture";
import { expect, test } from "@playwright/test";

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
  const fixtureModule = (await import(
    new URL(
      "../../../../packages/epub/test-support/epub-fixture.ts",
      import.meta.url,
    ).href
  )) as { buildPrimaryStartEpubFixture(): Promise<Uint8Array> };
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
  const fixtureModuleUrl = new URL(
    "../../../../packages/epub/test-support/epub-fixture.ts",
    import.meta.url,
  );
  const fixtureModule = (await import(fixtureModuleUrl.href)) as {
    buildReaderNavigationEpubFixture(): Promise<Uint8Array>;
  };
  return fixtureModule.buildReaderNavigationEpubFixture();
}

async function buildEpub2EquivalenceFixture(): Promise<Uint8Array> {
  const fixtureModuleUrl = new URL(
    "../../../../packages/epub/test-support/epub-fixture.ts",
    import.meta.url,
  );
  const fixtureModule = (await import(fixtureModuleUrl.href)) as {
    buildEpubVersionEquivalenceFixture(
      version: "2.0" | "3.0",
    ): Promise<Uint8Array>;
  };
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

test("controls the browser boundary and exposes the local EPUB open shell", async ({
  context,
  page,
}) => {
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
    [
      TEST_STORAGE_KEY,
      READER_POSITIONS_STORAGE_KEY,
      READER_PREFERENCES_STORAGE_KEY,
      NARRATION_LANGUAGE_STORAGE_KEY,
      NARRATION_PLAYBACK_STORAGE_KEY,
      NARRATION_START_STORAGE_KEY,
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
    const narrationCompatibility = initialSettings.locator(
      ".hardware-compatibility-narration",
    );
    const deviceCompatibility = initialSettings.locator(
      ".hardware-compatibility-device",
    );
    await expect(deviceCompatibility.locator("..")).toHaveAttribute(
      "data-compatibility-status",
      "failed",
    );
    await expect(
      deviceCompatibility.getByText(
        "The local narration compatibility check failed.",
      ),
    ).toBeVisible();
    await expect(
      deviceCompatibility.getByRole("button", {
        name: "Check compatibility again",
      }),
    ).toBeVisible();
    await expect(
      narrationCompatibility.getByRole("group", {
        name: "Narration language",
      }),
    ).toBeVisible();
    await expect(
      narrationCompatibility.getByRole("radio", { name: "English" }),
    ).toBeChecked();
    await narrationCompatibility
      .getByRole("radio", { name: "Spanish" })
      .click();
    await expect(
      narrationCompatibility.getByText(
        "No evaluated local narration profile is available for Spanish.",
      ),
    ).toHaveAttribute("aria-live", "polite");
    await expect
      .poll(() =>
        page.evaluate(
          (key) => JSON.parse(localStorage.getItem(key) ?? "null"),
          NARRATION_LANGUAGE_STORAGE_KEY,
        ),
      )
      .toEqual({ schemaVersion: 2, language: "es" });
    await narrationCompatibility
      .getByRole("button", { name: "Reset narration settings" })
      .click();
    await expect(
      narrationCompatibility.getByRole("radio", { name: "English" }),
    ).toBeChecked();
    await expect
      .poll(() =>
        page.evaluate(
          (key) => JSON.parse(localStorage.getItem(key) ?? "null"),
          NARRATION_LANGUAGE_STORAGE_KEY,
        ),
      )
      .toEqual({ schemaVersion: 2, language: "en" });
    await expect
      .poll(() =>
        page.evaluate(
          (key) => JSON.parse(localStorage.getItem(key) ?? "null"),
          NARRATION_START_STORAGE_KEY,
        ),
      )
      .toEqual({
        schemaVersion: 1,
        mode: "quick",
        preparedTargetMs: 60_000,
      });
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
    const playbackSpeed = page.getByRole("combobox", {
      name: "Playback speed",
    });
    await expect(playbackSpeed).toBeEnabled();
    await expect(playbackSpeed).toHaveValue("100");
    await expect(playbackSpeed.getByRole("option")).toHaveCount(6);
    await playbackSpeed.selectOption("75");
    await expect(playbackSpeed).toHaveValue("75");
    await expect
      .poll(() =>
        page.evaluate(
          (key) => JSON.parse(localStorage.getItem(key) ?? "null"),
          NARRATION_PLAYBACK_STORAGE_KEY,
        ),
      )
      .toEqual({ schemaVersion: 1, playbackRatePercent: 75 });
    const narrationDetail = page.getByRole("button", {
      name: "Show narration details",
    });
    await expect(narrationDetail).toHaveAttribute("aria-expanded", "false");
    const narrationPhase = await page
      .locator(".product-narration")
      .getAttribute("data-narration-phase");
    await narrationDetail.click();
    await expect(
      page.getByRole("button", { name: "Hide narration details" }),
    ).toHaveAttribute("aria-expanded", "true");
    await page.getByRole("button", { name: "Hide narration details" }).click();
    await expect(page.locator(".product-narration")).toHaveAttribute(
      "data-narration-phase",
      narrationPhase ?? "idle",
    );
    const readerSettings = await openSettings(page);
    const appearance = readerSettings.getByRole("group", {
      name: "Appearance",
    });
    await expect(appearance).toBeVisible();
    await expect(readerSettings.getByLabel("Text size")).toHaveValue(
      "standard",
    );
    await expect(readerSettings.getByLabel("Line spacing")).toHaveValue(
      "comfortable",
    );
    await expect(readerSettings.getByLabel("Content width")).toHaveValue(
      "standard",
    );
    await expect(readerSettings.getByLabel("Theme")).toHaveValue("system");
    await expect(reader).toHaveAttribute("data-reader-mode", "continuous");

    await readerSettings.getByLabel("Text size").selectOption("extra-large");
    await readerSettings.getByLabel("Line spacing").selectOption("spacious");
    await readerSettings.getByLabel("Content width").selectOption("wide");
    await readerSettings.getByLabel("Theme").selectOption("dark");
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
    await readerSettings.getByLabel("Theme").selectOption("system");
    expect(
      await reader.evaluate((element) => ({
        colorScheme: getComputedStyle(element).colorScheme,
        transitionDuration: getComputedStyle(element).transitionDuration,
      })),
    ).toEqual({ colorScheme: "dark", transitionDuration: "0s" });
    await readerSettings.getByLabel("Theme").selectOption("light");
    await expect
      .poll(() =>
        reader.evaluate((element) => getComputedStyle(element).colorScheme),
      )
      .toBe("light");

    await page.emulateMedia({ forcedColors: "active" });
    await readerSettings.getByLabel("Text size").focus();
    const forcedColorFocus = await page
      .getByRole("dialog", { name: "Settings" })
      .getByLabel("Text size")
      .evaluate((element) => ({
        forcedColors: matchMedia("(forced-colors: active)").matches,
        outlineStyle: getComputedStyle(element).outlineStyle,
        outlineWidth: Number.parseFloat(getComputedStyle(element).outlineWidth),
      }));
    expect(forcedColorFocus.forcedColors).toBe(true);
    expect(forcedColorFocus.outlineStyle).not.toBe("none");
    expect(forcedColorFocus.outlineWidth).toBeGreaterThan(0);
    await readerSettings
      .getByRole("button", { name: "Check compatibility again" })
      .focus();
    const compatibilityForcedColorFocus = await readerSettings
      .getByRole("button", { name: "Check compatibility again" })
      .evaluate((element) => ({
        forcedColors: matchMedia("(forced-colors: active)").matches,
        outlineStyle: getComputedStyle(element).outlineStyle,
        outlineWidth: Number.parseFloat(getComputedStyle(element).outlineWidth),
      }));
    expect(compatibilityForcedColorFocus.forcedColors).toBe(true);
    expect(compatibilityForcedColorFocus.outlineStyle).not.toBe("none");
    expect(compatibilityForcedColorFocus.outlineWidth).toBeGreaterThan(0);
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
      leaf.setAttribute("aria-label", "Narrating this paragraph");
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
        schemaVersion: 1,
        textScale: "extra-large",
        lineSpacing: "spacious",
        contentWidth: "wide",
        theme: "light",
      });

    await page.getByRole("button", { name: "Show table of contents" }).click();
    const toc = page.getByRole("navigation", { name: "Table of contents" });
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
        const controls = document.querySelector(".reader-preferences");
        const longCode = document.querySelector(".semantic-document code");
        const targetBounds = [reader, article, controls, longCode].flatMap(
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
        narration: bounds(".product-narration"),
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
          narrationStable:
            Math.abs(bounds(".product-narration") - before.narration) < 0.5,
          applicationScrollTop: window.scrollY,
          readerScrollOwnerCount: document.querySelectorAll(
            '[data-reader-scroll-owner="true"]',
          ).length,
        };
      }, stableChromeBeforeScroll),
    ).toEqual({
      applicationStable: true,
      publicationStable: true,
      narrationStable: true,
      applicationScrollTop: 0,
      readerScrollOwnerCount: 1,
    });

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
          NARRATION_LANGUAGE_STORAGE_KEY,
          NARRATION_START_STORAGE_KEY,
        ],
      );
    }
    await context.unroute("**/*");
  }
});

test("R8-01 observes actual PNG eXIf decoder dimensions", async ({ page }) => {
  await page.goto("/");
  for (const littleEndian of [true, false]) {
    const dimensions = await page.evaluate(
      async (bytes) => {
        const url = URL.createObjectURL(
          new Blob([new Uint8Array(bytes)], { type: "image/png" }),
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
      Array.from(syntheticPngBytes(pngExifChunk(6, littleEndian))),
    );
    expect(dimensions).toEqual([2, 3]);
  }
});
