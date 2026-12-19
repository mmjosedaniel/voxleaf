import { useUi } from "../ui-language";
import type {
  PublicationLocatedBlock,
  SemanticBlock,
  SemanticDocument,
  SemanticDocumentTarget,
  SemanticInline,
  SemanticTextContext,
  SemanticTextDirection,
} from "@voxleaf/epub";
import {
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import type {
  MouseEventHandler,
  ReactElement,
  ReactNode,
  Ref,
  RefCallback,
} from "react";

import {
  assessSemanticDocumentRendering,
  changesTextDirection,
  inheritTextContext,
  languageOverride,
  LargeChapterRenderScheduler,
  scheduleLargeChapterBrowserYield,
  type ScheduleLargeChapterYield,
} from "./large-chapter-rendering";
import {
  SemanticAutoDirectionResolver,
  type AutoDirectionProbe,
  type ResolvedTextDirection,
} from "./semantic-auto-direction";
import type { ActiveVisualLocatorTracker } from "./active-visual-locator";
import type { PublicationRasterImageLoadPort } from "./images/publication-raster-image-loader";
import type { ReaderTargetAvailability } from "./reader-navigation";
import type { SemanticDomRangeMapper } from "./semantic-dom-range-mapper";
import {
  buildDocumentRenderPlan,
  type SemanticBlockPlan,
  type SemanticBlockGroupPlan,
  type SemanticListItemGroupPlan,
  type SemanticBlockSequencePlan,
} from "./semantic-document-render-plan";
import {
  SemanticRasterImageElement,
  type ObserveRasterImageVisibility,
} from "./images/SemanticRasterImage";

interface EffectiveTextContext extends SemanticTextContext {
  readonly autoDirections?: ReadonlyMap<number, ResolvedTextDirection>;
}

interface TextContextAttributes {
  readonly lang?: string;
  readonly dir?: SemanticTextDirection;
}

const EMPTY_TEXT_CONTEXT: EffectiveTextContext = Object.freeze({});
const subscribeWithoutWork = (): (() => void) => () => {};
function LinkExplanation({ message }: { readonly message: string }) {
  const { t, language } = useUi();
  return <span lang={language}>{t(message)}</span>;
}

const DEFAULT_TARGET_EXPLANATION = "Internal navigation is unavailable.";
const DEFAULT_TARGET_AVAILABILITY: ReaderTargetAvailability = Object.freeze({
  status: "unavailable",
  explanation: DEFAULT_TARGET_EXPLANATION,
});

interface SemanticRenderServices {
  readonly targetAvailability:
    ((target: SemanticDocumentTarget) => ReaderTargetAvailability) | undefined;
  readonly onActivateTarget:
    ((target: SemanticDocumentTarget) => void) | undefined;
  readonly rasterImageLoader: PublicationRasterImageLoadPort | undefined;
  readonly observeRasterImageVisibility:
    ObserveRasterImageVisibility | undefined;
  readonly domRangeMapper: SemanticDomRangeMapper | undefined;
  readonly visualLocatorTracker: ActiveVisualLocatorTracker | undefined;
  readonly locatedBlocksByBlock:
    WeakMap<SemanticBlock, PublicationLocatedBlock> | undefined;
}

interface SemanticDestination {
  readonly block: SemanticBlock | undefined;
  readonly ref: ((element: HTMLElement | null) => void) | undefined;
  readonly blockIndex: number | undefined;
}

function unreachable(value: never): never {
  void value;
  throw new Error("Unsupported semantic reader value.");
}

function effectiveTextContext(
  value: SemanticTextContext,
  inherited: EffectiveTextContext,
): EffectiveTextContext {
  const context = inheritTextContext(value, inherited);
  return inherited.autoDirections === undefined
    ? context
    : { autoDirections: inherited.autoDirections, ...context };
}

function renderedDirection(
  context: EffectiveTextContext,
): SemanticTextDirection | undefined {
  if (
    context.direction === "auto" &&
    context.autoDirectionScope !== undefined &&
    context.autoDirections !== undefined
  ) {
    return context.autoDirections.get(context.autoDirectionScope) ?? "ltr";
  }
  return context.direction;
}

function textContextAttributes(
  current: EffectiveTextContext,
  inherited: EffectiveTextContext,
): TextContextAttributes {
  const lang = languageOverride(current, inherited);
  return {
    ...(lang === undefined ? {} : { lang }),
    ...(changesTextDirection(current, inherited)
      ? { dir: renderedDirection(current)! }
      : {}),
  };
}

// The EPUB projection puts a collapsed word separator at the start of the
// next text run. A button would trim that space at its own line boundary.
function startsWithLinkSpace(children: readonly SemanticInline[]): boolean {
  let first = children[0];
  while (
    first?.kind === "emphasis" ||
    first?.kind === "strong" ||
    first?.kind === "direction-span"
  ) {
    first = first.children[0];
  }
  return first?.kind === "text" && first.text.startsWith(" ");
}

type InlineWhitespace = "normal" | "literal" | "skip-link-space";

function renderInlineChildren(
  children: readonly SemanticInline[],
  inherited: EffectiveTextContext,
  services: SemanticRenderServices,
  whitespace: InlineWhitespace = "normal",
): ReactNode {
  return children.map((inline, index) => (
    <SemanticInlineElement
      key={index}
      inline={inline}
      inherited={inherited}
      services={services}
      whitespace={
        whitespace === "skip-link-space" && index > 0 ? "normal" : whitespace
      }
    />
  ));
}

interface SemanticInlineElementProps {
  readonly inline: SemanticInline;
  readonly inherited: EffectiveTextContext;
  readonly services: SemanticRenderServices;
  readonly whitespace: InlineWhitespace;
}

function SemanticInlineElement({
  inline,
  inherited,
  services,
  whitespace,
}: SemanticInlineElementProps): ReactNode {
  switch (inline.kind) {
    case "code": {
      const current = effectiveTextContext(inline, inherited);
      return (
        <code {...textContextAttributes(current, inherited)}>
          {renderInlineChildren(inline.children, current, services, "literal")}
        </code>
      );
    }
    case "direction-span": {
      const current = effectiveTextContext(inline, inherited);
      return (
        <span
          {...textContextAttributes(current, inherited)}
          dir={renderedDirection(current)}
        >
          {renderInlineChildren(inline.children, current, services, whitespace)}
        </span>
      );
    }
    case "emphasis": {
      const current = effectiveTextContext(inline, inherited);
      return (
        <em {...textContextAttributes(current, inherited)}>
          {renderInlineChildren(inline.children, current, services, whitespace)}
        </em>
      );
    }
    case "internal-link": {
      const current = effectiveTextContext(inline, inherited);
      const availability =
        services.targetAvailability?.(inline.target) ??
        DEFAULT_TARGET_AVAILABILITY;
      if (
        availability.status === "available" &&
        services.onActivateTarget !== undefined
      ) {
        const separate =
          whitespace === "normal" && startsWithLinkSpace(inline.children);
        const activate: MouseEventHandler<HTMLButtonElement> = () =>
          services.onActivateTarget?.(inline.target);
        return (
          <>
            {separate && " "}
            <button
              type="button"
              className="semantic-internal-link"
              {...textContextAttributes(current, inherited)}
              onClick={activate}
            >
              {renderInlineChildren(
                inline.children,
                current,
                services,
                separate ? "skip-link-space" : whitespace,
              )}
            </button>
          </>
        );
      }
      return (
        <span
          className="semantic-internal-link"
          role="link"
          aria-disabled="true"
          {...textContextAttributes(current, inherited)}
        >
          <span>
            {renderInlineChildren(
              inline.children,
              current,
              services,
              whitespace,
            )}
          </span>
          <span className="visually-hidden">
            {" "}
            <LinkExplanation
              message={
                availability.status === "unavailable"
                  ? availability.explanation
                  : DEFAULT_TARGET_EXPLANATION
              }
            />
          </span>
        </span>
      );
    }
    case "line-break":
      return <br />;
    case "raster-image": {
      const current = effectiveTextContext(inline, inherited);
      const attributes = textContextAttributes(current, inherited);
      return (
        <SemanticRasterImageElement
          resourceId={inline.resourceId}
          alternativeText={inline.alternativeText}
          loader={services.rasterImageLoader}
          observeVisibility={services.observeRasterImageVisibility}
          language={attributes.lang}
          direction={attributes.dir}
        />
      );
    }
    case "strong": {
      const current = effectiveTextContext(inline, inherited);
      return (
        <strong {...textContextAttributes(current, inherited)}>
          {renderInlineChildren(inline.children, current, services, whitespace)}
        </strong>
      );
    }
    case "text": {
      const current = effectiveTextContext(inline, inherited);
      const attributes = textContextAttributes(current, inherited);
      const text =
        whitespace === "skip-link-space" ? inline.text.slice(1) : inline.text;
      if (attributes.lang === undefined && attributes.dir === undefined) {
        return text;
      }
      return <span {...attributes}>{text}</span>;
    }
    default:
      return unreachable(inline);
  }
}

function effectiveContextEqual(
  left: EffectiveTextContext,
  right: EffectiveTextContext,
): boolean {
  return (
    left.language === right.language &&
    left.direction === right.direction &&
    left.autoDirectionScope === right.autoDirectionScope &&
    left.autoDirections === right.autoDirections
  );
}

function destinationAffectsRange(
  destination: SemanticDestination,
  range: Readonly<{ startIndex: number; endIndex: number }>,
): boolean {
  return (
    destination.blockIndex !== undefined &&
    destination.blockIndex >= range.startIndex &&
    destination.blockIndex < range.endIndex
  );
}

interface SemanticBlockGroupElementProps {
  readonly group: SemanticBlockGroupPlan;
  readonly renderedBlockCount: number;
  readonly inherited: EffectiveTextContext;
  readonly services: SemanticRenderServices;
  readonly destination: SemanticDestination;
}

type SemanticGroupElementProps =
  SemanticBlockGroupElementProps | SemanticListItemGroupElementProps;

function semanticGroupPropsEqual(
  previous: SemanticGroupElementProps,
  next: SemanticGroupElementProps,
): boolean {
  if (
    previous.group !== next.group ||
    previous.services !== next.services ||
    !effectiveContextEqual(previous.inherited, next.inherited)
  ) {
    return false;
  }
  if (
    previous.destination !== next.destination &&
    (destinationAffectsRange(previous.destination, previous.group) ||
      destinationAffectsRange(next.destination, next.group))
  ) {
    return false;
  }
  return (
    previous.renderedBlockCount === next.renderedBlockCount ||
    (previous.renderedBlockCount >= previous.group.endIndex &&
      next.renderedBlockCount >= next.group.endIndex)
  );
}

function renderBlockSequence(
  sequence: SemanticBlockSequencePlan,
  renderedBlockCount: number,
  inherited: EffectiveTextContext,
  services: SemanticRenderServices,
  destination: SemanticDestination,
): ReactNode {
  return sequence.groups
    .filter((group) => group.startIndex < renderedBlockCount)
    .map((group, index) => (
      <MemoizedSemanticBlockGroupElement
        key={index}
        group={group}
        renderedBlockCount={renderedBlockCount}
        inherited={inherited}
        services={services}
        destination={destination}
      />
    ));
}

function SemanticBlockGroupElement({
  group,
  renderedBlockCount,
  inherited,
  services,
  destination,
}: SemanticBlockGroupElementProps): ReactNode {
  return group.blocks
    .filter((plan) => plan.startIndex < renderedBlockCount)
    .map((plan, index) => (
      <SemanticBlockElement
        key={index}
        plan={plan}
        renderedBlockCount={renderedBlockCount}
        inherited={inherited}
        services={services}
        destination={destination}
      />
    ));
}

const MemoizedSemanticBlockGroupElement = memo(
  SemanticBlockGroupElement,
  semanticGroupPropsEqual,
);

interface SemanticListItemGroupElementProps {
  readonly group: SemanticListItemGroupPlan;
  readonly renderedBlockCount: number;
  readonly inherited: EffectiveTextContext;
  readonly services: SemanticRenderServices;
  readonly destination: SemanticDestination;
}

function SemanticListItemGroupElement({
  group,
  renderedBlockCount,
  inherited,
  services,
  destination,
}: SemanticListItemGroupElementProps): ReactNode {
  return group.items
    .filter((item) => item.startIndex < renderedBlockCount)
    .map(({ item, children }, index) => {
      const context = effectiveTextContext(item, inherited);
      return (
        <li
          key={index}
          value={item.value}
          {...textContextAttributes(context, inherited)}
        >
          {renderBlockSequence(
            children,
            renderedBlockCount,
            context,
            services,
            destination,
          )}
        </li>
      );
    });
}

const MemoizedSemanticListItemGroupElement = memo(
  SemanticListItemGroupElement,
  semanticGroupPropsEqual,
);

function renderListItems(
  groups: readonly SemanticListItemGroupPlan[],
  renderedBlockCount: number,
  inherited: EffectiveTextContext,
  services: SemanticRenderServices,
  destination: SemanticDestination,
): ReactNode {
  return groups
    .filter((group) => group.startIndex < renderedBlockCount)
    .map((group, index) => (
      <MemoizedSemanticListItemGroupElement
        key={index}
        group={group}
        renderedBlockCount={renderedBlockCount}
        inherited={inherited}
        services={services}
        destination={destination}
      />
    ));
}

interface SemanticBlockElementProps {
  readonly plan: SemanticBlockPlan;
  readonly renderedBlockCount: number;
  readonly inherited: EffectiveTextContext;
  readonly services: SemanticRenderServices;
  readonly destination: SemanticDestination;
}

function useSemanticBlockElementRef(
  destinationRef: ((element: HTMLElement | null) => void) | undefined,
  domRangeMapper: SemanticDomRangeMapper | undefined,
  visualLocatorTracker: ActiveVisualLocatorTracker | undefined,
  locatedBlock: PublicationLocatedBlock | undefined,
): RefCallback<HTMLElement> | undefined {
  const elementRef = useCallback(
    (element: HTMLElement | null) => {
      if (element === null) {
        destinationRef?.(null);
        return;
      }
      destinationRef?.(element);
      const unregister =
        domRangeMapper === undefined || locatedBlock === undefined
          ? undefined
          : domRangeMapper.registerBlock(element, locatedBlock);
      const unregisterVisualLocator =
        visualLocatorTracker === undefined || locatedBlock === undefined
          ? undefined
          : visualLocatorTracker.registerBlock(element, locatedBlock);
      return () => {
        unregisterVisualLocator?.();
        unregister?.();
        destinationRef?.(null);
      };
    },
    [destinationRef, domRangeMapper, locatedBlock, visualLocatorTracker],
  );

  return destinationRef === undefined &&
    (domRangeMapper === undefined || locatedBlock === undefined) &&
    (visualLocatorTracker === undefined || locatedBlock === undefined)
    ? undefined
    : elementRef;
}

function SemanticBlockElement({
  plan,
  renderedBlockCount,
  inherited,
  services,
  destination,
}: SemanticBlockElementProps): ReactElement {
  const { block } = plan;
  const destinationRef =
    block === destination.block ? destination.ref : undefined;
  const locatedBlock = services.locatedBlocksByBlock?.get(block);
  const elementRef = useSemanticBlockElementRef(
    destinationRef,
    services.domRangeMapper,
    services.visualLocatorTracker,
    locatedBlock,
  );
  switch (block.kind) {
    case "block-quote": {
      const current = effectiveTextContext(block, inherited);
      if (plan.children === undefined) {
        throw new Error("Semantic reader plan is invalid.");
      }
      return (
        <blockquote
          ref={elementRef}
          {...textContextAttributes(current, inherited)}
        >
          {renderBlockSequence(
            plan.children,
            renderedBlockCount,
            current,
            services,
            destination,
          )}
        </blockquote>
      );
    }
    case "heading": {
      const current = effectiveTextContext(block, inherited);
      const attributes = textContextAttributes(current, inherited);
      const children = renderInlineChildren(block.children, current, services);
      const destinationAttributes =
        destinationRef === undefined ? {} : { tabIndex: -1 as const };
      switch (block.level) {
        case 1:
          return (
            <h1 ref={elementRef} {...attributes} {...destinationAttributes}>
              {children}
            </h1>
          );
        case 2:
          return (
            <h2 ref={elementRef} {...attributes} {...destinationAttributes}>
              {children}
            </h2>
          );
        case 3:
          return (
            <h3 ref={elementRef} {...attributes} {...destinationAttributes}>
              {children}
            </h3>
          );
        case 4:
          return (
            <h4 ref={elementRef} {...attributes} {...destinationAttributes}>
              {children}
            </h4>
          );
        case 5:
          return (
            <h5 ref={elementRef} {...attributes} {...destinationAttributes}>
              {children}
            </h5>
          );
        case 6:
          return (
            <h6 ref={elementRef} {...attributes} {...destinationAttributes}>
              {children}
            </h6>
          );
        default:
          return unreachable(block.level);
      }
    }
    case "list": {
      const current = effectiveTextContext(block, inherited);
      const attributes = textContextAttributes(current, inherited);
      if (plan.listItemGroups === undefined) {
        throw new Error("Semantic reader plan is invalid.");
      }
      const items = renderListItems(
        plan.listItemGroups,
        renderedBlockCount,
        current,
        services,
        destination,
      );
      return block.ordered ? (
        <ol ref={elementRef} start={block.start} {...attributes}>
          {items}
        </ol>
      ) : (
        <ul ref={elementRef} {...attributes}>
          {items}
        </ul>
      );
    }
    case "paragraph": {
      const current = effectiveTextContext(block, inherited);
      return (
        <p ref={elementRef} {...textContextAttributes(current, inherited)}>
          {renderInlineChildren(block.children, current, services)}
        </p>
      );
    }
    default:
      return unreachable(block);
  }
}

export interface SemanticDocumentContentProps {
  readonly createAutoDirectionProbe?: () => AutoDirectionProbe;
  readonly onPreparationFailed?: () => void;
  readonly document: SemanticDocument;
  readonly targetAvailability?: (
    target: SemanticDocumentTarget,
  ) => ReaderTargetAvailability;
  readonly onActivateTarget?: (target: SemanticDocumentTarget) => void;
  readonly destinationBlock?: SemanticBlock;
  readonly destinationRef?: (element: HTMLElement | null) => void;
  readonly readerRef?: Ref<HTMLElement>;
  readonly rasterImageLoader?: PublicationRasterImageLoadPort;
  readonly observeRasterImageVisibility?: ObserveRasterImageVisibility;
  readonly scheduleRenderYield?: ScheduleLargeChapterYield;
  readonly domRangeMapper?: SemanticDomRangeMapper;
  readonly visualLocatorTracker?: ActiveVisualLocatorTracker;
  readonly locatedBlocks?: readonly PublicationLocatedBlock[];
}

interface AcceptedSemanticDocumentContentProps extends SemanticDocumentContentProps {
  readonly semanticBlockCount: number;
  readonly projectedDomNodeCount: number;
}

function AcceptedSemanticDocumentContent({
  document,
  targetAvailability,
  onActivateTarget,
  destinationBlock,
  destinationRef,
  readerRef,
  rasterImageLoader,
  observeRasterImageVisibility,
  scheduleRenderYield,
  domRangeMapper,
  visualLocatorTracker,
  locatedBlocks,
  semanticBlockCount,
  projectedDomNodeCount,
  createAutoDirectionProbe,
  onPreparationFailed,
}: AcceptedSemanticDocumentContentProps): ReactElement {
  const { t } = useUi();
  const autoResolver = useMemo(
    () =>
      new SemanticAutoDirectionResolver(
        document,
        projectedDomNodeCount,
        scheduleRenderYield ?? scheduleLargeChapterBrowserYield,
        createAutoDirectionProbe,
      ),
    [
      document,
      projectedDomNodeCount,
      scheduleRenderYield,
      createAutoDirectionProbe,
    ],
  );
  const autoDirection = useSyncExternalStore(
    autoResolver.subscribe,
    autoResolver.getSnapshot,
    autoResolver.getSnapshot,
  );
  useLayoutEffect(() => {
    if (autoDirection.status === "failed") onPreparationFailed?.();
  }, [autoDirection.status, onPreparationFailed]);
  const plan = useMemo(() => buildDocumentRenderPlan(document), [document]);
  if (plan.semanticBlockCount !== semanticBlockCount) {
    throw new Error("Semantic reader capacity changed.");
  }
  // Ordinary updates retain the existing size-based budget. A new Auto scan
  // starts progressive exposure again after its document-owned resolution.
  const renderBudget =
    (document.autoDirectionScopeCount ?? 0) > 0 ? plan : semanticBlockCount;
  const scheduler = useMemo(
    () =>
      new LargeChapterRenderScheduler(
        typeof renderBudget === "number"
          ? renderBudget
          : renderBudget.semanticBlockCount,
        scheduleRenderYield,
      ),
    [renderBudget, scheduleRenderYield],
  );
  const renderedBlockCount = useSyncExternalStore(
    autoDirection.status === "ready"
      ? scheduler.subscribe
      : subscribeWithoutWork,
    scheduler.getSnapshot,
    scheduler.getSnapshot,
  );
  const current = useMemo(
    () =>
      effectiveTextContext(
        document,
        autoDirection.status === "ready"
          ? { autoDirections: autoDirection.directions }
          : EMPTY_TEXT_CONTEXT,
      ),
    [document, autoDirection],
  );
  const locatedBlocksByBlock = useMemo(() => {
    if (
      (domRangeMapper === undefined && visualLocatorTracker === undefined) ||
      locatedBlocks === undefined
    ) {
      return undefined;
    }
    const result = new WeakMap<SemanticBlock, PublicationLocatedBlock>();
    for (const locatedBlock of locatedBlocks) {
      if (
        locatedBlock.documentId === document.id &&
        plan.blockIndexes.has(locatedBlock.block)
      ) {
        result.set(locatedBlock.block, locatedBlock);
      }
    }
    return result;
  }, [
    document.id,
    domRangeMapper,
    locatedBlocks,
    plan.blockIndexes,
    visualLocatorTracker,
  ]);
  const services = useMemo(
    () => ({
      targetAvailability,
      onActivateTarget,
      rasterImageLoader,
      observeRasterImageVisibility,
      domRangeMapper,
      visualLocatorTracker,
      locatedBlocksByBlock,
    }),
    [
      domRangeMapper,
      locatedBlocksByBlock,
      onActivateTarget,
      observeRasterImageVisibility,
      rasterImageLoader,
      targetAvailability,
      visualLocatorTracker,
    ],
  );
  const destination = useMemo(
    () => ({
      block: destinationBlock,
      ref: destinationRef,
      blockIndex:
        destinationBlock === undefined
          ? undefined
          : plan.blockIndexes.get(destinationBlock),
    }),
    [destinationBlock, destinationRef, plan.blockIndexes],
  );
  const complete = renderedBlockCount >= semanticBlockCount;

  return (
    <>
      {autoDirection.status !== "ready" || complete ? null : (
        <p
          className="reader-rendering-status"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {t("Loading more of this reading section.")}
        </p>
      )}
      <article
        ref={readerRef}
        tabIndex={-1}
        className="semantic-document"
        aria-label={t("Current reading section")}
        aria-busy={
          autoDirection.status === "pending" ||
          (autoDirection.status === "ready" && !complete)
            ? true
            : undefined
        }
        {...(autoDirection.status === "ready"
          ? textContextAttributes(current, EMPTY_TEXT_CONTEXT)
          : {})}
      >
        {autoDirection.status === "ready" ? (
          renderBlockSequence(
            plan.blocks,
            renderedBlockCount,
            current,
            services,
            destination,
          )
        ) : (
          <p role="status">
            {autoDirection.status === "pending"
              ? t("Preparing this reading section.")
              : t("This reading section could not be displayed.")}
          </p>
        )}
      </article>
    </>
  );
}

export interface ChapterTooLargeContentProps {
  readonly readerRef?: Ref<HTMLElement> | undefined;
}

export function ChapterTooLargeContent({
  readerRef,
}: ChapterTooLargeContentProps): ReactElement {
  const { t } = useUi();
  return (
    <article
      ref={readerRef}
      tabIndex={-1}
      className="semantic-document reader-chapter-too-large"
      aria-label={t("Current reading section")}
    >
      <h2>{t("Reading section unavailable")}</h2>
      <p>{t("This reading section is too large to display safely.")}</p>
      <p>{t("Choose another section from the table of contents.")}</p>
    </article>
  );
}

export function SemanticDocumentContent(
  props: SemanticDocumentContentProps,
): ReactElement {
  const capacity = useMemo(
    () => assessSemanticDocumentRendering(props.document),
    [props.document],
  );

  if (capacity.status === "chapter-too-large") {
    return <ChapterTooLargeContent readerRef={props.readerRef} />;
  }

  return (
    <AcceptedSemanticDocumentContent
      {...props}
      semanticBlockCount={capacity.semanticBlockCount}
      projectedDomNodeCount={capacity.projectedDomNodeCount}
    />
  );
}
