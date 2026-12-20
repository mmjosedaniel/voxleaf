import { WebDriverClientError } from "../../native-webdriver-client.mjs";
import { assertNativeSmokeInvariants } from "../../native-smoke-invariants.mjs";
import {
  installSynchronizationScript,
  captureHighlightMarkerScript,
  stopSynchronizationScript,
} from "../tts-instrumentation.mjs";

export function createSynchronizationProbes({
  assert,
  waitForCondition,
  STARTUP_TIMEOUT_MS,
}) {
  async function installAdaptiveSynchronizationInstrumentation(driver) {
    const installed = await driver.execute(installSynchronizationScript);
    assert(installed === true, "Native synchronized narration proof failed.");
  }

  async function currentAdaptiveHighlightMarker(driver) {
    const marker = await driver.execute(captureHighlightMarkerScript);
    assert(
      typeof marker?.currentKey === "string" &&
        Number.isSafeInteger(marker.currentDocumentId) &&
        Number.isSafeInteger(marker.transitionCount) &&
        Number.isSafeInteger(marker.clearCount),
      "Native synchronized narration proof failed.",
    );
    return marker;
  }

  async function forbidAdaptiveHighlightKey(driver, key) {
    await waitForCondition(
      driver,
      `const state =
       globalThis.__voxleafAdaptiveSynchronizationInstrumentation;
     return CSS.highlights?.has("voxleaf-narration-active") !== true ||
       state?.currentKey !== ${JSON.stringify(key)};`,
      STARTUP_TIMEOUT_MS,
    );
    const forbidden = await driver.execute(
      `const state =
       globalThis.__voxleafAdaptiveSynchronizationInstrumentation;
     if (state?.active !== true) {
       return false;
     }
     state.forbiddenKeys.set(${JSON.stringify(key)}, false);
     return true;`,
    );
    assert(forbidden === true, "Native synchronized narration proof failed.");
  }

  async function adaptiveSynchronizationObservation(driver) {
    return await driver.execute(
      `const state =
       globalThis.__voxleafAdaptiveSynchronizationInstrumentation;
     const article = document.querySelector(".semantic-document");
     const highlight = article && getComputedStyle(article, "::highlight(voxleaf-narration-active)");
     const parseColor = (value) => {
       const hex = /^#([0-9a-f]{6})$/iu.exec(value);
       if (hex !== null) {
         return [0, 2, 4].map((offset) =>
           Number.parseInt(hex[1].slice(offset, offset + 2), 16),
         );
       }
       const rgb = /^rgb\\((\\d+),\\s*(\\d+),\\s*(\\d+)\\)$/u.exec(value);
       return rgb === null
         ? undefined
         : [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
     };
     const luminance = (channels) =>
       channels
         .map((channel) => channel / 255)
         .map((channel) =>
           channel <= 0.04045
             ? channel / 12.92
             : ((channel + 0.055) / 1.055) ** 2.4,
         )
         .reduce(
           (sum, channel, index) =>
             sum + channel * [0.2126, 0.7152, 0.0722][index],
           0,
         );
     const foreground = parseColor(highlight?.color ?? "");
     const background = parseColor(
       highlight?.backgroundColor ?? "",
     );
     const contrastRatio =
       foreground === undefined || background === undefined
         ? 0
         : (Math.max(luminance(foreground), luminance(background)) + 0.05) /
           (Math.min(luminance(foreground), luminance(background)) + 0.05);
     return state?.active !== true
       ? undefined
       : {
           clearCount: state.clearCount,
           contrastRatio,
           currentDocumentId: state.currentDocumentId,
           currentKey: state.currentKey,
           passageContinuous: state.passageContinuous,
           focusPreserved: state.focusPreserved,
           followLatenciesMs: [...state.followLatenciesMs],
           forcedColors: matchMedia("(forced-colors: active)").matches,
           highlightPresent:
             CSS.highlights?.has("voxleaf-narration-active") === true,
           maxDiscardedUnits: state.maxDiscardedUnits,
           maxRetainedUnits: state.maxRetainedUnits,
           rangeValid: state.rangeValid,
           readableHighlight:
             contrastRatio >= 4.5 &&
             highlight?.textDecorationLine.includes("underline") ===
               true,
           reducedMotion: matchMedia(
             "(prefers-reduced-motion: reduce)",
           ).matches,
           stalePlaybackObserved: state.stalePlaybackObserved,
           transitionCount: state.transitionCount,
         };`,
    );
  }

  async function adaptiveReaderExperienceObservation(driver) {
    return await driver.execute(
      `const viewport = document.querySelector(
       '[data-reader-scroll-owner="true"]',
     );
     const compact = document.querySelector(".product-narration-compact");
     const status = compact?.querySelector('.product-narration-phase[aria-live="polite"]');
     const leaves = Array.from(document.querySelectorAll(".paragraph-leaf"));
     const selected = leaves.filter(button => button.tabIndex === 0);
     const current = leaves.filter(button => button.getAttribute("aria-current") === "true");
     const leaf = current[0] ?? leaves.find(button => button.dataset.leafState === "checkpoint") ?? selected[0];
     const anchors = leaves.map(button => Number(button.dataset.leafAnchor));
     const bounds = viewport?.getBoundingClientRect();
     const rects = leaves.map(button => button.getBoundingClientRect()).sort((a, b) => a.top - b.top);
     return {
       compactVisible:
         compact instanceof HTMLElement &&
         compact.getClientRects().length > 0,
       statusVisible:
         status instanceof HTMLElement &&
         status.getClientRects().length > 0 &&
         status.textContent.trim().length > 0,
       leafAriaCurrent: leaf?.getAttribute("aria-current") === "true",
       leafAnchor: leaf ? Number(leaf.dataset.leafAnchor) : null,
       leafWindowValid: viewport instanceof HTMLElement &&
         selected.length === 1 && current.length <= 1 &&
         leaves.length <= Math.ceil(viewport.clientHeight / 44) + 1 &&
         anchors.every(Number.isSafeInteger) && new Set(anchors).size === leaves.length &&
         leaves.every(button => (button.dataset.leafState === "audible") === (button.getAttribute("aria-current") === "true")) &&
         rects.every((rect, index) => rect.width >= 44 && rect.height >= 44 &&
           rect.top >= bounds.top && rect.bottom <= bounds.bottom &&
           rect.left >= bounds.left && rect.right <= bounds.right &&
           (!index || rect.top >= rects[index - 1].bottom)),
       leafState:
         leaf instanceof HTMLElement
           ? leaf.getAttribute("data-leaf-state")
           : null,
       leafVisible:
         leaf instanceof HTMLElement && leaf.getClientRects().length > 0,
       progressBarCount: document.querySelectorAll(
         'progress, [role="progressbar"]',
       ).length,
       readerScrollOwnerCount: document.querySelectorAll(
         '[data-reader-scroll-owner="true"]',
       ).length,
       readerScrollOwnerVisible:
         viewport instanceof HTMLElement &&
         viewport.getClientRects().length > 0,
     };`,
    );
  }

  async function prepareParagraphLeafForInteraction(driver, selector) {
    await waitForCondition(
      driver,
      `const leaf = document.querySelector(${JSON.stringify(selector)});
     const host = leaf?.closest(".paragraph-leaf-host");
     const rect = leaf?.getBoundingClientRect();
     return leaf instanceof HTMLButtonElement &&
       host instanceof HTMLElement &&
       host.hidden === false &&
       leaf.disabled === false && leaf.getAttribute("aria-disabled") !== "true" &&
       rect !== undefined && rect.width > 0 && rect.height > 0;`,
    );
    const focused = await driver.execute(
      `const leaf = document.querySelector(${JSON.stringify(selector)});
     if (!(leaf instanceof HTMLButtonElement)) return false;
     leaf.scrollIntoView({ block: "nearest", inline: "nearest" });
     leaf.focus({ preventScroll: true });
     return document.activeElement === leaf;`,
    );
    assert(focused === true, "Native synchronized narration proof failed.");
    await waitForCondition(
      driver,
      `const leaf = document.querySelector(${JSON.stringify(selector)});
     const host = leaf?.closest(".paragraph-leaf-host");
     const owner = document.querySelector('[data-reader-scroll-owner="true"]');
     if (!(leaf instanceof HTMLButtonElement) ||
         !(host instanceof HTMLElement) ||
         !(owner instanceof HTMLElement)) return false;
     const leafRect = leaf.getBoundingClientRect();
     const ownerRect = owner.getBoundingClientRect();
     return host.hidden === false &&
       leaf.disabled === false && leaf.getAttribute("aria-disabled") !== "true" &&
       document.activeElement === leaf &&
       leafRect.width > 0 && leafRect.height > 0 &&
       leafRect.bottom > ownerRect.top && leafRect.top < ownerRect.bottom &&
       leafRect.right > ownerRect.left && leafRect.left < ownerRect.right;`,
    );
    return await driver.findElement(selector);
  }

  async function paragraphLeafActivationDelivered(driver, selector) {
    try {
      await waitForCondition(
        driver,
        `return document.querySelector(${JSON.stringify(selector)})
         ?.getAttribute("data-leaf-state") === "preparing";`,
        5_000,
      );
      return true;
    } catch (error) {
      if (
        error instanceof WebDriverClientError &&
        error.code === "webdriver-condition-timeout"
      ) {
        return false;
      }
      throw error;
    }
  }

  async function adaptiveActiveHighlightPerceivability(driver) {
    return await driver.execute(
      `const highlightName = "voxleaf-narration-active";
     const registry = CSS.highlights;
     const highlight = registry?.get(highlightName);
     const ranges =
       highlight === undefined ? [] : Array.from(highlight);
     const range = ranges[0];
     if (
       registry === undefined ||
       highlight === undefined ||
       !(range instanceof Range) ||
       ranges.length !== 1 ||
       range.collapsed
     ) {
       return { available: false };
     }
     const containingElement = (node) =>
       node instanceof Element ? node : node?.parentElement;
     const article = containingElement(range.startContainer)?.closest(
       ".semantic-document",
     );
     const viewport = article?.closest(
       '[data-reader-scroll-owner="true"]',
     );
     if (
       !(article instanceof HTMLElement) ||
       !(viewport instanceof HTMLElement)
     ) {
       return { available: false };
     }
     const focusOwner = document.activeElement;
     const selection = document.getSelection();
     const selectionState =
       selection === null
         ? undefined
         : {
             anchorNode: selection.anchorNode,
             anchorOffset: selection.anchorOffset,
             focusNode: selection.focusNode,
             focusOffset: selection.focusOffset,
             rangeCount: selection.rangeCount,
           };
     const descendantCount = article.querySelectorAll("*").length;
     const textLength = article.textContent?.length;
     const initialUrl = window.location.href;
     return new Promise((resolve) => {
       let registeredAnimationFrames = 0;
       const observe = () => {
         registeredAnimationFrames += 1;
         if (registeredAnimationFrames < 2) {
           requestAnimationFrame(observe);
           return;
         }
         let rect;
         try {
           rect = range.getBoundingClientRect();
         } catch {
           resolve({ available: false });
           return;
         }
         const viewportRect = viewport.getBoundingClientRect();
         const comfortInset = Math.min(
           24,
           Math.max(0, viewportRect.height / 4),
         );
         const comfortTop = viewportRect.top + comfortInset;
         const comfortBottom = viewportRect.bottom - comfortInset;
         const currentHighlight = registry.get(highlightName);
         resolve({
           available: true,
           focusPreserved: document.activeElement === focusOwner,
           hasNonzeroClientGeometry: rect.width > 0 && rect.height > 0,
           insideReaderViewport:
             rect.bottom >= comfortTop - 1 &&
             rect.top <= comfortBottom + 1,
           publicationDomUnchanged:
             article.querySelectorAll("*").length === descendantCount &&
             article.textContent?.length === textLength,
           rangeConnected:
             range.startContainer.isConnected &&
             range.endContainer.isConnected &&
             !range.collapsed,
           registeredAcrossRenderingOpportunity:
             currentHighlight === highlight &&
             currentHighlight.has(range),
           registeredAnimationFrames,
           selectionPreserved:
             selection === null ||
             (selection.anchorNode === selectionState.anchorNode &&
               selection.anchorOffset === selectionState.anchorOffset &&
               selection.focusNode === selectionState.focusNode &&
               selection.focusOffset === selectionState.focusOffset &&
               selection.rangeCount === selectionState.rangeCount),
           urlUnchanged: window.location.href === initialUrl,
         });
       };
       requestAnimationFrame(observe);
     });`,
    );
  }

  async function assertAdaptiveActiveHighlightPerceivable(driver) {
    const [highlight, synchronization] = await Promise.all([
      adaptiveActiveHighlightPerceivability(driver),
      adaptiveSynchronizationObservation(driver),
    ]);
    assertNativeSmokeInvariants([
      ["highlight-available", highlight?.available === true],
      [
        "highlight-registered",
        highlight?.registeredAcrossRenderingOpportunity === true,
      ],
      ["highlight-animation-frames", highlight?.registeredAnimationFrames >= 2],
      ["highlight-range-connected", highlight?.rangeConnected === true],
      [
        "highlight-nonzero-geometry",
        highlight?.hasNonzeroClientGeometry === true,
      ],
      [
        "highlight-in-reader-viewport",
        highlight?.insideReaderViewport === true,
      ],
      ["highlight-focus-preserved", highlight?.focusPreserved === true],
      ["highlight-selection-preserved", highlight?.selectionPreserved === true],
      ["highlight-dom-preserved", highlight?.publicationDomUnchanged === true],
      ["highlight-url-preserved", highlight?.urlUnchanged === true],
      ["highlight-readable", synchronization?.readableHighlight === true],
      ["highlight-present", synchronization?.highlightPresent === true],
      ["highlight-range-valid", synchronization?.rangeValid === true],
    ]);
    return Object.freeze({
      focusPreserved: highlight.focusPreserved,
      insideReaderViewport: highlight.insideReaderViewport,
      registeredAnimationFrames: highlight.registeredAnimationFrames,
      visiblyPerceivable: true,
    });
  }

  async function stopAdaptiveSynchronizationInstrumentation(driver) {
    await driver.execute(stopSynchronizationScript);
  }
  return {
    installAdaptiveSynchronizationInstrumentation,
    currentAdaptiveHighlightMarker,
    forbidAdaptiveHighlightKey,
    adaptiveSynchronizationObservation,
    adaptiveReaderExperienceObservation,
    prepareParagraphLeafForInteraction,
    paragraphLeafActivationDelivered,
    assertAdaptiveActiveHighlightPerceivable,
    stopAdaptiveSynchronizationInstrumentation,
  };
}
