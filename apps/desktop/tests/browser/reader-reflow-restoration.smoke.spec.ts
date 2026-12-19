import { expect, test, type Page } from "@playwright/test";
import { openEpubPublication } from "@voxleaf/epub";
import report from "../../../../packages/shared/fixtures/contracts/host-profile-compatibility-report/v1/valid-synthetic.json" with { type: "json" };

import { ACTIVE_VISUAL_LOCATOR_READING_LINE_INSET_PX } from "../../src/reader/active-visual-locator";
import { DEFAULT_READER_PREFERENCES } from "../../src/reader/reader-preferences";
import { closeSettings, openSettings } from "./settings-helpers";

const LOCAL_ORIGIN = "http://127.0.0.1:4173";
const POSITION_STORAGE_KEY = "voxleaf.reader.positions";
const PREFERENCE_STORAGE_KEY = "voxleaf.reader.preferences";

for (const [element, direction, href] of [
  ["span", "rtl", ""],
  ["span", "auto", ""],
  ["a", "rtl", ' href="https://example.invalid/direction-label"'],
] as const) {
  test(`VF-0096 preserves visual order across strong formatting in ${element} for ${direction}${href ? " with external href" : ""}`, async ({
    page,
  }) => {
    const { buildMinimalEpubFixture } = await import("@voxleaf/epub/testing");
    const bytes = await buildMinimalEpubFixture({
      chapterDocument: `<html xmlns="http://www.w3.org/1999/xhtml" dir="ltr"><body><p id="target">Before <${element} dir="${direction}"${href}>א<strong>ב</strong>ג</${element}> after</p><p dir="ltr">A<strong>B</strong>C</p><small dir="rtl"><p>Block retained.</p></small></body></html>`,
    });
    await page.goto(LOCAL_ORIGIN);
    await page.getByLabel("Open a book").setInputFiles({
      name: "synthetic-inline-direction.epub",
      mimeType: "application/epub+zip",
      buffer: Buffer.from(bytes),
    });
    const paragraphs = page.locator(".semantic-document p");
    await expect(paragraphs).toHaveCount(3);
    await expect(paragraphs.nth(2)).toHaveText("Block retained.");
    await expect(
      paragraphs.nth(0).locator("a, button, [role=link], [href]"),
    ).toHaveCount(0);
    const coordinates = (paragraph: Element, glyphs: string) => {
      const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
      const positions: { x: number; y: number }[] = [];
      for (const glyph of glyphs) {
        walker.currentNode = paragraph;
        for (
          let node = walker.nextNode();
          node !== null;
          node = walker.nextNode()
        ) {
          const offset = node.textContent?.indexOf(glyph) ?? -1;
          if (offset === -1) continue;
          const range = document.createRange();
          range.setStart(node, offset);
          range.setEnd(node, offset + 1);
          const rect = range.getBoundingClientRect();
          positions.push({ x: rect.x, y: rect.y });
          break;
        }
      }
      return positions;
    };
    const rtl = await paragraphs.nth(0).evaluate(coordinates, "אבג");
    expect(rtl).toHaveLength(3);
    expect(rtl[0]!.y).toBe(rtl[2]!.y);
    expect(rtl[0]!.x).toBeGreaterThan(rtl[1]!.x);
    expect(rtl[1]!.x).toBeGreaterThan(rtl[2]!.x);
    const ltr = await paragraphs.nth(1).evaluate(coordinates, "ABC");
    expect(ltr).toHaveLength(3);
    expect(ltr[0]!.x).toBeLessThan(ltr[1]!.x);
    expect(ltr[1]!.x).toBeLessThan(ltr[2]!.x);
  });
}

test("FSF-VF-0075 nested explicit Auto resolves locally after same-byte reopen", async ({
  page,
}) => {
  const { buildMinimalEpubFixture } = await import("@voxleaf/epub/testing");
  const bytes = await buildMinimalEpubFixture({
    chapterDocument:
      '<html xmlns="http://www.w3.org/1999/xhtml" dir="auto"><head><title>Synthetic direction</title></head><body><p>English.</p><p dir="auto">עברית <em dir="auto">English</em></p><p>עברית</p><p dir="rtl">עברית</p></body></html>',
  });
  const file = {
    name: "synthetic-auto.epub",
    mimeType: "application/epub+zip",
    buffer: Buffer.from(bytes),
  };
  await page.goto(LOCAL_ORIGIN);
  const savedPosition = () =>
    page.evaluate(
      (key) =>
        JSON.parse(localStorage.getItem(key) ?? "{}").states?.[0]?.locator,
      POSITION_STORAGE_KEY,
    );
  let saved: unknown;
  for (const pass of ["open", "reopen"]) {
    if (pass === "reopen") await page.reload();
    await page.getByLabel("Open a book").setInputFiles(file);
    const paragraphs = page.locator(".semantic-document p");
    await expect(paragraphs).toHaveCount(4);
    if (pass === "reopen") {
      await expect(page.getByRole("status")).toHaveText(
        "Reading position restored.",
      );
      expect(await savedPosition()).toEqual(saved);
    }
    expect(
      await paragraphs.evaluateAll((values) =>
        values.map((value) => getComputedStyle(value).direction),
      ),
    ).toEqual(["ltr", "rtl", "ltr", "rtl"]);
    await expect(paragraphs.nth(1)).toHaveAttribute("dir", "rtl");
    expect(
      await paragraphs
        .nth(1)
        .locator("em")
        .evaluate((value) => getComputedStyle(value).direction),
    ).toBe("ltr");
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    await expect.poll(savedPosition).toBeDefined();
    saved = await savedPosition();
  }
});

test("FSF-CR1-VF-0075 flattened Auto containers share direction and survive reopen", async ({
  page,
}) => {
  const { buildMinimalEpubFixture } = await import("@voxleaf/epub/testing");
  const bytes = await buildMinimalEpubFixture({
    chapterDocument:
      '<html xmlns="http://www.w3.org/1999/xhtml" dir="auto"><head><title>Synthetic direction</title></head><body><p>א <span dir="auto">א <em>Inherited English</em><span dir="auto">English <strong>עברית nested</strong></span><em dir="ltr">Fixed English</em></span><em>Sibling English</em></p><div dir="auto"><p>א first</p><p>Second English</p></div><div dir="ltr"><p><span dir="auto">א <em>Opposite English</em></span></p></div>' +
      '<p dir="auto">123 <em dir="rtl">א excluded</em></p>' +
      `<p><custom-box dir="auto">${".".repeat(8191)}\u{1e900}<em>Late English</em></custom-box></p>` +
      'Before <custom-box dir="auto">א <nested-box dir="auto">English <strong>עברית unknown</strong></nested-box><p id="mixed">Mixed English</p>tail</custom-box> after' +
      '<custom-box dir="auto"><p>א first unknown</p><p>Unknown block English</p></custom-box>' +
      '<p>Before <custom-box dir="auto">א <em>Unknown inline English</em></custom-box> after</p></body></html>',
  });
  const file = {
    name: "synthetic-auto-scopes.epub",
    mimeType: "application/epub+zip",
    buffer: Buffer.from(bytes),
  };
  await page.goto(LOCAL_ORIGIN);
  const savedPosition = () =>
    page.evaluate(
      (key) =>
        JSON.parse(localStorage.getItem(key) ?? "{}").states?.[0]?.locator,
      POSITION_STORAGE_KEY,
    );
  let saved: unknown;
  for (const pass of ["open", "reopen"]) {
    if (pass === "reopen") await page.reload();
    await page.getByLabel("Open a book").setInputFiles(file);
    const paragraphs = page.locator(".semantic-document p");
    await expect(paragraphs).toHaveCount(12);
    for (const [label, expected] of [
      ["Inherited English", "rtl"],
      ["עברית nested", "ltr"],
      ["Fixed English", "ltr"],
      ["Sibling English", "rtl"],
      ["Opposite English", "rtl"],
      ["א excluded", "rtl"],
      ["Late English", "rtl"],
      ["עברית unknown", "ltr"],
      ["Mixed English", "rtl"],
      ["Unknown block English", "rtl"],
      ["Unknown inline English", "rtl"],
    ]) {
      expect
        .soft(
          await page
            .getByText(label!, { exact: true })
            .evaluate((element) => getComputedStyle(element).direction),
        )
        .toBe(expected);
    }
    expect
      .soft(
        await paragraphs
          .nth(2)
          .evaluate((element) => getComputedStyle(element).direction),
      )
      .toBe("rtl");
    expect(
      await paragraphs
        .nth(4)
        .evaluate((element) => getComputedStyle(element).direction),
    ).toBe("ltr");
    expect(
      await page.evaluate(
        (value) => {
          const native = document.createElement("span");
          native.dir = "auto";
          native.textContent = value;
          return native.matches(":dir(rtl)");
        },
        ".".repeat(8191) + "\u{1e900}",
      ),
    ).toBe(true);
    if (pass === "reopen") {
      await expect(page.getByRole("status")).toHaveText(
        "Reading position restored.",
      );
      expect(await savedPosition()).toEqual(saved);
    }
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    await expect.poll(savedPosition).toBeDefined();
    saved = await savedPosition();
  }
});

