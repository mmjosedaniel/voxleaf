import { sameBookIdentity, type ReadingLocatorV1 } from "@voxleaf/shared";

export { sameBookIdentity };

export function locatorsEqual(
  left: ReadingLocatorV1,
  right: ReadingLocatorV1,
): boolean {
  return (
    left.schemaVersion === right.schemaVersion &&
    sameBookIdentity(left.bookIdentity, right.bookIdentity) &&
    left.spineItemId === right.spineItemId &&
    left.spineItemIndex === right.spineItemIndex &&
    left.anchor.kind === right.anchor.kind &&
    left.anchor.formatVersion === right.anchor.formatVersion &&
    left.anchor.value === right.anchor.value &&
    left.anchor.anchorIndex === right.anchor.anchorIndex &&
    left.textOffsetCodePoints === right.textOffsetCodePoints &&
    left.progression === right.progression
  );
}
