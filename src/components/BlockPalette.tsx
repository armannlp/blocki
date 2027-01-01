import { useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { BLOCK_CATALOG } from '../data/blockCatalog';
import { CATEGORIES, PALETTE_TABS } from '../data/categories';
import { getStrings } from '../data/i18n';
import type {
  BlockDef,
  BlockShape,
  DragPayload,
  Lang,
  PaletteTabId,
  SelectedSlot,
} from '../types/blocks';
import { isSlotCompatible } from '../engine/blockTree';
import { CategoryIcon, ShapeGlyph } from './ShapeGlyphs';

interface BlockPaletteProps {
  lang: Lang;
  selectedSlot: SelectedSlot | null;
  onCancelSlot: () => void;
  onQuickAddBlock: (def: BlockDef) => void;
  onDragStartBlock: (payload: DragPayload) => void;
  onDragEndBlock: () => void;
}

export function BlockPalette({
  lang,
  selectedSlot,
  onCancelSlot,
  onQuickAddBlock,
  onDragStartBlock,
  onDragEndBlock,
}: BlockPaletteProps) {
  const s = getStrings(lang);
  const [activeTab, setActiveTab] = useState<PaletteTabId>('all');
  const [query, setQuery] = useState('');
  const [shapeFilter, setShapeFilter] = useState<BlockShape | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BLOCK_CATALOG.filter((b) => {
      if (activeTab !== 'all' && b.tab !== activeTab) return false;
      if (shapeFilter && b.shape !== shapeFilter) return false;
      if (!q) return true;
      const cat = CATEGORIES[b.category];
      const hay = [
        b.titleEn,
        b.titleFa,
        b.descEn,
        b.descFa,
        b.kind,
        b.previewText,
        cat.labelEn,
        cat.labelFa,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [activeTab, shapeFilter, query]);

  const shapeLabel = (shape: BlockShape) => {
    if (shape === 'statement') return s.shapeStack;
    if (shape === 'reporter') return s.shapeValue;
    if (shape === 'boolean') return s.shapeBool;
    return s.shapeWrap;
  };

  return (
    <aside className="h-full flex flex-col bg-[#fffcf6] md:border-e-2 border-[#1e1b18] min-h-0">
      {/* Header: search + wrap-friendly category tabs */}
      <div className="p-3 bg-[#ebe1d0]/70 border-b-2 border-[#1e1b18] space-y-2.5 shrink-0">
        <div className="relative">
          <Search
            className="w-4 h-4 text-[#574e45] absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={s.searchBlocks}
            aria-label={s.searchBlocks}
            className="w-full h-9 ps-8 pe-7 bg-[#fffcf6] border-2 border-[#1e1b18] rounded-lg text-[13px] text-[#1e1b18] placeholder:text-[#574e45]/75 focus:outline-none focus:ring-2 focus:ring-[#0f7a58]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 -translate-y-1/2 end-2 text-[#574e45] hover:text-[#1e1b18] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Block categories">
          {PALETTE_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`px-2 py-1 rounded-md border-[1.5px] border-[#1e1b18] text-[11.5px] font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-[#1e1b18] text-[#fffcf6]'
                    : 'bg-[#fffcf6] text-[#1e1b18] hover:bg-[#ebe1d0]'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-[4px] flex items-center justify-center text-[#fffcf6] shrink-0"
                  style={{ backgroundColor: isActive ? tab.color : tab.color }}
                >
                  <CategoryIcon name={tab.icon} className="w-2.5 h-2.5" />
                </span>
                <span>{lang === 'fa' ? tab.labelFa : tab.labelEn}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected slot hint bar */}
      {selectedSlot && (
        <div className="px-3 py-2 bg-[#fde68a] border-b-2 border-[#1e1b18] flex items-center justify-between gap-2 text-[12px] text-[#451a03] font-semibold shrink-0">
          <div className="min-w-0 truncate">
            <span>{s.slotSelectedHint} </span>
            <span className="font-mono-code bg-[#fffcf6]/80 px-1.5 py-0.5 rounded border border-[#1e1b18]/30">
              {selectedSlot.label} ({selectedSlot.accepts})
            </span>
          </div>
          <button
            type="button"
            onClick={onCancelSlot}
            className="text-[11px] underline font-bold whitespace-nowrap cursor-pointer shrink-0"
          >
            {s.cancelSlot}
          </button>
        </div>
      )}

      {/* List header */}
      <div className="px-3 py-2 flex items-center justify-between text-[11.5px] text-[#574e45] border-b border-[#1e1b18]/15 shrink-0">
        <span className="font-bold tabular-nums text-[#1e1b18]">
          {filtered.length} {s.blocksWord}
        </span>
        <span>{s.dragOrAdd}</span>
      </div>

      {/* Scrollable block cards */}
      <div className="flex-1 overflow-y-auto scroll-light p-2.5 space-y-2 min-h-0">
        {filtered.length === 0 ? (
          <div className="p-6 text-center text-[13px] text-[#574e45]">
            {lang === 'fa' ? 'بلوکی با این فیلتر پیدا نشد.' : 'No blocks match this filter.'}
          </div>
        ) : (
          filtered.map((def) => {
            const cat = CATEGORIES[def.category];
            const compat = selectedSlot
              ? isSlotCompatible(selectedSlot.accepts, def.shape, def.outputType).ok
              : true;
            return (
              <div
                key={def.kind}
                draggable
                onDragStart={(e) => {
                  const payload: DragPayload = {
                    source: 'palette',
                    kind: def.kind,
                    shape: def.shape,
                    outputType: def.outputType,
                  };
                  e.dataTransfer.setData('application/x-localblocks', JSON.stringify(payload));
                  e.dataTransfer.effectAllowed = 'copy';
                  onDragStartBlock(payload);
                }}
                onDragEnd={onDragEndBlock}
                className={`group rounded-xl border-2 border-[#1e1b18] bg-[#fffcf6] p-2.5 transition-all cursor-grab active:cursor-grabbing ${
                  selectedSlot && compat
                    ? 'ring-2 ring-[#0f7a58] ring-offset-1 bg-[#e2f2ea]/40'
                    : selectedSlot && !compat
                      ? 'opacity-45'
                      : 'hover:bg-[#ebe1d0]/35'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    {/* Mini geometry preview chip */}
                    <div className="flex items-center flex-wrap gap-1.5" dir="ltr">
                      <MiniBlockPreview def={def} bg={cat.bg} />
                      <span className="text-[12px] font-bold text-[#1e1b18] truncate" dir="auto">
                        {lang === 'fa' ? def.titleFa : def.titleEn}
                      </span>
                    </div>

                    <p className="text-[11.5px] leading-snug text-[#574e45]">
                      {lang === 'fa' ? def.descFa : def.descEn}
                    </p>

                    <div className="flex items-center gap-1.5 text-[11px] text-[#574e45]">
                      <ShapeGlyph shape={def.shape} className="w-3.5 h-3 shrink-0" />
                      <span className="font-semibold text-[#1e1b18]">{shapeLabel(def.shape)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{lang === 'fa' ? cat.labelFa : cat.labelEn}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onQuickAddBlock(def)}
                    aria-label={`${lang === 'fa' ? 'افزودن' : 'Add'} ${lang === 'fa' ? def.titleFa : def.titleEn}`}
                    className="w-9 h-9 rounded-lg border-2 border-[#1e1b18] bg-[#ebe1d0] hover:bg-[#e2f2ea] text-[#1e1b18] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom 2x2 Shape Filter Footer */}
      <div className="p-2.5 bg-[#ebe1d0] border-t-2 border-[#1e1b18] grid grid-cols-2 gap-1.5 shrink-0">
        {(['statement', 'reporter', 'boolean', 'container'] as BlockShape[]).map((sh) => {
          const active = shapeFilter === sh;
          return (
            <button
              key={sh}
              type="button"
              onClick={() => setShapeFilter(active ? null : sh)}
              aria-pressed={active}
              className={`h-8 px-2 rounded-lg border-[1.5px] border-[#1e1b18] text-[12px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#1e1b18] text-[#fffcf6]'
                  : 'bg-[#fffcf6] text-[#1e1b18] hover:bg-[#e2f2ea]'
              }`}
            >
              <ShapeGlyph shape={sh} className="w-4 h-3.5 shrink-0" />
              <span>{shapeLabel(sh)}</span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}

function MiniBlockPreview({ def, bg }: { def: BlockDef; bg: string }) {
  if (def.shape === 'boolean') {
    return (
      <span className="inline-flex items-center hex-mini bg-[#1e1b18] p-[1.5px]">
        <span
          className="hex-mini px-2.5 py-0.5 text-[10.5px] font-mono-code font-semibold text-[#fffcf6] whitespace-nowrap inline-flex items-center gap-1"
          style={{ backgroundColor: bg }}
        >
          {def.previewText}
        </span>
      </span>
    );
  }
  if (def.shape === 'reporter') {
    return (
      <span
        className="press-block-inline rounded-full px-2 py-0.5 text-[10.5px] font-mono-code font-semibold text-[#fffcf6] whitespace-nowrap inline-flex items-center gap-1"
        style={{ backgroundColor: bg }}
      >
        <span>{def.previewText}</span>
        {def.typeStamp && (
          <span className="bg-black/25 px-1 rounded text-[9px] ring-1 ring-white/25">
            {def.typeStamp}
          </span>
        )}
      </span>
    );
  }
  if (def.shape === 'container') {
    return (
      <span
        className="press-block-inline rounded-md px-2 py-0.5 text-[10.5px] font-mono-code font-semibold text-[#fffcf6] whitespace-nowrap inline-flex items-center gap-1 border-s-[5px]"
        style={{ backgroundColor: bg }}
      >
        <span>{def.previewText}</span>
      </span>
    );
  }
  return (
    <span
      className="press-block-inline rounded-md px-2 py-0.5 text-[10.5px] font-mono-code font-semibold text-[#fffcf6] whitespace-nowrap inline-flex items-center gap-1"
      style={{ backgroundColor: bg }}
    >
      <span>{def.previewText}</span>
      {def.typeStamp && (
        <span className="bg-black/25 px-1 rounded text-[9px] ring-1 ring-white/25">
          {def.typeStamp}
        </span>
      )}
    </span>
  );
}