test("VF-0064 implicit RTL has explicit paragraph geometry after reopening", async ({
  page,
}) => {
  const { buildMinimalEpubFixture } = await import("@voxleaf/epub/testing");
  const sentence = "עברית בעברית עם טקסט לבדיקה.";
  const bytes = await buildMinimalEpubFixture({
    chapterDocument: `<html xmlns="http://www.w3.org/1999/xhtml" dir="ltr"><head><title>Synthetic direction</title></head><body><div dir="rtl">${sentence}</div><p dir="rtl">${sentence}</p><div dir="ltr"><span dir="rtl">${sentence}</span></div>${"<p>Filler.</p>".repeat(30)}</body></html>`,
  });
  await page.setViewportSize({ width: 760, height: 720 });
  await page.goto(LOCAL_ORIGIN);
  const file = {
    name: "synthetic-direction.epub",
    mimeType: "application/epub+zip",
    buffer: Buffer.from(bytes),
  };
  const savedPosition = () =>
    page.evaluate(
      (key) =>
        JSON.parse(localStorage.getItem(key) ?? "{}").states?.[0]?.locator,
      POSITION_STORAGE_KEY,
    );
  let saved: unknown;
  for (const pass of ["open", "reopen"]) {
    if (pass === "reopen") await page.reload();
    await page.getByLabel("Open a book").setInputFiles(file);
    const paragraphs = page.locator(".semantic-document p");
    await expect(paragraphs).toHaveCount(33);
    if (pass === "reopen") {
      await expect(page.getByRole("status")).toHaveText(
        "Reading position restored.",
      );
      expect(await savedPosition()).toEqual(saved);
    }
    const geometry = await paragraphs.evaluateAll((elements) =>
      elements.slice(0, 3).map((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        range.collapse(true);
        return {
          direction: getComputedStyle(element).direction,
          caretInset: Math.round(
            element.getBoundingClientRect().right -
              range.getBoundingClientRect().right,
          ),
        };
      }),
    );
    expect(geometry[0]).toEqual(geometry[1]);
    expect(geometry[0]?.direction).toBe("rtl");
    expect(geometry[2]?.direction).toBe("ltr");
    if (pass === "open") {
      const viewport = page.locator(".reader-viewport");
      await page.getByRole("link", { name: "Skip to reader content" }).focus();
      await page.keyboard.press("Enter");
      await expect(viewport.locator("article")).toBeFocused();
      // Land on a passage rather than the empty scroll runway after the text.
      await page.keyboard.press("PageDown");
      await expect
        .poll(() => viewport.evaluate((element) => element.scrollTop))
        .toBeGreaterThan(0);
      await expect
        .poll(() =>
          viewport.evaluate((element, inset) => {
            const viewport = element.getBoundingClientRect();
            const readingLine = viewport.top + inset;
            return Array.from(element.querySelectorAll(".semantic-document p"))
              .slice(3)
              .some((paragraph) => {
                const { top, bottom } = paragraph.getBoundingClientRect();
                return top < viewport.bottom && readingLine < bottom;
              });
          }, ACTIVE_VISUAL_LOCATOR_READING_LINE_INSET_PX),
        )
        .toBe(true);
      await expect
        .poll(async () => (await savedPosition())?.anchor.anchorIndex)
        .toBeGreaterThan(0);
      await page.keyboard.press("Home");
      await expect
        .poll(() => viewport.evaluate((element) => element.scrollTop))
        .toBe(0);
      await expect
        .poll(async () => (await savedPosition())?.anchor.anchorIndex)
        .toBe(0);
      saved = await savedPosition();
      await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    }
  }
});

test("R7-04 audible advancement supersedes a pending typography restoration", ({
  page,
}) => exerciseAudibleReflow(page, false));

test("FSF-VF-0074 bounded mounted Stop/resize/reopen and manual successor investigation", ({
  page,
}) => exerciseAudibleReflow(page, false, true));

test("FSF-VF-0074 late image layout preserves the pre-Stop heard checkpoint", ({
  page,
}) => exerciseAudibleReflow(page, false, true, true));

test("CCF-C08 completed decoration leaves typography restoration in control", ({
  page,
}) => exerciseAudibleReflow(page, true));

