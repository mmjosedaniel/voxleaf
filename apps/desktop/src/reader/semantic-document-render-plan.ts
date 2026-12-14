import type {
  SemanticBlock,
  SemanticDocument,
  SemanticListItem,
} from "@voxleaf/epub";

import { LARGE_CHAPTER_BATCH_SIZE_BLOCKS } from "./large-chapter-rendering";

interface BlockRange {
  readonly startIndex: number;
  readonly endIndex: number;
}

export interface SemanticBlockPlan extends BlockRange {
  readonly block: SemanticBlock;
  readonly children: SemanticBlockSequencePlan | undefined;
  readonly listItemGroups: readonly SemanticListItemGroupPlan[] | undefined;
}

interface SemanticListItemPlan extends BlockRange {
  readonly item: SemanticListItem;
  readonly children: SemanticBlockSequencePlan;
}

export interface SemanticBlockGroupPlan extends BlockRange {
  readonly blocks: readonly SemanticBlockPlan[];
}

export interface SemanticListItemGroupPlan extends BlockRange {
  readonly items: readonly SemanticListItemPlan[];
}

export interface SemanticBlockSequencePlan {
  readonly groups: readonly SemanticBlockGroupPlan[];
}

interface SemanticDocumentRenderPlan {
  readonly blocks: SemanticBlockSequencePlan;
  readonly blockIndexes: WeakMap<SemanticBlock, number>;
  readonly semanticBlockCount: number;
}

function unreachable(value: never): never {
  void value;
  throw new Error("Unsupported semantic reader value.");
}

interface MutableBlockIndex {
  value: number;
}

function buildBlockPlan(
  block: SemanticBlock,
  index: MutableBlockIndex,
  blockIndexes: WeakMap<SemanticBlock, number>,
): SemanticBlockPlan {
  const startIndex = index.value;
  blockIndexes.set(block, startIndex);
  index.value += 1;

  let children: SemanticBlockSequencePlan | undefined;
  let listItemGroups: readonly SemanticListItemGroupPlan[] | undefined;

  switch (block.kind) {
    case "block-quote":
      children = buildBlockSequencePlan(block.children, index, blockIndexes);
      break;
    case "heading":
    case "paragraph":
      break;
    case "list":
      listItemGroups = groupPlans(
        block.items.map((item) => {
          const itemStartIndex = index.value;
          const itemChildren = buildBlockSequencePlan(
            item.children,
            index,
            blockIndexes,
          );
          return Object.freeze({
            item,
            startIndex:
              itemStartIndex === index.value ? startIndex : itemStartIndex,
            endIndex: index.value,
            children: itemChildren,
          });
        }),
        (range, items) => ({ ...range, items }),
      );
      break;
    default:
      return unreachable(block);
  }

  return Object.freeze({
    block,
    startIndex,
    endIndex: index.value,
    children,
    listItemGroups,
  });
}

function groupPlans<Plan extends BlockRange, Group extends BlockRange>(
  plans: readonly Plan[],
  createGroup: (range: BlockRange, members: readonly Plan[]) => Group,
): readonly Group[] {
  const groups: Group[] = [];
  let current: Plan[] = [];
  let currentBlockCount = 0;

  const flush = (): void => {
    const first = current[0];
    const last = current.at(-1);
    if (first === undefined || last === undefined) {
      return;
    }
    const range = { startIndex: first.startIndex, endIndex: last.endIndex };
    groups.push(Object.freeze(createGroup(range, Object.freeze(current))));
    current = [];
    currentBlockCount = 0;
  };

  for (const plan of plans) {
    const blockCount = plan.endIndex - plan.startIndex;
    if (
      current.length > 0 &&
      currentBlockCount + blockCount > LARGE_CHAPTER_BATCH_SIZE_BLOCKS
    ) {
      flush();
    }
    current.push(plan);
    currentBlockCount += blockCount;
    if (currentBlockCount >= LARGE_CHAPTER_BATCH_SIZE_BLOCKS) {
      flush();
    }
  }
  flush();
  return Object.freeze(groups);
}

function buildBlockSequencePlan(
  blocks: readonly SemanticBlock[],
  index: MutableBlockIndex,
  blockIndexes: WeakMap<SemanticBlock, number>,
): SemanticBlockSequencePlan {
  const plans = blocks.map((block) =>
    buildBlockPlan(block, index, blockIndexes),
  );
  const groups = groupPlans(plans, (range, blocks) => ({ ...range, blocks }));
  return Object.freeze({ groups });
}

export function buildDocumentRenderPlan(
  document: SemanticDocument,
): SemanticDocumentRenderPlan {
  const index = { value: 0 };
  const blockIndexes = new WeakMap<SemanticBlock, number>();
  const blocks = buildBlockSequencePlan(document.blocks, index, blockIndexes);
  return Object.freeze({
    blocks,
    blockIndexes,
    semanticBlockCount: index.value,
  });
}
