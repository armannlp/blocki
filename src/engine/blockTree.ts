import { BLOCK_MAP } from '../data/blockCatalog';
import type { BlockNode, BlockShape, ProjectDoc, ValueType } from '../types/blocks';

let idCounter = 1;

export function nextBlockId(prefix = 'blk'): string {
  idCounter += 1;
  return `${prefix}_${idCounter}_${Math.random().toString(36).slice(2, 7)}`;
}

export function isInlineShape(shape: BlockShape): boolean {
  return shape === 'reporter' || shape === 'boolean';
}

export function isStackShape(shape: BlockShape): boolean {
  return shape === 'statement' || shape === 'container';
}

/**
 * Typed slot compatibility rules per specification:
 * - statement / container -> rejected from inline slots
 * - boolean slot -> accepts boolean blocks & dynamic `any` reporters
 * - any slot -> accepts any reporter or boolean
 * - typed value slots -> accept matching type OR dynamic `any`
 */
export function isSlotCompatible(
  accepts: ValueType,
  dragShape: BlockShape,
  outputType?: ValueType
): { ok: boolean; reasonEn?: string; reasonFa?: string } {
  if (!isInlineShape(dragShape)) {
    return {
      ok: false,
      reasonEn: 'Statement and wrapper blocks must stack vertically, not inside a value slot.',
      reasonFa: 'بلوک‌های دستوری و دربرگیر باید به‌صورت عمودی چیده شوند، نه درون خانه مقدار.',
    };
  }
  const actual: ValueType = outputType ?? (dragShape === 'boolean' ? 'boolean' : 'any');
  if (accepts === 'any') {
    return { ok: true };
  }
  if (accepts === 'boolean') {
    if (actual === 'boolean' || actual === 'any') {
      return { ok: true };
    }
    return {
      ok: false,
      reasonEn: `Condition slot expects boolean (True/False), not ${actual}.`,
      reasonFa: `خانه شرط مقدار منطقی (True/False) می‌خواهد، نه ${actual}.`,
    };
  }
  if (actual === accepts || actual === 'any') {
    return { ok: true };
  }
  return {
    ok: false,
    reasonEn: `Slot expects ${accepts}, not ${actual}.`,
    reasonFa: `این خانه مقدار از نوع ${accepts} می‌خواهد، نه ${actual}.`,
  };
}

export function createBlock(
  kind: string,
  overrides?: {
    id?: string;
    fields?: Record<string, string>;
    slots?: Record<string, BlockNode | null>;
    items?: (BlockNode | null)[];
    pairs?: { key: BlockNode | null; value: BlockNode | null }[];
    children?: BlockNode[];
    elifChildren?: BlockNode[];
    elseChildren?: BlockNode[];
  }
): BlockNode {
  const def = BLOCK_MAP[kind];
  if (!def) {
    throw new Error(`Unknown block kind: ${kind}`);
  }
  const fields: Record<string, string> = {};
  for (const f of def.fields ?? []) {
    fields[f.key] = f.defaultValue;
  }
  if (overrides?.fields) {
    Object.assign(fields, overrides.fields);
  }

  const slots: Record<string, BlockNode | null> = {};
  for (const s of def.slots ?? []) {
    slots[s.key] = null;
  }
  if (overrides?.slots) {
    Object.assign(slots, overrides.slots);
  }

  const node: BlockNode = {
    id: overrides?.id ?? nextBlockId(kind),
    kind,
    fields,
    slots,
  };

  if (def.variadic) {
    if (def.variadic.mode === 'pairs') {
      node.pairs =
        overrides?.pairs ??
        Array.from({ length: def.variadic.defaultCount }, () => ({ key: null, value: null }));
    } else {
      node.items =
        overrides?.items ??
        Array.from({ length: def.variadic.defaultCount }, () => null);
    }
  }

  if (def.shape === 'container') {
    node.children = overrides?.children ?? [];
    if (def.extraBranches?.includes('elif')) {
      node.elifChildren = overrides?.elifChildren ?? [];
    }
    if (def.extraBranches?.includes('else')) {
      node.elseChildren = overrides?.elseChildren ?? [];
    }
  }

  return node;
}