async function exerciseAudibleReflow(
  page: Page,
  completeBeforeReflow: boolean,
  investigateAfterStop = false,
  delayedImage = false,
): Promise<void> {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.name));
  const fixture = await import("@voxleaf/epub/testing");
  const paragraphs = Array.from({ length: 18 }, (_, i) => {
    const sentence = `Synthetic passage ${i} contains ordinary words for controlled reader placement and audible advancement. `;
    // Keep the image above the heard anchor but nearby after it shrinks.
    const content =
      delayedImage && i === 5
        ? `${sentence.repeat(3)}<img src="../images/cover.png" alt="Synthetic delayed illustration"/>${sentence.repeat(9)}`
        : sentence;
    return `<p id="p${i}">${content}</p>`;
  });
  const bytes = await fixture.buildMinimalEpubFixture({
    ...(delayedImage
      ? {
          packageDocument: fixture
            .minimalPackageDocument()
            .replace(
              "</manifest>",
              '<item id="cover" href="images/cover.png" media-type="image/png"/></manifest>',
            ),
          additionalEntries: [
            {
              name: "EPUB/images/cover.png",
              content: fixture.syntheticStaticPngBytes(),
            },
          ],
        }
      : {}),
    chapterDocument: `<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Synthetic</title></head><body>${paragraphs.join("")}</body></html>`,
  });
  const opened = await openEpubPublication(bytes);
  if (!opened.ok) throw new Error("r7-browser-fixture");
  const initial = opened.publication.locators[5]!.startLocator;
  await opened.publication.close();
  await page.addInitScript(
    ({
      report,
      initial,
      key,
      displayPreference,
      investigateAfterStop,
      delayedImage,
    }) => {
      const retainPosition =
        investigateAfterStop && localStorage.getItem(key) !== null;
      if (!retainPosition) localStorage.clear();
      if (displayPreference !== undefined)
        localStorage.setItem(displayPreference.key, displayPreference.value);
      if (!retainPosition)
        localStorage.setItem(
          key,
          JSON.stringify({
            schemaVersion: 1,
            states: [
              {
                schemaVersion: 1,
                bookIdentity: initial.bookIdentity,
                locator: initial,
                preferences: {},
              },
            ],
          }),
        );
      const control = {
        hold: false,
        frames: new Map<number, FrameRequestCallback>(),
        next: 100000,
        advance: () => {},
        starts: 0,
        imageReleases: [] as Array<() => void>,
      };
      Reflect.set(globalThis, "__r7", control);
      if (delayedImage && !retainPosition) {
        const decode = HTMLImageElement.prototype.decode;
        HTMLImageElement.prototype.decode = async function () {
          await decode.call(this);
          if (this.src.startsWith("blob:"))
            await new Promise<void>((resolve) =>
              control.imageReleases.push(resolve),
            );
        };
      }
      const raf = requestAnimationFrame.bind(globalThis);
      const cancel = cancelAnimationFrame.bind(globalThis);
      globalThis.requestAnimationFrame = (callback) => {
        if (!control.hold) return raf(callback);
        const id = control.next++;
        control.frames.set(id, callback);
        return id;
      };
      globalThis.cancelAnimationFrame = (id) => {
        control.frames.delete(id);
        cancel(id);
      };
      const Original = AudioContext;
      globalThis.AudioContext = class extends Original {
        override createBufferSource() {
          const source = super.createBufferSource();
          Object.defineProperty(source, "onended", {
            configurable: true,
            set: (callback: ((event: Event) => void) | null) => {
              if (callback) {
                control.starts += 1;
                control.advance = () => callback(new Event("ended"));
              }
            },
          });
          return source;
        }
      };
      const state = (state: string) => ({
        schemaVersion: 1,
        protocolVersion: 1,
        kind: "state",
        serviceInstanceId: "service:r7",
        state,
      });
      const capabilities = {
        schemaVersion: 1,
        protocolVersion: 1,
        kind: "capabilities",
        serviceInstanceId: "service:r7",
        report: {
          schemaVersion: 1,
          capabilities: {
            localSpeechGeneration: "unknown",
            streamingGeneration: "unsupported",
            generationCancellation: "unsupported",
            hardwareAcceleration: "unknown",
            cpuFallback: "unsupported",
          },
        },
        cancellationContainment:
          "identity-invalidation-then-worker-termination",
      };
      let checkSequence = 0;
      Reflect.set(window, "isTauri", true);
      Reflect.set(window, "__TAURI_INTERNALS__", {
        invoke: async (command: string) => {
          switch (command) {
            case "detect_host_profile_compatibility":
              return report;
            case "reserve_tts_profile_check":
              return `check:${(++checkSequence).toString(16).padStart(16, "0")}`;
            case "cancel_tts_profile_check":
              return null;
            case "tts_profile_configuration_available":
              return true;
            case "start_tts_service":
              return [
                state("handshaking"),
                {
                  schemaVersion: 1,
                  protocolVersion: 1,
                  kind: "handshakeAccepted",
                  serviceInstanceId: "service:r7",
                },
                state("unloaded"),
                capabilities,
              ];
            case "prepare_tts_service":
              return [
                state("loading"),
                state("warming"),
                state("ready"),
                capabilities,
              ];
            case "synthesize_tts_segment":
              return new ArrayBuffer(24_000 * 4);
            case "shutdown_tts_service":
              return [state("stopping"), state("stopped")];
            default:
              throw "tts-service-unavailable";
          }
        },
      });
    },
    {
      report,
      initial,
      key: POSITION_STORAGE_KEY,
      investigateAfterStop,
      delayedImage,
      ...(completeBeforeReflow
        ? {
            displayPreference: {
              key: PREFERENCE_STORAGE_KEY,
              value: JSON.stringify({
                ...DEFAULT_READER_PREFERENCES,
                contentWidth: "narrow",
              }),
            },
          }
        : {}),
    },
  );
  if (delayedImage) await page.setViewportSize({ width: 900, height: 480 });
  await page.goto("/");
  await page.getByLabel("Open a book").setInputFiles({
    name: "synthetic-r7-reflow.epub",
    mimeType: "application/epub+zip",
    buffer: Buffer.from(bytes),
  });
  await expect(page.getByRole("status")).toHaveText(
    "Reading position restored.",
  );
  await page.locator('[data-narration-action="play"]').click();
  await expect
    .poll(() => page.evaluate(() => Reflect.get(globalThis, "__r7").starts))
    .toBe(1);
  if (delayedImage) {
    for (let starts = 2; starts <= 7; starts++) {
      await page.evaluate(() => Reflect.get(globalThis, "__r7").advance());
      await expect
        .poll(() => page.evaluate(() => Reflect.get(globalThis, "__r7").starts))
        .toBe(starts);
    }
  }
  if (!delayedImage) {
    const settings = await openSettings(page);
    const proof = await page.evaluate(
      async ({ completeBeforeReflow, readingLineInset }) => {
        const control = Reflect.get(globalThis, "__r7");
        const root = document.querySelector<HTMLElement>(
          '[data-reader-scroll-owner="true"]',
        )!;
        const highlights = (
          CSS as typeof CSS & { highlights: HighlightRegistry }
        ).highlights;
        control.hold = true;
        if (completeBeforeReflow) {
          control.advance();
          await Promise.resolve();
        }
        const completedRange = completeBeforeReflow
          ? highlights.get("voxleaf-narration-active")?.values().next().value
          : undefined;
        const endpointDistances = () => {
          if (!(completedRange instanceof Range)) return undefined;
          const readingLine =
            root.getBoundingClientRect().top +
            root.clientTop +
            readingLineInset;
          const start = completedRange.cloneRange();
          const end = completedRange.cloneRange();
          start.collapse(true);
          end.collapse(false);
          return {
            start: start.getBoundingClientRect().top - readingLine,
            end: end.getBoundingClientRect().top - readingLine,
          };
        };
        const beforeEndpoints = endpointDistances();
        const select =
          document.querySelector<HTMLSelectElement>(
            "select#reader-text-scale",
          ) ??
          Array.from(document.querySelectorAll("select")).find((element) =>
            Array.from(element.options).some(
              (option) => option.value === "extra-large",
            ),
          )!;
        select.value = "large";
        select.dispatchEvent(new Event("change", { bubbles: true }));
        await Promise.resolve();
        const pending = control.frames.size;
        const before = root.scrollTop;
        if (!completeBeforeReflow) control.advance();
        // Hold all reflow frames in this task while the buffered successor waits.
        await Promise.resolve();
        for (let round = 0; round < 16; round += 1) {
          const frames = [...control.frames.entries()] as Array<
            [number, FrameRequestCallback]
          >;
          control.frames.clear();
          for (const [, callback] of frames) callback(performance.now());
          await Promise.resolve();
        }
        control.hold = false;
        return {
          pending,
          before,
          after: root.scrollTop,
          highlighted: highlights.has("voxleaf-narration-active"),
          starts: control.starts,
          beforeEndpoints,
          afterEndpoints: endpointDistances(),
        };
      },
      {
        completeBeforeReflow,
        readingLineInset: ACTIVE_VISUAL_LOCATOR_READING_LINE_INSET_PX,
      },
    );
    expect(proof.highlighted).toBe(true);
    if (completeBeforeReflow) {
      expect(proof.starts).toBe(1);
      expect(proof.beforeEndpoints).toBeDefined();
      expect(proof.afterEndpoints).toBeDefined();
      expect(
        proof.beforeEndpoints!.end - proof.beforeEndpoints!.start,
      ).toBeGreaterThan(10);
      expect(Math.abs(proof.afterEndpoints!.end)).toBeLessThan(1);
      expect(proof.afterEndpoints!.start).toBeLessThan(-10);
      await expect(
        page.locator('[data-reader-text-scale="large"]'),
      ).toBeVisible();
    } else {
      expect(Math.abs(proof.after - proof.before)).toBeLessThan(1);
    }
    expect(proof.pending).toBeGreaterThan(0);
    await closeSettings(page, settings);
  }
  if (delayedImage)
    await expect
      .poll(() =>
        page.evaluate(
          () => Reflect.get(globalThis, "__r7").imageReleases.length,
        ),
      )
      .toBeGreaterThan(0);
  const beforeStop = investigateAfterStop
    ? await page.evaluate(
        (key) =>
          JSON.parse(localStorage.getItem(key) ?? "{}").states?.[0]?.locator,
        POSITION_STORAGE_KEY,
      )
    : undefined;
  if (investigateAfterStop) expect(beforeStop).toBeDefined();
  if (delayedImage) expect(beforeStop.textOffsetCodePoints).toBeGreaterThan(0);
  await page.locator('[data-narration-action="stop"]').click();
  if (investigateAfterStop) {
    const savedPosition = () =>
      page.evaluate(
        (key) =>
          JSON.parse(localStorage.getItem(key) ?? "{}").states?.[0]?.locator,
        POSITION_STORAGE_KEY,
      );
    await expect.poll(savedPosition).toBeDefined();
    const heard = await savedPosition();
    expect(heard).toEqual(beforeStop);
    const settleAndFlush = () =>
      page.evaluate(async (notifyScroll) => {
        // Exercise real observer/scroll sampling without calling a save method.
        const root = document.querySelector(
          '[data-reader-scroll-owner="true"]',
        )!;
        if (notifyScroll) root.dispatchEvent(new Event("scroll"));
        for (let index = 0; index < 12; index++)
          await new Promise(requestAnimationFrame);
        window.dispatchEvent(new Event("pagehide"));
        await new Promise(requestAnimationFrame);
      }, !delayedImage);
    if (delayedImage) {
      await settleAndFlush();
      expect.soft(await savedPosition()).toEqual(heard);
      const imageHeight = () =>
        page
          .locator(".semantic-raster-host")
          .evaluate((host) => host.getBoundingClientRect().height);
      const beforeImage = await imageHeight();
      await page.evaluate(() => {
        for (const release of Reflect.get(
          globalThis,
          "__r7",
        ).imageReleases.splice(0))
          release();
      });
      await expect(page.locator(".semantic-raster-image")).toHaveCount(1);
      await settleAndFlush();
      expect(beforeImage).toBeGreaterThan(await imageHeight());
      expect.soft(await savedPosition()).toEqual(heard);
    }
    await page.setViewportSize({ width: 900, height: 640 });
    await settleAndFlush();
    expect.soft(await savedPosition()).toEqual(heard);
    await page.reload();
    await page.getByLabel("Open a book").setInputFiles({
      name: "synthetic-r7-reflow.epub",
      mimeType: "application/epub+zip",
      buffer: Buffer.from(bytes),
    });
    await expect(page.getByRole("status")).toHaveText(
      "Reading position restored.",
    );
    expect.soft(await savedPosition()).toEqual(heard);
    await page.getByRole("link", { name: "Skip to reader content" }).focus();
    await page.keyboard.press("Enter");
    const beforeManual = await savedPosition();
    await page.keyboard.press("PageDown");
    await expect.poll(savedPosition).not.toEqual(beforeManual);
    const manual = await savedPosition();
    await settleAndFlush();
    expect(await savedPosition()).toEqual(manual);
    await page.reload();
    await page.getByLabel("Open a book").setInputFiles({
      name: "synthetic-r7-reflow.epub",
      mimeType: "application/epub+zip",
      buffer: Buffer.from(bytes),
    });
    await expect(page.getByRole("status")).toHaveText(
      "Reading position restored.",
    );
    expect(await savedPosition()).toEqual(manual);
  }
  expect(errors).toEqual([]);
}

