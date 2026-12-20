import type { PublicationLocatedBlock } from "@voxleaf/epub";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { CSSProperties, KeyboardEvent, ReactElement } from "react";
import { createPortal } from "react-dom";
import { useUi } from "../ui-language";
import {
  leafStateFor,
  type ParagraphLeafSnapshot,
} from "./paragraph-leaf-controller";
import {
  adjacentParagraphLeaf,
  groupParagraphLeaves,
  useParagraphLeafWindow,
} from "./paragraph-leaf-window";
import type { ReaderExperienceLeafState } from "./reader-experience-authority";
import type { SemanticDomRangeMapper } from "./semantic-dom-range-mapper";

interface ParagraphLeafProps {
  readonly contentRoot: HTMLElement | null;
  readonly domRangeMapper: SemanticDomRangeMapper;
  readonly blocks: readonly PublicationLocatedBlock[];
  readonly snapshot: ParagraphLeafSnapshot;
  readonly layoutRevision: string;
  readonly focusMode: boolean;
  readonly helpHost: HTMLElement | null;
  readonly placementPending: boolean;
  readonly onFocusTarget: (target: PublicationLocatedBlock | undefined) => void;
  readonly onActivate: (locatedBlock: PublicationLocatedBlock) => void;
}

const HELP = {
  preview: "Start narration here",
  preparing: "Preparing…",
  audible: "Narrating",
};

function restartLabel(block: PublicationLocatedBlock) {
  return block.block.kind === "heading"
    ? "Restart heading"
    : "Restart paragraph";
}

function helpLabel(
  snapshot: ParagraphLeafSnapshot,
  block: PublicationLocatedBlock,
) {
  const state = leafStateFor(snapshot, block);
  return state === "checkpoint" ? restartLabel(block) : HELP[state];
}

function actionName(
  t: (message: string) => string,
  block: PublicationLocatedBlock,
  state: ReaderExperienceLeafState,
) {
  const number = String(block.startLocator.anchor.anchorIndex + 1);
  if (state === "preview") {
    const kind = block.block.kind === "heading" ? "heading" : "paragraph";
    return `${t(HELP.preview)}, ${t(kind)} ${number}`;
  }
  const restart = t(restartLabel(block));
  const status = t(
    state === "audible"
      ? "narrating"
      : state === "preparing"
        ? "preparing"
        : "saved",
  );
  return `${restart} ${number}, ${status}`;
}

interface HelpTarget {
  readonly button: HTMLButtonElement;
  readonly block: PublicationLocatedBlock;
}

function buttonFor(root: HTMLElement | null, block: PublicationLocatedBlock) {
  return root?.querySelector<HTMLButtonElement>(
    `.paragraph-leaf[data-leaf-anchor="${block.startLocator.anchor.anchorIndex}"]`,
  );
}

function LeafHelp({
  target,
  message,
  host,
}: {
  target: HelpTarget;
  message: string;
  host: HTMLElement;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const help = ref.current;
    const viewport = target.button.closest(".reader-viewport");
    if (!help || !viewport) return;
    const previous = host.parentElement?.querySelector(
      '[data-reader-action="previous-chapter"]',
    );
    // Keep the message in the existing progress row when the margin is too
    // narrow or the adjacent chapter control would be covered.
    const place = () => {
      const rect = target.button.getBoundingClientRect();
      const bounds = viewport.getBoundingClientRect();
      const arrow = previous?.getBoundingClientRect();
      const top = rect.top + rect.height / 2 - 15;
      const left = rect.left - help.offsetWidth - 10;
      const margin =
        left >= bounds.left + 18 &&
        top >= bounds.top &&
        top + 30 <= bounds.bottom &&
        (!arrow ||
          top > arrow.bottom + 4 ||
          top + 30 < arrow.top - 4 ||
          left > arrow.right + 4);
      help.toggleAttribute("data-margin", margin);
      help.style.left = `${left}px`;
      help.style.top = `${top}px`;
    };
    place();
    viewport.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", place);
    return () => {
      viewport.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
    };
  }, [target, host, message]);
  return createPortal(
    <div ref={ref} className="paragraph-leaf-help" aria-hidden="true">
      {message}
    </div>,
    host,
  );
}