/** Populate sensible starter sub-blocks when user adds a block via palette click/drag */
export function createPaletteBlock(kind: string): BlockNode {
  const b = (k: string, fields?: Record<string, string>, slots?: Record<string, BlockNode | null>) =>
    createBlock(k, { fields, slots });

  switch (kind) {
    case 'var_set_list':
      return createBlock(kind, {
        items: [b('expr_number', { value: '1' }), b('expr_number', { value: '2' })],
      });
    case 'var_set_tuple':
      return createBlock(kind, {
        items: [b('expr_number', { value: '10' }), b('expr_number', { value: '20' })],
      });
    case 'var_set_set':
      return createBlock(kind, {
        items: [b('expr_string', { value: 'a' }), b('expr_string', { value: 'b' })],
      });
    case 'var_set_dict':
      return createBlock(kind, {
        pairs: [
          { key: b('expr_string', { value: 'name' }), value: b('expr_string', { value: 'Ada' }) },
          { key: b('expr_string', { value: 'score' }), value: b('expr_number', { value: '10' }) },
        ],
      });
    case 'var_set_expr':
      return createBlock(kind, { slots: { value: b('expr_number', { value: '0' }) } });
    case 'var_change':
      return createBlock(kind, { slots: { value: b('expr_number', { value: '1' }) } });
    case 'print_basic':
      return createBlock(kind, { slots: { value: b('expr_string', { value: 'Hello, world!' }) } });
    case 'print_multi':
      return createBlock(kind, {
        items: [b('expr_string', { value: 'Score' }), b('expr_var', { name: 'score' })],
      });
    case 'print_pair_fstring':
      return createBlock(kind, { slots: { value: b('expr_var', { name: 'score' }) } });
    case 'for_range_simple':
      return createBlock(kind, { slots: { stop: b('expr_number', { value: '5' }) } });
    case 'for_range_start_stop':
      return createBlock(kind, {
        slots: { start: b('expr_number', { value: '1' }), stop: b('expr_number', { value: '6' }) },
      });
    case 'for_range_step':
      return createBlock(kind, {
        slots: {
          start: b('expr_number', { value: '0' }),
          stop: b('expr_number', { value: '10' }),
          step: b('expr_number', { value: '2' }),
        },
      });
    case 'for_each':
      return createBlock(kind, { slots: { iterable: b('expr_var', { name: 'items' }) } });
    case 'while_loop':
      return createBlock(kind, {
        slots: {
          condition: b('bool_compare', { op: '<' }, {
            left: b('expr_var', { name: 'i' }),
            right: b('expr_number', { value: '5' }),
          }),
        },
      });
    case 'if_only':
    case 'if_else':
      return createBlock(kind, {
        slots: {
          condition: b('bool_compare', { op: '>' }, {
            left: b('expr_var', { name: 'score' }),
            right: b('expr_number', { value: '5' }),
          }),
        },
      });
    case 'if_elif_else':
      return createBlock(kind, {
        slots: {
          condition: b('bool_compare', { op: '>=' }, {
            left: b('expr_var', { name: 'score' }),
            right: b('expr_number', { value: '90' }),
          }),
          elifCondition: b('bool_compare', { op: '>=' }, {
            left: b('expr_var', { name: 'score' }),
            right: b('expr_number', { value: '70' }),
          }),
        },
      });
    case 'bool_compare':
      return createBlock(kind, {
        slots: {
          left: b('expr_var', { name: 'x' }),
          right: b('expr_number', { value: '10' }),
        },
      });
    case 'bool_is':
      return createBlock(kind, {
        slots: {
          left: b('expr_var', { name: 'x' }),
          right: b('expr_none'),
        },
      });
    case 'expr_math':
      return createBlock(kind, {
        slots: {
          left: b('expr_number', { value: '2' }),
          right: b('expr_number', { value: '3' }),
        },
      });
    case 'expr_concat':
      return createBlock(kind, {
        slots: {
          left: b('expr_string', { value: 'Hello ' }),
          right: b('expr_string', { value: 'world' }),
        },
      });
    case 'expr_builtin':
      return createBlock(kind, { slots: { arg: b('expr_var', { name: 'items' }) } });
    case 'expr_list':
      return createBlock(kind, {
        items: [b('expr_number', { value: '1' }), b('expr_number', { value: '2' })],
      });
    case 'list_append':
      return createBlock(kind, { slots: { value: b('expr_number', { value: '3' }) } });
    case 'list_set_index':
      return createBlock(kind, {
        slots: { index: b('expr_number', { value: '0' }), value: b('expr_number', { value: '99' }) },
      });
    case 'expr_list_get':
      return createBlock(kind, { slots: { index: b('expr_number', { value: '0' }) } });
    case 'expr_tuple':
      return createBlock(kind, {
        items: [b('expr_number', { value: '10' }), b('expr_number', { value: '20' })],
      });
    case 'expr_set':
      return createBlock(kind, {
        items: [b('expr_string', { value: 'a' }), b('expr_string', { value: 'b' })],
      });
    case 'set_op':
      return createBlock(kind, { slots: { value: b('expr_string', { value: 'c' }) } });
    case 'expr_dict':
      return createBlock(kind, {
        pairs: [
          { key: b('expr_string', { value: 'a' }), value: b('expr_number', { value: '1' }) },
          { key: b('expr_string', { value: 'b' }), value: b('expr_number', { value: '2' }) },
        ],
      });
    case 'dict_set_key':
      return createBlock(kind, {
        slots: { key: b('expr_string', { value: 'city' }), value: b('expr_string', { value: 'Shiraz' }) },
      });
    case 'expr_dict_get':
      return createBlock(kind, { slots: { key: b('expr_string', { value: 'name' }) } });
    default:
      return createBlock(kind);
  }
}

