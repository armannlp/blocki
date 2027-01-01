import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Braces,
  Copy,
  GitBranch,
  GripVertical,
  Minus,
  Plus,
  Repeat,
  Trash2,
  WrapText,
  X,
} from 'lucide-react';
import { BLOCK_MAP } from '../data/blockCatalog';
import { CATEGORIES, SLOT_DOT_COLORS } from '../data/categories';
import { getStrings } from '../data/i18n';
import { isSlotCompatible, type BranchKey } from '../engine/blockTree';
import type {
  BlockNode,
  DragPayload,
  Lang,
  SelectedSlot,
  ValueType,
} from '../types/blocks';

export interface BlockEditorCallbacks {
  lang: Lang;
  selectedSlot: SelectedSlot | null;
  activeDrag: DragPayload | null;
  onSelectSlot: (slot: SelectedSlot | null) => void;
  onUpdateField: (blockId: string, fieldKey: string, value: string) => void;
  onDropInSlot: (
    blockId: string,
    payload: DragPayload,
    target: { slotKey?: string; itemIndex?: number; pairIndex?: number; pairPart?: 'key' | 'value' },
    accepts: ValueType
  ) => void;
  onRemoveBlock: (blockId: string) => void;
  onMoveBlock: (blockId: string, dir: -1 | 1) => void;
  onDuplicateBlock: (blockId: string) => void;
  onWrapBlock: (blockId: string, wrapperKind: string) => void;
  onDropInBranch: (parentId: string, branch: BranchKey, index: number, payload: DragPayload) => void;
  onDropWrapBlock: (targetId: string, payload: DragPayload) => void;
  onAddVariadic: (blockId: string) => void;
  onRemoveVariadic: (blockId: string) => void;
  onHoverBlock: (blockId: string | null) => void;
  onDragStartBlock: (payload: DragPayload) => void;
  onDragEndBlock: () => void;
}

interface BlockNodeViewProps {
  node: BlockNode;
  cb: BlockEditorCallbacks;
  isFirst?: boolean;
  isLast?: boolean;
}

function readDragPayload(e: React.DragEvent, fallback: DragPayload | null): DragPayload | null {
  try {
    const raw = e.dataTransfer.getData('application/x-localblocks');
    if (raw) return JSON.parse(raw) as DragPayload;
  } catch {
    // Ignore parse failures during dragover where browsers restrict getData
  }
  return fallback;
}

function fieldWidthClass(width?: string): string {
  switch (width) {
    case 'xs':
      return 'w-12';
    case 'sm':
      return 'w-[72px]';
    case 'md':
      return 'w-28';
    case 'lg':
      return 'w-44';
    case 'fluid':
      return 'flex-1 min-w-[230px]';
    default:
      return 'w-20';
  }
}

