import console from "node:console";

export function createImageLifecycle({
  assert,
  waitForCondition,
  delay,
  openReaderSettings,
  closeReaderSettings,
  installNativeResourceInstrumentation,
  nativeResourceInstrumentation,
  replaceNativePublicationForCleanup,
  now,
  injectNativeFile,
  STARTUP_TIMEOUT_MS,
}) {
  async function waitForNativeImage(driver, index, condition, deadline) {
    try {
      await waitForCondition(driver, condition, Math.max(0, deadline - now()));
    } catch (error) {
      let observation = { observation: "unavailable" };
      try {
        const geometry = await driver.execute(`
          const host = document.querySelectorAll('.semantic-raster-host')[${index}];
          const root = document.querySelector('[data-reader-scroll-owner="true"]');
          const image = host?.querySelector('img');
          const bounds = element => {
            if (!element) return null;
            const rect = element.getBoundingClientRect();
            return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
          };
          return {
            target: bounds(host), viewport: bounds(root),
            scrollTop: root?.scrollTop ?? null,
            documentVisible: document.visibilityState === 'visible',
            readerBusy: document.querySelector('.semantic-reader')?.getAttribute('aria-busy') === 'true',
            presentation: !host ? 'missing' : image ? 'image' : host.querySelector('.semantic-raster-unavailable') ? 'unavailable' : 'loading',
            complete: image?.complete === true,
            naturalWidth: image?.naturalWidth ?? 0,
            localSource: image?.src.startsWith('blob:') === true,
          };
        `);
        observation = {
          geometry,
          resources: await nativeResourceInstrumentation(driver),
        };
      } catch {
        // Failed diagnostics must preserve the original condition failure.
      }
      console.error(
        `Native image condition failed for occurrence ${index + 1}: ${JSON.stringify(observation)}`,
      );
      throw error;
    }
  }

  async function placeNativeImage(driver, index, deadline) {
    const target = `
      const root = document.querySelector('.semantic-reader [data-reader-scroll-owner="true"]');
      const host = root?.querySelectorAll('.semantic-raster-host')[${index}];
    `;
    assert(
      await driver.execute(`${target}
        if (!host) return false;
        const viewport = root.getBoundingClientRect();
        const image = host.getBoundingClientRect();
        const center = viewport.top + root.clientTop + root.clientHeight / 2;
        root.scrollTo({ top: root.scrollTop + (image.top + image.bottom) / 2 - center, behavior: 'instant' });
        return true;
      `),
      "RPI image placement target missing.",
    );
    await waitForNativeImage(
      driver,
      index,
      `${target}
        if (!host || root.clientHeight <= 0 || root.clientWidth <= 0) return false;
        const viewport = root.getBoundingClientRect();
        const image = host.getBoundingClientRect();
        const top = viewport.top + root.clientTop;
        const left = viewport.left + root.clientLeft;
        return image.bottom > image.top && image.right > image.left &&
          image.bottom > top && image.top < top + root.clientHeight &&
          image.right > left && image.left < left + root.clientWidth;
      `,
      deadline,
    );
  }

  async function exerciseNativeImageLifecycle(
    driver,
    fixturePath,
    dismissalPath,
    locator,
    setStage,
  ) {
    setStage("RPI-02 native image recycling");
    await installNativeResourceInstrumentation(driver);
    await injectNativeFile(driver, fixturePath);
    await waitForCondition(
      driver,
      `const reader = document.querySelector('.semantic-reader');
       const root = reader?.querySelector('[data-reader-scroll-owner="true"]');
       if (reader?.getAttribute('aria-busy') === 'true' ||
           document.querySelector('.shell-card')?.getAttribute('aria-busy') === 'true' ||
           root?.querySelectorAll('.semantic-raster-host').length !== 12 ||
           root.clientWidth <= 0 || root.clientHeight <= 0) return false;
       // A ready DOM can precede the viewport restorer's animation frames.
       // Observe three unchanged frames before the first test-owned scroll;
       // never retry a placement that the reader subsequently rolls back.
       const geometry = () => {
         const rect = root.getBoundingClientRect();
         return [root.scrollTop, root.scrollHeight, root.clientWidth,
           root.clientHeight, rect.top, rect.bottom, rect.left, rect.right];
       };
       const before = geometry();
       return new Promise(resolve => {
         let frames = 0;
         const observe = () => {
           if (!root.isConnected || reader.getAttribute('aria-busy') === 'true' ||
               document.querySelector('.shell-card')?.getAttribute('aria-busy') === 'true' ||
               geometry().some((value, index) => value !== before[index])) {
             resolve(false);
             return;
           }
           frames += 1;
           if (frames === 3) resolve(true);
           else requestAnimationFrame(observe);
         };
         requestAnimationFrame(observe);
       });`,
    );
    for (let index = 0; index < 12; index += 1) {
      const deadline = now() + STARTUP_TIMEOUT_MS;
      setStage(`RPI-02 native image ${index + 1} placement`);
      await placeNativeImage(driver, index, deadline);
      setStage(`RPI-02 native image ${index + 1} decode`);
      await waitForNativeImage(
        driver,
        index,
        `const image = document.querySelectorAll('.semantic-raster-host')[${index}]?.querySelector('img'); return image?.complete && image.naturalWidth === 1 && image.src.startsWith('blob:');`,
        deadline,
      );
      if (index === 0)
        await driver.execute(
          `globalThis.__rpiFirstSource = document.querySelector('.semantic-raster-host').querySelector('img').src; return true;`,
        );
      assert(
        (await nativeResourceInstrumentation(driver)).activeObjectUrls <= 8,
        "RPI image source capacity exceeded.",
      );
    }
    setStage("RPI-02 native image retirement and revisit");
    assert(
      await driver.execute(
        `return document.querySelector('.semantic-raster-host').querySelector('img') === null;`,
      ),
      "RPI offscreen image retained its source.",
    );
    const revisitDeadline = now() + STARTUP_TIMEOUT_MS;
    setStage("RPI-02 native image revisit placement");
    await placeNativeImage(driver, 0, revisitDeadline);
    setStage("RPI-02 native image revisit decode");
    await waitForNativeImage(
      driver,
      0,
      `const image = document.querySelector('.semantic-raster-host').querySelector('img'); return image?.naturalWidth === 1 && image.src !== globalThis.__rpiFirstSource;`,
      revisitDeadline,
    );
    await replaceNativePublicationForCleanup(driver, dismissalPath);
    const released = await nativeResourceInstrumentation(driver);
    assert(
      released.activeObjectUrls === 0 &&
        released.activeIntersectionObservers === 0 &&
        released.activeResizeObservers === 0,
      "RPI image owner cleanup failed.",
    );

    setStage("RPI-01 native fallback and appearance checkpoint");
    await driver.execute(`
      const locator = ${JSON.stringify(locator)};
      const envelope = JSON.parse(localStorage.getItem('voxleaf.reader.positions') ?? '{"schemaVersion":1,"states":[]}');
      envelope.states = [{ schemaVersion: 1, bookIdentity: locator.bookIdentity, locator, preferences: {} }, ...envelope.states.filter(state => state.bookIdentity.value !== locator.bookIdentity.value)];
      localStorage.setItem('voxleaf.reader.positions', JSON.stringify(envelope));
      const original = Range.prototype.getClientRects;
      globalThis.__rpiRangeOriginal = original;
      globalThis.__rpiRangeObservations = 0;
      Range.prototype.getClientRects = function () {
        if (this.startContainer.parentElement?.closest('p')?.textContent?.startsWith('RPI passage 8.')) {
          globalThis.__rpiRangeObservations += 1;
          throw new Error('synthetic-rpi-range-unavailable');
        }
        return original.call(this);
      };
      return true;
    `);
    await injectNativeFile(driver, fixturePath);
    await waitForCondition(
      driver,
      `return document.querySelector('.semantic-reader')?.getAttribute('aria-busy') !== 'true' && globalThis.__rpiRangeObservations > 0;`,
    );
    const preserved = `const current = JSON.parse(localStorage.getItem('voxleaf.reader.positions')).states.find(state => state.bookIdentity.value === ${JSON.stringify(locator.bookIdentity.value)}); return JSON.stringify(current?.locator) === ${JSON.stringify(JSON.stringify(locator))};`;
    await openReaderSettings(driver);
    const setPreference = async (name, value) => {
      const applied = await driver.execute(
        `const [name, value] = arguments;
         if (name === "theme") {
           const radio = document.querySelector('input[name="theme"][value="' + value + '"]');
           if (!(radio instanceof HTMLInputElement)) return false;
           radio.click();
           return radio.checked;
         }
         const control = document.querySelector('select[name="' + name + '"]');
         if (!(control instanceof HTMLSelectElement)) return false;
         control.value = value;
         control.dispatchEvent(new Event('change', { bubbles: true }));
         return control.value === value;`,
        [name, value],
      );
      assert(
        applied,
        "Native reader preferences were not persisted or restored.",
      );
    };
    for (const [name, value] of [
      ["textScale", "large"],
      ["lineSpacing", "spacious"],
      ["contentWidth", "wide"],
      ["theme", "dark"],
    ]) {
      await setPreference(name, value);
      await delay(650);
      assert(
        await driver.execute(preserved),
        "RPI appearance replaced the canonical checkpoint.",
      );
    }
    // Restore the disposable profile's defaults before the existing native
    // interaction matrix. The saved RPI checkpoint remains for process restart.
    for (const [name, value] of [
      ["textScale", "standard"],
      ["lineSpacing", "comfortable"],
      ["contentWidth", "standard"],
      ["theme", "system"],
    ]) {
      await setPreference(name, value);
    }
    await closeReaderSettings(driver);
    await delay(650);
    await driver.execute(
      `Range.prototype.getClientRects = globalThis.__rpiRangeOriginal; delete globalThis.__rpiRangeOriginal; delete globalThis.__rpiFirstSource; window.dispatchEvent(new Event('pagehide')); return true;`,
    );
    await replaceNativePublicationForCleanup(driver, dismissalPath);
    assert(
      await driver.execute(preserved),
      "RPI close replaced the canonical checkpoint.",
    );
  }

  async function restoreNativeImageCheckpoint(driver, fixturePath, locator) {
    await injectNativeFile(driver, fixturePath);
    await waitForCondition(
      driver,
      `
      const reader = document.querySelector('.semantic-reader');
      const viewport = document.querySelector('[data-reader-scroll-owner="true"]');
      const paragraph = Array.from(document.querySelectorAll('.semantic-document p')).find(element => element.textContent.startsWith('RPI passage 8.'));
      if (!reader || !viewport || !paragraph || reader.getAttribute('aria-busy') === 'true') return false;
      const range = document.createRange();
      range.setStart(paragraph.firstChild, 100); range.setEnd(paragraph.firstChild, 101);
      const rect = range.getBoundingClientRect(); const bounds = viewport.getBoundingClientRect();
      return rect.top >= bounds.top && rect.bottom <= bounds.bottom;
    `,
    );
    await delay(650);
    assert(
      await driver.execute(
        `const current = JSON.parse(localStorage.getItem('voxleaf.reader.positions')).states.find(state => state.bookIdentity.value === ${JSON.stringify(locator.bookIdentity.value)}); return JSON.stringify(current?.locator) === ${JSON.stringify(JSON.stringify(locator))};`,
      ),
      "RPI canonical checkpoint did not survive process restart.",
    );
  }

  return { exerciseNativeImageLifecycle, restoreNativeImageCheckpoint };
}