export function cloneBlockWithNewIds(node: BlockNode): BlockNode {
  const clonedSlots: Record<string, BlockNode | null> = {};
  for (const [k, v] of Object.entries(node.slots)) {
    clonedSlots[k] = v ? cloneBlockWithNewIds(v) : null;
  }
  const cloned: BlockNode = {
    id: nextBlockId(node.kind),
    kind: node.kind,
    fields: { ...node.fields },
    slots: clonedSlots,
  };
  if (node.items) {
    cloned.items = node.items.map((it) => (it ? cloneBlockWithNewIds(it) : null));
  }
  if (node.pairs) {
    cloned.pairs = node.pairs.map((p) => ({
      key: p.key ? cloneBlockWithNewIds(p.key) : null,
      value: p.value ? cloneBlockWithNewIds(p.value) : null,
    }));
  }
  if (node.children) {
    cloned.children = node.children.map(cloneBlockWithNewIds);
  }
  if (node.elifChildren) {
    cloned.elifChildren = node.elifChildren.map(cloneBlockWithNewIds);
  }
  if (node.elseChildren) {
    cloned.elseChildren = node.elseChildren.map(cloneBlockWithNewIds);
  }
  return cloned;
}

export function findBlock(nodes: BlockNode[], targetId: string): BlockNode | null {
  for (const node of nodes) {
    if (node.id === targetId) return node;
    for (const val of Object.values(node.slots)) {
      if (val) {
        const hit = findBlock([val], targetId);
        if (hit) return hit;
      }
    }
    if (node.items) {
      for (const it of node.items) {
        if (it) {
          const hit = findBlock([it], targetId);
          if (hit) return hit;
        }
      }
    }
    if (node.pairs) {
      for (const p of node.pairs) {
        if (p.key) {
          const hit = findBlock([p.key], targetId);
          if (hit) return hit;
        }
        if (p.value) {
          const hit = findBlock([p.value], targetId);
          if (hit) return hit;
        }
      }
    }
    if (node.children) {
      const hit = findBlock(node.children, targetId);
      if (hit) return hit;
    }
    if (node.elifChildren) {
      const hit = findBlock(node.elifChildren, targetId);
      if (hit) return hit;
    }
    if (node.elseChildren) {
      const hit = findBlock(node.elseChildren, targetId);
      if (hit) return hit;
    }
  }
  return null;
}