export function ParagraphLeaf({
  contentRoot,
  domRangeMapper,
  blocks,
  snapshot,
  layoutRevision,
  focusMode,
  helpHost,
  placementPending,
  onFocusTarget,
  onActivate,
}: ParagraphLeafProps): ReactElement | null {
  const { t } = useUi();
  const rows = useParagraphLeafWindow(
    contentRoot,
    domRangeMapper,
    layoutRevision,
    snapshot.locatedBlock,
  );
  const [tabOwner, setTabOwner] = useState<PublicationLocatedBlock>();
  const { selected, targets } = useMemo(() => {
    const selected =
      rows.find((row) => row.block === snapshot.locatedBlock) ??
      rows.find((row) => row.block === snapshot.audible) ??
      rows[0];
    const groups = focusMode && selected ? [rows] : groupParagraphLeaves(rows);
    const targets = groups.map(
      (group) =>
        // Hover may preview other groups, but never retire keyboard focus.
        group.find((row) => row.block === tabOwner) ??
        group.find((row) => row === selected) ??
        group.find((row) => row.block === snapshot.audible) ??
        group[0]!,
    );
    return { selected, targets };
  }, [rows, snapshot.locatedBlock, snapshot.audible, focusMode, tabOwner]);
  const disabled = snapshot.disabled || placementPending;
  const pendingFocus = useRef<PublicationLocatedBlock>(undefined);
  const focused = useRef<HTMLButtonElement>(null);
  const tabStop = targets.find((row) => row.block === tabOwner) ?? selected;
  const pointerDown = useRef<PublicationLocatedBlock>(undefined);
  const timer = useRef<number>(undefined);
  const [help, setHelp] = useState<HelpTarget>();
  const dismiss = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    setHelp(undefined);
  }, []);
  useEffect(() => {
    const escape = (event: globalThis.KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        (help || timer.current !== undefined)
      ) {
        event.preventDefault();
        dismiss();
      }
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [dismiss, help]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  useLayoutEffect(() => {
    const next = pendingFocus.current;
    if (next && domRangeMapper.leafElementFor(next)) {
      if (targets.some((row) => row.block === next)) {
        const button = buttonFor(contentRoot, next);
        if (button) {
          button.focus({ preventScroll: true });
          pendingFocus.current = undefined;
          if (!disabled) setHelp({ block: next, button });
        }
      }
      return;
    }
    pendingFocus.current = undefined;
    // A passive scroll can retire a focused button. Do not scroll the old
    // target back into view or take focus away from another control.
    if (focused.current && !focused.current.isConnected) {
      focused.current = null;
      setTabOwner(undefined);
      onFocusTarget(undefined);
      if (document.activeElement === document.body)
        contentRoot
          ?.closest<HTMLElement>(".reader-viewport")
          ?.focus({ preventScroll: true });
    }
    if (
      help &&
      (disabled ||
        !targets.some((row) => row.block === help.block) ||
        !help.button.isConnected)
    )
      dismiss();
  }, [
    contentRoot,
    disabled,
    dismiss,
    domRangeMapper,
    help,
    onFocusTarget,
    targets,
  ]);

  function move(
    event: KeyboardEvent<HTMLButtonElement>,
    from: PublicationLocatedBlock,
  ) {
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      (event.key !== "ArrowDown" && event.key !== "ArrowUp")
    )
      return;
    event.preventDefault();
    const next = adjacentParagraphLeaf(
      blocks,
      domRangeMapper,
      from,
      event.key === "ArrowDown" ? 1 : -1,
    );
    const element = next && domRangeMapper.leafElementFor(next);
    const viewport = contentRoot?.closest<HTMLElement>(".reader-viewport");
    if (!next || !element || !viewport) return;
    dismiss();
    const bounds = viewport.getBoundingClientRect();
    const target = element.getBoundingClientRect();
    if (target.top < bounds.top + 22 || target.top > bounds.bottom - 44)
      viewport.scrollTop += target.top - bounds.top - 24;
    // A pointer may already have previewed this block. In that case the
    // controller need not publish another snapshot for the keyboard move.
    const button = buttonFor(contentRoot, next);
    if (button) {
      button.focus({ preventScroll: true });
    } else {
      pendingFocus.current = next;
      setTabOwner(next);
      onFocusTarget(next);
    }
  }

  if (!snapshot.locatedBlock || !selected) return null;
  return (
    <>
      {targets.map(({ block, top }) => {
        const state = leafStateFor(snapshot, block);
        const anchor = block.startLocator.anchor.anchorIndex;
        // Scrolling can retire the first row of a dense group without
        // retiring the focused block. Keep its DOM identity through reflow.
        const key =
          typeof IntersectionObserver === "undefined" ? "context" : anchor;
        return (
          <div
            key={key}
            className="paragraph-leaf-host"
            style={{ "--paragraph-leaf-top": `${top}px` } as CSSProperties}
          >
            <button
              type="button"
              className="paragraph-leaf"
              tabIndex={block === tabStop?.block ? 0 : -1}
              data-leaf-anchor={anchor}
              data-leaf-state={state}
              data-placement-pending={placementPending || undefined}
              aria-label={actionName(t, block, state)}
              aria-disabled={disabled || undefined}
              aria-current={state === "audible" ? "true" : undefined}
              onKeyDown={(event) => move(event, block)}
              onFocus={(event) => {
                focused.current = event.currentTarget;
                setTabOwner(block);
                onFocusTarget(block);
                dismiss();
                if (!disabled && event.currentTarget.matches(":focus-visible"))
                  setHelp({ block, button: event.currentTarget });
              }}
              onBlur={(event) => {
                if (event.relatedTarget) pendingFocus.current = undefined;
                focused.current = null;
                setTabOwner(undefined);
                if (!pendingFocus.current) onFocusTarget(undefined);
                dismiss();
              }}
              onPointerDown={() => {
                pointerDown.current = block;
              }}
              onPointerCancel={() => {
                pointerDown.current = undefined;
                dismiss();
              }}
              onPointerEnter={(event) => {
                if (event.pointerType === "touch" || disabled) return;
                const button = event.currentTarget;
                dismiss();
                timer.current = window.setTimeout(() => {
                  timer.current = undefined;
                  if (
                    button.isConnected &&
                    button.dataset.leafAnchor === String(anchor)
                  )
                    setHelp({ button, block });
                }, 500);
              }}
              onPointerLeave={dismiss}
              onClick={(event) => {
                const pressed = pointerDown.current;
                pointerDown.current = undefined;
                if (
                  !disabled &&
                  (!event.detail || !pressed || pressed === block)
                )
                  onActivate(block);
              }}
            >
              <svg
                className="paragraph-leaf-icon"
                viewBox="0 0 24 24"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M20.4 3.1C13.7 3.3 7.8 5.8 4.7 10.4c-2 3-1.6 6.1-.7 8.2 2.2-3.5 5.4-6.4 9.5-8.7-3.3 2.9-5.8 6.3-7.4 10.2 2.1.7 5 .8 7.5-1 4.5-3.2 6.6-9.4 6.8-16Z" />
              </svg>
            </button>
          </div>
        );
      })}
      {help && helpHost && !disabled && (
        <LeafHelp
          target={help}
          host={helpHost}
          message={t(helpLabel(snapshot, help.block))}
        />
      )}
    </>
  );
}