test("EFC-01 same-chapter destination ref churn keeps geometry work bounded", async ({
  page,
}) => {
  const fixture = await import("@voxleaf/epub/testing");
  const bytes = await fixture.buildMinimalEpubFixture({
    chapterDocument:
      '<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Synthetic</title></head><body><p id="a">Alpha passage <a href="#b">Go beta</a></p><p id="b">Beta passage <a href="#a">Go alpha</a></p><p>Third mounted passage.</p></body></html>',
  });
  await page.goto("/");
  await page.getByLabel("Open a book").setInputFiles({
    name: "synthetic-ref-churn.epub",
    mimeType: "application/epub+zip",
    buffer: Buffer.from(bytes),
  });
  await expect(page.locator(".semantic-document p")).toHaveCount(3);
  await page.evaluate(() => {
    const original = Element.prototype.getBoundingClientRect;
    Reflect.set(globalThis, "__efcMeasurements", 0);
    Element.prototype.getBoundingClientRect = function () {
      if (this.matches(".semantic-document p"))
        Reflect.set(
          globalThis,
          "__efcMeasurements",
          Reflect.get(globalThis, "__efcMeasurements") + 1,
        );
      return original.call(this);
    };
  });
  const sample = () =>
    page.evaluate(async () => {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      Reflect.set(globalThis, "__efcMeasurements", 0);
      document
        .querySelector('[data-reader-scroll-owner="true"]')!
        .dispatchEvent(new Event("scroll"));
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      return Reflect.get(globalThis, "__efcMeasurements") as number;
    });
  await page.getByRole("button", { name: "Go beta", exact: true }).click();
  const baseline = await sample();
  for (let index = 0; index < 20; index += 1) {
    await page
      .getByRole("button", {
        name: index % 2 === 0 ? "Go alpha" : "Go beta",
        exact: true,
      })
      .click();
  }
  expect(await sample()).toBeLessThanOrEqual(baseline + 2);
  expect(baseline).toBeGreaterThan(0);
});

test("MAF-07 restores an empty line-break range using its actual block geometry", async ({
  page,
}) => {
  const fixtureModule = await import("@voxleaf/epub/testing");
  const paragraphs =
    "<p>Synthetic surrounding passage with ordinary words.</p>".repeat(40);
  const bytes = await fixtureModule.buildMinimalEpubFixture({
    chapterDocument:
      '<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Synthetic</title></head><body>' +
      paragraphs +
      '<p id="empty"><br/></p>' +
      paragraphs +
      "</body></html>",
  });
  const opened = await openEpubPublication(bytes);
  if (!opened.ok) throw new Error("synthetic-reflow-open-failed");
  const locator = opened.publication.locators.find(
    (block) => block.startLocator.anchor.value === "empty",
  )?.startLocator;
  await opened.publication.close();
  if (locator === undefined) throw new Error("synthetic-reflow-target-missing");
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.name));
  await page.goto("/");
  await page.evaluate(
    ({ key, locator }) => {
      localStorage.setItem(
        key,
        JSON.stringify({
          schemaVersion: 1,
          states: [
            {
              schemaVersion: 1,
              bookIdentity: locator.bookIdentity,
              locator,
              preferences: {},
            },
          ],
        }),
      );
    },
    { key: POSITION_STORAGE_KEY, locator },
  );
  try {
    await page.getByLabel("Open a book").setInputFiles({
      name: "synthetic-empty-range.epub",
      mimeType: "application/epub+zip",
      buffer: Buffer.from(bytes),
    });
    await expect(page.getByRole("status")).toHaveText(
      "Reading position restored.",
    );
    const target = page.locator(".semantic-document p").nth(40);
    const geometry = await target.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      range.collapse(true);
      const rect = range.getBoundingClientRect();
      return {
        rectangles: range.getClientRects().length,
        bounds: [rect.top, rect.right, rect.bottom, rect.left],
        height: element.getBoundingClientRect().height,
      };
    });
    expect(geometry.rectangles).toBe(0);
    expect(geometry.bounds).toEqual([0, 0, 0, 0]);
    expect(geometry.height).toBeGreaterThan(0);
    await expect
      .poll(() =>
        target.evaluate((element, inset) => {
          const viewport = document.querySelector(
            '[data-reader-scroll-owner="true"]',
          )!;
          return Math.abs(
            element.getBoundingClientRect().top -
              viewport.getBoundingClientRect().top -
              inset,
          );
        }, ACTIVE_VISUAL_LOCATOR_READING_LINE_INSET_PX),
      )
      .toBeLessThan(1);
    expect(pageErrors).toEqual([]);
  } finally {
    await page.evaluate(
      (key) => localStorage.removeItem(key),
      POSITION_STORAGE_KEY,
    );
  }
});

interface PassageSignature {
  readonly blockIndex: number;
  readonly textOffsetCodePoints: number;
}

interface ReflowRangeSample {
  readonly textOffsetCodePoints: number;
  readonly top: number;
}

async function buildReflowFixture(): Promise<Uint8Array> {
  const fixtureModule = await import("@voxleaf/epub/testing");
  return fixtureModule.buildReaderRestorationEpubFixture();
}

async function buildNavigationFixture(): Promise<Uint8Array> {
  const fixtureModule = await import("@voxleaf/epub/testing");
  return fixtureModule.buildReaderNavigationEpubFixture();
}

async function passageAtReadingLine(
  page: Page,
): Promise<PassageSignature | undefined> {
  return page.evaluate((readingLineInset) => {
    const viewport = document.querySelector<HTMLElement>(
      '[data-reader-scroll-owner="true"]',
    );
    if (viewport === null) {
      return undefined;
    }
    const readingLine = viewport.getBoundingClientRect().top + readingLineInset;
    const blocks = Array.from(
      document.querySelectorAll<HTMLElement>(
        ".semantic-document h1, .semantic-document h2, .semantic-document h3, .semantic-document h4, .semantic-document h5, .semantic-document h6, .semantic-document p",
      ),
    );
    const passage = blocks.find((block) =>
      block.textContent?.includes("Preserved synthetic passage"),
    );
    if (passage === undefined) {
      return undefined;
    }
    const bounds = passage.getBoundingClientRect();
    const x = Math.min(bounds.right - 1, bounds.left + 1);
    const position = document.caretPositionFromPoint?.(x, readingLine);
    const range =
      position === null || position === undefined
        ? document.caretRangeFromPoint?.(x, readingLine)
        : undefined;
    const node = position?.offsetNode ?? range?.startContainer;
    const offset = position?.offset ?? range?.startOffset;
    if (node === undefined || offset === undefined || !passage.contains(node)) {
      return undefined;
    }
    const prefix = document.createRange();
    prefix.selectNodeContents(passage);
    try {
      prefix.setEnd(node, offset);
    } catch {
      return undefined;
    }
    return {
      blockIndex: blocks.indexOf(passage),
      textOffsetCodePoints: Array.from(prefix.toString()).length,
    };
  }, ACTIVE_VISUAL_LOCATOR_READING_LINE_INSET_PX);
}

async function clearReflowRangeSamples(page: Page): Promise<void> {
  await page.evaluate(() => {
    (
      globalThis as typeof globalThis & {
        __voxleafReflowRangeSamples: ReflowRangeSample[];
      }
    ).__voxleafReflowRangeSamples.length = 0;
  });
}

async function restoredRangeSample(page: Page): Promise<ReflowRangeSample> {
  let sample: ReflowRangeSample | undefined;
  await expect
    .poll(async () => {
      sample = await page.evaluate((readingLineInset) => {
        const viewport = document.querySelector<HTMLElement>(
          '[data-reader-scroll-owner="true"]',
        );
        if (viewport === null) {
          return undefined;
        }
        const readingLine =
          viewport.getBoundingClientRect().top + readingLineInset;
        const samples = (
          globalThis as typeof globalThis & {
            __voxleafReflowRangeSamples: ReflowRangeSample[];
          }
        ).__voxleafReflowRangeSamples;
        return [...samples]
          .reverse()
          .find((candidate) => Math.abs(candidate.top - readingLine) <= 0.75);
      }, ACTIVE_VISUAL_LOCATOR_READING_LINE_INSET_PX);
      return sample;
    })
    .toBeDefined();
  return sample!;
}

