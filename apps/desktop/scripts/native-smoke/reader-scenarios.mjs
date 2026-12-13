import { setTimeout as wait } from "node:timers/promises";
import { createReaderInteractions } from "./reader/interactions.mjs";
import { createReaderSynchronization } from "./reader/synchronization.mjs";
import { createReaderPerformance } from "./reader/performance.mjs";
import { createImageLifecycle } from "./reader/image-lifecycle.mjs";

export function createNativeReaderScenarios({
  assert,
  waitForCondition,
  openReaderSettings,
  closeReaderSettings,
  openReaderContents,
  closeReaderContents,
  injectNativeFile,
  INTERACTION_TIMEOUT_MS,
  OBSERVATION_WINDOW_MS,
  STARTUP_TIMEOUT_MS,
  WEBDRIVER_END,
  WEBDRIVER_ENTER,
  WEBDRIVER_PAGE_DOWN,
  WEBDRIVER_SPACE,
  WEBDRIVER_TAB,
  inspectPerformanceLogs,
  installNativeResourceInstrumentation,
  memoryDelta,
  nativeMemorySnapshot,
  nativeResourceInstrumentation,
  rounded,
  delay = wait,
  now = () => Date.now(),
  ...performanceOverrides
}) {
  async function replaceNativePublicationForCleanup(
    driver,
    invalidFixturePath,
  ) {
    await injectNativeFile(driver, invalidFixturePath);
    await waitForCondition(
      driver,
      `return document.querySelector('[role="status"]')?.textContent ===
       "That file is not a valid supported EPUB.";`,
    );
  }

  const readerControls = {
    assert,
    waitForCondition,
    delay,
    openReaderSettings,
    closeReaderSettings,
  };
  const resourceChecks = {
    installNativeResourceInstrumentation,
    nativeResourceInstrumentation,
    replaceNativePublicationForCleanup,
  };

  return {
    replaceNativePublicationForCleanup,
    ...createReaderInteractions({
      ...readerControls,
      now,
      injectNativeFile,
      openReaderContents,
      closeReaderContents,
      WEBDRIVER_TAB,
      WEBDRIVER_ENTER,
      WEBDRIVER_SPACE,
      WEBDRIVER_PAGE_DOWN,
      WEBDRIVER_END,
      STARTUP_TIMEOUT_MS,
      INTERACTION_TIMEOUT_MS,
      OBSERVATION_WINDOW_MS,
    }),
    ...createReaderSynchronization({
      waitForCondition,
      INTERACTION_TIMEOUT_MS,
      assert,
    }),
    ...createReaderPerformance({
      ...performanceOverrides,
      ...readerControls,
      ...resourceChecks,
      openReaderContents,
      nativeMemorySnapshot,
      memoryDelta,
      rounded,
      inspectPerformanceLogs,
      OBSERVATION_WINDOW_MS,
    }),
    ...createImageLifecycle({
      ...readerControls,
      ...resourceChecks,
      now,
      injectNativeFile,
      STARTUP_TIMEOUT_MS,
    }),
  };
}