export function isDescendant(root: BlockNode, candidateId: string): boolean {
  if (root.id === candidateId) return true;
  for (const val of Object.values(root.slots)) {
    if (val && isDescendant(val, candidateId)) return true;
  }
  if (root.items) {
    for (const it of root.items) {
      if (it && isDescendant(it, candidateId)) return true;
    }
  }
  if (root.pairs) {
    for (const p of root.pairs) {
      if (p.key && isDescendant(p.key, candidateId)) return true;
      if (p.value && isDescendant(p.value, candidateId)) return true;
    }
  }
  if (root.children?.some((c) => isDescendant(c, candidateId))) return true;
  if (root.elifChildren?.some((c) => isDescendant(c, candidateId))) return true;
  if (root.elseChildren?.some((c) => isDescendant(c, candidateId))) return true;
  return false;
}

export function updateBlock(
  nodes: BlockNode[],
  targetId: string,
  updater: (b: BlockNode) => BlockNode
): BlockNode[] {
  return nodes.map((node) => {
    if (node.id === targetId) return updater(node);
    let changed = false;
    const slots: Record<string, BlockNode | null> = {};
    for (const [k, v] of Object.entries(node.slots)) {
      if (v) {
        const next = updateBlock([v], targetId, updater)[0];
        slots[k] = next;
        if (next !== v) changed = true;
      } else {
        slots[k] = null;
      }
    }
    let items = node.items;
    if (node.items) {
      const nextItems = node.items.map((it) => {
        if (!it) return null;
        const next = updateBlock([it], targetId, updater)[0];
        if (next !== it) changed = true;
        return next;
      });
      if (changed) items = nextItems;
    }
    let pairs = node.pairs;
    if (node.pairs) {
      let pairsChanged = false;
      const nextPairs = node.pairs.map((p) => {
        const nextK = p.key ? updateBlock([p.key], targetId, updater)[0] : null;
        const nextV = p.value ? updateBlock([p.value], targetId, updater)[0] : null;
        if (nextK !== p.key || nextV !== p.value) pairsChanged = true;
        return { key: nextK, value: nextV };
      });
      if (pairsChanged) {
        pairs = nextPairs;
        changed = true;
      }
    }
    let children = node.children;
    if (node.children) {
      const nextC = updateBlock(node.children, targetId, updater);
      if (nextC !== node.children) {
        children = nextC;
        changed = true;
      }
    }
    let elifChildren = node.elifChildren;
    if (node.elifChildren) {
      const nextE = updateBlock(node.elifChildren, targetId, updater);
      if (nextE !== node.elifChildren) {
        elifChildren = nextE;
        changed = true;
      }
    }
    let elseChildren = node.elseChildren;
    if (node.elseChildren) {
      const nextEl = updateBlock(node.elseChildren, targetId, updater);
      if (nextEl !== node.elseChildren) {
        elseChildren = nextEl;
        changed = true;
      }
    }
    if (!changed) return node;
    return { ...node, slots, items, pairs, children, elifChildren, elseChildren };
  });
}

/** Remove a block anywhere (either from a statement list or clearing a slot/item/pair) */
export function removeBlock(
  nodes: BlockNode[],
  targetId: string
): { nodes: BlockNode[]; removed: BlockNode | null } {
  let removed: BlockNode | null = null;
  const out: BlockNode[] = [];
  for (const node of nodes) {
    if (node.id === targetId) {
      removed = node;
      continue;
    }
    let changed = false;
    const slots: Record<string, BlockNode | null> = {};
    for (const [k, v] of Object.entries(node.slots)) {
      if (v?.id === targetId) {
        removed = v;
        slots[k] = null;
        changed = true;
      } else if (v) {
        const res = removeBlock([v], targetId);
        if (res.removed) {
          removed = res.removed;
          slots[k] = res.nodes[0] ?? null;
          changed = true;
        } else {
          slots[k] = v;
        }
      } else {
        slots[k] = null;
      }
    }
    let items = node.items;
    if (node.items) {
      let ic = false;
      const nextItems = node.items.map((it) => {
        if (!it) return null;
        if (it.id === targetId) {
          removed = it;
          ic = true;
          return null;
        }
        const res = removeBlock([it], targetId);
        if (res.removed) {
          removed = res.removed;
          ic = true;
          return res.nodes[0] ?? null;
        }
        return it;
      });
      if (ic) {
        items = nextItems;
        changed = true;
      }
    }
    let pairs = node.pairs;
    if (node.pairs) {
      let pc = false;
      const nextPairs = node.pairs.map((p) => {
        let nextK = p.key;
        let nextV = p.value;
        if (p.key?.id === targetId) {
          removed = p.key;
          nextK = null;
          pc = true;
        } else if (p.key) {
          const res = removeBlock([p.key], targetId);
          if (res.removed) {
            removed = res.removed;
            nextK = res.nodes[0] ?? null;
            pc = true;
          }
        }
        if (p.value?.id === targetId) {
          removed = p.value;
          nextV = null;
          pc = true;
        } else if (p.value) {
          const res = removeBlock([p.value], targetId);
          if (res.removed) {
            removed = res.removed;
            nextV = res.nodes[0] ?? null;
            pc = true;
          }
        }
        return { key: nextK, value: nextV };
      });
      if (pc) {
        pairs = nextPairs;
        changed = true;
      }
    }
    let children = node.children;
    if (node.children) {
      const res = removeBlock(node.children, targetId);
      if (res.removed) {
        removed = res.removed;
        children = res.nodes;
        changed = true;
      }
    }
    let elifChildren = node.elifChildren;
    if (node.elifChildren) {
      const res = removeBlock(node.elifChildren, targetId);
      if (res.removed) {
        removed = res.removed;
        elifChildren = res.nodes;
        changed = true;
      }
    }
    let elseChildren = node.elseChildren;
    if (node.elseChildren) {
      const res = removeBlock(node.elseChildren, targetId);
      if (res.removed) {
        removed = res.removed;
        elseChildren = res.nodes;
        changed = true;
      }
    }
    out.push(changed ? { ...node, slots, items, pairs, children, elifChildren, elseChildren } : node);
  }
  return { nodes: out, removed };
}

