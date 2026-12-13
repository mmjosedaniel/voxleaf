// Each function is serialized for WebView2. Keep all browser dependencies local.
function installNarrationLifecycle() {
  const observations = {
    createdContexts: 0,
    closedContexts: 0,
    startupState: null,
  };
  globalThis.__voxleafNarrationLifecycle = observations;
  const OriginalContext = globalThis.AudioContext;
  globalThis.AudioContext = class extends OriginalContext {
    constructor(options) {
      super(options);
      observations.createdContexts += 1;
    }
    async close() {
      await super.close();
      observations.closedContexts += 1;
    }
  };
  return true;
}

function installSynchronization() {
  const {
    CSS,
    document,
    MutationObserver,
    performance,
    Element,
    HTMLElement,
    Range,
  } = globalThis;
  const registry = CSS.highlights;
  if (registry === undefined || typeof globalThis.Highlight !== "function") {
    return false;
  }
  globalThis.__voxleafAdaptiveSynchronizationInstrumentation?.stop?.();
  const documentIds = new WeakMap();
  let nextDocumentId = 1;
  const state = {
    active: true,
    clearCount: 0,
    currentDocumentId: undefined,
    currentKey: undefined,
    focusPreserved: true,
    followLatenciesMs: [],
    forbiddenKeys: new Map(),
    lastHighlight: undefined,
    maxDiscardedUnits: 0,
    maxRetainedUnits: 0,
    rangeValid: true,
    stalePlaybackObserved: false,
    transitionCount: 0,
    frame: 0,
  };
  const seekOwner = document.querySelector(".product-narration");
  const seek = {
    armed: false,
    initial: false,
    current: false,
    sawTrue: false,
    mutationCount: 0,
    firstTrueElapsedMs: null,
    startedAt: 0,
  };
  const observeSeek = (records) => {
    if (!state.active || !seek.armed) return;
    seek.current =
      seekOwner?.getAttribute("data-narration-navigation-settling") === "true";
    seek.mutationCount = Math.min(1024, seek.mutationCount + records.length);
    if (seek.current || records.some((record) => record.oldValue === "true")) {
      seek.sawTrue = true;
      seek.firstTrueElapsedMs ??= performance.now() - seek.startedAt;
    }
  };
  const seekObserver = new MutationObserver(observeSeek);
  if (seekOwner !== null)
    seekObserver.observe(seekOwner, {
      attributes: true,
      attributeFilter: ["data-narration-navigation-settling"],
      attributeOldValue: true,
    });
  state.seekDiagnostic = seek;
  state.armSeekDiagnostic = () => {
    seekObserver.takeRecords();
    Object.assign(seek, {
      armed: true,
      initial:
        seekOwner?.getAttribute("data-narration-navigation-settling") ===
        "true",
      current: false,
      sawTrue: false,
      mutationCount: 0,
      firstTrueElapsedMs: null,
      startedAt: performance.now(),
    });
    observeSeek([]);
  };
  const leafSelector = "h1, h2, h3, h4, h5, h6, p, blockquote, li";
  const containingElement = (node) =>
    node instanceof Element ? node : node?.parentElement;
  const containerPath = (container, leaf) => {
    const indexes = [];
    for (let node = container; node !== leaf; node = node.parentNode) {
      const parent = node?.parentNode;
      if (parent === null || parent === undefined) return undefined;
      const index = Array.prototype.indexOf.call(parent.childNodes, node);
      if (index < 0) return undefined;
      indexes.push(index);
    }
    return indexes.reverse().join(".") || "root";
  };
  const rangeDetails = (highlight) => {
    const range = Array.from(highlight)[0];
    if (!(range instanceof Range) || range.collapsed) {
      return undefined;
    }
    const startElement = containingElement(range.startContainer);
    const endElement = containingElement(range.endContainer);
    const article = startElement?.closest(".semantic-document");
    if (
      !(article instanceof HTMLElement) ||
      endElement?.closest(".semantic-document") !== article ||
      !range.startContainer.isConnected ||
      !range.endContainer.isConnected
    ) {
      return undefined;
    }
    let documentId = documentIds.get(article);
    if (documentId === undefined) {
      documentId = nextDocumentId;
      nextDocumentId += 1;
      documentIds.set(article, documentId);
    }
    const leaves = Array.from(article.querySelectorAll(leafSelector));
    const startLeaf = startElement?.closest(leafSelector);
    const endLeaf = endElement?.closest(leafSelector);
    const startIndex = leaves.indexOf(startLeaf);
    const endIndex = leaves.indexOf(endLeaf);
    if (startIndex < 0 || endIndex < 0) {
      return undefined;
    }
    const startPath = containerPath(range.startContainer, startLeaf);
    const endPath = containerPath(range.endContainer, endLeaf);
    if (startPath === undefined || endPath === undefined) return undefined;
    return {
      article,
      documentId,
      key:
        String(documentId) +
        ":" +
        String(startIndex) +
        ":" +
        startPath +
        ":" +
        String(range.startOffset) +
        ":" +
        String(endIndex) +
        ":" +
        endPath +
        ":" +
        String(range.endOffset),
      range,
    };
  };
  const observeFollow = (details, focusOwner, startedAt, attempts = 0) => {
    if (!state.active) {
      return;
    }
    let rect;
    try {
      rect = details.range.getBoundingClientRect();
    } catch {
      state.rangeValid = false;
      return;
    }
    const readerViewport = details.article.closest(
      '[data-reader-scroll-owner="true"]',
    );
    const viewportBounds = readerViewport?.getBoundingClientRect();
    if (viewportBounds === undefined) {
      state.rangeValid = false;
      return;
    }
    const comfortInset = Math.min(24, Math.max(0, viewportBounds.height / 4));
    const comfortTop = viewportBounds.top + comfortInset;
    const comfortBottom = viewportBounds.bottom - comfortInset;
    const inside =
      Number.isFinite(rect.top) &&
      Number.isFinite(rect.bottom) &&
      rect.bottom >= comfortTop - 1 &&
      rect.top <= comfortBottom + 1;
    if (inside || attempts >= 60) {
      if (state.followLatenciesMs.length < 64) {
        state.followLatenciesMs.push(performance.now() - startedAt);
      }
      state.rangeValid &&= inside;
      state.focusPreserved &&= document.activeElement === focusOwner;
      return;
    }
    globalThis.requestAnimationFrame(() =>
      observeFollow(details, focusOwner, startedAt, attempts + 1),
    );
  };
  const sample = () => {
    if (!state.active) {
      return;
    }
    const owner = document.querySelector(".product-narration");
    state.maxRetainedUnits = Math.max(
      state.maxRetainedUnits,
      Number(owner?.getAttribute("data-narration-retained-units")) || 0,
    );
    state.maxDiscardedUnits = Math.max(
      state.maxDiscardedUnits,
      Number(owner?.getAttribute("data-narration-discarded-units")) || 0,
    );
    const highlight = registry.get("voxleaf-narration-active");
    if (highlight !== state.lastHighlight) {
      state.lastHighlight = highlight;
      if (highlight === undefined) {
        state.clearCount += 1;
        state.currentDocumentId = undefined;
        state.currentKey = undefined;
      } else {
        const details = rangeDetails(highlight);
        state.transitionCount += 1;
        if (details === undefined) {
          state.rangeValid = false;
        } else {
          state.currentDocumentId = details.documentId;
          state.currentKey = details.key;
          if (
            state.passagePredecessorEnd !== undefined &&
            details.key !== state.passagePredecessorKey
          ) {
            const end = state.passagePredecessorEnd;
            const gap = end.cloneRange();
            const ordered =
              end.compareBoundaryPoints(Range.START_TO_START, details.range) <=
              0;
            gap.setEnd(details.range.startContainer, details.range.startOffset);
            // This synthetic fixture has no omitted non-narrable prose.
            // Keep only the boolean; never report or retain its text.
            state.passageContinuous =
              ordered && gap.toString().trim().length === 0;
            state.passagePredecessorEnd = undefined;
          }
          for (const [key, armed] of state.forbiddenKeys) {
            if (details.key === key) {
              if (armed) {
                state.stalePlaybackObserved = true;
              }
            } else if (!armed) {
              state.forbiddenKeys.set(key, true);
            }
          }
          observeFollow(details, document.activeElement, performance.now());
        }
      }
    }
    state.frame = globalThis.requestAnimationFrame(sample);
  };
  state.stop = () => {
    state.active = false;
    seek.armed = false;
    seekObserver.disconnect();
    globalThis.cancelAnimationFrame(state.frame);
  };
  Object.defineProperty(
    globalThis,
    "__voxleafAdaptiveSynchronizationInstrumentation",
    { configurable: true, value: state },
  );
  state.frame = globalThis.requestAnimationFrame(sample);
  return true;
}