function holdInitialReaderFrames(): void {
  const raf = window.requestAnimationFrame;
  const cancel = window.cancelAnimationFrame;
  const held = new Map<number, FrameRequestCallback>();
  let id = -1;
  window.requestAnimationFrame = (callback) => {
    const frame = id--;
    held.set(frame, callback);
    return frame;
  };
  window.cancelAnimationFrame = (frame) => {
    if (frame < 0) held.delete(frame);
    else cancel.call(window, frame);
  };
  Reflect.set(globalThis, "__cfrInitialFrames", held);
  Reflect.set(globalThis, "__cfrReleaseInitialFrames", () => {
    window.requestAnimationFrame = raf;
    window.cancelAnimationFrame = cancel;
    for (const callback of held.values()) raf.call(window, callback);
    held.clear();
  });
}

for (const order of [
  [
    ["Text size", "large"],
    ["Line spacing", "spacious"],
  ],
  [
    ["Line spacing", "spacious"],
    ["Text size", "large"],
  ],
] as const) {
  test(`CFR-12 held initial placement applies both persisted preferences starting with ${order[0][0]}`, async ({
    page,
  }) => {
    const bytes = await buildReflowFixture();
    const opened = await openEpubPublication(bytes);
    if (!opened.ok) throw new Error("synthetic-preferences-fixture");
    const initial = opened.publication.locators[5]!.startLocator;
    await opened.publication.close();
    await page.goto("/");
    await page.evaluate(
      ({ key, locator }) => {
        localStorage.setItem(
          key,
          JSON.stringify({
            schemaVersion: 1,
            states: [
              {
                schemaVersion: 1,
                bookIdentity: locator.bookIdentity,
                locator,
                preferences: {},
              },
            ],
          }),
        );
      },
      { key: POSITION_STORAGE_KEY, locator: initial },
    );
    await page.evaluate(holdInitialReaderFrames);
    const file = {
      name: "synthetic-held-preferences.epub",
      mimeType: "application/epub+zip",
      buffer: Buffer.from(bytes),
    };
    await page.getByLabel("Open a book").setInputFiles(file);
    const reader = page.locator(".semantic-reader");
    await expect(reader).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => Reflect.get(globalThis, "__cfrInitialFrames").size),
      )
      .toBeGreaterThan(0);
    const settings = await openSettings(page);
    for (const [label, value] of order) {
      await settings.getByLabel(label).selectOption(value);
      await expect(settings.getByLabel(label)).toHaveValue(value);
    }
    await expect(reader).toHaveAttribute("data-reader-text-scale", "standard");
    await expect(reader).toHaveAttribute(
      "data-reader-line-spacing",
      "comfortable",
    );
    await closeSettings(page, settings);
    await page.evaluate(() =>
      Reflect.get(globalThis, "__cfrReleaseInitialFrames")(),
    );
    await expect(reader).toHaveAttribute("data-reader-text-scale", "large");
    await expect(reader).toHaveAttribute(
      "data-reader-line-spacing",
      "spacious",
    );
    await page.reload();
    await page.getByLabel("Open a book").setInputFiles(file);
    await expect(reader).toHaveAttribute("data-reader-text-scale", "large");
    await expect(reader).toHaveAttribute(
      "data-reader-line-spacing",
      "spacious",
    );
  });
}