export type BranchKey = 'children' | 'elifChildren' | 'elseChildren';

export function insertBlockAt(
  nodes: BlockNode[],
  parentId: string | null,
  branch: BranchKey,
  index: number,
  blockToInsert: BlockNode
): BlockNode[] {
  if (parentId === null) {
    const next = [...nodes];
    const clamped = Math.max(0, Math.min(index, next.length));
    next.splice(clamped, 0, blockToInsert);
    return next;
  }
  return updateBlock(nodes, parentId, (parent) => {
    const list = [...(parent[branch] ?? [])];
    const clamped = Math.max(0, Math.min(index, list.length));
    list.splice(clamped, 0, blockToInsert);
    return { ...parent, [branch]: list };
  });
}

export function moveBlockInList(
  nodes: BlockNode[],
  targetId: string,
  direction: -1 | 1
): BlockNode[] {
  const idx = nodes.findIndex((n) => n.id === targetId);
  if (idx !== -1) {
    const nextIdx = idx + direction;
    if (nextIdx < 0 || nextIdx >= nodes.length) return nodes;
    const copy = [...nodes];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    return copy;
  }
  return nodes.map((node) => {
    let changed = false;
    let children = node.children;
    if (node.children) {
      const nextC = moveBlockInList(node.children, targetId, direction);
      if (nextC !== node.children) {
        children = nextC;
        changed = true;
      }
    }
    let elifChildren = node.elifChildren;
    if (node.elifChildren) {
      const nextE = moveBlockInList(node.elifChildren, targetId, direction);
      if (nextE !== node.elifChildren) {
        elifChildren = nextE;
        changed = true;
      }
    }
    let elseChildren = node.elseChildren;
    if (node.elseChildren) {
      const nextEl = moveBlockInList(node.elseChildren, targetId, direction);
      if (nextEl !== node.elseChildren) {
        elseChildren = nextEl;
        changed = true;
      }
    }
    return changed ? { ...node, children, elifChildren, elseChildren } : node;
  });
}

export function duplicateBlockInList(nodes: BlockNode[], targetId: string): BlockNode[] {
  const idx = nodes.findIndex((n) => n.id === targetId);
  if (idx !== -1) {
    const copy = [...nodes];
    copy.splice(idx + 1, 0, cloneBlockWithNewIds(nodes[idx]));
    return copy;
  }
  return nodes.map((node) => {
    let changed = false;
    let children = node.children;
    if (node.children) {
      const nextC = duplicateBlockInList(node.children, targetId);
      if (nextC !== node.children) {
        children = nextC;
        changed = true;
      }
    }
    let elifChildren = node.elifChildren;
    if (node.elifChildren) {
      const nextE = duplicateBlockInList(node.elifChildren, targetId);
      if (nextE !== node.elifChildren) {
        elifChildren = nextE;
        changed = true;
      }
    }
    let elseChildren = node.elseChildren;
    if (node.elseChildren) {
      const nextEl = duplicateBlockInList(node.elseChildren, targetId);
      if (nextEl !== node.elseChildren) {
        elseChildren = nextEl;
        changed = true;
      }
    }
    return changed ? { ...node, children, elifChildren, elseChildren } : node;
  });
}

