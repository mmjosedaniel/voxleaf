import { assert } from "./diagnostics.mjs";
import { injectNativeFile } from "./reader-controls.mjs";

export function createStartupReaderChecks({
  waitForCondition,
  openReaderSettings,
  closeReaderSettings,
  openReaderContents,
  WEBDRIVER_ENTER,
  observeSavedPositionRestoration,
  replaceNativePublicationForCleanup,
  restoreNativeImageCheckpoint,
}) {
  async function openStartupPublication(
    driver,
    fixturePath,
    setStage,
    exerciseNarrationLanguagePreference,
  ) {
    setStage("synthetic file injection");
    const fileInput = await driver.findElement('input[type="file"]');
    await driver.sendKeys(fileInput, fixturePath);
    setStage("synthetic publication settlement");
    await waitForCondition(
      driver,
      `const status = document.querySelector('[role="status"]');
       return status !== null &&
         status.textContent !== "Validating and opening the selected EPUB.";`,
    );
    const openStatus = await driver.execute(
      `return document.querySelector('[role="status"]')?.textContent ?? "";`,
    );
    const failureStageByStatus = Object.freeze({
      "That EPUB exceeds VoxLeaf's safe processing limits.":
        "synthetic resource-limit result",
      "That EPUB uses features VoxLeaf does not support yet.":
        "synthetic unsupported result",
      "That file is not a valid supported EPUB.": "synthetic invalid result",
      "This EPUB has no supported readable content.": "synthetic empty result",
      "VoxLeaf could not open that EPUB because of an internal failure.":
        "synthetic internal-failure result",
      "VoxLeaf could not read that local file.":
        "synthetic read-failure result",
    });

    if (openStatus !== "The EPUB opened successfully.") {
      setStage(
        failureStageByStatus[openStatus] ?? "synthetic unexpected result",
      );
      throw new Error("Native synthetic publication did not open.");
    }

    setStage("synthetic publication readiness");
    await waitForCondition(
      driver,
      `return Array.from(document.querySelectorAll("h2")).some(
         (heading) =>
           heading.textContent === "Synthetic EPUB version equivalence" &&
           heading.getClientRects().length > 0,
       );`,
    );
    setStage("native bilingual narration preference");
    await openReaderSettings(driver);
    await exerciseNarrationLanguagePreference(driver, "es");
    await closeReaderSettings(driver);
    setStage("synthetic raster image presentation");
    await driver.execute(
      `document.querySelector(".semantic-raster-host")
         ?.scrollIntoView({ block: "center" });
       return true;`,
    );
    await waitForCondition(
      driver,
      `const image = document.querySelector('img[alt="Synthetic cover"]');
       return image !== null && image.getClientRects().length > 0;`,
    );
    const imageObservation = await driver.execute(
      `const image = document.querySelector('img[alt="Synthetic cover"]');
       return {
         sourceIsLocalObjectUrl: image?.src.startsWith("blob:") === true,
         naturalWidth: image?.naturalWidth ?? 0,
         naturalHeight: image?.naturalHeight ?? 0,
       };`,
    );
    assert(
      imageObservation?.sourceIsLocalObjectUrl === true &&
        imageObservation.naturalWidth === 1 &&
        imageObservation.naturalHeight === 1,
      "Native publication raster image did not decode from a local object URL.",
    );

    setStage("synthetic selection cleanup");
    assert(
      (await driver.execute(
        `return document.querySelector('input[type="file"]')?.value ?? "";`,
      )) === "",
      "Native application did not clear the synthetic file selection.",
    );
    assert(
      (await driver.execute(
        `return document.body.textContent?.includes("synthetic.epub") ?? false;`,
      )) === false,
      "Native application exposed the synthetic fixture filename.",
    );
  }
  async function seedRestoration(driver, setStage) {
    setStage("synthetic restoration seed navigation");
    await openReaderContents(driver);
    const restorationSeedLinks = await driver.findElements(
      "button.reader-toc-link",
    );
    assert(
      restorationSeedLinks.length >= 2,
      "Native application did not persist the synthetic continuation locator.",
    );
    await driver.sendKeys(restorationSeedLinks[1], WEBDRIVER_ENTER);
    await waitForCondition(
      driver,
      `return Array.from(document.querySelectorAll("h1")).some(
         (heading) =>
           heading.textContent === "Continuation" &&
           heading.getClientRects().length > 0,
       );`,
    );
    await waitForCondition(
      driver,
      `const serialized = localStorage.getItem("voxleaf.reader.positions");
       if (serialized === null) {
         return false;
       }
       const envelope = JSON.parse(serialized);
       return envelope?.states?.[0]?.locator?.spineItemIndex === 1;`,
    );
  }
  async function verifyRestoration(
    driver,
    { fixturePath, dismissalFixturePath },
    setStage,
  ) {
    setStage("synthetic restart file injection");
    const restartFileInput = await driver.findElement('input[type="file"]');
    await driver.execute(
      `document.querySelector('input[type="file"]')
         ?.focus({ preventScroll: true });
       return true;`,
    );
    await driver.sendKeys(restartFileInput, fixturePath);
    setStage("synthetic saved-position restoration");
    const restorationObservation =
      await observeSavedPositionRestoration(driver);
    if (restorationObservation?.status === "pending") {
      setStage(
        restorationObservation.savedContinuation &&
          restorationObservation.continuationVisible &&
          restorationObservation.readerBusy
          ? restorationObservation.continuationAligned
            ? "synthetic restoration pending after destination alignment"
            : restorationObservation.documentScrolled
              ? "synthetic restoration pending after destination adjustment"
              : "synthetic restoration pending before destination alignment"
          : "synthetic restoration pending before destination materialization",
      );
      throw new Error("Native saved-position restoration remained pending.");
    }
    if (restorationObservation?.status !== "exact") {
      setStage(
        restorationObservation?.savedContinuation === true
          ? "synthetic saved-position restoration result"
          : "synthetic saved-position persistence result",
      );
      throw new Error(
        "Native saved-position restoration reached an unexpected safe state.",
      );
    }
    assert(
      (await driver.execute(
        `return Array.from(document.querySelectorAll("h1")).some(
           (heading) =>
             heading.textContent === "Continuation" &&
             heading.getClientRects().length > 0,
         );`,
      )) === true,
      "Native application did not restore the synthetic continuation locator.",
    );
    assert(
      (await driver.execute(
        `return document.activeElement ===
           document.querySelector('input[type="file"]');`,
      )) === true,
      "Native saved-position restoration moved keyboard focus.",
    );
    assert(
      (await driver.execute(
        `const reader = document.querySelector(".semantic-reader");
         const serialized = localStorage.getItem(
           "voxleaf.reader.preferences",
         );
         if (!(reader instanceof HTMLElement) || serialized === null) {
           return false;
         }
         const preferences = JSON.parse(serialized);
         return preferences?.schemaVersion === 2 &&
           preferences?.fontFamily === "georgia" &&
           preferences?.textScale === "extra-large" &&
           preferences?.lineSpacing === "spacious" &&
           preferences?.contentWidth === "narrow" &&
           preferences?.theme === "system" &&
           reader.dataset.readerFontFamily === "georgia" &&
           reader.dataset.readerTextScale === "extra-large" &&
           reader.dataset.readerLineSpacing === "spacious" &&
           reader.dataset.readerContentWidth === "narrow" &&
           reader.dataset.readerTheme === "system" &&
           document.documentElement.scrollWidth <= window.innerWidth;`,
      )) === true,
      "Native reader preferences were not persisted or restored.",
    );

    setStage("synthetic publication replacement cleanup");
    await replaceNativePublicationForCleanup(driver, dismissalFixturePath);
    assert(
      (await driver.findElements('img[alt="Synthetic cover"]')).length === 0,
      "Native publication raster image remained mounted after close.",
    );
  }
  async function verifyRestartImages(
    driver,
    {
      orientedFixturePath,
      dismissalFixturePath,
      imageLifecyclePath,
      imageLifecycleLocator,
    },
    setStage,
  ) {
    setStage(
      "SAC-09 / R8-01 / RIA-02 oriented and density raster decode and release",
    );
    await injectNativeFile(driver, orientedFixturePath);
    for (const [alt, width, height] of [
      ["Synthetic orientation six", 2, 3],
      ["Synthetic orientation eight", 2, 3],
      ["Synthetic PNG orientation six", 2, 3],
      ["Synthetic PNG orientation eight", 2, 3],
      ["Synthetic density", 2, 1],
      ["Synthetic density six", 1, 2],
    ]) {
      await waitForCondition(
        driver,
        `const target = document.querySelector('img[alt="${alt}"]') ??
          document.querySelector('[role="img"][aria-label^="${alt}."]');
        if (target === null) return false;
        target.scrollIntoView({ block: "center" });
        return true;`,
      );
      await waitForCondition(
        driver,
        `const image = document.querySelector('img[alt="${alt}"]');
        return image !== null && image.src.startsWith("blob:") && image.naturalWidth === ${width} && image.naturalHeight === ${height};`,
      );
    }
    setStage("R8-04 / R8-06 native focus ownership");
    assert(
      await driver.execute(`
          const link = document.querySelector('.reader-return-link');
          if (!link) return false;
          link.click(); return true;
        `),
      "Native contents return link missing.",
    );
    await waitForCondition(
      driver,
      `return document.activeElement?.matches('.reader-toc') === true;`,
    );
    assert(
      await driver.execute(`
          const link = document.querySelector('.reader-return-link');
          link.focus(); link.click();
          return document.activeElement?.matches('.reader-toc') === true;
        `),
      "Native already-open contents did not regain focus.",
    );
    await openReaderSettings(driver);
    assert(
      await driver.execute(`
          document.querySelector('.semantic-document')?.focus();
          return document.querySelector('[role="dialog"]')?.contains(document.activeElement) === true;
        `),
      "Native Settings allowed programmatic focus escape.",
    );
    await closeReaderSettings(driver);
    assert(
      await driver.execute(
        `return document.activeElement?.textContent?.trim() === 'Settings';`,
      ),
      "Native Settings trigger focus was not restored.",
    );
    await replaceNativePublicationForCleanup(driver, dismissalFixturePath);
    assert(
      (await driver.findElements('img[alt*="orientation"]')).length === 0,
      "Native oriented raster image remained mounted after close.",
    );

    setStage("RPI-01 native exact checkpoint after process restart");
    await restoreNativeImageCheckpoint(
      driver,
      imageLifecyclePath,
      imageLifecycleLocator,
    );
    await replaceNativePublicationForCleanup(driver, dismissalFixturePath);
  }
  return {
    openStartupPublication,
    seedRestoration,
    verifyRestoration,
    verifyRestartImages,
  };
}
