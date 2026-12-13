import console from "node:console";

export function createReaderCorrections({
  injectNativeFile,
  waitForCondition,
  STARTUP_TIMEOUT_MS,
  delay,
  assert,
  ADAPTIVE_TTS_PROFILE_ID,
  ADAPTIVE_TTS_LANGUAGE,
  WEBDRIVER_SPACE,
  INTERACTION_TIMEOUT_MS,
  KEYBOARD_PLACEMENT_ONLY,
  now,
}) {
  async function runPausedEndedCorrection(driver, fixturePath, setStage) {
    for (const rate of [100, 75]) {
      setStage(`CLB-02 queued completion after Pause at ${rate} percent`);
      await driver.execute(`
        localStorage.setItem("voxleaf.narration.playback-preference",
          JSON.stringify({ schemaVersion: 1, playbackRatePercent: ${rate} }));
        const OriginalContext = globalThis.AudioContext;
        const OriginalNode = globalThis.AudioWorkletNode;
        const observation = { pending: false, delivered: false, created: 0, closed: 0, starts: 0, renderedFrames: 0 };
        globalThis.__voxleafPausedEnded = observation;
        const hold = (callback, event, renderedFrames) => {
          if (observation.delivered || observation.pending) return callback(event);
          observation.pending = true;
          observation.renderedFrames = renderedFrames;
          observation.release = () => {
            observation.pending = false;
            observation.delivered = true;
            callback(event);
          };
        };
        globalThis.AudioContext = class extends OriginalContext {
          constructor(options) { super(options); observation.created += 1; }
          createBufferSource() {
            const source = super.createBufferSource();
            const start = source.start.bind(source);
            source.start = (...args) => { observation.starts += 1; return start(...args); };
            let callback;
            Object.defineProperty(source, "onended", { configurable: true,
              get: () => callback, set: value => { callback = value; } });
            source.addEventListener("ended", event => { if (callback) hold(callback, event, source.buffer?.length); });
            return source;
          }
          async close() { await super.close(); observation.closed += 1; }
        };
        globalThis.AudioWorkletNode = class extends OriginalNode {
          constructor(...args) {
            super(...args);
            const port = this.port;
            let callback;
            Object.defineProperty(port, "onmessage", { configurable: true,
              get: () => callback, set: value => { callback = value; } });
            port.addEventListener("message", event => {
              if (!callback) return;
              if (event.data?.type === "ended") hold(callback, event, event.data.renderedFrames);
              else callback(event);
            });
            port.start();
          }
        };
        observation.restore = () => { globalThis.AudioContext = OriginalContext; globalThis.AudioWorkletNode = OriginalNode; };
        return true;
      `);
      try {
        await injectNativeFile(driver, fixturePath);
        await waitForCondition(
          driver,
          `return document.querySelector('.product-narration')?.getAttribute('data-narration-availability') === 'available';`,
          STARTUP_TIMEOUT_MS,
        );
        await driver.click(
          await driver.findElement('[data-narration-action="play"]'),
        );
        await waitForCondition(
          driver,
          `return globalThis.__voxleafPausedEnded.pending;`,
          4 * STARTUP_TIMEOUT_MS,
        );
        await driver.execute(
          `document.querySelector('[data-narration-action="pause"]').click(); globalThis.__voxleafPausedEnded.release(); return true;`,
        );
        await waitForCondition(
          driver,
          `return document.querySelector('.product-narration')?.getAttribute('data-narration-phase') === 'paused';`,
        );
        await delay(300);
        assert(
          await driver.execute(
            `return document.querySelector('.product-narration')?.getAttribute('data-narration-phase') === 'paused' && globalThis.__voxleafPausedEnded.delivered;`,
          ),
          "Paused completion lost paused intent.",
        );
        const renderReceipt = await driver.execute(`
          const observation = globalThis.__voxleafPausedEnded;
          const owner = document.querySelector(".product-narration");
          return {
            renderedFrames: observation.renderedFrames,
            playbackMs: Number(owner?.getAttribute("data-narration-playback-ms"))
          };
        `);
        assert(
          Number.isSafeInteger(renderReceipt.renderedFrames) &&
            renderReceipt.renderedFrames > 0 &&
            Math.abs(
              renderReceipt.playbackMs * 24 - renderReceipt.renderedFrames,
            ) <= 1,
          "Paused completion did not account for exactly one rendered unit.",
        );
        await driver.click(
          await driver.findElement('[data-narration-action="resume"]'),
        );
        await waitForCondition(
          driver,
          `return document.querySelector('.product-narration')?.getAttribute('data-narration-phase') === 'playing';`,
          STARTUP_TIMEOUT_MS,
        );
        await driver.click(
          await driver.findElement('[data-narration-action="stop"]'),
        );
        await waitForCondition(
          driver,
          `const o = globalThis.__voxleafPausedEnded; return document.querySelector('.product-narration')?.getAttribute('data-narration-phase') === 'idle' && o.created === o.closed;`,
          STARTUP_TIMEOUT_MS,
        );
        console.error(
          `CLB02_PAUSED_ENDED ${JSON.stringify({ profileId: ADAPTIVE_TTS_PROFILE_ID, language: ADAPTIVE_TTS_LANGUAGE, rate, paused: true, resumed: true, cleaned: true, ...renderReceipt })}`,
        );
      } finally {
        await driver.execute(
          `globalThis.__voxleafPausedEnded?.restore(); localStorage.setItem('voxleaf.narration.playback-preference', JSON.stringify({ schemaVersion: 1, playbackRatePercent: 100 })); return true;`,
        );
      }
    }
  }

  async function runKeyboardPlacementCorrection(
    driver,
    fixturePath,
    setStage,
    chord = "shift-space",
  ) {
    setStage("VF-0063 native reader unavailable placement");
    await injectNativeFile(driver, fixturePath);
    const play = '[data-narration-action="play"]';
    const narration = ".product-narration";
    await waitForCondition(
      driver,
      `return document.querySelector('${play}')?.disabled === false;`,
      STARTUP_TIMEOUT_MS,
    );
    await driver.sendKeys(await driver.findElement(play), WEBDRIVER_SPACE);
    await waitForCondition(
      driver,
      `return document.querySelector('${narration}')?.dataset.narrationPhase === 'playing';`,
      STARTUP_TIMEOUT_MS,
    );
    await driver.sendKeys(
      await driver.findElement('[data-narration-action="pause"]'),
      WEBDRIVER_SPACE,
    );
    await driver.sendKeys(
      await driver.findElement('[data-narration-action="details-toggle"]'),
      WEBDRIVER_SPACE,
    );
    await driver.execute(`
      const rangeRect = Range.prototype.getBoundingClientRect;
      const rangeRects = Range.prototype.getClientRects;
      const elementRect = Element.prototype.getBoundingClientRect;
      globalThis.__vf0063RestoreGeometry = () => {
        Range.prototype.getBoundingClientRect = rangeRect;
        Range.prototype.getClientRects = rangeRects;
        Element.prototype.getBoundingClientRect = elementRect;
        delete globalThis.__vf0063RestoreGeometry;
      };
      Range.prototype.getBoundingClientRect = function () { throw new Error("synthetic-range-unavailable"); };
      Range.prototype.getClientRects = function () { return []; };
      Element.prototype.getBoundingClientRect = function () {
        if (this.matches(".semantic-document p")) return new DOMRect(NaN, NaN, 0, 0);
        return elementRect.call(this);
      };
      return true;
    `);
    try {
      await driver.sendKeys(
        await driver.findElement('[data-narration-action="next-passage"]'),
        WEBDRIVER_SPACE,
      );
      await waitForCondition(
        driver,
        `return document.querySelector('${play}')?.disabled === true &&
          document.querySelector('${narration}')?.dataset.narrationNavigationSettling === 'false';`,
        STARTUP_TIMEOUT_MS,
      );
    } finally {
      await driver.execute(
        "globalThis.__vf0063RestoreGeometry?.(); return true;",
      );
    }

    const expected = {
      "shift-space": {
        key: " ",
        control: false,
        send: "\uE008" + WEBDRIVER_SPACE,
        direction: -1,
      },
      "ctrl-home": {
        key: "Home",
        control: true,
        send: "\uE009\uE011",
        direction: -1,
      },
      "ctrl-end": {
        key: "End",
        control: true,
        send: "\uE009\uE010",
        direction: 1,
      },
    }[chord];
    setStage(`VF-0063 trusted ${chord} and viewport displacement`);
    await driver.execute(`
      const viewport = document.querySelector('[data-reader-scroll-owner="true"]');
      const article = document.querySelector("article.semantic-document");
      article.focus({ preventScroll: true });
      viewport.scrollTop = viewport.clientHeight * 2;
      const observation = { startY: viewport.scrollTop, keyY: null, trusted: false };
      globalThis.__vf0063Key = observation;
      article.addEventListener("keydown", function observe(event) {
        if (
          event.key !== ${JSON.stringify(expected.key)} ||
          event.ctrlKey !== ${expected.control} ||
          event.shiftKey === ${expected.control}
        ) return;
        observation.trusted = event.isTrusted && document.activeElement === article;
        observation.keyY = viewport.scrollTop;
        article.removeEventListener("keydown", observe);
      });
      return true;
    `);
    assert(
      (await driver.execute(
        `return document.querySelector('${play}')?.disabled === true;`,
      )) === true,
      "VF-0063 precondition: programmatic scroll must leave Play disabled.",
    );
    await driver.sendKeys(
      await driver.findElement("article.semantic-document"),
      expected.send + "\uE000",
    );
    try {
      await waitForCondition(
        driver,
        `const observation = globalThis.__vf0063Key;
         const scrollTop = document.querySelector('[data-reader-scroll-owner="true"]')?.scrollTop;
         return observation?.trusted === true && observation.keyY !== null &&
           (scrollTop - observation.keyY) * ${expected.direction} > 0;`,
        INTERACTION_TIMEOUT_MS,
      );
    } catch (error) {
      if (KEYBOARD_PLACEMENT_ONLY !== undefined) {
        const observation = await driver.execute(`
          const observation = globalThis.__vf0063Key;
          const scrollTop = document.querySelector('[data-reader-scroll-owner="true"]')?.scrollTop;
          return {
            trusted: observation?.trusted === true,
            displacementBeforeKey: observation.keyY - observation.startY,
            displacementAfterKey: scrollTop - observation.keyY,
          };
        `);
        console.error(
          `VF-0063 keyboard movement ${chord}: ${JSON.stringify(observation)}`,
        );
      }
      throw error;
    }
    setStage("VF-0063 Play must recover after measured manual scrolling");
    await waitForCondition(
      driver,
      `return document.querySelector('${play}')?.disabled === false;`,
      INTERACTION_TIMEOUT_MS,
    );
    await waitForCondition(
      driver,
      `const observation = globalThis.__vf0063Key;
       const viewport = document.querySelector('[data-reader-scroll-owner="true"]');
       const current = viewport.scrollTop;
       if (current !== observation.settledY) {
         observation.settledY = current;
         observation.unchangedSince = performance.now();
       }
       return performance.now() - observation.unchangedSince >= 150;`,
      INTERACTION_TIMEOUT_MS,
    );
    await driver.execute(
      `window.dispatchEvent(new Event("pagehide")); return true;`,
    );
    await driver.execute(`
      globalThis.__vf0063SavedPosition = JSON.parse(
        localStorage.getItem("voxleaf.reader.positions") ?? "{}"
      ).states?.[0]?.locator;
      return true;
    `);
    setStage("VF-0063 explicit Play after trusted keyboard recovery");
    await driver.sendKeys(await driver.findElement(play), WEBDRIVER_SPACE);
    try {
      await waitForCondition(
        driver,
        `const range = Array.from(CSS.highlights.get('voxleaf-narration-active') ?? [])[0];
       const sample = globalThis.__vf0063SavedPosition;
       if (range === undefined || sample === undefined) return false;
       const article = document.querySelector('article.semantic-document');
       const blocks = Array.from(article?.querySelectorAll('h1, p') ?? []);
       const anchor = blocks[sample.anchor.anchorIndex];
       if (!anchor?.contains(range.startContainer)) return false;
       const prefix = document.createRange();
       prefix.selectNodeContents(anchor);
       prefix.setEnd(range.startContainer, range.startOffset);
       const startOffset = Array.from(prefix.toString()).length;
       if (anchor.contains(range.endContainer)) {
         prefix.setEnd(range.endContainer, range.endOffset);
         if (Array.from(prefix.toString()).length <= sample.textOffsetCodePoints) return false;
       }
       return document.querySelector('${narration}')?.dataset.narrationPhase === 'playing' &&
         startOffset <= sample.textOffsetCodePoints;`,
        25_000,
      );
    } catch (error) {
      const status = await driver
        .execute(
          `
        const range = Array.from(CSS.highlights.get('voxleaf-narration-active') ?? [])[0];
        const blocks = Array.from(document.querySelectorAll('article.semantic-document h1, article.semantic-document p'));
        return {
          savedAnchor: globalThis.__vf0063SavedPosition?.anchor.anchorIndex ?? null,
          audibleAnchor: range === undefined ? null : blocks.findIndex((block) => block.contains(range.startContainer)),
          phase: document.querySelector('${narration}')?.dataset.narrationPhase ?? null,
        };
      `,
        )
        .catch(() => undefined);
      if (status !== undefined)
        console.error(
          `VF-0063 locator observation ${chord}: ${JSON.stringify(status)}`,
        );
      throw error;
    }
    await driver.sendKeys(
      await driver.findElement('[data-narration-action="stop"]'),
      WEBDRIVER_SPACE,
    );
    console.log(
      `VF-0063 verified movement and audible locator recovery after ${chord}.`,
    );
  }

  async function runSavedRatePauseCorrection(driver, fixturePath, setStage) {
    setStage("reader corrections saved 0.75x with deferred WebView2 worklet");
    await driver.execute(`
      localStorage.setItem("voxleaf.narration.playback-preference",
        JSON.stringify({ schemaVersion: 1, playbackRatePercent: 75 }));
      const Original = globalThis.AudioContext;
      const observation = { pending: false, resolved: false, created: 0, closed: 0 };
      globalThis.__voxleafRateCorrection = observation;
      globalThis.AudioContext = class extends Original {
        constructor(options) {
          super(options);
          observation.created += 1;
          const originalAdd = this.audioWorklet.addModule.bind(this.audioWorklet);
          this.audioWorklet.addModule = async (...args) => {
            observation.pending = true;
            await new Promise(resolve => { observation.release = resolve; });
            await originalAdd(...args);
            observation.resolved = true;
          };
        }
        async close() { await super.close(); observation.closed += 1; }
      };
      observation.restore = () => { globalThis.AudioContext = Original; };
      return true;
    `);
    try {
      await injectNativeFile(driver, fixturePath);
      await waitForCondition(
        driver,
        `
        const owner = document.querySelector(".product-narration");
        return owner?.getAttribute("data-narration-availability") === "available" &&
          owner.getAttribute("data-narration-selected-rate-percent") === "75";
      `,
        STARTUP_TIMEOUT_MS,
      );
      setStage("reader corrections deferred worklet preparation");
      const startedAt = now();
      await driver.click(
        await driver.findElement('[data-narration-action="play"]'),
      );
      await waitForCondition(
        driver,
        `
        return globalThis.__voxleafRateCorrection.pending === true &&
          document.querySelector('[data-narration-action="pause"]')?.disabled === false;
      `,
        4 * STARTUP_TIMEOUT_MS,
      );
      setStage("reader corrections pause before deferred worklet");
      assert(
        await driver.execute(`
          return document.querySelector('[data-narration-action="stop"]')?.textContent?.trim() === "Cancel start";
        `),
        "Deferred native worklet did not retain Cancel start.",
      );
      await driver.click(
        await driver.findElement('[data-narration-action="pause"]'),
      );
      await waitForCondition(
        driver,
        `
        return document.querySelector(".product-narration")?.getAttribute("data-narration-phase") === "paused";
      `,
      );
      const paused = await driver.execute(`
        const owner = document.querySelector(".product-narration");
        globalThis.__voxleafRateCorrection.release();
        return {
          commandToAudibleMs: owner.getAttribute("data-narration-command-to-audible-ms"),
          audible: CSS.highlights?.has("voxleaf-narration-active") === true
        };
      `);
      setStage("reader corrections deferred worklet resolution");
      await waitForCondition(
        driver,
        `return globalThis.__voxleafRateCorrection.resolved === true;`,
      );
      await delay(300);
      const remainedPaused = await driver.execute(`
        return document.querySelector(".product-narration")?.getAttribute("data-narration-phase") === "paused" &&
          CSS.highlights?.has("voxleaf-narration-active") !== true;
      `);
      assert(
        remainedPaused && paused.audible === false,
        "Native synchronized narration proof failed.",
      );
      setStage("reader corrections resumed audible playback");
      await driver.click(
        await driver.findElement('[data-narration-action="resume"]'),
      );
      await waitForCondition(
        driver,
        `return CSS.highlights?.has("voxleaf-narration-active") === true;`,
        STARTUP_TIMEOUT_MS,
      );
      const audibleAtMs = now() - startedAt;
      assert(
        await driver.execute(`
          return document.querySelector('[data-narration-action="stop"]')?.textContent?.trim() === "Stop";
        `),
        "Confirmed native rendering did not restore Stop.",
      );
      const stopAt = now();
      await driver.click(
        await driver.findElement('[data-narration-action="stop"]'),
      );
      await waitForCondition(
        driver,
        `
        const owner = document.querySelector(".product-narration");
        const observation = globalThis.__voxleafRateCorrection;
        return owner?.getAttribute("data-narration-phase") === "idle" &&
          observation.created === observation.closed;
      `,
        STARTUP_TIMEOUT_MS,
      );
      console.error(
        `READER_RATE_CORRECTION ${JSON.stringify({
          profileId: ADAPTIVE_TTS_PROFILE_ID,
          language: ADAPTIVE_TTS_LANGUAGE,
          savedRatePercent: 75,
          pausedBeforeSound: true,
          remainedPaused: true,
          commandToAudibleIncludingControlledHoldMs: audibleAtMs,
          stopAndContextCleanupMs: now() - stopAt,
        })}`,
      );
    } catch (error) {
      try {
        const observation = await driver.execute(`
          const owner = document.querySelector(".product-narration");
          const rate = globalThis.__voxleafRateCorrection;
          return {
            availability: owner?.getAttribute("data-narration-availability") ?? null,
            selectedRate: owner?.getAttribute("data-narration-selected-rate-percent") ?? null,
            phase: owner?.getAttribute("data-narration-phase") ?? null,
            failure: owner?.getAttribute("data-narration-failure") ?? null,
            serviceState: owner?.getAttribute("data-narration-service-state") ?? null,
            pending: rate?.pending ?? false,
            resolved: rate?.resolved ?? false,
            created: rate?.created ?? 0,
            closed: rate?.closed ?? 0
          };
        `);
        console.error(`READER_RATE_FAILURE ${JSON.stringify(observation)}`);
      } catch {
        // Observation failure must not hide the original failed gate.
      }
      throw error;
    } finally {
      await driver.execute(`
        globalThis.__voxleafRateCorrection?.release?.();
        globalThis.__voxleafRateCorrection?.restore?.();
        localStorage.setItem("voxleaf.narration.playback-preference",
          JSON.stringify({ schemaVersion: 1, playbackRatePercent: 100 }));
        return true;
      `);
    }
  }

  return {
    runKeyboardPlacementCorrection,
    runSavedRatePauseCorrection,
    runPausedEndedCorrection,
  };
}