export function wrapBlockWithContainer(
  nodes: BlockNode[],
  targetId: string,
  containerBlock: BlockNode
): BlockNode[] {
  if (isDescendant(containerBlock, targetId)) return nodes;
  const idx = nodes.findIndex((n) => n.id === targetId);
  if (idx !== -1) {
    const target = nodes[idx];
    const wrapped: BlockNode = {
      ...containerBlock,
      children: [...(containerBlock.children ?? []), target],
    };
    const copy = [...nodes];
    copy[idx] = wrapped;
    return copy;
  }
  return nodes.map((node) => {
    let changed = false;
    let children = node.children;
    if (node.children) {
      const nextC = wrapBlockWithContainer(node.children, targetId, containerBlock);
      if (nextC !== node.children) {
        children = nextC;
        changed = true;
      }
    }
    let elifChildren = node.elifChildren;
    if (node.elifChildren) {
      const nextE = wrapBlockWithContainer(node.elifChildren, targetId, containerBlock);
      if (nextE !== node.elifChildren) {
        elifChildren = nextE;
        changed = true;
      }
    }
    let elseChildren = node.elseChildren;
    if (node.elseChildren) {
      const nextEl = wrapBlockWithContainer(node.elseChildren, targetId, containerBlock);
      if (nextEl !== node.elseChildren) {
        elseChildren = nextEl;
        changed = true;
      }
    }
    return changed ? { ...node, children, elifChildren, elseChildren } : node;
  });
}

export function countBlocks(nodes: BlockNode[]): number {
  let total = 0;
  for (const node of nodes) {
    total += 1;
    for (const v of Object.values(node.slots)) {
      if (v) total += countBlocks([v]);
    }
    if (node.items) {
      for (const it of node.items) {
        if (it) total += countBlocks([it]);
      }
    }
    if (node.pairs) {
      for (const p of node.pairs) {
        if (p.key) total += countBlocks([p.key]);
        if (p.value) total += countBlocks([p.value]);
      }
    }
    if (node.children) total += countBlocks(node.children);
    if (node.elifChildren) total += countBlocks(node.elifChildren);
    if (node.elseChildren) total += countBlocks(node.elseChildren);
  }
  return total;
}

export function collectVariables(nodes: BlockNode[]): string[] {
  const vars = new Set<string>();
  const walk = (list: BlockNode[]) => {
    for (const node of list) {
      if (
        node.kind === 'var_set_int' ||
        node.kind === 'var_set_float' ||
        node.kind === 'var_set_str' ||
        node.kind === 'var_set_bool' ||
        node.kind === 'var_set_list' ||
        node.kind === 'var_set_tuple' ||
        node.kind === 'var_set_set' ||
        node.kind === 'var_set_dict' ||
        node.kind === 'var_set_expr' ||
        node.kind === 'var_change' ||
        node.kind === 'input_assign' ||
        node.kind === 'list_append' ||
        node.kind === 'list_set_index' ||
        node.kind === 'set_op' ||
        node.kind === 'dict_set_key'
      ) {
        const name = (node.fields.name ?? '').trim();
        if (name) vars.add(name);
      }
      if (
        node.kind === 'for_range_simple' ||
        node.kind === 'for_range_start_stop' ||
        node.kind === 'for_range_step' ||
        node.kind === 'for_each'
      ) {
        const v = (node.fields.var ?? '').trim();
        if (v) vars.add(v);
      }
      if (node.kind === 'expr_var') {
        const n = (node.fields.name ?? '').trim();
        if (n) vars.add(n);
      }
      for (const s of Object.values(node.slots)) {
        if (s) walk([s]);
      }
      if (node.items) node.items.forEach((it) => it && walk([it]));
      if (node.pairs) {
        node.pairs.forEach((p) => {
          if (p.key) walk([p.key]);
          if (p.value) walk([p.value]);
        });
      }
      if (node.children) walk(node.children);
      if (node.elifChildren) walk(node.elifChildren);
      if (node.elseChildren) walk(node.elseChildren);
    }
  };
  walk(nodes);
  return Array.from(vars);
}