function captureHighlightMarker() {
  const { CSS } = globalThis;
  const state = globalThis.__voxleafAdaptiveSynchronizationInstrumentation;
  if (state?.active !== true || typeof state.currentKey !== "string") {
    return undefined;
  }
  state.armSeekDiagnostic();
  const range = Array.from(
    CSS.highlights.get("voxleaf-narration-active") ?? [],
  )[0];
  if (range === undefined) return undefined;
  state.passagePredecessorEnd = range.cloneRange();
  state.passagePredecessorEnd.collapse(false);
  state.passagePredecessorKey = state.currentKey;
  state.passageContinuous = undefined;
  return {
    clearCount: state.clearCount,
    currentDocumentId: state.currentDocumentId,
    currentKey: state.currentKey,
    transitionCount: state.transitionCount,
  };
}

function hasFreshSeekTransition() {
  const state = globalThis.__voxleafAdaptiveSynchronizationInstrumentation;
  return (
    state?.active === true &&
    state.seekDiagnostic?.armed === true &&
    state.seekDiagnostic.initial === false &&
    state.seekDiagnostic.sawTrue === true
  );
}

function stopSynchronization() {
  globalThis.__voxleafAdaptiveSynchronizationInstrumentation?.stop?.();
  delete globalThis.__voxleafAdaptiveSynchronizationInstrumentation;
  return true;
}

export const installNarrationLifecycleScript = `return (${installNarrationLifecycle})();`;
export const installSynchronizationScript = `return (${installSynchronization})();`;
export const captureHighlightMarkerScript = `return (${captureHighlightMarker})();`;
export const hasFreshSeekTransitionScript = `return (${hasFreshSeekTransition})();`;
export const stopSynchronizationScript = `return (${stopSynchronization})();`;