export function BlockNodeView({ node, cb, isFirst, isLast }: BlockNodeViewProps) {
  const def = BLOCK_MAP[node.kind];
  const [wrapMenuOpen, setWrapMenuOpen] = useState(false);
  const [wrapDropHover, setWrapDropHover] = useState<'none' | 'valid' | 'invalid'>('none');

  if (!def) return null;
  const cat = CATEGORIES[def.category];
  const s = getStrings(cb.lang);

  const handleDragStart = (e: React.DragEvent) => {
    e.stopPropagation();
    const payload: DragPayload = {
      source: 'canvas',
      kind: def.kind,
      blockId: node.id,
      shape: def.shape,
      outputType: def.outputType,
    };
    e.dataTransfer.setData('application/x-localblocks', JSON.stringify(payload));
    e.dataTransfer.effectAllowed = 'move';
    cb.onDragStartBlock(payload);
  };

  const renderInlineField = (key: string) => {
    const fDef = def.fields?.find((f) => f.key === key);
    if (!fDef) return null;
    const val = node.fields[key] ?? fDef.defaultValue;
    if (fDef.type === 'select') {
      return (
        <select
          key={key}
          value={val}
          onChange={(e) => cb.onUpdateField(node.id, key, e.target.value)}
          onClick={(e) => e.stopPropagation()}
          aria-label={`${def.titleEn} ${key}`}
          className="h-7 px-1.5 rounded-md border-[1.5px] border-[#1e1b18] bg-[#fffcf6] text-[#1e1b18] font-mono-code text-[12px] font-semibold focus:outline-none focus:ring-2 focus:ring-[#fde68a]"
        >
          {(fDef.options ?? []).map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      );
    }
    return (
      <input
        key={key}
        type={fDef.type === 'number' ? 'text' : 'text'}
        inputMode={fDef.type === 'number' ? 'decimal' : undefined}
        value={val}
        onChange={(e) => cb.onUpdateField(node.id, key, e.target.value)}
        onClick={(e) => e.stopPropagation()}
        placeholder={fDef.placeholder}
        aria-label={`${def.titleEn} ${key}`}
        className={`h-7 px-2 rounded-md border-[1.5px] border-[#1e1b18] bg-[#fffcf6] text-[#1e1b18] font-mono-code text-[12px] font-semibold focus:outline-none focus:ring-2 focus:ring-[#fde68a] ${fieldWidthClass(fDef.width)}`}
      />
    );
  };

  const renderSlot = (
    slotKey: string,
    accepts: ValueType,
    placeholder?: string,
    required?: boolean
  ) => (
    <InlineSlot
      key={slotKey}
      blockId={node.id}
      slotKey={slotKey}
      accepts={accepts}
      placeholder={placeholder}
      required={required}
      child={node.slots[slotKey]}
      cb={cb}
    />
  );

  const renderContent = () => {
    switch (node.kind) {
      case 'var_set_int':
      case 'var_set_float':
      case 'var_set_bool':
        return (
          <>
            {renderInlineField('name')}
            <span className="font-mono-code font-bold text-white/90">=</span>
            {renderInlineField('value')}
          </>
        );
      case 'var_set_str':
        return (
          <>
            {renderInlineField('name')}
            <span className="font-mono-code font-bold text-white/90">=</span>
            <span className="font-mono-code text-white/80">"</span>
            {renderInlineField('value')}
            <span className="font-mono-code text-white/80">"</span>
          </>
        );
      case 'var_set_expr':
        return (
          <>
            {renderInlineField('name')}
            <span className="font-mono-code font-bold text-white/90">=</span>
            {renderSlot('value', 'any', 'value', true)}
          </>
        );
      case 'var_change':
        return (
          <>
            {renderInlineField('name')}
            {renderInlineField('op')}
            {renderSlot('value', 'number', 'num', true)}
          </>
        );
      case 'var_set_list':
      case 'var_set_tuple':
      case 'var_set_set': {
        const open = node.kind === 'var_set_list' ? '[' : node.kind === 'var_set_tuple' ? '(' : '{';
        const close = node.kind === 'var_set_list' ? ']' : node.kind === 'var_set_tuple' ? ')' : '}';
        const items = node.items ?? [];
        const cfg = def.variadic!;
        return (
          <>
            {renderInlineField('name')}
            <span className="font-mono-code font-bold text-white/90">= {open}</span>
            {items.map((it, idx) => (
              <span key={idx} className="inline-flex items-center gap-1">
                <InlineSlot
                  blockId={node.id}
                  itemIndex={idx}
                  accepts="any"
                  placeholder={`#${idx + 1}`}
                  child={it}
                  cb={cb}
                />
                {idx < items.length - 1 && <span className="font-mono-code text-white/80">,</span>}
              </span>
            ))}
            <span className="font-mono-code font-bold text-white/90">{close}</span>
            <VariadicButtons
              canRemove={items.length > cfg.min}
              canAdd={items.length < cfg.max}
              onRemove={() => cb.onRemoveVariadic(node.id)}
              onAdd={() => cb.onAddVariadic(node.id)}
              lang={cb.lang}
            />
          </>
        );
      }
      case 'var_set_dict': {
        const pairs = node.pairs ?? [];
        const cfg = def.variadic!;
        return (
          <>
            {renderInlineField('name')}
            <span className="font-mono-code font-bold text-white/90">= {'{'}</span>
            {pairs.map((p, idx) => (
              <span key={idx} className="inline-flex items-center gap-1">
                <InlineSlot
                  blockId={node.id}
                  pairIndex={idx}
                  pairPart="key"
                  accepts="any"
                  placeholder="key"
                  child={p.key}
                  cb={cb}
                />
                <span className="font-mono-code text-white/90">:</span>
                <InlineSlot
                  blockId={node.id}
                  pairIndex={idx}
                  pairPart="value"
                  accepts="any"
                  placeholder="val"
                  child={p.value}
                  cb={cb}
                />
                {idx < pairs.length - 1 && <span className="font-mono-code text-white/80">,</span>}
              </span>
            ))}
            <span className="font-mono-code font-bold text-white/90">{'}'}</span>
            <VariadicButtons
              canRemove={pairs.length > cfg.min}
              canAdd={pairs.length < cfg.max}
              onRemove={() => cb.onRemoveVariadic(node.id)}
              onAdd={() => cb.onAddVariadic(node.id)}
              lang={cb.lang}
            />
          </>
        );
      }
      case 'expr_var':
        return renderInlineField('name');
      case 'expr_none':
        return <span className="font-mono-code font-bold text-[12px]">None</span>;
      case 'expr_number':
        return renderInlineField('value');
      case 'expr_string':
        return (
          <>
            <span className="font-mono-code text-white/80">"</span>
            {renderInlineField('value')}
            <span className="font-mono-code text-white/80">"</span>
          </>
        );
      case 'expr_fstring':
        return (
          <>
            <span className="font-mono-code text-white/90">f"</span>
            {renderInlineField('template')}
            <span className="font-mono-code text-white/90">"</span>
          </>
        );
      case 'expr_input':
        return (
          <>
            <span className="font-mono-code font-bold text-[12px]">input(</span>
            {renderInlineField('prompt')}
            <span className="font-mono-code font-bold text-[12px]">)</span>
          </>
        );
      case 'print_basic':
        return (
          <>
            <span className="font-mono-code font-bold text-[12.5px]">print(</span>
            {renderSlot('value', 'any', 'value', true)}
            <span className="font-mono-code font-bold text-[12.5px]">)</span>
          </>
        );
      case 'print_multi': {
        const items = node.items ?? [];
        const cfg = def.variadic!;
        return (
          <>
            <span className="font-mono-code font-bold text-[12.5px]">print(</span>
            {items.map((it, idx) => (
              <span key={idx} className="inline-flex items-center gap-1">
                <InlineSlot
                  blockId={node.id}
                  itemIndex={idx}
                  accepts="any"
                  placeholder={`arg${idx + 1}`}
                  child={it}
                  cb={cb}
                />
                {idx < items.length - 1 && <span className="font-mono-code text-white/80">,</span>}
              </span>
            ))}
            <span className="font-mono-code text-[11px] text-white/80">sep=</span>
            {renderInlineField('sep')}
            <span className="font-mono-code text-[11px] text-white/80">end=</span>
            {renderInlineField('end')}
            <span className="font-mono-code font-bold text-[12.5px]">)</span>
            <VariadicButtons
              canRemove={items.length > cfg.min}
              canAdd={items.length < cfg.max}
              onRemove={() => cb.onRemoveVariadic(node.id)}
              onAdd={() => cb.onAddVariadic(node.id)}
              lang={cb.lang}
            />
          </>
        );
      }
      case 'print_fstring':
        return (
          <>
            <span className="font-mono-code font-bold text-[12.5px]">print(f"</span>
            {renderInlineField('template')}
            <span className="font-mono-code font-bold text-[12.5px]">")</span>
          </>
        );
      case 'print_pair_fstring':
        return (
          <>
            <span className="font-mono-code font-bold text-[12.5px]">print(f"</span>
            {renderInlineField('prefix')}
            <span className="font-mono-code font-bold text-white/90">{'{'}</span>
            {renderSlot('value', 'any', 'value', true)}
            <span className="font-mono-code font-bold text-white/90">{'}'}</span>
            {renderInlineField('suffix')}
            <span className="font-mono-code font-bold text-[12.5px]">")</span>
          </>
        );
      case 'input_assign':
        return (
          <>
            {renderInlineField('name')}
            <span className="font-mono-code font-bold text-white/90">=</span>
            {renderInlineField('cast')}
            <span className="font-mono-code font-bold text-[12px]">(input(</span>
            {renderInlineField('prompt')}
            <span className="font-mono-code font-bold text-[12px]">))</span>
          </>
        );
      case 'for_range_simple':
        return (
          <>
            <span className="font-mono-code font-bold text-[12.5px]">for</span>
            {renderInlineField('var')}
            <span className="font-mono-code font-bold text-[12.5px]">in range(</span>
            {renderSlot('stop', 'number', 'stop', true)}
            <span className="font-mono-code font-bold text-[12.5px]">):</span>
          </>
        );
      case 'for_range_start_stop':
        return (
          <>
            <span className="font-mono-code font-bold text-[12.5px]">for</span>
            {renderInlineField('var')}
            <span className="font-mono-code font-bold text-[12.5px]">in range(</span>
            {renderSlot('start', 'number', 'start', true)}
            <span className="font-mono-code">,</span>
            {renderSlot('stop', 'number', 'stop', true)}
            <span className="font-mono-code font-bold text-[12.5px]">):</span>
          </>
        );
      case 'for_range_step':
        return (
          <>
            <span className="font-mono-code font-bold text-[12.5px]">for</span>
            {renderInlineField('var')}
            <span className="font-mono-code font-bold text-[12.5px]">in range(</span>
            {renderSlot('start', 'number', 'start', true)}
            <span className="font-mono-code">,</span>
            {renderSlot('stop', 'number', 'stop', true)}
            <span className="font-mono-code">,</span>
            {renderSlot('step', 'number', 'step', true)}
            <span className="font-mono-code font-bold text-[12.5px]">):</span>
          </>
        );
      case 'for_each':
        return (
          <>
            <span className="font-mono-code font-bold text-[12.5px]">for</span>
            {renderInlineField('var')}
            <span className="font-mono-code font-bold text-[12.5px]">in</span>
            {renderSlot('iterable', 'any', 'iterable', true)}
            <span className="font-mono-code font-bold text-[12.5px]">:</span>
          </>
        );
      case 'while_loop':
        return (
          <>
            <span className="font-mono-code font-bold text-[12.5px]">while</span>
            {renderSlot('condition', 'boolean', 'condition', true)}
            <span className="font-mono-code font-bold text-[12.5px]">:</span>
          </>
        );
      case 'loop_break':
        return <span className="font-mono-code font-bold text-[12.5px]">break</span>;
      case 'loop_continue':
        return <span className="font-mono-code font-bold text-[12.5px]">continue</span>;
      case 'if_only':
      case 'if_else':
      case 'if_elif_else':
        return (
          <>
            <span className="font-mono-code font-bold text-[12.5px]">if</span>
            {renderSlot('condition', 'boolean', 'condition', true)}
            <span className="font-mono-code font-bold text-[12.5px]">:</span>
          </>
        );
      case 'bool_compare':
      case 'bool_is':
        return (
          <>
            {renderSlot('left', 'any', 'a', true)}
            {renderInlineField('op')}
            {renderSlot('right', 'any', 'b', true)}
          </>
        );
      case 'bool_logic':
        return (
          <>
            {renderSlot('left', 'boolean', 'a', true)}
            {renderInlineField('op')}
            {renderSlot('right', 'boolean', 'b', true)}
          </>
        );
      case 'bool_not':
        return (
          <>
            <span className="font-mono-code font-bold text-[12px]">not</span>
            {renderSlot('value', 'boolean', 'cond', true)}
          </>
        );
      case 'bool_literal':
        return renderInlineField('value');
      case 'expr_math':
        return (
          <>
            {renderSlot('left', 'number', 'a', true)}
            {renderInlineField('op')}
            {renderSlot('right', 'number', 'b', true)}
          </>
        );
      case 'expr_concat':
        return (
          <>
            {renderSlot('left', 'string', 'text 1', true)}
            <span className="font-mono-code font-bold text-white/90">+</span>
            {renderSlot('right', 'string', 'text 2', true)}
          </>
        );
      case 'expr_builtin':
        return (
          <>
            {renderInlineField('fn')}
            <span className="font-mono-code font-bold text-[12px]">(</span>
            {renderSlot('arg', 'any', 'arg', true)}
            <span className="font-mono-code font-bold text-[12px]">)</span>
          </>
        );
      case 'expr_list':
      case 'expr_tuple':
      case 'expr_set': {
        const open = node.kind === 'expr_list' ? '[' : node.kind === 'expr_tuple' ? '(' : '{';
        const close = node.kind === 'expr_list' ? ']' : node.kind === 'expr_tuple' ? ')' : '}';
        const items = node.items ?? [];
        const cfg = def.variadic!;
        return (
          <>
            <span className="font-mono-code font-bold text-[12px]">{open}</span>
            {items.map((it, idx) => (
              <span key={idx} className="inline-flex items-center gap-1">
                <InlineSlot
                  blockId={node.id}
                  itemIndex={idx}
                  accepts="any"
                  placeholder={`#${idx + 1}`}
                  child={it}
                  cb={cb}
                />
                {idx < items.length - 1 && <span className="font-mono-code text-white/80">,</span>}
              </span>
            ))}
            <span className="font-mono-code font-bold text-[12px]">{close}</span>
            <VariadicButtons
              canRemove={items.length > cfg.min}
              canAdd={items.length < cfg.max}
              onRemove={() => cb.onRemoveVariadic(node.id)}
              onAdd={() => cb.onAddVariadic(node.id)}
              lang={cb.lang}
            />
          </>
        );
      }
      case 'expr_dict': {
        const pairs = node.pairs ?? [];
        const cfg = def.variadic!;
        return (
          <>
            <span className="font-mono-code font-bold text-[12px]">{'{'}</span>
            {pairs.map((p, idx) => (
              <span key={idx} className="inline-flex items-center gap-1">
                <InlineSlot
                  blockId={node.id}
                  pairIndex={idx}
                  pairPart="key"
                  accepts="any"
                  placeholder="k"
                  child={p.key}
                  cb={cb}
                />
                <span className="font-mono-code text-white/90">:</span>
                <InlineSlot
                  blockId={node.id}
                  pairIndex={idx}
                  pairPart="value"
                  accepts="any"
                  placeholder="v"
                  child={p.value}
                  cb={cb}
                />
                {idx < pairs.length - 1 && <span className="font-mono-code text-white/80">,</span>}
              </span>
            ))}
            <span className="font-mono-code font-bold text-[12px]">{'}'}</span>
            <VariadicButtons
              canRemove={pairs.length > cfg.min}
              canAdd={pairs.length < cfg.max}
              onRemove={() => cb.onRemoveVariadic(node.id)}
              onAdd={() => cb.onAddVariadic(node.id)}
              lang={cb.lang}
            />
          </>
        );
      }
      case 'list_append':
        return (
          <>
            {renderInlineField('name')}
            <span className="font-mono-code font-bold text-[12px]">.append(</span>
            {renderSlot('value', 'any', 'item', true)}
            <span className="font-mono-code font-bold text-[12px]">)</span>
          </>
        );
      case 'list_set_index':
        return (
          <>
            {renderInlineField('name')}
            <span className="font-mono-code font-bold text-[12px]">[</span>
            {renderSlot('index', 'number', '0', true)}
            <span className="font-mono-code font-bold text-[12px]">] =</span>
            {renderSlot('value', 'any', 'value', true)}
          </>
        );
      case 'expr_list_get':
        return (
          <>
            {renderInlineField('name')}
            <span className="font-mono-code font-bold text-[12px]">[</span>
            {renderSlot('index', 'number', '0', true)}
            <span className="font-mono-code font-bold text-[12px]">]</span>
          </>
        );
      case 'set_op':
        return (
          <>
            {renderInlineField('name')}
            {renderInlineField('method')}
            <span className="font-mono-code font-bold text-[12px]">(</span>
            {renderSlot('value', 'any', 'item', true)}
            <span className="font-mono-code font-bold text-[12px]">)</span>
          </>
        );
      case 'dict_set_key':
        return (
          <>
            {renderInlineField('name')}
            <span className="font-mono-code font-bold text-[12px]">[</span>
            {renderSlot('key', 'any', 'key', true)}
            <span className="font-mono-code font-bold text-[12px]">] =</span>
            {renderSlot('value', 'any', 'val', true)}
          </>
        );
      case 'expr_dict_get':
        return (
          <>
            {renderInlineField('name')}
            <span className="font-mono-code font-bold text-[12px]">[</span>
            {renderSlot('key', 'any', 'key', true)}
            <span className="font-mono-code font-bold text-[12px]">]</span>
          </>
        );
      case 'expr_dict_method':
        return (
          <>
            {renderInlineField('name')}
            {renderInlineField('method')}
          </>
        );
      case 'func_def':
        return (
          <>
            <span className="font-mono-code font-bold text-[12.5px]">def</span>
            {renderInlineField('name')}
            <span className="font-mono-code font-bold text-[12.5px]">(</span>
            {renderInlineField('params')}
            <span className="font-mono-code font-bold text-[12.5px]">):</span>
          </>
        );
      case 'func_return':
        return (
          <>
            <span className="font-mono-code font-bold text-[12.5px]">return</span>
            {renderSlot('value', 'any', 'optional', false)}
          </>
        );
      case 'comment':
        return (
          <>
            <span className="font-mono-code font-bold text-white/80">#</span>
            {renderInlineField('text')}
          </>
        );
      default:
        return <span>{def.titleEn}</span>;
    }
  };

  // ── Inline Shapes: Boolean (Hexagon) ──────────────────────────────────────
  if (def.shape === 'boolean') {
    return (
      <div
        draggable
        onDragStart={handleDragStart}
        onDragEnd={cb.onDragEndBlock}
        onMouseEnter={(e) => { e.stopPropagation(); cb.onHoverBlock(node.id); }}
        onMouseLeave={() => cb.onHoverBlock(null)}
        onClick={(e) => e.stopPropagation()}
        className="inline-flex items-center hex-shell bg-[#1e1b18] p-[2px] cursor-grab active:cursor-grabbing max-w-full"
        title={def.titleEn}
      >
        <div
          className="hex-inner px-4 py-1 flex items-center flex-wrap gap-1.5 text-[#fffcf6] text-[12px]"
          style={{ backgroundColor: cat.bg }}
        >
          {renderContent()}
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); cb.onRemoveBlock(node.id); }}
            aria-label={`Remove ${def.titleEn}`}
            className="w-4 h-4 rounded-full bg-black/25 hover:bg-[#bd2d46] flex items-center justify-center text-[#fffcf6] cursor-pointer ms-0.5"
          >
            <X className="w-2.5 h-2.5" />
          </button>
        </div>
      </div>
    );
  }

  // ── Inline Shapes: Reporter (Stadium Pill) ────────────────────────────────
  if (def.shape === 'reporter') {
    return (
      <div
        draggable
        onDragStart={handleDragStart}
        onDragEnd={cb.onDragEndBlock}
        onMouseEnter={(e) => { e.stopPropagation(); cb.onHoverBlock(node.id); }}
        onMouseLeave={() => cb.onHoverBlock(null)}
        onClick={(e) => e.stopPropagation()}
        className="press-block-inline rounded-full px-2.5 py-1 inline-flex items-center flex-wrap gap-1 text-[#fffcf6] text-[12px] cursor-grab active:cursor-grabbing max-w-full"
        style={{ backgroundColor: cat.bg }}
        title={def.titleEn}
      >
        {renderContent()}
        {def.typeStamp && (
          <span className="font-mono-code text-[9px] bg-black/25 px-1 rounded ring-1 ring-white/25 whitespace-nowrap">
            {def.typeStamp}
          </span>
        )}
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); cb.onRemoveBlock(node.id); }}
          aria-label={`Remove ${def.titleEn}`}
          className="w-4 h-4 rounded-full bg-black/25 hover:bg-[#bd2d46] flex items-center justify-center text-[#fffcf6] cursor-pointer ms-0.5"
        >
          <X className="w-2.5 h-2.5" />
        </button>
      </div>
    );
  }

  // ── Stack / Container Action Bar ──────────────────────────────────────────
  const renderActionBar = () => (
    <div className="flex items-center gap-0.5 ms-auto shrink-0 opacity-75 group-hover/block:opacity-100 focus-within:opacity-100 transition-opacity relative">
      <button
        type="button"
        disabled={isFirst}
        onClick={(e) => { e.stopPropagation(); cb.onMoveBlock(node.id, -1); }}
        aria-label={s.moveUp}
        title={s.moveUp}
        className="w-6 h-6 rounded bg-black/20 hover:bg-black/40 disabled:opacity-30 flex items-center justify-center text-[#fffcf6] cursor-pointer"
      >
        <ArrowUp className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        disabled={isLast}
        onClick={(e) => { e.stopPropagation(); cb.onMoveBlock(node.id, 1); }}
        aria-label={s.moveDown}
        title={s.moveDown}
        className="w-6 h-6 rounded bg-black/20 hover:bg-black/40 disabled:opacity-30 flex items-center justify-center text-[#fffcf6] cursor-pointer"
      >
        <ArrowDown className="w-3.5 h-3.5" />
      </button>
      <div className="relative">
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); setWrapMenuOpen((o) => !o); }}
          aria-label={s.wrapIn}
          title={s.wrapIn}
          aria-expanded={wrapMenuOpen}
          className="w-6 h-6 rounded bg-black/20 hover:bg-black/40 flex items-center justify-center text-[#fffcf6] cursor-pointer"
        >
          <WrapText className="w-3.5 h-3.5" />
        </button>
        {wrapMenuOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute right-0 top-7 z-40 w-48 press-card-sm p-1.5 bg-[#fffcf6] text-[#1e1b18] space-y-0.5"
          >
            {[
              { kind: 'for_range_simple', label: 'for i in range(5):' },
              { kind: 'for_each', label: 'for item in list:' },
              { kind: 'while_loop', label: 'while condition:' },
              { kind: 'if_only', label: 'if condition:' },
            ].map((opt) => (
              <button
                key={opt.kind}
                type="button"
                onClick={() => {
                  cb.onWrapBlock(node.id, opt.kind);
                  setWrapMenuOpen(false);
                }}
                className="w-full text-left px-2 py-1.5 rounded-md font-mono-code text-[11.5px] font-semibold hover:bg-[#e2f2ea] hover:text-[#0a4935] cursor-pointer"
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); cb.onDuplicateBlock(node.id); }}
        aria-label={s.duplicate}
        title={s.duplicate}
        className="w-6 h-6 rounded bg-black/20 hover:bg-black/40 flex items-center justify-center text-[#fffcf6] cursor-pointer"
      >
        <Copy className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); cb.onRemoveBlock(node.id); }}
        aria-label={`${s.delete} ${def.titleEn}`}
        title={s.delete}
        className="w-6 h-6 rounded bg-black/20 hover:bg-[#bd2d46] flex items-center justify-center text-[#fffcf6] cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  // Drop-to-wrap handlers on statement/container blocks
  const handleWrapDragOver = (e: React.DragEvent) => {
    const p = readDragPayload(e, cb.activeDrag);
    if (!p || p.shape !== 'container') return;
    e.preventDefault();
    e.stopPropagation();
    setWrapDropHover(p.blockId === node.id ? 'invalid' : 'valid');
  };
  const handleWrapDrop = (e: React.DragEvent) => {
    const p = readDragPayload(e, cb.activeDrag);
    setWrapDropHover('none');
    if (!p || p.shape !== 'container') return;
    e.preventDefault();
    e.stopPropagation();
    if (p.blockId !== node.id) {
      cb.onDropWrapBlock(node.id, p);
    }
  };

  // ── Statement Shape ───────────────────────────────────────────────────────
  if (def.shape === 'statement') {
    return (
      <div
        dir="ltr"
        draggable
        onDragStart={handleDragStart}
        onDragEnd={cb.onDragEndBlock}
        onDragOver={handleWrapDragOver}
        onDragLeave={() => setWrapDropHover('none')}
        onDrop={handleWrapDrop}
        onMouseEnter={() => cb.onHoverBlock(node.id)}
        onMouseLeave={() => cb.onHoverBlock(null)}
        className={`group/block relative pt-[8px] pb-[6px] select-none transition-transform ${
          wrapDropHover === 'valid'
            ? 'ring-2 ring-[#0f7a58] ring-offset-2 rounded-xl'
            : wrapDropHover === 'invalid'
              ? 'ring-2 ring-[#bd2d46] ring-offset-2 rounded-xl'
              : ''
        }`}
      >
        {/* Top interlocking stud */}
        <div
          aria-hidden="true"
          className="absolute top-0 left-[20px] w-[40px] h-[10px] rounded-t-[5px] border-2 border-b-0 border-[#1e1b18] z-10"
          style={{ backgroundColor: cat.bg }}
        />
        <div
          className="press-block relative min-h-[44px] rounded-[12px] px-2.5 py-2 flex items-center flex-wrap gap-1.5 text-[#fffcf6] cursor-grab active:cursor-grabbing"
          style={{ backgroundColor: cat.bg }}
        >
          <GripVertical className="w-4 h-4 text-white/65 shrink-0" aria-hidden="true" />
          {renderContent()}
          {def.typeStamp && (
            <span className="font-mono-code text-[9.5px] bg-black/25 px-1.5 py-0.5 rounded ring-1 ring-white/25 whitespace-nowrap">
              {def.typeStamp}
            </span>
          )}
          {renderActionBar()}
        </div>
        {/* Bottom interlocking tab */}
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-[20px] w-[40px] h-[8px] rounded-b-[5px] border-2 border-t-0 border-[#1e1b18] z-10"
          style={{ backgroundColor: cat.bgDark }}
        />
      </div>
    );
  }

  // ── Container / C-Wrapper Shape ───────────────────────────────────────────
  const roleIcon =
    def.category === 'loops' ? (
      <Repeat className="w-4 h-4 text-white/85 shrink-0" aria-hidden="true" />
    ) : def.category === 'structure' ? (
      <Braces className="w-4 h-4 text-white/85 shrink-0" aria-hidden="true" />
    ) : (
      <GitBranch className="w-4 h-4 text-white/85 shrink-0" aria-hidden="true" />
    );

  return (
    <div
      dir="ltr"
      draggable
      onDragStart={handleDragStart}
      onDragEnd={cb.onDragEndBlock}
      onDragOver={handleWrapDragOver}
      onDragLeave={() => setWrapDropHover('none')}
      onDrop={handleWrapDrop}
      onMouseEnter={() => cb.onHoverBlock(node.id)}
      onMouseLeave={() => cb.onHoverBlock(null)}
      className={`group/block relative pt-[8px] pb-[6px] select-none ${
        wrapDropHover === 'valid'
          ? 'ring-2 ring-[#0f7a58] ring-offset-2 rounded-xl'
          : wrapDropHover === 'invalid'
            ? 'ring-2 ring-[#bd2d46] ring-offset-2 rounded-xl'
            : ''
      }`}
    >
      {/* Top stud */}
      <div
        aria-hidden="true"
        className="absolute top-0 left-[20px] w-[40px] h-[10px] rounded-t-[5px] border-2 border-b-0 border-[#1e1b18] z-10"
        style={{ backgroundColor: cat.bg }}
      />

      {/* Header Bar */}
      <div
        className="press-block relative min-h-[44px] rounded-t-[12px] rounded-br-[12px] px-2.5 py-2 flex items-center flex-wrap gap-1.5 text-[#fffcf6] cursor-grab active:cursor-grabbing z-10"
        style={{ backgroundColor: cat.bg }}
      >
        <GripVertical className="w-4 h-4 text-white/65 shrink-0" aria-hidden="true" />
        {roleIcon}
        {renderContent()}
        {renderActionBar()}
      </div>

      {/* Primary Body */}
      <BranchBody
        parentId={node.id}
        branch="children"
        childrenNodes={node.children ?? []}
        bg={cat.bg}
        cb={cb}
      />

      {/* Optional elif branch */}
      {def.extraBranches?.includes('elif') && (
        <>
          <div
            className="press-block relative min-h-[38px] rounded-r-[10px] px-3 py-1.5 flex items-center flex-wrap gap-1.5 text-[#fffcf6] -mt-[2px] z-10"
            style={{ backgroundColor: cat.bg }}
          >
            <span className="font-mono-code font-bold text-[12.5px]">elif</span>
            {renderSlot('elifCondition', 'boolean', 'elif cond', true)}
            <span className="font-mono-code font-bold text-[12.5px]">:</span>
          </div>
          <BranchBody
            parentId={node.id}
            branch="elifChildren"
            childrenNodes={node.elifChildren ?? []}
            bg={cat.bg}
            cb={cb}
          />
        </>
      )}

      {/* Optional else branch */}
      {def.extraBranches?.includes('else') && (
        <>
          <div
            className="press-block relative min-h-[34px] rounded-r-[10px] px-3 py-1 flex items-center gap-1.5 text-[#fffcf6] -mt-[2px] z-10"
            style={{ backgroundColor: cat.bg }}
          >
            <span className="font-mono-code font-bold text-[12.5px]">else:</span>
          </div>
          <BranchBody
            parentId={node.id}
            branch="elseChildren"
            childrenNodes={node.elseChildren ?? []}
            bg={cat.bg}
            cb={cb}
          />
        </>
      )}

      {/* Bottom Cap */}
      <div
        className="relative h-[16px] w-[140px] rounded-b-[10px] rounded-tr-[6px] border-2 border-[#1e1b18] -mt-[2px]"
        style={{
          backgroundColor: cat.bg,
          boxShadow: 'inset 0 -3px 0 0 rgba(0,0,0,0.20), 3px 3px 0 0 #1e1b18',
        }}
      />
      {/* Bottom stud */}
      <div
        aria-hidden="true"
        className="absolute bottom-0 left-[20px] w-[40px] h-[8px] rounded-b-[5px] border-2 border-t-0 border-[#1e1b18] z-10"
        style={{ backgroundColor: cat.bgDark }}
      />
    </div>
  );
}