/** Find the first empty compatible slot across the workspace for palette click quick-snap */
export function findFirstCompatibleSlot(
  nodes: BlockNode[],
  dragShape: BlockShape,
  outputType?: ValueType
): { blockId: string; slotKey?: string; itemIndex?: number; pairIndex?: number; pairPart?: 'key' | 'value'; label: string } | null {
  for (const node of nodes) {
    const def = BLOCK_MAP[node.kind];
    if (!def) continue;
    for (const s of def.slots ?? []) {
      if (!node.slots[s.key] && isSlotCompatible(s.accepts, dragShape, outputType).ok) {
        return { blockId: node.id, slotKey: s.key, label: s.placeholder ?? s.key };
      }
      const child = node.slots[s.key];
      if (child) {
        const nested = findFirstCompatibleSlot([child], dragShape, outputType);
        if (nested) return nested;
      }
    }
    if (node.items) {
      for (let i = 0; i < node.items.length; i += 1) {
        const it = node.items[i];
        const accepts = def.variadic?.valueAccepts ?? 'any';
        if (!it && isSlotCompatible(accepts, dragShape, outputType).ok) {
          return { blockId: node.id, itemIndex: i, label: `item ${i + 1}` };
        }
        if (it) {
          const nested = findFirstCompatibleSlot([it], dragShape, outputType);
          if (nested) return nested;
        }
      }
    }
    if (node.pairs) {
      for (let i = 0; i < node.pairs.length; i += 1) {
        const p = node.pairs[i];
        if (!p.key && isSlotCompatible(def.variadic?.keyAccepts ?? 'any', dragShape, outputType).ok) {
          return { blockId: node.id, pairIndex: i, pairPart: 'key', label: `key ${i + 1}` };
        }
        if (p.key) {
          const nested = findFirstCompatibleSlot([p.key], dragShape, outputType);
          if (nested) return nested;
        }
        if (!p.value && isSlotCompatible(def.variadic?.valueAccepts ?? 'any', dragShape, outputType).ok) {
          return { blockId: node.id, pairIndex: i, pairPart: 'value', label: `value ${i + 1}` };
        }
        if (p.value) {
          const nested = findFirstCompatibleSlot([p.value], dragShape, outputType);
          if (nested) return nested;
        }
      }
    }
    if (node.children) {
      const nested = findFirstCompatibleSlot(node.children, dragShape, outputType);
      if (nested) return nested;
    }
    if (node.elifChildren) {
      const nested = findFirstCompatibleSlot(node.elifChildren, dragShape, outputType);
      if (nested) return nested;
    }
    if (node.elseChildren) {
      const nested = findFirstCompatibleSlot(node.elseChildren, dragShape, outputType);
      if (nested) return nested;
    }
  }
  return null;
}

export function validateProjectJson(raw: string): { ok: true; doc: ProjectDoc } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Project JSON must be an object.' };
    }
    if (!Array.isArray(parsed.blocks)) {
      return { ok: false, error: 'Project JSON is missing a "blocks" array.' };
    }
    const checkBlock = (b: unknown): boolean => {
      if (!b || typeof b !== 'object') return false;
      const obj = b as Record<string, unknown>;
      if (typeof obj.kind !== 'string' || !BLOCK_MAP[obj.kind]) return false;
      if (typeof obj.id !== 'string' || !obj.id.trim()) return false;
      return true;
    };
    for (const blk of parsed.blocks) {
      if (!checkBlock(blk)) {
        return { ok: false, error: 'One or more blocks have an unknown kind or missing id.' };
      }
    }
    const doc: ProjectDoc = {
      version: 1,
      name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : 'Imported Project',
      description: typeof parsed.description === 'string' ? parsed.description : '',
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      blocks: parsed.blocks.map((b: BlockNode) => cloneBlockWithNewIds(b)),
    };
    return { ok: true, doc };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid JSON syntax.' };
  }
}
