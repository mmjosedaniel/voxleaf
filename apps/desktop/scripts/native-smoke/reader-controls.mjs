import { WebDriverClientError } from "../native-webdriver-client.mjs";
import { assert } from "./diagnostics.mjs";

export async function injectNativeFile(driver, filePath) {
  const fileInput = await driver.findElement('input[type="file"]');
  await driver.sendKeys(fileInput, filePath);
}

export function createReaderControls({ delay, STARTUP_TIMEOUT_MS }) {
  async function waitForCondition(
    driver,
    script,
    timeoutMs = STARTUP_TIMEOUT_MS,
  ) {
    const deadline = Date.now() + timeoutMs;

    while (Date.now() < deadline) {
      if ((await driver.execute(script)) === true) {
        return;
      }
      await delay(100);
    }

    throw new WebDriverClientError("webdriver-condition-timeout");
  }

  async function openReaderSettings(driver) {
    const opened = await driver.execute(
      `const button = Array.from(document.querySelectorAll("button")).find(
       (candidate) => candidate.textContent?.trim() === "Settings",
     );
     if (!(button instanceof HTMLButtonElement)) {
       return false;
     }
     button.click();
     return true;`,
    );
    assert(opened === true, "Native reader Settings were unavailable.");
    await waitForCondition(
      driver,
      `return document.querySelector('[role="dialog"][aria-modal="true"]') !== null;`,
    );
  }

  async function closeReaderSettings(driver) {
    const closed = await driver.execute(
      `const button = Array.from(document.querySelectorAll("button")).find(
       (candidate) => candidate.textContent?.trim() === "Close Settings",
     );
     if (!(button instanceof HTMLButtonElement)) {
       return false;
     }
     button.click();
     return true;`,
    );
    assert(closed === true, "Native reader Settings could not be closed.");
    await waitForCondition(
      driver,
      `return document.querySelector('[role="dialog"][aria-modal="true"]') === null;`,
    );
  }

  async function openReaderContents(driver) {
    const opened = await driver.execute(
      `const button = Array.from(document.querySelectorAll("button")).find(
       (candidate) =>
         candidate.getAttribute("aria-label") === "Show table of contents",
     );
     if (!(button instanceof HTMLButtonElement)) {
       return false;
     }
     button.click();
     return true;`,
    );
    assert(opened === true, "Native reader table of contents was unavailable.");
    await waitForCondition(
      driver,
      `return document.querySelector(
       'nav.reader-toc[aria-label="Table of contents"]:not([hidden])',
     ) !== null;`,
    );
  }

  async function closeReaderContents(driver) {
    const contentsOpen = await driver.execute(
      `return document.querySelector(
       'nav.reader-toc[aria-label="Table of contents"]:not([hidden])',
     ) !== null;`,
    );
    if (contentsOpen !== true) {
      return;
    }
    const closed = await driver.execute(
      `const button = Array.from(document.querySelectorAll("button")).find(
       (candidate) => candidate.textContent?.trim() === "Close contents",
     );
     if (!(button instanceof HTMLButtonElement)) {
       return false;
     }
     button.click();
     return true;`,
    );
    assert(closed === true, "Native reader table of contents could not close.");
    await waitForCondition(
      driver,
      `return document.querySelector(
       'nav.reader-toc[aria-label="Table of contents"]:not([hidden])',
     ) === null;`,
    );
  }

  return {
    waitForCondition,
    openReaderSettings,
    closeReaderSettings,
    openReaderContents,
    closeReaderContents,
  };
}
