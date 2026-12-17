import console from "node:console";

export function createReaderSynchronization({
  waitForCondition,
  INTERACTION_TIMEOUT_MS,
  assert,
}) {
  async function exerciseNativeSynchronizationFeasibility(driver, setStage) {
    setStage("native synchronization feasibility setup");
    await driver.setWindowRect(800, 400);
    // Window-command completion can precede WebView resize/reflow delivery.
    // Establish fixture readiness before sampling the offscreen precondition.
    await waitForCondition(
      driver,
      "return innerWidth === 800 && innerHeight === 400;",
      INTERACTION_TIMEOUT_MS,
    );
    await driver.execute(
      "return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))));",
    );
    const proof = await driver.execute(
      `const highlights = CSS.highlights;
     if (
       highlights === undefined ||
       typeof globalThis.Highlight !== "function"
     ) {
       return { supported: false };
     }
     const styleRule = Array.from(document.styleSheets)
       .flatMap((sheet) => {
         try {
           return Array.from(sheet.cssRules);
         } catch {
           return [];
         }
       })
       .find(
         (rule) =>
           rule instanceof CSSStyleRule &&
           rule.selectorText ===
             "::highlight(voxleaf-narration-active)",
       );
     const leaves = Array.from(
       document.querySelectorAll(
         ".semantic-document h1, .semantic-document h2, " +
         ".semantic-document h3, .semantic-document h4, " +
         ".semantic-document h5, .semantic-document h6, " +
         ".semantic-document p",
       ),
     );
     const firstText = (element) => {
       if (!(element instanceof HTMLElement)) {
         return undefined;
       }
       const walker = document.createTreeWalker(
         element,
         NodeFilter.SHOW_TEXT,
       );
       const node = walker.nextNode();
       return node instanceof Text ? node : undefined;
     };
     const selectionOwner = leaves[0];
     // Keep this synchronization proof independent from deferred raster
     // presentation. The comprehensive fixture's final paragraph contains a
     // lazy image whose legitimate mount changes DOM and geometry while it
     // enters the viewport.
     const target = [...leaves].reverse().find(
       (element) =>
         element.querySelector(".semantic-raster-host") === null &&
         (firstText(element)?.data.length ?? 0) >= 2,
     );
     const selectionText = firstText(selectionOwner);
     const targetText = firstText(target);
     const selection = document.getSelection();
     const focusOwner = Array.from(document.querySelectorAll("button")).find(
       (candidate) => candidate.textContent?.trim() === "Settings",
     );
     const readerViewport = document.querySelector(
       '[data-reader-scroll-owner="true"]',
     );
     if (
       selectionText === undefined ||
       targetText === undefined ||
       selectionText.data.length < 2 ||
       targetText.data.length < 2 ||
       selection === null ||
       !(focusOwner instanceof HTMLButtonElement) ||
       !(readerViewport instanceof HTMLElement)
     ) {
       return { supported: true, fixtureReady: false };
     }

     focusOwner.focus({ preventScroll: true });
     const selected = document.createRange();
     selected.setStart(selectionText, 0);
     selected.setEnd(selectionText, 1);
     selection.removeAllRanges();
     selection.addRange(selected);
     const selectionBefore = selection.toString();
     const article = target.closest(".semantic-document");

     const range = document.createRange();
     range.setStart(targetText, 0);
     range.setEnd(targetText, targetText.data.length);
     const highlightName = "voxleaf-narration-active";

     // This short chapter can show the dialogue at the top of the reader.
     // Start at the end so the range must scroll back into view.
     readerViewport.scrollTop = readerViewport.scrollHeight;
     const scrollTopBefore = readerViewport.scrollTop;
     const readerViewportBounds = readerViewport.getBoundingClientRect();
     const beforeFollow = range.getBoundingClientRect();
     // Keep the comfort band non-empty on short or DPI-scaled WebView2
     // viewports while retaining the frozen 24px maximum on normal windows.
     const comfortInsetPx = Math.min(
       24,
       Math.max(0, readerViewportBounds.height / 4),
     );
     const comfortTop = readerViewportBounds.top + comfortInsetPx;
     const comfortBottom = readerViewportBounds.bottom - comfortInsetPx;
     const outsideBefore = beforeFollow.bottom < readerViewportBounds.top;
     if (outsideBefore) {
       readerViewport.scrollTop += beforeFollow.top - comfortTop;
     }
     return new Promise((resolve) => {
       const maximumFollowAnimationFrames = 24;
       const requiredStableFollowFrames = 3;
       let followAnimationFrames = 0;
       let stableFollowFrames = 0;
       let previousFollowSignature;
       const settleFollow = () => {
         followAnimationFrames += 1;
         const followRect = range.getBoundingClientRect();
         const followSignature = [
           article?.querySelectorAll("*").length ?? -1,
           article?.textContent?.length ?? -1,
           Math.round(followRect.top * 100),
           Math.round(followRect.bottom * 100),
           Math.round(readerViewport.scrollTop * 100),
         ].join(":");
         stableFollowFrames =
           followSignature === previousFollowSignature
             ? stableFollowFrames + 1
             : 0;
         previousFollowSignature = followSignature;
         if (
           stableFollowFrames < requiredStableFollowFrames &&
           followAnimationFrames < maximumFollowAnimationFrames
         ) {
           requestAnimationFrame(settleFollow);
           return;
         }

         const settledFollowRect = range.getBoundingClientRect();
         const settledInsideReaderViewport =
           settledFollowRect.bottom >= comfortTop - 1 &&
           settledFollowRect.top <= comfortBottom + 1;
         if (
           !settledInsideReaderViewport &&
           followAnimationFrames < maximumFollowAnimationFrames
         ) {
           readerViewport.scrollTop += settledFollowRect.top - comfortTop;
           stableFollowFrames = 0;
           previousFollowSignature = undefined;
           requestAnimationFrame(settleFollow);
           return;
         }

         const descendantCountBefore =
           article?.querySelectorAll("*").length;
         const textLengthBefore = article?.textContent?.length;
         const initialUrl = window.location.href;
         const highlight = new Highlight(range);
         highlights.set(highlightName, highlight);
         const rangeAcceptedBeforePaint =
           highlights.has(highlightName) && highlight.has(range);
         const highlightPerceivableBeforePaint = false;

       let registeredAnimationFrames = 0;
       const observeRenderingOpportunity = () => {
         registeredAnimationFrames += 1;
         if (registeredAnimationFrames < 2) {
           requestAnimationFrame(observeRenderingOpportunity);
           return;
         }
         const afterFollow = range.getBoundingClientRect();
         const renderedStyle = getComputedStyle(
           target,
           "::highlight(voxleaf-narration-active)",
         );
         const parseColor = (value) => {
           const rgb = value.match(
             /^rgba?\\(\\s*(\\d+(?:\\.\\d+)?)\\s*,?\\s*(\\d+(?:\\.\\d+)?)\\s*,?\\s*(\\d+(?:\\.\\d+)?)/u,
           );
           if (rgb !== null) {
             return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
           }
           const hex = value.match(/^#([\\da-f]{6})$/iu);
           if (hex === null) {
             return undefined;
           }
           const packed = Number.parseInt(hex[1], 16);
           return [
             (packed >> 16) & 255,
             (packed >> 8) & 255,
             packed & 255,
           ];
         };
         const luminance = (color) => {
           const channels = color.map((channel) => {
             const normalized = channel / 255;
             return normalized <= 0.04045
               ? normalized / 12.92
               : ((normalized + 0.055) / 1.055) ** 2.4;
           });
           return (
             channels[0] * 0.2126 +
             channels[1] * 0.7152 +
             channels[2] * 0.0722
           );
         };
         const foreground = parseColor(renderedStyle.color);
         const background = parseColor(renderedStyle.backgroundColor);
         const foregroundLuminance =
           foreground === undefined ? undefined : luminance(foreground);
         const backgroundLuminance =
           background === undefined ? undefined : luminance(background);
         const textContrastRatio =
           foregroundLuminance === undefined ||
           backgroundLuminance === undefined
             ? 0
             : (Math.max(
                 foregroundLuminance,
                 backgroundLuminance,
               ) +
                 0.05) /
               (Math.min(
                 foregroundLuminance,
                 backgroundLuminance,
               ) +
                 0.05);
         const hasNonzeroClientGeometry =
           afterFollow.width > 0 && afterFollow.height > 0;
         const insideReaderViewport =
           afterFollow.bottom >= comfortTop - 1 &&
           afterFollow.top <= comfortBottom + 1;
         const hasNonColorUnderline =
           renderedStyle.textDecorationLine.includes("underline") ||
           renderedStyle.textDecoration.includes("underline") ||
           styleRule?.style.textDecorationLine.includes("underline") === true ||
           styleRule?.style.textDecoration.includes("underline") === true;
         const hasExplicitForegroundAndBackground =
           styleRule?.style.color.length !== 0 &&
           styleRule?.style.backgroundColor.length !== 0 &&
           foreground !== undefined &&
           background !== undefined;
         const registeredAcrossRenderingOpportunity =
           highlights.has(highlightName) && highlight.has(range);
         const highlightVisiblyPerceivable =
           rangeAcceptedBeforePaint &&
           registeredAcrossRenderingOpportunity &&
           registeredAnimationFrames >= 2 &&
           hasNonzeroClientGeometry &&
           insideReaderViewport &&
           hasExplicitForegroundAndBackground &&
           textContrastRatio >= 4.5 &&
           hasNonColorUnderline;
         const result = {
           supported: true,
           fixtureReady: true,
           rangeAcceptedBeforePaint,
           highlightPerceivableBeforePaint,
           registeredAcrossRenderingOpportunity,
           registeredAnimationFrames,
           styleRegistered: styleRule !== undefined,
           rangeConnected: target.isConnected && !range.collapsed,
           hasNonzeroClientGeometry,
           insideReaderViewport,
           hasExplicitForegroundAndBackground,
           textContrastRatio,
           hasNonColorUnderline,
           highlightVisiblyPerceivable,
           followed:
             outsideBefore && readerViewport.scrollTop < scrollTopBefore &&
             insideReaderViewport,
           focusPreserved: document.activeElement === focusOwner,
           selectionPreserved:
             selection.rangeCount === 1 &&
             selection.toString() === selectionBefore &&
             selection.getRangeAt(0) === selected,
           publicationDomUnchanged:
             article?.querySelectorAll("*").length ===
               descendantCountBefore &&
             article?.textContent?.length === textLengthBefore,
           urlUnchanged: window.location.href === initialUrl,
         };
         highlights.delete(highlightName);
         selection.removeAllRanges();
         resolve(result);
       };
       requestAnimationFrame(observeRenderingOpportunity);
       };
       requestAnimationFrame(settleFollow);
     });`,
    );
    await driver.setWindowRect(960, 720);

    setStage("native synchronization feasibility assertion");
    if (
      proof?.supported !== true ||
      proof.fixtureReady !== true ||
      proof.rangeAcceptedBeforePaint !== true ||
      proof.highlightPerceivableBeforePaint !== false ||
      proof.registeredAcrossRenderingOpportunity !== true ||
      proof.registeredAnimationFrames < 2 ||
      proof.styleRegistered !== true ||
      proof.rangeConnected !== true ||
      proof.hasNonzeroClientGeometry !== true ||
      proof.insideReaderViewport !== true ||
      proof.hasExplicitForegroundAndBackground !== true ||
      proof.textContrastRatio < 4.5 ||
      proof.hasNonColorUnderline !== true ||
      proof.highlightVisiblyPerceivable !== true ||
      proof.followed !== true ||
      proof.focusPreserved !== true ||
      proof.selectionPreserved !== true ||
      proof.publicationDomUnchanged !== true ||
      proof.urlUnchanged !== true
    ) {
      console.error(
        `Native synchronization feasibility observation: ${JSON.stringify(proof)}`,
      );
    }
    assert(
      proof?.supported === true &&
        proof.fixtureReady === true &&
        proof.rangeAcceptedBeforePaint === true &&
        proof.highlightPerceivableBeforePaint === false &&
        proof.registeredAcrossRenderingOpportunity === true &&
        proof.registeredAnimationFrames >= 2 &&
        proof.styleRegistered === true &&
        proof.rangeConnected === true &&
        proof.hasNonzeroClientGeometry === true &&
        proof.insideReaderViewport === true &&
        proof.hasExplicitForegroundAndBackground === true &&
        proof.textContrastRatio >= 4.5 &&
        proof.hasNonColorUnderline === true &&
        proof.highlightVisiblyPerceivable === true &&
        proof.followed === true &&
        proof.focusPreserved === true &&
        proof.selectionPreserved === true &&
        proof.publicationDomUnchanged === true &&
        proof.urlUnchanged === true,
      "Native synchronization feasibility proof failed.",
    );
  }

  return { exerciseNativeSynchronizationFeasibility };
}
