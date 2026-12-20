import type { PublicationLocatedBlock } from "@voxleaf/epub";
import { useLayoutEffect, useRef, useState } from "react";

import { ACTIVE_VISUAL_LOCATOR_READING_LINE_INSET_PX } from "./active-visual-locator";
import { READER_EXPERIENCE_AUTHORITY_V1 } from "./reader-experience-authority";
import type { SemanticDomRangeMapper } from "./semantic-dom-range-mapper";

const TARGET = READER_EXPERIENCE_AUTHORITY_V1.leaf.targetSizePx;
const OVERSCAN = TARGET * 2;

export interface ParagraphLeafRow {
  readonly block: PublicationLocatedBlock;
  /** Button top in the reader content's coordinate system. */
  readonly top: number;
}

export function groupParagraphLeaves(
  rows: readonly ParagraphLeafRow[],
): readonly (readonly ParagraphLeafRow[])[] {
  const groups: ParagraphLeafRow[][] = [];
  for (const row of rows) {
    const group = groups.at(-1);
    const last = group?.at(-1);
    // A chain of overlapping targets shares a single movable control.
    if (group && last && row.top - last.top < TARGET) group.push(row);
    else groups.push([row]);
  }
  return groups;
}

export function adjacentParagraphLeaf(
  blocks: readonly PublicationLocatedBlock[],
  mapper: SemanticDomRangeMapper,
  from: PublicationLocatedBlock,
  direction: -1 | 1,
): PublicationLocatedBlock | undefined {
  const anchor = from.startLocator.anchor.anchorIndex;
  const start = blocks[anchor] === from ? anchor : blocks.indexOf(from);
  if (start < 0) return undefined;
  for (let i = start + direction; i >= 0 && i < blocks.length; i += direction) {
    const block = blocks[i]!;
    if (mapper.leafElementFor(block)) return block;
  }
  return undefined;
}

function sameRows(
  a: readonly ParagraphLeafRow[],
  b: readonly ParagraphLeafRow[],
): boolean {
  return (
    a.length === b.length &&
    a.every((row, i) => row.block === b[i]!.block && row.top === b[i]!.top)
  );
}

/** Observe registrations once. Only measure the small set near the viewport. */
export function useParagraphLeafWindow(
  contentRoot: HTMLElement | null,
  mapper: SemanticDomRangeMapper,
  layoutRevision: string,
  selected: PublicationLocatedBlock | undefined,
): readonly ParagraphLeafRow[] {
  const [rows, setRows] = useState<readonly ParagraphLeafRow[]>([]);
  const refresh = useRef<() => void>(undefined);
  const enabled = selected !== undefined;
  // Without intersection information preserve the single contextual action.
  const fallback =
    typeof IntersectionObserver === "undefined" ? selected : undefined;

  useLayoutEffect(() => {
    const viewport = contentRoot?.closest(".reader-viewport");
    if (!contentRoot || !viewport || !enabled) return;
    const nearby = new Set<HTMLElement>();
    let disposed = false;
    let frame: number | undefined;
    const measure = () => {
      if (disposed) return;
      const origin = contentRoot.getBoundingClientRect().top;
      const bounds = viewport.getBoundingClientRect();
      const next: ParagraphLeafRow[] = [];
      const readingLine =
        bounds.top +
        viewport.clientTop +
        ACTIVE_VISUAL_LOCATOR_READING_LINE_INSET_PX;
      for (const element of nearby) {
        const block = mapper.locatedBlockForNode(element);
        if (
          !block ||
          mapper.leafElementFor(block) !== element ||
          !contentRoot.contains(element)
        )
          continue;
        const rect = element.getBoundingClientRect();
        if (
          !fallback &&
          (rect.bottom < bounds.top - OVERSCAN ||
            rect.top > bounds.bottom + OVERSCAN)
        )
          continue;
        const line = Number.parseFloat(getComputedStyle(element).lineHeight);
        const firstLine =
          rect.top + (Number.isFinite(line) ? line : TARGET) / 2;
        // A long paragraph can still cross the reading line while the next
        // paragraph enters the viewport. Both must remain selectable.
        const center =
          firstLine < bounds.top && rect.bottom > readingLine
            ? readingLine
            : firstLine;
        if (!fallback && (center < bounds.top || center >= bounds.bottom))
          continue;
        // Fit the entire hit area before grouping, including at clipped edges.
        const top = fallback
          ? center - TARGET / 2
          : Math.max(
              bounds.top,
              Math.min(center - TARGET / 2, bounds.bottom - TARGET),
            );
        next.push({ block, top: top - origin });
      }
      next.sort(
        (a, b) =>
          a.top - b.top ||
          a.block.startLocator.anchor.anchorIndex -
            b.block.startLocator.anchor.anchorIndex,
      );
      setRows((previous) => (sameRows(previous, next) ? previous : next));
    };
    const schedule = () => {
      if (disposed || frame !== undefined) return;
      frame = requestAnimationFrame(() => {
        frame = undefined;
        measure();
      });
    };
    const observer = fallback
      ? undefined
      : new IntersectionObserver(
          (entries) => {
            if (disposed) return;
            for (const entry of entries) {
              const element = entry.target as HTMLElement;
              if (entry.isIntersecting) nearby.add(element);
              else nearby.delete(element);
            }
            schedule();
          },
          { root: viewport, rootMargin: `${OVERSCAN}px 0px` },
        );

    let unsubscribe: () => void;
    if (observer) {
      unsubscribe = mapper.observeTextBlocks((element, added) => {
        if (added) observer.observe(element);
        else {
          observer.unobserve(element);
          if (nearby.delete(element)) schedule();
        }
      });
    } else {
      const update = () => {
        nearby.clear();
        const element = fallback && mapper.leafElementFor(fallback);
        if (element) nearby.add(element);
        measure();
      };
      unsubscribe = mapper.subscribe(update);
      update();
    }
    refresh.current = schedule;
    const resize =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(schedule);
    resize?.observe(contentRoot);
    resize?.observe(viewport);
    viewport.addEventListener("scroll", schedule, { passive: true });
    return () => {
      disposed = true;
      refresh.current = undefined;
      unsubscribe();
      viewport.removeEventListener("scroll", schedule);
      resize?.disconnect();
      observer?.disconnect();
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [contentRoot, enabled, fallback, mapper]);

  useLayoutEffect(() => {
    refresh.current?.();
  }, [layoutRevision]);
  return contentRoot && enabled ? rows : [];
}
