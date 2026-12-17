import type { PublicationLocatedBlock } from "@voxleaf/epub";
import type { ReadingLocatorV1 } from "@voxleaf/shared";
import { sameBookIdentity } from "../publication/book-identity";

/** Locators are in spine order with contiguous, chapter-local anchor indexes.
 * Structural containers contribute zero. Preserve indexed lengths even for
 * sections over the DOM limit so visiting them never changes the denominator. */
export function indexReadingProgress(
  blocks: readonly PublicationLocatedBlock[],
) {
  const firstBlock = new Map<number, number>();
  const offsets = new Float64Array(blocks.length);
  let total = 0;
  for (const [index, block] of blocks.entries()) {
    const spine = block.startLocator.spineItemIndex;
    if (!firstBlock.has(spine)) firstBlock.set(spine, index);
    offsets[index] = total;
    total += block.textLengthCodePoints;
  }
  return {
    chapterCount: firstBlock.size,
    percent(locator: ReadingLocatorV1): number | undefined {
      const base = firstBlock.get(locator.spineItemIndex);
      if (base === undefined || !Number.isSafeInteger(total) || total <= 0)
        return undefined;
      const index = base + locator.anchor.anchorIndex;
      const block = blocks[index];
      const start = block?.startLocator;
      const offset = locator.textOffsetCodePoints;
      if (
        !block ||
        !start ||
        !sameBookIdentity(start.bookIdentity, locator.bookIdentity) ||
        start.spineItemIndex !== locator.spineItemIndex ||
        start.spineItemId !== locator.spineItemId ||
        start.anchor.anchorIndex !== locator.anchor.anchorIndex ||
        start.anchor.value !== locator.anchor.value ||
        start.anchor.kind !== locator.anchor.kind ||
        start.anchor.formatVersion !== locator.anchor.formatVersion ||
        !Number.isSafeInteger(offset) ||
        offset < 0 ||
        offset > block.textLengthCodePoints
      )
        return undefined;
      return Math.floor((100 * (offsets[index]! + offset)) / total);
    },
  };
}