test("only the failed font shows a localized fallback and keeps the selection", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 480 });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/fonts/literata/**", async (route) => {
    await gate;
    await route.abort("failed");
  });
  await page.goto("/");
  await page.getByLabel("Open a book").setInputFiles({
    name: "synthetic-font-fallback.epub",
    mimeType: "application/epub+zip",
    buffer: Buffer.from(await buildReflowFixture()),
  });
  const reader = page.locator(".semantic-reader");
  const settings = await openSettings(page);
  const font = settings.getByRole("combobox", { name: "Font", exact: true });
  await font.selectOption("eb-garamond");
  await expect(reader).toHaveAttribute(
    "data-reader-font-family",
    "eb-garamond",
  );
  await font.focus();
  try {
    const requested = page.waitForRequest("**/fonts/literata/**");
    await font.selectOption("literata");
    await requested;
    await expect(font).toHaveAccessibleDescription("");
  } finally {
    release();
  }
  await expect(font).toHaveAccessibleDescription(/using the default font/);
  await expect(font).toBeFocused();
  await expect(font).toHaveValue("literata");
  await expect(reader).toHaveAttribute("data-reader-font-family", "georgia");
  await expect
    .poll(() =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) ?? "null")?.fontFamily,
        PREFERENCE_STORAGE_KEY,
      ),
    )
    .toBe("literata");
  await settings.locator('select[name="interfaceLanguage"]').selectOption("es");
  const fuente = page.getByRole("combobox", { name: "Fuente", exact: true });
  await expect(fuente).toHaveAccessibleDescription(/fuente predeterminada/);
  await fuente.selectOption("source-sans-3");
  await expect(fuente).toHaveAccessibleDescription("");
  await expect(reader).toHaveAttribute(
    "data-reader-font-family",
    "source-sans-3",
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a delayed font keeps a new manual passage and yields to the next scroll", async ({
  page,
}) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/fonts/literata/**", async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto("/");
  const file = {
    name: "synthetic-delayed-font.epub",
    mimeType: "application/epub+zip",
    buffer: Buffer.from(await buildReflowFixture()),
  };
  const open = () => page.getByLabel("Open a book").setInputFiles(file);
  await open();
  const reader = page.locator(".semantic-reader");
  const viewport = page.locator('[data-reader-scroll-owner="true"]');
  const passage = () =>
    viewport.evaluate((element, inset) => {
      const line = element.getBoundingClientRect().top + inset;
      return [...element.querySelectorAll(".semantic-document p")].findIndex(
        (paragraph) => paragraph.getBoundingClientRect().bottom > line,
      );
    }, ACTIVE_VISUAL_LOCATOR_READING_LINE_INSET_PX);
  const settings = await openSettings(page);
  let scrolled: number;
  try {
    const requested = page.waitForRequest("**/fonts/literata/**");
    await settings.getByLabel("Font").selectOption("literata");
    await requested;
    await closeSettings(page, settings);
    await expect(reader).toHaveAttribute("data-reader-font-family", "georgia");
    await viewport.hover();
    await page.mouse.wheel(0, 720);
    await expect.poll(passage).toBeGreaterThan(3);
    scrolled = await passage();
  } finally {
    release();
  }
  await expect(reader).toHaveAttribute("data-reader-font-family", "literata");
  await expect
    .poll(async () => Math.abs((await passage()) - scrolled))
    .toBeLessThanOrEqual(1);
  await page.mouse.wheel(0, 420);
  await expect.poll(passage).toBeGreaterThan(scrolled + 1);

  // Force a recovered position on cold reopen. Its repair write must not
  // overwrite a manual scroll made before the saved alignment runs.
  const savedAnchor = () =>
    page.evaluate(
      (key) =>
        JSON.parse(localStorage.getItem(key) ?? "null")?.states[0]?.locator
          .anchor.anchorIndex ?? 0,
      POSITION_STORAGE_KEY,
    );
  await expect.poll(savedAnchor).toBeGreaterThan(scrolled);
  await page.evaluate((key) => {
    const envelope = JSON.parse(localStorage.getItem(key)!);
    envelope.states[0].locator.textOffsetCodePoints = 999_999;
    localStorage.setItem(key, JSON.stringify(envelope));
  }, POSITION_STORAGE_KEY);
  await page.reload();
  await page.evaluate(holdInitialReaderFrames);
  await open();
  await expect(reader).toHaveAttribute("data-reader-font-family", "literata");
  await expect(reader).toHaveAttribute("aria-busy", "true");
  await viewport.hover();
  await page.mouse.wheel(0, 350);
  await expect.poll(passage).toBeGreaterThan(1);
  const latest = await passage();
  await page.evaluate(() =>
    Reflect.get(globalThis, "__cfrReleaseInitialFrames")(),
  );
  await expect(reader).not.toHaveAttribute("aria-busy", "true");
  expect(await passage()).toBe(latest);
  await expect.poll(savedAnchor).toBeLessThan(scrolled);
  await page.reload();
  await open();
  await expect(reader).not.toHaveAttribute("aria-busy", "true");
  await expect
    .poll(async () => Math.abs((await passage()) - latest))
    .toBeLessThanOrEqual(1);
  await viewport.hover();
  await page.mouse.wheel(0, 350);
  await expect.poll(passage).toBeGreaterThan(latest + 1);
});

test("preserves one canonical passage across preferences, rapid changes, viewport resize, and zoom", async ({
  context,
  page,
}) => {
  let unexpectedRequestCount = 0;
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.name));
  await context.route("**/*", async (route) => {
    const requestUrl = new URL(route.request().url());
    if (requestUrl.origin === LOCAL_ORIGIN) {
      await route.continue();
      return;
    }
    unexpectedRequestCount += 1;
    await route.abort("blockedbyclient");
  });
  await page.addInitScript(
    (keys) => {
      const marker = "voxleaf-test-reader-state-cleared";
      if (sessionStorage.getItem(marker) === "true") {
        return;
      }
      for (const key of keys) {
        localStorage.removeItem(key);
      }
      sessionStorage.setItem(marker, "true");
    },
    [POSITION_STORAGE_KEY, PREFERENCE_STORAGE_KEY],
  );
  await page.addInitScript(() => {
    const samples: ReflowRangeSample[] = [];
    Object.defineProperty(globalThis, "__voxleafReflowRangeSamples", {
      configurable: false,
      value: samples,
    });
    const getClientRects = Range.prototype.getClientRects;
    Range.prototype.getClientRects = function (): DOMRectList {
      const rects = getClientRects.call(this);
      if (!this.collapsed) {
        return rects;
      }
      const element =
        this.startContainer.nodeType === Node.ELEMENT_NODE
          ? (this.startContainer as Element)
          : this.startContainer.parentElement;
      const block = element?.closest("p");
      if (
        block === null ||
        block === undefined ||
        !block.textContent?.includes("Preserved synthetic passage")
      ) {
        return rects;
      }
      const prefix = document.createRange();
      prefix.selectNodeContents(block);
      try {
        prefix.setEnd(this.startContainer, this.startOffset);
      } catch {
        return rects;
      }
      const rect = rects.item(0) ?? this.getBoundingClientRect();
      samples.push({
        textOffsetCodePoints: Array.from(prefix.toString()).length,
        top: rect.top,
      });
      return rects;
    };
  });

  try {
    await page.setViewportSize({ width: 900, height: 500 });
    await page.goto("/");
    const publicationBytes = await buildReflowFixture();
    await page.getByLabel("Open a book").setInputFiles({
      name: "private-reflow-smoke.epub",
      mimeType: "application/epub+zip",
      buffer: Buffer.from(publicationBytes),
    });
    await expect(page.getByRole("status")).toHaveText(
      "The EPUB opened successfully.",
    );

    const passage = page
      .locator(".semantic-document p")
      .filter({ hasText: "Preserved synthetic passage" });
    await expect(passage).toBeVisible();
    await expect(page.locator(".semantic-reader")).not.toHaveAttribute(
      "aria-busy",
      "true",
    );
    let initialPassage: PassageSignature | undefined;
    await expect
      .poll(async () => {
        await passage.evaluate((element, readingLineInset) => {
          const viewport = document.querySelector<HTMLElement>(
            '[data-reader-scroll-owner="true"]',
          )!;
          const bounds = element.getBoundingClientRect();
          const lineHeight = Number.parseFloat(
            getComputedStyle(element).lineHeight,
          );
          const readingLine =
            viewport.getBoundingClientRect().top + readingLineInset;
          const desiredTop = readingLine - lineHeight * 1.25;
          viewport.scrollTop += bounds.top - desiredTop;
        }, ACTIVE_VISUAL_LOCATOR_READING_LINE_INSET_PX);
        await page.evaluate(
          () =>
            new Promise<void>((resolve) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve()),
              ),
            ),
        );
        initialPassage = await passageAtReadingLine(page);
        return initialPassage;
      })
      .toBeDefined();

    expect(initialPassage).toBeDefined();
    expect(initialPassage!.textOffsetCodePoints).toBeGreaterThan(0);

    const settings = await openSettings(page);
    let canonicalOffset: number | undefined;
    for (const [label, value] of [
      ["Font", "literata"],
      ["Text size", "small"],
      ["Text size", "standard"],
      ["Text size", "large"],
      ["Text size", "extra-large"],
      ["Line spacing", "compact"],
      ["Line spacing", "comfortable"],
      ["Line spacing", "spacious"],
      ["Content width", "wide"],
      ["Content width", "standard"],
      ["Content width", "narrow"],
      ["Theme", "light"],
      ["Theme", "system"],
      ["Theme", "dark"],
    ] as const) {
      const control =
        label === "Theme"
          ? settings.locator(`input[name="theme"][value="${value}"]`)
          : settings.getByLabel(label);
      await clearReflowRangeSamples(page);
      if (label === "Theme") {
        await control.check();
      } else {
        await control.evaluate((element: HTMLSelectElement, nextValue) => {
          element.focus({ preventScroll: true });
          element.value = nextValue;
          element.dispatchEvent(new Event("change", { bubbles: true }));
        }, value);
      }
      const sample = await restoredRangeSample(page);
      canonicalOffset ??= sample.textOffsetCodePoints;
      expect(sample.textOffsetCodePoints).toBe(canonicalOffset);
      await expect(control).toBeFocused();
    }
    expect(canonicalOffset).toBeGreaterThan(0);

    const focusOwner = settings.getByRole("radio", {
      name: "Dark",
      exact: true,
    });
    await focusOwner.focus();
    await clearReflowRangeSamples(page);
    await page.evaluate(() => {
      const textScale = document.querySelector<HTMLSelectElement>(
        'select[name="textScale"]',
      );
      const lineSpacing = document.querySelector<HTMLSelectElement>(
        'select[name="lineSpacing"]',
      );
      if (textScale === null || lineSpacing === null) {
        throw new Error("Reader preference controls are unavailable.");
      }
      textScale.value = "standard";
      textScale.dispatchEvent(new Event("change", { bubbles: true }));
      lineSpacing.value = "compact";
      lineSpacing.dispatchEvent(new Event("change", { bubbles: true }));
      textScale.value = "large";
      textScale.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect((await restoredRangeSample(page)).textOffsetCodePoints).toBe(
      canonicalOffset,
    );
    await expect(focusOwner).toBeFocused();
    await expect(settings.getByLabel("Text size")).toHaveValue("large");
    await expect(settings.getByLabel("Line spacing")).toHaveValue("compact");

    for (const viewport of [
      { width: 1_280, height: 720 },
      { width: 768, height: 600 },
      { width: 360, height: 640 },
      { width: 320, height: 640 },
    ]) {
      await clearReflowRangeSamples(page);
      await page.setViewportSize(viewport);
      expect((await restoredRangeSample(page)).textOffsetCodePoints).toBe(
        canonicalOffset,
      );
      await expect(focusOwner).toBeFocused();
      await expect
        .poll(() =>
          page.evaluate(
            (key) =>
              JSON.parse(localStorage.getItem(key) ?? "{}").states?.[0]?.locator
                .textOffsetCodePoints,
            POSITION_STORAGE_KEY,
          ),
        )
        .toBe(canonicalOffset);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }

    await clearReflowRangeSamples(page);
    await page.setViewportSize({ width: 640, height: 720 });
    await restoredRangeSample(page);
    await clearReflowRangeSamples(page);
    await page.evaluate(() => {
      document.documentElement.style.zoom = "125%";
      window.dispatchEvent(new Event("resize"));
    });
    expect((await restoredRangeSample(page)).textOffsetCodePoints).toBe(
      canonicalOffset,
    );
    await expect(focusOwner).toBeFocused();

    await page.emulateMedia({
      colorScheme: "dark",
      forcedColors: "active",
      reducedMotion: "reduce",
    });
    // The pointer selected Dark. Return by keyboard to exercise :focus-visible.
    await page.keyboard.press("Shift+Tab");
    await expect(settings.getByLabel("Interface language")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(focusOwner).toBeFocused();
    await expect(focusOwner).toBeChecked();
    const accessibleMediaState = await page
      .locator(".semantic-reader")
      .evaluate((reader) => ({
        forcedColors: matchMedia("(forced-colors: active)").matches,
        reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
        colorScheme: getComputedStyle(reader).colorScheme,
        scrollBehavior: getComputedStyle(reader).scrollBehavior,
        transitionDuration: getComputedStyle(reader).transitionDuration,
        focusOutlineStyle: getComputedStyle(document.activeElement as Element)
          .outlineStyle,
        focusOutlineWidth: Number.parseFloat(
          getComputedStyle(document.activeElement as Element).outlineWidth,
        ),
      }));
    expect(accessibleMediaState).toMatchObject({
      forcedColors: true,
      reducedMotion: true,
      scrollBehavior: "auto",
      transitionDuration: "0s",
    });
    expect(accessibleMediaState.colorScheme).toContain("dark");
    expect(accessibleMediaState.focusOutlineStyle).not.toBe("none");
    expect(accessibleMediaState.focusOutlineWidth).toBeGreaterThan(0);
    await page.emulateMedia({ forcedColors: "none" });
    await closeSettings(page, settings);

    await expect
      .poll(() =>
        page.evaluate(
          ([positionKey, preferenceKey]) => {
            const serializedPosition = localStorage.getItem(positionKey);
            const serializedPreferences = localStorage.getItem(preferenceKey);
            if (serializedPosition === null || serializedPreferences === null) {
              return null;
            }
            const positions = JSON.parse(serializedPosition) as {
              schemaVersion: number;
              states: Array<{
                locator: { textOffsetCodePoints: number };
                preferences: Record<string, unknown>;
              }>;
            };
            return {
              positionSchemaVersion: positions.schemaVersion,
              stateCount: positions.states.length,
              textOffsetCodePoints:
                positions.states[0]?.locator.textOffsetCodePoints,
              readingPreferences: positions.states[0]?.preferences,
              displayPreferences: JSON.parse(serializedPreferences),
              containsRenderedPassage: serializedPosition.includes(
                "Preserved synthetic passage",
              ),
              containsPrivateFilename: serializedPosition.includes(
                "private-reflow-smoke.epub",
              ),
            };
          },
          [POSITION_STORAGE_KEY, PREFERENCE_STORAGE_KEY] as const,
        ),
      )
      .toEqual({
        positionSchemaVersion: 1,
        stateCount: 1,
        textOffsetCodePoints: canonicalOffset,
        readingPreferences: {},
        displayPreferences: {
          schemaVersion: 2,
          fontFamily: "literata",
          textScale: "large",
          lineSpacing: "compact",
          contentWidth: "narrow",
          theme: "dark",
        },
        containsRenderedPassage: false,
        containsPrivateFilename: false,
      });

    await page.reload();
    const exactRestoreInput = page.getByLabel("Open a book");
    await exactRestoreInput.focus();
    await exactRestoreInput.setInputFiles({
      name: "private-reflow-smoke.epub",
      mimeType: "application/epub+zip",
      buffer: Buffer.from(publicationBytes),
    });
    await expect(page.getByRole("status")).toHaveText(
      "Reading position restored.",
    );
    const restoredSettings = await openSettings(page);
    await expect(restoredSettings.getByLabel("Font")).toHaveValue("literata");
    await expect(page.locator(".semantic-reader")).toHaveAttribute(
      "data-reader-font-family",
      "literata",
    );
    await expect(restoredSettings.getByLabel("Text size")).toHaveValue("large");
    await expect(restoredSettings.getByLabel("Line spacing")).toHaveValue(
      "compact",
    );
    await expect(restoredSettings.getByLabel("Content width")).toHaveValue(
      "narrow",
    );
    await expect(
      restoredSettings.getByRole("radio", { name: "Dark", exact: true }),
    ).toBeChecked();
    await closeSettings(page, restoredSettings);
    expect((await restoredRangeSample(page)).textOffsetCodePoints).toBe(
      canonicalOffset,
    );
    await exactRestoreInput.focus();
    await expect(exactRestoreInput).toBeFocused();

    await page.evaluate((positionKey) => {
      const serialized = localStorage.getItem(positionKey);
      if (serialized === null) {
        throw new Error("Synthetic position state is unavailable.");
      }
      const envelope = JSON.parse(serialized) as {
        states: Array<{
          locator: { textOffsetCodePoints: number };
        }>;
      };
      const state = envelope.states[0];
      if (state === undefined) {
        throw new Error("Synthetic position entry is unavailable.");
      }
      state.locator.textOffsetCodePoints = 999_999;
      localStorage.setItem(positionKey, JSON.stringify(envelope));
    }, POSITION_STORAGE_KEY);

    await page.reload();
    const recoveredRestoreInput = page.getByLabel("Open a book");
    await recoveredRestoreInput.focus();
    await recoveredRestoreInput.setInputFiles({
      name: "private-reflow-smoke.epub",
      mimeType: "application/epub+zip",
      buffer: Buffer.from(publicationBytes),
    });
    await expect(page.getByRole("status")).toHaveText(
      "Reading position restored to the nearest available passage.",
    );
    await expect(
      page.getByText(
        "The saved reading position was adjusted to the nearest available passage.",
      ),
    ).toBeVisible();
    const recoveredSample = await restoredRangeSample(page);
    expect(recoveredSample.textOffsetCodePoints).toBeGreaterThan(0);
    expect(recoveredSample.textOffsetCodePoints).toBeLessThan(999_999);
    await expect
      .poll(() =>
        page.evaluate((positionKey) => {
          const serialized = localStorage.getItem(positionKey);
          if (serialized === null) {
            return undefined;
          }
          const envelope = JSON.parse(serialized) as {
            states: Array<{
              locator: { textOffsetCodePoints: number };
            }>;
          };
          return envelope.states[0]?.locator.textOffsetCodePoints;
        }, POSITION_STORAGE_KEY),
      )
      .toBe(recoveredSample.textOffsetCodePoints);
    await expect(recoveredRestoreInput).toBeFocused();
    await expect(page).toHaveURL(`${LOCAL_ORIGIN}/`);
    expect(pageErrors).toEqual([]);
    expect(unexpectedRequestCount).toBe(0);
  } finally {
    if (!page.isClosed() && page.url().startsWith(LOCAL_ORIGIN)) {
      await page.evaluate(
        (keys) => {
          for (const key of keys) {
            localStorage.removeItem(key);
          }
        },
        [POSITION_STORAGE_KEY, PREFERENCE_STORAGE_KEY],
      );
    }
    await context.unroute("**/*");
  }
});

