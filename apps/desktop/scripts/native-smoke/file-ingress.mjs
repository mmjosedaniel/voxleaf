import path from "node:path";
import { assert } from "./diagnostics.mjs";
import { injectNativeFile } from "./reader-controls.mjs";

export function createFileIngressMatrix({ waitForCondition, delay }) {
  async function waitForReadyPublication(driver, title) {
    await waitForCondition(
      driver,
      `const title = document.querySelector("#publication-title");
     const reader = document.querySelector(".semantic-reader");
     const shell = document.querySelector(".shell-card");
     const status = document.querySelector('[role="status"]')?.textContent ?? "";
     return title?.textContent === ${JSON.stringify(title)} &&
       reader !== null &&
       reader.getAttribute("aria-busy") !== "true" &&
       shell?.getAttribute("aria-busy") !== "true" &&
       status !== "Validating and opening the selected EPUB." &&
       status !== "Restoring saved reader state.";`,
    );
  }

  async function assertNativeFilePrivacy(driver, disposableNames) {
    const observation = await driver.execute(
      `const names = ${JSON.stringify(disposableNames)};
     const text = document.body.textContent ?? "";
     return {
       inputCleared:
         document.querySelector('input[type="file"]')?.value === "",
       namesHidden: names.every((name) => !text.includes(name)),
     };`,
    );
    assert(
      observation?.inputCleared === true,
      "Native application did not clear the synthetic file selection.",
    );
    assert(
      observation?.namesHidden === true,
      "Native application exposed the synthetic fixture filename.",
    );
  }

  async function exerciseNativeFileIngressMatrix(
    driver,
    fixturePaths,
    setStage,
  ) {
    setStage("native same-file reselection setup");
    const originalImageSource = await driver.execute(
      `return document.querySelector('img[alt="Synthetic cover"]')?.src ?? "";`,
    );
    assert(
      typeof originalImageSource === "string" &&
        originalImageSource.startsWith("blob:"),
      "Native application did not reselect the same local file.",
    );
    await driver.execute(
      `const originalRevoke = URL.revokeObjectURL.bind(URL);
     const state = {
       originalRevoke,
       revoked: [],
     };
     URL.revokeObjectURL = (source) => {
       state.revoked.push(String(source));
       originalRevoke(source);
     };
     globalThis.__voxleafNativeReselection = state;
     return true;`,
    );

    setStage("native same-file reselection");
    await injectNativeFile(driver, fixturePaths.primary);
    await waitForReadyPublication(driver, "Synthetic EPUB version equivalence");
    await driver.execute(
      `document.querySelector(".semantic-raster-host")
       ?.scrollIntoView({ block: "center" });
     return true;`,
    );
    await waitForCondition(
      driver,
      `const image = document.querySelector('img[alt="Synthetic cover"]');
     return image?.src.startsWith("blob:") === true &&
       image.src !== ${JSON.stringify(originalImageSource)};`,
    );
    const reselectionObservation = await driver.execute(
      `const state = globalThis.__voxleafNativeReselection;
     const image = document.querySelector('img[alt="Synthetic cover"]');
     const observation = {
       oldSourceRevoked:
         state?.revoked?.includes(${JSON.stringify(originalImageSource)}) === true,
       replacementSourceCreated:
         image?.src.startsWith("blob:") === true &&
         image.src !== ${JSON.stringify(originalImageSource)},
     };
     if (state?.originalRevoke !== undefined) {
       URL.revokeObjectURL = state.originalRevoke;
     }
     delete globalThis.__voxleafNativeReselection;
     return observation;`,
    );
    assert(
      reselectionObservation?.oldSourceRevoked === true &&
        reselectionObservation.replacementSourceCreated === true,
      "Native application did not reselect the same local file.",
    );

    setStage("native picker cancellation");
    const beforePickerCancellation = await driver.execute(
      `return {
       imageSource:
         document.querySelector('img[alt="Synthetic cover"]')?.src ?? "",
       status: document.querySelector('[role="status"]')?.textContent ?? "",
       title: document.querySelector("#publication-title")?.textContent ?? "",
     };`,
    );
    await driver.execute(
      `document.querySelector('input[type="file"]')
       ?.dispatchEvent(new Event("cancel", { bubbles: true }));
     return true;`,
    );
    await delay(100);
    const afterPickerCancellation = await driver.execute(
      `return {
       imageSource:
         document.querySelector('img[alt="Synthetic cover"]')?.src ?? "",
       status: document.querySelector('[role="status"]')?.textContent ?? "",
       title: document.querySelector("#publication-title")?.textContent ?? "",
     };`,
    );
    assert(
      beforePickerCancellation?.title ===
        "Synthetic EPUB version equivalence" &&
        afterPickerCancellation?.title === beforePickerCancellation.title &&
        afterPickerCancellation.status === beforePickerCancellation.status &&
        afterPickerCancellation.imageSource ===
          beforePickerCancellation.imageSource,
      "Native application did not preserve the publication after picker cancellation.",
    );

    setStage("native ready publication replacement");
    await injectNativeFile(driver, fixturePaths.replacement);
    await waitForReadyPublication(driver, "Synthetic minimal publication");
    assert(
      (await driver.execute(
        `return document.querySelector(".semantic-document h1")
         ?.textContent === "Reflow fixture" &&
       document.querySelector('img[alt="Synthetic cover"]') === null;`,
      )) === true,
      "Native application did not replace the ready publication.",
    );

    setStage("native ready publication replacement recovery");
    await injectNativeFile(driver, fixturePaths.primary);
    await waitForReadyPublication(driver, "Synthetic EPUB version equivalence");

    setStage("native active file-read cancellation setup");
    await driver.execute(
      `const NativeFileReader = globalThis.FileReader;
     const state = {
       abortCount: 0,
       claimed: false,
       nativeFileReader: NativeFileReader,
       reader: undefined,
       started: false,
     };
     class ControlledFileReader {
       constructor() {
         if (state.claimed) {
           return new NativeFileReader();
         }
         state.claimed = true;
         const reader = {
           onabort: null,
           onerror: null,
           onload: null,
           readyState: NativeFileReader.EMPTY,
           result: null,
           abort() {
             if (this.readyState !== NativeFileReader.LOADING) {
               return;
             }
             state.abortCount += 1;
             this.readyState = NativeFileReader.DONE;
             this.onabort?.(new ProgressEvent("abort"));
           },
           readAsArrayBuffer() {
             this.readyState = NativeFileReader.LOADING;
             state.started = true;
           },
         };
         state.reader = reader;
         return reader;
       }
     }
     Object.defineProperties(ControlledFileReader, {
       DONE: { value: NativeFileReader.DONE },
       EMPTY: { value: NativeFileReader.EMPTY },
       LOADING: { value: NativeFileReader.LOADING },
     });
     globalThis.__voxleafNativeFileReadControl = state;
     globalThis.FileReader = ControlledFileReader;
     return true;`,
    );
    await injectNativeFile(driver, fixturePaths.replacement);
    await waitForCondition(
      driver,
      `const state = globalThis.__voxleafNativeFileReadControl;
     return state?.started === true &&
       document.querySelector('[role="status"]')?.textContent ===
         "Validating and opening the selected EPUB.";`,
    );

    setStage("native active file-read replacement");
    await injectNativeFile(driver, fixturePaths.primary);
    await waitForReadyPublication(driver, "Synthetic EPUB version equivalence");
    const cancellationObservation = await driver.execute(
      `const state = globalThis.__voxleafNativeFileReadControl;
     const observation = {
       abortCount: state?.abortCount ?? 0,
       handlersCleared:
         state?.reader?.onabort === null &&
         state?.reader?.onerror === null &&
         state?.reader?.onload === null,
       started: state?.started === true,
     };
     if (state?.nativeFileReader !== undefined) {
       globalThis.FileReader = state.nativeFileReader;
     }
     delete globalThis.__voxleafNativeFileReadControl;
     return observation;`,
    );
    assert(
      cancellationObservation?.started === true &&
        cancellationObservation.abortCount === 1 &&
        cancellationObservation.handlersCleared === true,
      "Native application did not cancel the stale local file read.",
    );

    setStage("native exact local file-size boundary");
    await injectNativeFile(driver, fixturePaths.exactLimit);
    await waitForCondition(
      driver,
      `return document.querySelector('[role="status"]')?.textContent ===
       "That file is not a valid supported EPUB.";`,
    );
    assert(
      (await driver.execute(
        `return document.querySelector('[role="status"]')?.textContent !==
       "That file is larger than the 100 MiB EPUB limit.";`,
      )) === true,
      "Native application rejected the exact local file-size boundary before EPUB validation.",
    );

    setStage("native local file-size maximum plus one");
    await injectNativeFile(driver, fixturePaths.overLimit);
    await waitForCondition(
      driver,
      `return document.querySelector('[role="status"]')?.textContent ===
       "That file is larger than the 100 MiB EPUB limit.";`,
    );
    assert(
      (await driver.execute(
        `return document.querySelector('[role="status"]')?.textContent ===
       "That file is larger than the 100 MiB EPUB limit.";`,
      )) === true,
      "Native application did not reject the local file-size maximum plus one.",
    );

    setStage("native file-ingress failure recovery");
    await injectNativeFile(driver, fixturePaths.primary);
    await waitForReadyPublication(driver, "Synthetic EPUB version equivalence");
    assert(
      (await driver.execute(
        `return document.querySelector("#publication-title")?.textContent ===
         "Synthetic EPUB version equivalence" &&
       document.querySelector(".semantic-reader") !== null;`,
      )) === true,
      "Native application did not recover after local file-ingress failures.",
    );

    await assertNativeFilePrivacy(
      driver,
      Object.values(fixturePaths).map((filePath) => path.basename(filePath)),
    );
  }

  return exerciseNativeFileIngressMatrix;
}
