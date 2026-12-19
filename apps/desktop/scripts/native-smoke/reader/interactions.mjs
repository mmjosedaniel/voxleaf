import console from "node:console";
import { runWebDriverInteractionWithRetry } from "../../native-webdriver-client.mjs";

export function createReaderInteractions({
  assert,
  waitForCondition,
  delay,
  openReaderSettings,
  closeReaderSettings,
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
}) {
  async function nativeReaderInteractionObservation(driver) {
    try {
      return await driver.execute(
        `const activeElement = document.activeElement;
       const readerViewport = document.querySelector(
         '[data-reader-scroll-owner="true"]',
       );
       const controls = Object.fromEntries(
         Array.from(
           document.querySelectorAll(
             '.reader-preferences select[name], input[name="theme"]:checked',
           ),
         ).map((control) => [control.name, control.value]),
       );
       let preferencesPersisted = false;
       try {
         const serialized = localStorage.getItem(
           "voxleaf.reader.preferences",
         );
         preferencesPersisted =
           serialized !== null &&
           JSON.parse(serialized)?.schemaVersion === 2;
       } catch {
         preferencesPersisted = false;
       }
       return {
         activeElement: {
           className:
             activeElement instanceof HTMLElement
               ? activeElement.className
               : "",
           name: activeElement?.getAttribute("name") ?? "",
           tagName: activeElement?.tagName ?? "",
         },
         controls,
         headingCount: document.querySelectorAll("h1, h2").length,
         preferencesPersisted,
         readerPresent:
           document.querySelector(".semantic-reader") !== null,
         scroll: {
            maximumY: Math.max(
              0,
              (readerViewport?.scrollHeight ?? 0) -
                (readerViewport?.clientHeight ?? 0),
            ),
            y: readerViewport?.scrollTop ?? 0,
          },
         viewport: {
           height: window.innerHeight,
           scale: window.visualViewport?.scale ?? 1,
           width: window.innerWidth,
         },
       };`,
      );
    } catch {
      return { observation: "unavailable" };
    }
  }

  async function runNativeReaderInteraction({
    action,
    condition,
    driver,
    label,
    setStage,
  }) {
    await runWebDriverInteractionWithRetry({
      action,
      condition: async () => {
        await waitForCondition(driver, condition, INTERACTION_TIMEOUT_MS);
      },
      onAttempt: async (attempt, maximumAttempts) => {
        setStage(
          `native reader ${label} (attempt ${String(attempt)} of ${String(maximumAttempts)})`,
        );
      },
      onConditionTimeout: async (attempt, maximumAttempts) => {
        const observation = await nativeReaderInteractionObservation(driver);
        console.error(
          `Native reader condition timed out during ${label} (attempt ${String(attempt)} of ${String(maximumAttempts)}): ${JSON.stringify(observation)}`,
        );
      },
    });
  }

  async function observeSavedPositionRestoration(driver) {
    const deadline = now() + STARTUP_TIMEOUT_MS;
    let observation;

    while (now() < deadline) {
      observation = await driver.execute(
        `const statusText =
         document.querySelector(".open-status")?.textContent ?? "";
       const serialized = localStorage.getItem("voxleaf.reader.positions");
       let savedContinuation = false;
       try {
         savedContinuation =
           serialized !== null &&
           JSON.parse(serialized)?.states?.[0]?.locator?.spineItemIndex === 1;
       } catch {
         savedContinuation = false;
       }
       const continuationVisible = Array.from(
         document.querySelectorAll("h1"),
       ).some(
         (heading) =>
           heading.textContent === "Continuation" &&
           heading.getClientRects().length > 0,
       );
       const continuation = Array.from(document.querySelectorAll("h1")).find(
         (heading) => heading.textContent === "Continuation",
       );
       const continuationTop = continuation?.getBoundingClientRect().top;
       const readerViewport = document.querySelector(
         '[data-reader-scroll-owner="true"]',
       );
       const readerViewportTop =
         readerViewport?.getBoundingClientRect().top;
       const status =
         statusText === "Reading position restored."
           ? "exact"
           : statusText ===
               "Reading position restored to the nearest available passage."
             ? "recovered"
             : statusText === "" ||
                 statusText === "Validating and opening the selected EPUB."
               ? "opening"
             : statusText === "Restoring saved reader state."
               ? "pending"
               : statusText === "The EPUB opened successfully."
                 ? "book-start"
                 : "other";
       return {
         continuationAligned:
           typeof continuationTop === "number" &&
           typeof readerViewportTop === "number" &&
           Math.abs(continuationTop - (readerViewportTop + 24)) <= 1,
         continuationVisible,
         documentScrolled: (readerViewport?.scrollTop ?? 0) > 0,
         readerBusy:
           document.querySelector(".semantic-reader")
             ?.getAttribute("aria-busy") === "true",
         savedContinuation,
         status,
       };`,
      );
      if (
        observation?.status !== "opening" &&
        observation?.status !== "pending"
      ) {
        return observation;
      }
      await delay(100);
    }

    return observation;
  }

  async function exerciseNativeReaderInteractionMatrix(driver, setStage) {
    await runNativeReaderInteraction({
      action: async () => {
        await driver.setWindowRect(320, 640);
      },
      condition: `return window.innerWidth <= 360 && window.innerHeight <= 680;`,
      driver,
      label: "narrow viewport settlement",
      setStage,
    });
    setStage("native reader narrow viewport assertion");
    const narrowLayout = await driver.execute(
      `const reader = document.querySelector(".semantic-reader");
     const article = document.querySelector(".semantic-document");
     const controls = document.querySelector(".application-bar");
     const scrollOwners = Array.from(
       document.querySelectorAll('[data-reader-scroll-owner="true"]'),
     );
     const scrollOwner = scrollOwners[0];
     const player = document.querySelector(".product-narration-compact");
     const bounds = [reader, article, controls].map((element) =>
       element?.getBoundingClientRect(),
     );
     return {
       innerWidth: window.innerWidth,
       compactNarration:
         player?.getClientRects().length > 0 &&
         player.querySelector('[data-narration-action="play"]') !== null &&
         player.querySelector('[data-narration-action="details-toggle"]') === null &&
         document.querySelector('progress') === null,
       fixedReaderShell:
         scrollOwners.length === 1 &&
         scrollOwner?.scrollHeight > scrollOwner?.clientHeight &&
         document.documentElement.scrollHeight <= window.innerHeight + 1,
       fits:
         window.innerWidth >= 300 &&
         document.documentElement.scrollWidth <= window.innerWidth &&
         bounds.every(
           (rect) =>
             rect !== undefined &&
             rect.left >= -0.5 &&
             rect.right <= window.innerWidth + 0.5,
         ),
     };`,
    );
    assert(
      narrowLayout?.fits === true &&
        narrowLayout.compactNarration === true &&
        narrowLayout.fixedReaderShell === true,
      "Native reader did not fit the approved narrow viewport.",
    );

    const initialUrl = await driver.execute(`return window.location.href;`);
    await runNativeReaderInteraction({
      action: async () => {
        const skipLink = await driver.findElement("a.reader-skip-link");
        await driver.sendKeys(skipLink, WEBDRIVER_ENTER);
      },
      condition: `return document.activeElement?.matches(
       'article.semantic-document[aria-label="Current reading section"]',
     ) === true;`,
      driver,
      label: "skip-link focus transfer",
      setStage,
    });
    setStage("native reader skip-link URL assertion");
    assert(
      (await driver.execute(`return window.location.href;`)) === initialUrl,
      "Native reader skip or return navigation was not keyboard operable.",
    );

    await runNativeReaderInteraction({
      action: async () => {
        const article = await driver.findElement("article.semantic-document");
        await driver.execute(
          `const article = document.querySelector("article.semantic-document");
         const readerViewport = document.querySelector(
           '[data-reader-scroll-owner="true"]',
         );
         if (
           !(article instanceof HTMLElement) ||
           !(readerViewport instanceof HTMLElement)
         ) {
           return false;
         }
         readerViewport.scrollTop = 0;
         article.focus({ preventScroll: true });
         const state = {
           defaultPrevented: undefined,
           keyObserved: false,
           startY: readerViewport.scrollTop,
         };
         globalThis.__voxleafNativePageDownInteraction = state;
         article.addEventListener(
           "keydown",
           (event) => {
             if (event.key !== "PageDown") {
               return;
             }
             state.keyObserved = true;
             queueMicrotask(() => {
               state.defaultPrevented = event.defaultPrevented;
             });
           },
           { once: true },
         );
         return state.startY === 0;`,
        );
        await driver.sendKeys(article, WEBDRIVER_PAGE_DOWN);
      },
      condition: `const state =
       globalThis.__voxleafNativePageDownInteraction;
     return state?.startY === 0 &&
       state.keyObserved === true &&
       state.defaultPrevented === false &&
       document.querySelector(
         '[data-reader-scroll-owner="true"]',
       )?.scrollTop > state.startY;`,
      driver,
      label: "PageDown scrolling",
      setStage,
    });
    setStage("native reader PageDown focus assertion");
    assert(
      (await driver.execute(
        `return document.activeElement?.matches(
         'article.semantic-document[aria-label="Current reading section"]',
       ) === true;`,
      )) === true,
      "Native reader did not preserve native scrolling-key behavior.",
    );
    setStage("VF-0034 native scrollbar provenance");
    await driver.setWindowRect(320, 800);
    await waitForCondition(
      driver,
      `const root = document.querySelector('[data-reader-scroll-owner="true"]'); return root?.clientHeight > 150 && root.scrollHeight > root.clientHeight;`,
    );
    const scrollbar = await driver.execute(`
      const root = document.querySelector('[data-reader-scroll-owner="true"]');
      const events = [];
      const record = (event) => {
        if (events.length < 24) events.push({type: event.type, trusted: event.isTrusted, target: event.target === root});
      };
      const types = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'scroll'];
      for (const type of types) root.addEventListener(type, record, true);
      globalThis.__vfScrollbar = {events, start: root.scrollTop, cleanup: () => {
        for (const type of types) root.removeEventListener(type, record, true);
      }};
      const rect = root.getBoundingClientRect();
      const track = root.clientHeight - 34;
      const thumb = Math.max(20, track * root.clientHeight / root.scrollHeight);
      return {x: rect.right - 7, y: rect.top + 17 + root.scrollTop / (root.scrollHeight - root.clientHeight) * (track - thumb) + thumb / 2, clientHeight: root.clientHeight, scrollHeight: root.scrollHeight, scrollTop: root.scrollTop, gutter: root.offsetWidth - root.clientWidth, width: window.innerWidth, height: window.innerHeight};
    `);
    console.info(
      "VF-0034 WebView2 scrollbar geometry",
      JSON.stringify(scrollbar),
    );
    await driver.executeCdp("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: scrollbar.x,
      y: scrollbar.y,
    });
    await driver.executeCdp("Input.dispatchMouseEvent", {
      type: "mousePressed",
      x: scrollbar.x,
      y: scrollbar.y,
      button: "left",
      buttons: 1,
      clickCount: 1,
    });
    for (let step = 1; step <= 12; step++) {
      await driver.executeCdp("Input.dispatchMouseEvent", {
        type: "mouseMoved",
        x: scrollbar.x,
        y: scrollbar.y + step * 5,
        button: "left",
        buttons: 1,
      });
    }
    await driver.executeCdp("Input.dispatchMouseEvent", {
      type: "mouseReleased",
      x: scrollbar.x,
      y: scrollbar.y + 60,
      button: "left",
      buttons: 0,
      clickCount: 1,
    });
    const scrollbarObservation = await driver.execute(`
      const root = document.querySelector('[data-reader-scroll-owner="true"]');
      const state = globalThis.__vfScrollbar;
      state.cleanup();
      delete globalThis.__vfScrollbar;
      return {moved: root.scrollTop > state.start, events: state.events};
    `);
    console.info(
      "VF-0034 WebView2 scrollbar observation",
      JSON.stringify(scrollbarObservation),
    );
    assert(
      scrollbarObservation.moved,
      "Native scrollbar drag did not move the reader.",
    );
    await driver.setWindowRect(320, 640);
    await driver.execute(
      `delete globalThis.__voxleafNativePageDownInteraction;
     return true;`,
    );

    await runNativeReaderInteraction({
      action: async () => {
        const returnLink = await driver.findElement("a.reader-return-link");
        await driver.sendKeys(returnLink, WEBDRIVER_ENTER);
      },
      condition: `return document.activeElement?.matches(
       'nav.reader-toc[aria-label="Table of contents"]',
     ) === true;`,
      driver,
      label: "return-link focus transfer",
      setStage,
    });
    setStage("native reader return-link URL assertion");
    assert(
      (await driver.execute(`return window.location.href;`)) === initialUrl,
      "Native reader skip or return navigation was not keyboard operable.",
    );

    setStage("native reader preference-control keyboard order");
    await closeReaderContents(driver);
    const settingsButton = await driver.findElement(
      ".application-bar-actions button",
    );
    await driver.sendKeys(settingsButton, WEBDRIVER_ENTER);
    await waitForCondition(
      driver,
      `return document.activeElement?.textContent?.trim() === "Close Settings";`,
    );
    const closeSettingsButton = await driver.findElement(
      "button.reader-settings-close",
    );
    await driver.sendKeys(closeSettingsButton, WEBDRIVER_TAB);
    const fontControl = await driver.findElement('select[name="fontFamily"]');
    assert(
      (await driver.execute(
        `return document.activeElement?.getAttribute("name") === "fontFamily" &&
          document.activeElement.value === "georgia";`,
      )) === true,
      "Native reader controls did not expose the approved keyboard order.",
    );
    await driver.sendKeys(fontControl, WEBDRIVER_TAB);
    let textScaleControl = await driver.findElement('select[name="textScale"]');
    assert(
      (await driver.execute(
        `return document.activeElement?.getAttribute("name") === "textScale";`,
      )) === true,
      "Native reader controls did not expose the approved keyboard order.",
    );
    await runNativeReaderInteraction({
      action: async () => {
        textScaleControl = await driver.findElement('select[name="textScale"]');
        await driver.sendKeys(textScaleControl, WEBDRIVER_END);
      },
      condition: `return document.querySelector('select[name="textScale"]')?.value ===
       "extra-large";`,
      driver,
      label: "text-scale keyboard selection",
      setStage,
    });
    setStage("native reader remaining preference-control keyboard order");
    let activeControl = textScaleControl;
    for (const expectedName of [
      "lineSpacing",
      "contentWidth",
      "interfaceLanguage",
      "theme",
    ]) {
      await driver.sendKeys(activeControl, WEBDRIVER_TAB);
      assert(
        (await driver.execute(
          `return document.activeElement?.getAttribute("name") ===
           ${JSON.stringify(expectedName)};`,
        )) === true,
        "Native reader controls did not expose the approved keyboard order.",
      );
      activeControl = await driver.findElement(
        expectedName === "theme"
          ? 'input[name="theme"]:checked'
          : `select[name="${expectedName}"]`,
      );
    }

    await closeReaderSettings(driver);
    await openReaderContents(driver);
    const tocLinks = await driver.findElements("button.reader-toc-link");
    assert(
      tocLinks.length >= 2,
      "Native reader navigation was not keyboard operable.",
    );
    await runNativeReaderInteraction({
      action: async () => {
        const links = await driver.findElements("button.reader-toc-link");
        assert(
          links.length >= 2,
          "Native reader navigation was not keyboard operable.",
        );
        await driver.sendKeys(links[1], WEBDRIVER_ENTER);
      },
      condition: `return Array.from(document.querySelectorAll("h1")).some(
       (heading) =>
         heading.textContent === "Continuation" &&
         document.activeElement === heading,
     );`,
      driver,
      label: "table-of-contents destination focus",
      setStage,
    });
    await runNativeReaderInteraction({
      action: async () => {
        const previousChapter = await driver.findElement(
          '[data-reader-action="previous-chapter"]',
        );
        await driver.sendKeys(previousChapter, WEBDRIVER_SPACE);
      },
      condition: `return Array.from(document.querySelectorAll("h1")).some(
       (heading) =>
         heading.textContent === "Opening" &&
         document.activeElement === heading,
     );`,
      driver,
      label: "previous-chapter destination focus",
      setStage,
    });

    await openReaderSettings(driver);
    await runNativeReaderInteraction({
      action: async () => {
        assert(
          (await driver.execute(
            `const values = {
             textScale: "extra-large",
             lineSpacing: "spacious",
             contentWidth: "narrow",
           };
           for (const [name, value] of Object.entries(values)) {
             const control = document.querySelector(\`select[name="\${name}"]\`);
             if (!(control instanceof HTMLSelectElement)) {
               return false;
             }
             control.value = value;
             control.dispatchEvent(new Event("change", { bubbles: true }));
           }
           const system = document.querySelector('input[name="theme"][value="system"]');
           if (!(system instanceof HTMLInputElement)) return false;
           system.click();
           return system.checked;`,
          )) === true,
          "Native reader preferences were not persisted or restored.",
        );
      },
      condition: `const serialized = localStorage.getItem(
       "voxleaf.reader.preferences",
     );
     if (serialized === null) {
       return false;
     }
     const preferences = JSON.parse(serialized);
     return preferences?.schemaVersion === 2 &&
       preferences?.fontFamily === "georgia" &&
       preferences?.textScale === "extra-large" &&
       preferences?.lineSpacing === "spacious" &&
       preferences?.contentWidth === "narrow" &&
       preferences?.theme === "system";`,
      driver,
      label: "preference persistence",
      setStage,
    });
    await closeReaderSettings(driver);

    setStage("native reader accessibility media assertion");
    await driver.executeCdp("Emulation.setEmulatedMedia", {
      media: "",
      features: [
        { name: "prefers-color-scheme", value: "dark" },
        { name: "prefers-reduced-motion", value: "reduce" },
        { name: "forced-colors", value: "active" },
      ],
    });
    await driver.sendKeys(
      await driver.findElement(".reader-contents-toggle"),
      WEBDRIVER_ENTER,
    );
    await waitForCondition(
      driver,
      `return document.activeElement?.matches("nav.reader-toc:not([hidden])") === true;`,
    );
    const accessibilityMedia = await driver.execute(
      `const reader = document.querySelector(".semantic-reader");
     const navigation = document.querySelector(".reader-toc");
     if (!(reader instanceof HTMLElement) ||
         !(navigation instanceof HTMLElement)) {
       return undefined;
     }
     const focusStyle = getComputedStyle(navigation);
     return {
       dark: matchMedia("(prefers-color-scheme: dark)").matches,
       forcedColors: matchMedia("(forced-colors: active)").matches,
       reducedMotion: matchMedia(
         "(prefers-reduced-motion: reduce)",
       ).matches,
       colorScheme: getComputedStyle(reader).colorScheme,
       transitionDuration: getComputedStyle(reader).transitionDuration,
       outlineStyle: focusStyle.outlineStyle,
       outlineWidth: Number.parseFloat(focusStyle.outlineWidth),
     };`,
    );
    assert(
      accessibilityMedia?.dark === true &&
        accessibilityMedia.forcedColors === true &&
        accessibilityMedia.reducedMotion === true &&
        accessibilityMedia.colorScheme.includes("dark") &&
        accessibilityMedia.transitionDuration === "0s" &&
        accessibilityMedia.outlineStyle !== "none" &&
        accessibilityMedia.outlineWidth > 0,
      "Native reader accessibility media behavior was unavailable.",
    );
    setStage("native reader zoom assertion");
    await driver.executeCdp("Emulation.setPageScaleFactor", {
      pageScaleFactor: 1.25,
    });
    const zoomedLayout = await driver.execute(
      `const article = document.querySelector(".semantic-document");
     return {
       articleFits:
         article instanceof HTMLElement &&
         article.getBoundingClientRect().right <= window.innerWidth + 0.5,
       documentFits:
         document.documentElement.scrollWidth <= window.innerWidth,
       focusPreserved:
         document.activeElement?.matches(
           'nav.reader-toc[aria-label="Table of contents"]',
         ) === true,
       scale: window.visualViewport?.scale ?? 1,
     };`,
    );
    assert(
      zoomedLayout?.articleFits === true &&
        zoomedLayout.documentFits === true &&
        zoomedLayout.focusPreserved === true &&
        zoomedLayout.scale >= 1.24,
      "Native reader zoom behavior was unavailable.",
    );
    await driver.executeCdp("Emulation.setPageScaleFactor", {
      pageScaleFactor: 1,
    });
    await driver.executeCdp("Emulation.setEmulatedMedia", {
      media: "",
      features: [],
    });
    await closeReaderContents(driver);
    await driver.setWindowRect(960, 720);
  }

  async function exerciseNovemberPublicationLinkPageDown(driver) {
    const viewportSelector = ".reader-viewport";
    const linkSelector = "button.semantic-internal-link";
    await driver.execute(
      `const viewport = document.querySelector(arguments[0]);
       const link = document.querySelector(arguments[1]);
       if (!viewport?.contains(link)) return false;
       link.focus({ preventScroll: true });
       const state = { viewport, link, keyScrollTop: undefined };
       globalThis.__novemberReader.pageDown = state;
       link.addEventListener("keydown", (event) => {
         if (event.isTrusted && event.key === "PageDown" && document.activeElement === link)
           state.keyScrollTop = viewport.scrollTop;
       }, { once: true });
       return true;`,
      [viewportSelector, linkSelector],
    );
    await driver.sendKeys(
      await driver.findElement(linkSelector),
      WEBDRIVER_PAGE_DOWN,
    );
    await delay(OBSERVATION_WINDOW_MS);
    const pageDown = await driver.execute(
      `const session = globalThis.__novemberReader;
       const state = session.pageDown;
       delete session.pageDown;
       const sameOwner = state?.viewport === document.querySelector(arguments[0]) &&
         state?.link === document.querySelector(arguments[1]) &&
         state.viewport.contains(state.link);
       return {
         trusted: state?.keyScrollTop !== undefined,
         moved: sameOwner && state.viewport.scrollTop > state.keyScrollTop + 1,
         focusRetained: sameOwner && document.activeElement === state.link,
       };`,
      [viewportSelector, linkSelector],
    );
    assert(
      pageDown.trusted && pageDown.focusRetained && pageDown.moved,
      "Native November PageDown movement was not witnessed on the focused reader.",
    );
    return pageDown;
  }

  async function exerciseNovemberReaderInteractions(
    driver,
    interactionPath,
    restorationPath,
    locator,
    setStage,
  ) {
    const skipSelector = "a.reader-skip-link";
    const positionKey = "voxleaf.reader.positions";
    setStage("native November Auto frame hold");
    await driver.setWindowRect(940, 640);
    await driver.execute(
      `const frame = window.requestAnimationFrame.bind(window);
       const cancel = window.cancelAnimationFrame.bind(window);
       const pending = new Map();
       let nextId = -100;
       const state = globalThis.__novemberReader = {};
       window.requestAnimationFrame = (callback) => {
         if (!document.querySelector("article.semantic-document > p[role=status]"))
           return frame(callback);
         if (pending.size >= 16) throw new Error("Synthetic frame cap exceeded.");
         const id = nextId--;
         pending.set(id, callback);
         return id;
       };
       window.cancelAnimationFrame = (id) => {
         if (id > -100) cancel(id);
         else pending.delete(id);
       };
       state.release = () => {
         window.requestAnimationFrame = frame;
         window.cancelAnimationFrame = cancel;
         for (const callback of pending.values()) frame(callback);
         pending.clear();
       };
       state.ready = () => pending.size > 0;
       return true;`,
    );
    await injectNativeFile(driver, interactionPath);
    await waitForCondition(
      driver,
      "return globalThis.__novemberReader.ready();",
    );
    setStage("native November Auto focus");
    await driver.sendKeys(
      await driver.findElement(skipSelector),
      WEBDRIVER_ENTER,
    );
    await driver.execute(
      `const state = globalThis.__novemberReader;
       state.article = document.activeElement;
       state.focusedWhilePreparing = state.article?.matches("article.semantic-document") === true;
       state.release();
       return true;`,
    );
    await waitForCondition(
      driver,
      `return document.querySelector("article.semantic-document .semantic-internal-link") !== null;`,
    );
    const focusRetained = await driver.execute(
      `const state = globalThis.__novemberReader;
       return state.focusedWhilePreparing && document.activeElement === state.article;`,
    );
    assert(focusRetained, "Native November Auto rendering lost focus.");
    setStage("native November publication link PageDown");
    const pageDown = await exerciseNovemberPublicationLinkPageDown(driver);
    setStage("native November forced-colors Contents focus");
    await driver.executeCdp("Emulation.setEmulatedMedia", {
      media: "",
      features: [{ name: "forced-colors", value: "active" }],
    });
    await openReaderContents(driver);
    await driver.sendKeys(
      await driver.findElement(skipSelector),
      WEBDRIVER_ENTER,
    );
    await waitForCondition(
      driver,
      `return matchMedia("(forced-colors: active)").matches &&
        document.activeElement?.matches("article.semantic-document") &&
        document.querySelector("nav.reader-toc")?.hidden === true &&
        document.querySelector(".reader-toc-backdrop") === null;`,
    );
    await driver.executeCdp("Emulation.setEmulatedMedia", {
      media: "",
      features: [],
    });

    setStage("native November restoration setup");
    await driver.execute(
      `const [key, locator] = arguments;
       const state = globalThis.__novemberReader;
       const previous = JSON.parse(localStorage.getItem(key) ?? "{}").states ?? [];
       localStorage.setItem(key, JSON.stringify({
         schemaVersion: 1,
         states: [
           { schemaVersion: 1, bookIdentity: locator.bookIdentity, locator, preferences: {} },
           ...previous.filter((entry) => entry.bookIdentity.value !== locator.bookIdentity.value),
         ],
       }));
       const nativeScrollBy = HTMLElement.prototype.scrollBy;
       const frame = window.requestAnimationFrame;
       HTMLElement.prototype.scrollBy = function (...args) {
         if (!this.matches(".reader-viewport") ||
             document.querySelector("article.semantic-document") === state.article)
           return nativeScrollBy.apply(this, args);
         const root = this;
         HTMLElement.prototype.scrollBy = nativeScrollBy;
         window.requestAnimationFrame = (callback) => {
           window.requestAnimationFrame = frame;
           state.wheelRoot = root;
           root.addEventListener("wheel", (event) => {
             state.trustedWheel = event.isTrusted && event.deltaY < 0;
           }, { once: true });
           state.releaseRestoration = () => {
             nativeScrollBy.apply(root, args);
             frame.call(window, callback);
           };
           return 0;
         };
       };
       return true;`,
      [positionKey, locator],
    );
    await injectNativeFile(driver, restorationPath);
    await waitForCondition(
      driver,
      "return Boolean(globalThis.__novemberReader.releaseRestoration);",
    );
    const wheelStart = await driver.execute(
      `const root = globalThis.__novemberReader.wheelRoot;
       const bounds = root.getBoundingClientRect();
       return { atBoundary: root.scrollTop <= 0.5, x: Math.floor(bounds.left + bounds.width / 2), y: Math.floor(bounds.top + bounds.height / 2) };`,
    );
    assert(
      wheelStart.atBoundary,
      "Native November wheel fixture began away from its boundary.",
    );
    setStage("native November trusted boundary wheel");
    await driver.executeCdp("Input.dispatchMouseEvent", {
      type: "mouseWheel",
      x: wheelStart.x,
      y: wheelStart.y,
      deltaX: 0,
      deltaY: -120,
    });
    await waitForCondition(
      driver,
      "return globalThis.__novemberReader.trustedWheel === true;",
    );
    const wheelStayed = await driver.execute(
      `const state = globalThis.__novemberReader;
       const stationary = state.wheelRoot.scrollTop <= 0.5;
       state.releaseRestoration();
       return stationary;`,
    );
    assert(wheelStayed, "Native November boundary wheel moved.");
    setStage("native November resumed restoration");
    await waitForCondition(
      driver,
      `return globalThis.__novemberReader.wheelRoot.scrollTop > 100 &&
        document.querySelector("#open-status")?.textContent === "Reading position restored.";`,
    );
    setStage("native November exact restoration checkpoint");
    const storedLocatorIsExact = await driver.execute(
      `const [key, locator] = arguments;
       return new Promise((resolve) => {
         requestAnimationFrame(() => requestAnimationFrame(() => {
           window.dispatchEvent(new Event("pagehide"));
           const positions = JSON.parse(localStorage.getItem(key));
           const state = positions.states.find((candidate) => candidate.bookIdentity.value === locator.bookIdentity.value);
           const actual = state?.locator;
           resolve(actual !== undefined &&
             actual.schemaVersion === locator.schemaVersion &&
             actual.bookIdentity.scheme === locator.bookIdentity.scheme &&
             actual.bookIdentity.schemeVersion === locator.bookIdentity.schemeVersion &&
             actual.bookIdentity.value === locator.bookIdentity.value &&
             actual.spineItemId === locator.spineItemId &&
             actual.spineItemIndex === locator.spineItemIndex &&
             actual.anchor.kind === locator.anchor.kind &&
             actual.anchor.formatVersion === locator.anchor.formatVersion &&
             actual.anchor.value === locator.anchor.value &&
             actual.anchor.anchorIndex === locator.anchor.anchorIndex &&
             actual.textOffsetCodePoints === locator.textOffsetCodePoints);
         }));
       });`,
      [positionKey, locator],
    );
    assert(
      storedLocatorIsExact,
      "Native November boundary wheel changed the saved exact locator.",
    );
    console.log(
      JSON.stringify({
        trustedLinkPageDown: pageDown.trusted,
        linkPageDownMovedViewport: pageDown.moved,
        forcedColorsSkipRevealedReader: true,
        autoArticleFocusRetained: focusRetained,
        boundaryWheelPreservedCheckpoint: storedLocatorIsExact,
      }),
    );
  }

  return {
    runNativeReaderInteraction,
    observeSavedPositionRestoration,
    exerciseNativeReaderInteractionMatrix,
    exerciseNovemberPublicationLinkPageDown,
    exerciseNovemberReaderInteractions,
  };
}