test("VF-0143 a trusted wheel at the boundary cannot claim the later restoration scroll", async ({
  page,
}) => {
  const { buildMinimalEpubFixture } = await import("@voxleaf/epub/testing");
  const bytes = await buildMinimalEpubFixture({
    chapterDocument: `<html xmlns="http://www.w3.org/1999/xhtml"><body><p>${"Synthetic text for measuring a wrapped reading position. ".repeat(120)}</p>${"<p>Synthetic control passage.</p>".repeat(20)}</body></html>`,
  });
  const opened = await openEpubPublication(bytes);
  if (!opened.ok) throw new Error(opened.detail);
  const target = opened.publication.resolveLocator({
    ...opened.publication.defaultStartLocator!,
    textOffsetCodePoints: 2_000,
  }).locator;
  await opened.publication.close();
  await page.setViewportSize({ width: 940, height: 640 });
  await page.goto("/");
  await page.evaluate(
    ({ key, target }) => {
      localStorage.setItem(
        key,
        JSON.stringify({
          schemaVersion: 1,
          states: [
            {
              schemaVersion: 1,
              bookIdentity: target.bookIdentity,
              locator: target,
              preferences: {},
            },
          ],
        }),
      );
      const scrollBy = HTMLElement.prototype.scrollBy;
      const frame = window.requestAnimationFrame;
      HTMLElement.prototype.scrollBy = function (
        this: HTMLElement,
        ...args: Parameters<HTMLElement["scrollBy"]>
      ) {
        if (!this.matches(".reader-viewport"))
          return scrollBy.apply(this, args);
        HTMLElement.prototype.scrollBy = scrollBy;
        window.requestAnimationFrame = (callback) => {
          window.requestAnimationFrame = frame;
          Reflect.set(globalThis, "__releaseReaderRestoration", () => {
            scrollBy.apply(this, args);
            frame.call(window, callback);
          });
          return 0;
        };
      } as typeof scrollBy;
    },
    { key: POSITION_STORAGE_KEY, target },
  );
  const file = {
    name: "synthetic-boundary-wheel.epub",
    mimeType: "application/epub+zip",
    buffer: Buffer.from(bytes),
  };
  const open = () => page.getByLabel("Open a book").setInputFiles(file);
  await open();
  await page.waitForFunction(() =>
    Boolean(Reflect.get(globalThis, "__releaseReaderRestoration")),
  );
  const viewport = page.getByRole("region", {
    name: "Publication reading viewport",
  });
  await viewport.hover();
  const position = () => viewport.evaluate((root) => root.scrollTop);
  expect(await position()).toBe(0);
  const trustedWheel = page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        document
          .querySelector(".reader-viewport")!
          .addEventListener("wheel", (event) => resolve(event.isTrusted), {
            once: true,
          });
      }),
  );
  await page.mouse.wheel(0, -120);
  expect(await trustedWheel).toBe(true);
  expect(await position()).toBe(0);
  await page.evaluate(() =>
    Reflect.get(globalThis, "__releaseReaderRestoration")(),
  );
  await expect.poll(position).toBeGreaterThan(100);
  await expect(page.getByRole("status")).toHaveText(
    "Reading position restored.",
  );
  const saved = () =>
    page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!).states[0].locator,
      POSITION_STORAGE_KEY,
    );
  await page.evaluate(async () => {
    for (let frame = 0; frame < 3; frame += 1)
      await new Promise(requestAnimationFrame);
    window.dispatchEvent(new Event("pagehide"));
  });
  expect(await saved()).toEqual(target);
  await page.reload();
  await open();
  await expect(page.getByRole("status")).toHaveText(
    "Reading position restored.",
  );
  expect(await saved()).toEqual(target);
  await viewport.hover();
  const before = await position();
  await page.mouse.wheel(0, 500);
  await expect.poll(position).toBeGreaterThan(before + 100);
  await expect.poll(saved).not.toEqual(target);
});