function BranchBody({
  parentId,
  branch,
  childrenNodes,
  bg,
  cb,
}: {
  parentId: string;
  branch: BranchKey;
  childrenNodes: BlockNode[];
  bg: string;
  cb: BlockEditorCallbacks;
}) {
  const s = getStrings(cb.lang);
  const [dragState, setDragState] = useState<'none' | 'valid' | 'invalid'>('none');

  const handleDragOver = (e: React.DragEvent) => {
    const p = readDragPayload(e, cb.activeDrag);
    if (!p) return;
    e.preventDefault();
    e.stopPropagation();
    const ok = (p.shape === 'statement' || p.shape === 'container') && p.blockId !== parentId;
    setDragState(ok ? 'valid' : 'invalid');
  };

  const handleDrop = (e: React.DragEvent) => {
    const p = readDragPayload(e, cb.activeDrag);
    setDragState('none');
    if (!p) return;
    e.preventDefault();
    e.stopPropagation();
    cb.onDropInBranch(parentId, branch, childrenNodes.length, p);
  };

  return (
    <div className="flex items-stretch -mt-[2px]">
      {/* Ribbed vertical spine */}
      <div
        className="w-[16px] shrink-0 border-x-2 border-[#1e1b18] c-spine-ribs"
        style={{ backgroundColor: bg }}
        aria-hidden="true"
      />
      {/* Indented drop area */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={() => setDragState('none')}
        onDrop={handleDrop}
        className={`flex-1 min-h-[44px] py-1.5 px-2.5 space-y-1 transition-colors rounded-r-lg ${
          dragState === 'valid'
            ? 'bg-[#e2f2ea] ring-2 ring-inset ring-[#0f7a58]'
            : dragState === 'invalid'
              ? 'bg-[#fbe8ec] ring-2 ring-inset ring-[#bd2d46]'
              : 'bg-[#ebe1d0]/45'
        }`}
      >
        {childrenNodes.length === 0 ? (
          <div className="h-[32px] border-[1.5px] border-dashed border-[#1e1b18]/35 rounded-lg flex items-center px-3 text-[11.5px] font-mono-code text-[#574e45]">
            {s.emptyBranchHint}
          </div>
        ) : (
          childrenNodes.map((child, idx) => (
            <BlockNodeView
              key={child.id}
              node={child}
              cb={cb}
              isFirst={idx === 0}
              isLast={idx === childrenNodes.length - 1}
            />
          ))
        )}
      </div>
    </div>
  );
}

function InlineSlot({
  blockId,
  slotKey,
  itemIndex,
  pairIndex,
  pairPart,
  accepts,
  placeholder,
  required,
  child,
  cb,
}: {
  blockId: string;
  slotKey?: string;
  itemIndex?: number;
  pairIndex?: number;
  pairPart?: 'key' | 'value';
  accepts: ValueType;
  placeholder?: string;
  required?: boolean;
  child: BlockNode | null | undefined;
  cb: BlockEditorCallbacks;
}) {
  const [hover, setHover] = useState<'none' | 'valid' | 'invalid'>('none');

  const isSelected =
    cb.selectedSlot?.blockId === blockId &&
    cb.selectedSlot.slotKey === slotKey &&
    cb.selectedSlot.itemIndex === itemIndex &&
    cb.selectedSlot.pairIndex === pairIndex &&
    cb.selectedSlot.pairPart === pairPart;

  const compatWithDrag = cb.activeDrag
    ? isSlotCompatible(accepts, cb.activeDrag.shape, cb.activeDrag.outputType).ok
    : false;

  const handleDragOver = (e: React.DragEvent) => {
    const p = readDragPayload(e, cb.activeDrag);
    if (!p) return;
    e.preventDefault();
    e.stopPropagation();
    const ok = isSlotCompatible(accepts, p.shape, p.outputType).ok && p.blockId !== blockId;
    setHover(ok ? 'valid' : 'invalid');
  };

  const handleDrop = (e: React.DragEvent) => {
    const p = readDragPayload(e, cb.activeDrag);
    setHover('none');
    if (!p) return;
    e.preventDefault();
    e.stopPropagation();
    cb.onDropInSlot(blockId, p, { slotKey, itemIndex, pairIndex, pairPart }, accepts);
  };

  if (child) {
    return (
      <span
        onDragOver={handleDragOver}
        onDragLeave={() => setHover('none')}
        onDrop={handleDrop}
        className={`inline-flex items-center rounded-full ${
          hover === 'valid'
            ? 'ring-2 ring-[#34d399]'
            : hover === 'invalid'
              ? 'ring-2 ring-[#fb7185]'
              : ''
        }`}
      >
        <BlockNodeView node={child} cb={cb} />
      </span>
    );
  }

  const label = placeholder ?? slotKey ?? 'value';

  if (accepts === 'boolean') {
    const innerBg =
      hover === 'valid'
        ? '#34d399'
        : hover === 'invalid'
          ? '#fb7185'
          : isSelected
            ? '#fcd34d'
            : compatWithDrag
              ? '#ffffff'
              : required
                ? '#fde68a'
                : '#f4ede1';
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          cb.onSelectSlot(
            isSelected ? null : { blockId, slotKey, itemIndex, pairIndex, pairPart, accepts, label }
          );
        }}
        onDragOver={handleDragOver}
        onDragLeave={() => setHover('none')}
        onDrop={handleDrop}
        aria-label={`Empty boolean slot ${label}`}
        className="inline-flex items-center hex-socket-shell bg-[#1e1b18] p-[2px] cursor-pointer"
      >
        <span
          className="hex-socket-inner h-[26px] px-3.5 inline-flex items-center gap-1 font-mono-code text-[10.5px] font-semibold text-[#1e1b18]"
          style={{ backgroundColor: innerBg }}
        >
          <span
            className="w-2 h-2 rounded-full border border-[#1e1b18]/50 shrink-0"
            style={{ backgroundColor: SLOT_DOT_COLORS.boolean }}
          />
          <span>{label}</span>
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        cb.onSelectSlot(
          isSelected ? null : { blockId, slotKey, itemIndex, pairIndex, pairPart, accepts, label }
        );
      }}
      onDragOver={handleDragOver}
      onDragLeave={() => setHover('none')}
      onDrop={handleDrop}
      aria-label={`Empty ${accepts} slot ${label}`}
      className={`h-[28px] px-2.5 rounded-full border-[1.5px] border-dashed inline-flex items-center gap-1 font-mono-code text-[11px] font-semibold cursor-pointer transition-colors ${
        hover === 'valid'
          ? 'bg-[#34d399] border-[#1e1b18] text-[#1e1b18]'
          : hover === 'invalid'
            ? 'bg-[#fb7185] border-[#1e1b18] text-[#1e1b18]'
            : isSelected
              ? 'bg-[#fcd34d] border-[#1e1b18] text-[#451a03] ring-2 ring-[#fffcf6]'
              : compatWithDrag
                ? 'bg-[#fffcf6] border-[#1e1b18] text-[#1e1b18]'
                : required
                  ? 'bg-[#fde68a] border-[#1e1b18] text-[#451a03]'
                  : 'bg-[#fffcf6]/90 border-[#1e1b18]/60 text-[#574e45]'
      }`}
    >
      <span
        className="w-2 h-2 rounded-full border border-[#1e1b18]/45 shrink-0"
        style={{ backgroundColor: SLOT_DOT_COLORS[accepts] }}
      />
      <span>{label}</span>
    </button>
  );
}

function VariadicButtons({
  canRemove,
  canAdd,
  onRemove,
  onAdd,
  lang,
}: {
  canRemove: boolean;
  canAdd: boolean;
  onRemove: () => void;
  onAdd: () => void;
  lang: Lang;
}) {
  const s = getStrings(lang);
  return (
    <span className="inline-flex items-center gap-0.5 ms-1">
      <button
        type="button"
        disabled={!canRemove}
        onClick={(e) => { e.stopPropagation(); onRemove(); }}
        aria-label={s.removeItem}
        className="w-5 h-5 rounded-full bg-black/25 hover:bg-black/45 disabled:opacity-30 flex items-center justify-center text-[#fffcf6] cursor-pointer"
      >
        <Minus className="w-3 h-3" />
      </button>
      <button
        type="button"
        disabled={!canAdd}
        onClick={(e) => { e.stopPropagation(); onAdd(); }}
        aria-label={s.addItem}
        className="w-5 h-5 rounded-full bg-black/25 hover:bg-black/45 disabled:opacity-30 flex items-center justify-center text-[#fffcf6] cursor-pointer"
      >
        <Plus className="w-3 h-3" />
      </button>
    </span>
  );
}
