import console from "node:console";
import { measureReaderReflowAtPassage } from "../reader-reflow-measurement.mjs";
import { externalResourceCountScript } from "../resource-observation.mjs";

const MEBIBYTE = 1_048_576;

export function createReaderPerformance({
  assert,
  waitForCondition,
  delay,
  openReaderSettings,
  closeReaderSettings,
  installNativeResourceInstrumentation,
  nativeResourceInstrumentation,
  replaceNativePublicationForCleanup,
  openReaderContents,
  nativeMemorySnapshot,
  memoryDelta,
  rounded,
  inspectPerformanceLogs,
  OBSERVATION_WINDOW_MS,
  NATIVE_REFLOW_LIMIT_MS = 250,
  NATIVE_BATCH_SCRIPT_LIMIT_MS = 16,
  NATIVE_TARGET_READY_LIMIT_MS = 1_000,
  NATIVE_TOTAL_RENDER_LIMIT_MS = 1_000,
  NATIVE_LIVE_DOM_NODE_LIMIT = 80_000,
  NATIVE_COMBINED_WORKING_SET_LIMIT_BYTES = 208 * MEBIBYTE,
  NATIVE_RESOURCE_STRESS_CYCLES = 6,
  NATIVE_RESOURCE_HEAP_GROWTH_LIMIT_BYTES = 8 * MEBIBYTE,
  NATIVE_RESOURCE_WORKING_SET_GROWTH_LIMIT_BYTES = 32 * MEBIBYTE,
}) {
  async function beginNativeRenderInstrumentation(driver) {
    const startedAt = await driver.execute(
      `const originalRequestAnimationFrame =
       globalThis.__voxleafNativeOriginalRequestAnimationFrame ??
       globalThis.requestAnimationFrame.bind(globalThis);
     if (globalThis.__voxleafNativeOriginalRequestAnimationFrame === undefined) {
       Object.defineProperty(
         globalThis,
         "__voxleafNativeOriginalRequestAnimationFrame",
         { configurable: false, value: originalRequestAnimationFrame },
       );
       globalThis.requestAnimationFrame = (callback) =>
         originalRequestAnimationFrame((timestamp) => {
           const instrumentation =
             globalThis.__voxleafNativeRenderInstrumentation;
           const callbackStartedAt = performance.now();
           if (instrumentation?.active === true) {
             instrumentation.pendingBatchStartedAt = callbackStartedAt;
           }
           callback(timestamp);
           if (instrumentation?.active === true) {
             instrumentation.callbackDurations.push(
               performance.now() - callbackStartedAt,
             );
           }
         });
     }
     globalThis.__voxleafNativeRenderObserver?.disconnect();
     const instrumentation = {
       active: true,
       selectionStartedAt: performance.now(),
       firstContentAt: 0,
       completeAt: 0,
       callbackDurations: [],
       pendingBatchStartedAt: 0,
       batchCommitDurations: [],
       previousRenderedBlocks: 0,
     };
     Object.defineProperty(
       globalThis,
       "__voxleafNativeRenderInstrumentation",
       { configurable: true, value: instrumentation },
     );
     const observeProgress = () => {
       const article = document.querySelector(".semantic-document");
       const renderedBlocks = article?.children.length ?? 0;
       if (renderedBlocks > 0 && instrumentation.firstContentAt === 0) {
         instrumentation.firstContentAt = performance.now();
       }
       if (
         renderedBlocks === 10000 &&
         document.querySelector(".reader-rendering-status") === null
       ) {
         instrumentation.completeAt = performance.now();
       }
       if (
         renderedBlocks > instrumentation.previousRenderedBlocks &&
         instrumentation.previousRenderedBlocks > 0 &&
         instrumentation.pendingBatchStartedAt > 0
       ) {
         instrumentation.batchCommitDurations.push(
           performance.now() - instrumentation.pendingBatchStartedAt,
         );
         instrumentation.pendingBatchStartedAt = 0;
       }
       instrumentation.previousRenderedBlocks = renderedBlocks;
     };
     const observer = new MutationObserver(observeProgress);
     observer.observe(document.body, { childList: true, subtree: true });
     Object.defineProperty(
       globalThis,
       "__voxleafNativeRenderObserver",
       { configurable: true, value: observer },
     );
     return instrumentation.selectionStartedAt;`,
    );
    assert(
      Number.isFinite(startedAt),
      "Native reader performance metrics were unavailable.",
    );
    return startedAt;
  }

  async function finishNativeRenderInstrumentation(driver) {
    const measurement = await driver.execute(
      `const instrumentation =
       globalThis.__voxleafNativeRenderInstrumentation;
     globalThis.__voxleafNativeRenderObserver?.disconnect();
     if (instrumentation === undefined) {
       return undefined;
     }
     instrumentation.active = false;
     return {
       selectionStartedAt: instrumentation.selectionStartedAt,
       firstContentAt: instrumentation.firstContentAt,
       completeAt: instrumentation.completeAt,
       callbackDurations: [...instrumentation.callbackDurations],
       batchCommitDurations: [...instrumentation.batchCommitDurations],
     };`,
    );
    assert(
      measurement !== undefined &&
        measurement.firstContentAt > measurement.selectionStartedAt &&
        measurement.completeAt > measurement.firstContentAt,
      "Native reader performance metrics were unavailable.",
    );
    return measurement;
  }

  async function runNativeReaderPerformanceBenchmark(
    driver,
    fixtures,
    rootProcessId,
    setStage,
  ) {
    setStage("native reader performance instrumentation");
    await driver.setWindowRect(1_280, 720);
    await installNativeResourceInstrumentation(driver);
    await driver.execute(
      `localStorage.removeItem("voxleaf.reader.positions");
     localStorage.removeItem("voxleaf.reader.preferences");
     return true;`,
    );
    setStage("native reader baseline memory measurement");
    const baseline = await nativeMemorySnapshot(
      driver,
      rootProcessId,
      setStage,
      "native reader baseline",
    );

    setStage("native exact-limit render measurement");
    await beginNativeRenderInstrumentation(driver);
    const exactInput = await driver.findElement('input[type="file"]');
    await driver.sendKeys(exactInput, fixtures.exact);
    await waitForCondition(
      driver,
      `const article = document.querySelector(".semantic-document");
     return article !== null && article.children.length >= 250;`,
    );
    await openReaderContents(driver);
    const deepTargetLinks = await driver.execute(
      `return document.querySelectorAll("button.reader-toc-link").length;`,
    );
    assert(
      deepTargetLinks >= 2,
      "Native reader performance metrics were unavailable.",
    );
    const targetStartedAt = await driver.execute(`return performance.now();`);
    await driver.execute(
      `document.querySelectorAll("button.reader-toc-link")[1]?.click();
     return true;`,
    );
    await waitForCondition(
      driver,
      `return Array.from(document.querySelectorAll("h2")).some(
       (heading) =>
         heading.textContent === "Deep target" &&
         document.activeElement === heading,
     );`,
    );
    const targetReadyMs =
      (await driver.execute(`return performance.now();`)) - targetStartedAt;
    await waitForCondition(
      driver,
      `const article = document.querySelector(".semantic-document");
     return article?.children.length === 10000 &&
       document.querySelector(".reader-rendering-status") === null;`,
    );
    const renderInstrumentation =
      await finishNativeRenderInstrumentation(driver);
    const exactFinal = await nativeMemorySnapshot(
      driver,
      rootProcessId,
      setStage,
      "native exact-limit final",
    );
    const exactMemoryDelta = memoryDelta(baseline, exactFinal);
    const maximumBatchScriptMs = Math.max(
      0,
      ...renderInstrumentation.batchCommitDurations,
    );
    const maximumSchedulerCallbackMs = Math.max(
      0,
      ...renderInstrumentation.callbackDurations,
    );
    const selectionToFirstContentMs =
      renderInstrumentation.firstContentAt -
      renderInstrumentation.selectionStartedAt;
    const incrementalAppendMs =
      renderInstrumentation.completeAt - renderInstrumentation.firstContentAt;
    await driver.execute(
      `return (${measureReaderReflowAtPassage.toString()})({
        readingLineInset: 24,
        limitMs: ${NATIVE_REFLOW_LIMIT_MS},
        prepare: true,
      });`,
    );
    await openReaderSettings(driver);
    const preferenceReflowMs = await driver.execute(
      `return (${measureReaderReflowAtPassage.toString()})({
        readingLineInset: 24,
        limitMs: ${NATIVE_REFLOW_LIMIT_MS},
      });`,
    );
    await closeReaderSettings(driver);
    setStage("native exact-limit assertions");
    assert(
      maximumBatchScriptMs <= NATIVE_BATCH_SCRIPT_LIMIT_MS &&
        targetReadyMs <= NATIVE_TARGET_READY_LIMIT_MS &&
        incrementalAppendMs <= NATIVE_TOTAL_RENDER_LIMIT_MS &&
        preferenceReflowMs <= NATIVE_REFLOW_LIMIT_MS &&
        exactMemoryDelta.domNodes <= NATIVE_LIVE_DOM_NODE_LIMIT &&
        exactMemoryDelta.workingSetBytes <=
          NATIVE_COMBINED_WORKING_SET_LIMIT_BYTES,
      "Native reader exceeded the approved performance limits.",
    );
    await replaceNativePublicationForCleanup(driver, fixtures.dismissal);
    await delay(OBSERVATION_WINDOW_MS);
    const exactClosedResources = await nativeResourceInstrumentation(driver);
    assert(
      exactClosedResources.activeIntersectionObservers === 0 &&
        exactClosedResources.activeObjectUrls === 0 &&
        exactClosedResources.activeResizeObservers === 0,
      "Native reader resources remained active after close.",
    );

    const closedSnapshots = [];
    const cycleReports = [];
    for (let cycle = 0; cycle < NATIVE_RESOURCE_STRESS_CYCLES; cycle += 1) {
      setStage(`native reader resource cycle ${String(cycle + 1)}`);
      const openStartedAt = await driver.execute(`return performance.now();`);
      const fileInput = await driver.findElement('input[type="file"]');
      await driver.sendKeys(fileInput, fixtures.representative);
      await waitForCondition(
        driver,
        `return document.querySelector(".semantic-document") !== null &&
         document.querySelector(".open-status")?.textContent !==
           "Validating and opening the selected EPUB." &&
         document.querySelector(".open-status")?.textContent !==
           "Restoring saved reader state.";`,
      );
      const openMs =
        (await driver.execute(`return performance.now();`)) - openStartedAt;
      if (cycle > 0) {
        assert(
          (await driver.execute(
            `return document.querySelector(".open-status")?.textContent ===
             "Reading position restored.";`,
          )) === true && openMs <= NATIVE_TARGET_READY_LIMIT_MS,
          "Native reader exceeded the approved performance limits.",
        );
      }

      await openReaderContents(driver);
      const tocLinks = await driver.execute(
        `return document.querySelectorAll("button.reader-toc-link").length;`,
      );
      assert(
        tocLinks >= 2,
        "Native reader performance metrics were unavailable.",
      );
      await driver.execute(
        `document.querySelectorAll("button.reader-toc-link")[0]?.click();
       return true;`,
      );
      await waitForCondition(
        driver,
        `return Array.from(document.querySelectorAll("h1")).some(
         (heading) => heading.textContent === "Opening",
       );`,
      );
      await driver.execute(
        `document.querySelector(".semantic-raster-host")
         ?.scrollIntoView({ block: "center" });
       return true;`,
      );
      await waitForCondition(
        driver,
        `const image = document.querySelector('img[alt="Synthetic cover"]');
       return image !== null &&
         image.src.startsWith("blob:") &&
         image.getClientRects().length > 0;`,
      );

      const chapterStartedAt = await driver.execute(
        `return performance.now();`,
      );
      await openReaderContents(driver);
      await driver.execute(
        `document.querySelectorAll("button.reader-toc-link")[1]?.click();
       return true;`,
      );
      await waitForCondition(
        driver,
        `return Array.from(document.querySelectorAll("h1")).some(
         (heading) =>
           heading.textContent === "Continuation" &&
           document.activeElement === heading,
       );`,
      );
      const chapterMs =
        (await driver.execute(`return performance.now();`)) - chapterStartedAt;
      assert(
        chapterMs <= NATIVE_TARGET_READY_LIMIT_MS,
        "Native reader exceeded the approved performance limits.",
      );
      await waitForCondition(
        driver,
        `const serialized = localStorage.getItem("voxleaf.reader.positions");
       if (serialized === null) {
         return false;
       }
       try {
         return JSON.parse(serialized)?.states?.[0]?.locator
           ?.spineItemIndex === 1;
       } catch {
         return false;
       }`,
      );

      await replaceNativePublicationForCleanup(driver, fixtures.dismissal);
      await delay(OBSERVATION_WINDOW_MS);
      const settledResources = await nativeResourceInstrumentation(driver);
      assert(
        settledResources.activeIntersectionObservers === 0 &&
          settledResources.activeObjectUrls === 0 &&
          settledResources.activeResizeObservers === 0 &&
          (await driver.findElements(".semantic-reader")).length === 0,
        "Native reader resources remained active after close.",
      );
      const storageWritesAfterClose = settledResources.storageWrites;
      await delay(OBSERVATION_WINDOW_MS);
      assert(
        (await nativeResourceInstrumentation(driver)).storageWrites ===
          storageWritesAfterClose,
        "Native reader resources remained active after close.",
      );
      const closedSnapshot = await nativeMemorySnapshot(
        driver,
        rootProcessId,
        setStage,
        `native reader resource cycle ${String(cycle + 1)} closed`,
      );
      setStage(`native reader resource cycle ${String(cycle + 1)} assertions`);
      closedSnapshots.push(closedSnapshot);
      assert(
        closedSnapshot.domNodes <= baseline.domNodes + 256,
        "Native reader resources remained active after close.",
      );
      cycleReports.push({
        cycle: cycle + 1,
        openMs: rounded(openMs),
        restoreMs: cycle === 0 ? null : rounded(openMs),
        chapterMs: rounded(chapterMs),
        closedMemoryDelta: memoryDelta(baseline, closedSnapshot),
        storageWrites: storageWritesAfterClose,
      });
    }

    const firstClosed = closedSnapshots[0];
    const lastClosed = closedSnapshots.at(-1);
    assert(
      firstClosed !== undefined &&
        lastClosed !== undefined &&
        lastClosed.jsHeapBytes <=
          firstClosed.jsHeapBytes + NATIVE_RESOURCE_HEAP_GROWTH_LIMIT_BYTES &&
        lastClosed.workingSetBytes <=
          firstClosed.workingSetBytes +
            NATIVE_RESOURCE_WORKING_SET_GROWTH_LIMIT_BYTES,
      "Native reader resources remained active after close.",
    );

    setStage("native over-limit recovery measurement");
    const overLimitInput = await driver.findElement('input[type="file"]');
    await driver.sendKeys(overLimitInput, fixtures.overLimit);
    await waitForCondition(
      driver,
      `const article = document.querySelector(
       ".semantic-document.reader-chapter-too-large",
     );
     return article?.children.length === 3 &&
       document.querySelector(".reader-rendering-status") === null;`,
    );
    const recoveryInput = await driver.findElement('input[type="file"]');
    await driver.sendKeys(recoveryInput, fixtures.representative);
    await waitForCondition(
      driver,
      `return document.querySelector(
       ".semantic-document:not(.reader-chapter-too-large)",
     ) !== null;`,
    );
    await replaceNativePublicationForCleanup(driver, fixtures.dismissal);
    await delay(OBSERVATION_WINDOW_MS);
    const finalResources = await nativeResourceInstrumentation(driver);
    const storageBounds = await driver.execute(
      `const positions = localStorage.getItem("voxleaf.reader.positions");
     const preferences = localStorage.getItem("voxleaf.reader.preferences");
     let positionCount;
     try {
       positionCount =
         positions === null ? 0 : JSON.parse(positions).states.length;
     } catch {
       positionCount = -1;
     }
     return {
       positionsLength: positions?.length ?? 0,
       preferencesLength: preferences?.length ?? 0,
       positionCount,
       unexpectedReaderKeys: Object.keys(localStorage).filter(
         (key) =>
           key.startsWith("voxleaf.reader.") &&
           key !== "voxleaf.reader.positions" &&
           key !== "voxleaf.reader.preferences",
       ).length,
     };`,
    );
    assert(
      finalResources.activeIntersectionObservers === 0 &&
        finalResources.activeObjectUrls === 0 &&
        finalResources.activeResizeObservers === 0 &&
        storageBounds.positionCount >= 0 &&
        storageBounds.positionCount <= 128 &&
        storageBounds.positionsLength <= 262_144 &&
        storageBounds.preferencesLength <= 1_024 &&
        storageBounds.unexpectedReaderKeys === 0,
      "Native over-limit reader recovery failed.",
    );

    const externalLoadedResourceCount = await driver.execute(
      externalResourceCountScript,
    );
    setStage("native performance privacy assertions");
    await delay(OBSERVATION_WINDOW_MS);
    const browserLogs = await driver.getLogs("browser");
    const performanceLogs = inspectPerformanceLogs(
      await driver.getLogs("performance"),
    );
    assert(
      browserLogs.every((entry) => entry?.level !== "SEVERE") &&
        performanceLogs.runtimeErrorCount === 0 &&
        externalLoadedResourceCount === 0 &&
        performanceLogs.externalRequestCount === 0,
      performanceLogs.externalRequestCount > 0 ||
        externalLoadedResourceCount > 0
        ? "Native application attempted an external request."
        : "Native application emitted a page or console error.",
    );

    console.log(
      `NATIVE_READER_PERFORMANCE_BENCHMARK ${JSON.stringify({
        exactLimit: {
          blockCount: 10_000,
          selectionToFirstContentMs: rounded(selectionToFirstContentMs),
          maximumSchedulerCallbackMs: rounded(maximumSchedulerCallbackMs),
          maximumBatchScriptMs: rounded(maximumBatchScriptMs),
          targetReadyMs: rounded(targetReadyMs),
          incrementalAppendMs: rounded(incrementalAppendMs),
          preferenceReflowMs: rounded(preferenceReflowMs),
          memoryDelta: exactMemoryDelta,
        },
        resourceStress: {
          cycles: NATIVE_RESOURCE_STRESS_CYCLES,
          cycleReports,
          firstToLastClosedDelta: {
            domNodes: lastClosed.domNodes - firstClosed.domNodes,
            jsHeapBytes: Math.max(
              0,
              lastClosed.jsHeapBytes - firstClosed.jsHeapBytes,
            ),
            workingSetBytes: Math.max(
              0,
              lastClosed.workingSetBytes - firstClosed.workingSetBytes,
            ),
          },
          finalResources,
          storageBounds,
        },
      })}`,
    );
  }

  return { runNativeReaderPerformanceBenchmark };
}