for (const forcedColors of ["active", "none"] as const) {
  test(`VF-0151 keeps focused reading content visible with forced colors ${forcedColors}`, async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors });
    await page.setViewportSize({ width: 760, height: 620 });
    await page.goto("/");
    await page.getByLabel("Open a book").setInputFiles({
      name: "synthetic-reader-focus.epub",
      mimeType: "application/epub+zip",
      buffer: Buffer.from(await buildNavigationFixture()),
    });
    const article = page.getByRole("article", {
      name: "Current reading section",
    });
    const show = page.getByRole("button", { name: "Show table of contents" });
    const contents = page.getByRole("navigation", {
      name: "Table of contents",
    });
    await show.click();
    await expect(contents).toBeVisible();
    const close = contents.getByRole("button", { name: "Close contents" });
    await close.focus();
    await page.keyboard.press("Enter");
    await expect(show).toBeFocused();
    await show.click();
    await page.getByRole("link", { name: "Skip to reader content" }).focus();
    await page.keyboard.press("Enter");
    await expect(article).toBeFocused();
    await expect(contents).toBeHidden();
    const viewport = page.getByRole("region", {
      name: "Publication reading viewport",
    });
    const before = await viewport.evaluate((element) => element.scrollTop);
    await page.keyboard.press("PageDown");
    await expect
      .poll(() => viewport.evaluate((element) => element.scrollTop))
      .toBeGreaterThan(before);
  });
}

test("operates reader landmarks, skip links, preferences, and navigation by keyboard at the narrow viewport", async ({
  context,
  page,
}) => {
  let unexpectedRequestCount = 0;
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.name));
  await context.route("**/*", async (route) => {
    const requestUrl = new URL(route.request().url());
    if (requestUrl.origin === LOCAL_ORIGIN) {
      await route.continue();
      return;
    }
    unexpectedRequestCount += 1;
    await route.abort("blockedbyclient");
  });
  await page.addInitScript(
    (keys) => {
      for (const key of keys) {
        localStorage.removeItem(key);
      }
    },
    [POSITION_STORAGE_KEY, PREFERENCE_STORAGE_KEY],
  );

  try {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/");
    const publicationBytes = await buildNavigationFixture();
    await page.getByLabel("Open a book").setInputFiles({
      name: "private-keyboard-smoke.epub",
      mimeType: "application/epub+zip",
      buffer: Buffer.from(publicationBytes),
    });
    await expect(page.getByRole("status")).toHaveText(
      "The EPUB opened successfully.",
    );

    const initialUrl = page.url();
    const skipLink = page.getByRole("link", {
      name: "Skip to reader content",
    });
    await skipLink.focus();
    await expect(skipLink).toBeVisible();
    await page.keyboard.press("Enter");
    const readerArticle = page.getByRole("article", {
      name: "Current reading section",
    });
    await expect(readerArticle).toBeFocused();
    await expect(page).toHaveURL(initialUrl);

    const readerViewport = page.getByRole("region", {
      name: "Publication reading viewport",
    });
    await readerViewport.evaluate((element) => {
      element.scrollTop = 0;
    });
    await expect
      .poll(() => readerViewport.evaluate((element) => element.scrollTop))
      .toBe(0);
    const initialScrollY = await readerViewport.evaluate(
      (element) => element.scrollTop,
    );
    await page.keyboard.press("PageDown");
    await expect
      .poll(() => readerViewport.evaluate((element) => element.scrollTop))
      .toBeGreaterThan(initialScrollY);
    await expect(readerArticle).toBeFocused();

    const returnLink = page.getByRole("link", {
      name: "Back to table of contents",
    });
    await returnLink.focus();
    await page.keyboard.press("Enter");
    const toc = page.getByRole("navigation", { name: "Table of contents" });
    await expect(toc).toBeFocused();
    await expect(page).toHaveURL(initialUrl);

    // R8-04: the return action must also focus an already mounted panel.
    await returnLink.focus();
    await page.keyboard.press("Enter");
    await expect(toc).toBeFocused();
    await expect(page).toHaveURL(initialUrl);

    await toc.getByRole("button", { name: "Close contents" }).click();
    const settingsButton = page.getByRole("button", { name: "Settings" });
    await settingsButton.focus();
    await page.keyboard.press("Enter");
    const settings = page.getByRole("dialog", { name: "Settings" });
    await expect(
      settings.getByRole("button", { name: "Close Settings" }),
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(settings.getByLabel("Font")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(settings.getByLabel("Font")).toHaveValue("literata");
    await page.keyboard.press("Tab");
    await expect(settings.getByLabel("Text size")).toBeFocused();
    await page.keyboard.press("End");
    await expect(settings.getByLabel("Text size")).toHaveValue("extra-large");
    await page.keyboard.press("Tab");
    await expect(settings.getByLabel("Line spacing")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(settings.getByLabel("Content width")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(settings.getByLabel("Interface language")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(settings.locator('input[name="theme"]:checked')).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(settingsButton).toBeFocused();

    await page.getByRole("button", { name: "Show table of contents" }).click();
    const reopenedToc = page.getByRole("navigation", {
      name: "Table of contents",
    });
    const continuation = reopenedToc.getByRole("button", {
      name: "Continuation",
    });
    await continuation.focus();
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("heading", { level: 1, name: "Continuation" }),
    ).toBeFocused();
    await expect(page.locator(".reader-navigation-status")).toHaveAttribute(
      "aria-live",
      "polite",
    );
    await expect(page.locator(".reader-navigation-status")).toHaveAttribute(
      "aria-atomic",
      "true",
    );

    const previous = page.getByRole("button", { name: "Previous chapter" });
    await previous.focus();
    await page.keyboard.press("Space");
    await expect(
      page.getByRole("heading", { level: 1, name: "Opening" }),
    ).toBeFocused();

    await page.emulateMedia({
      colorScheme: "dark",
      forcedColors: "active",
      reducedMotion: "reduce",
    });
    await returnLink.focus();
    const narrowAccessibleState = await page.evaluate(() => {
      const focused = document.activeElement;
      const article = document.querySelector(".semantic-document");
      const reader = document.querySelector(".semantic-reader");
      if (
        !(focused instanceof HTMLElement) ||
        !(article instanceof HTMLElement) ||
        !(reader instanceof HTMLElement)
      ) {
        return undefined;
      }
      const focusStyle = getComputedStyle(focused);
      return {
        documentFitsViewport:
          document.documentElement.scrollWidth <= window.innerWidth,
        articleFitsViewport:
          article.getBoundingClientRect().right <= window.innerWidth + 0.5,
        forcedColors: matchMedia("(forced-colors: active)").matches,
        reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
        colorScheme: getComputedStyle(reader).colorScheme,
        transitionDuration: getComputedStyle(reader).transitionDuration,
        outlineStyle: focusStyle.outlineStyle,
        outlineWidth: Number.parseFloat(focusStyle.outlineWidth),
      };
    });
    expect(narrowAccessibleState).toMatchObject({
      documentFitsViewport: true,
      articleFitsViewport: true,
      forcedColors: true,
      reducedMotion: true,
      transitionDuration: "0s",
    });
    expect(narrowAccessibleState?.colorScheme).toContain("dark");
    expect(narrowAccessibleState?.outlineStyle).not.toBe("none");
    expect(narrowAccessibleState?.outlineWidth).toBeGreaterThan(0);

    expect(pageErrors).toEqual([]);
    expect(unexpectedRequestCount).toBe(0);
  } finally {
    if (!page.isClosed() && page.url().startsWith(LOCAL_ORIGIN)) {
      await page.evaluate(
        (keys) => {
          for (const key of keys) {
            localStorage.removeItem(key);
          }
        },
        [POSITION_STORAGE_KEY, PREFERENCE_STORAGE_KEY],
      );
    }
    await context.unroute("**/*");
  }
});
