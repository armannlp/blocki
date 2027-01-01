import { useState } from 'react';
import { Box, Repeat, Terminal } from 'lucide-react';
import { getStrings } from '../data/i18n';
import type { BlockNode, DragPayload, Lang } from '../types/blocks';
import { BlockNodeView, type BlockEditorCallbacks } from './BlockNodeView';
import { FourShapesGraphic } from './ShapeGlyphs';

interface BlockCanvasProps {
  lang: Lang;
  blocks: BlockNode[];
  toast: { kind: 'info' | 'error'; text: string } | null;
  cb: BlockEditorCallbacks;
  onDropAtRoot: (index: number, payload: DragPayload) => void;
  onQuickStart: (kind: 'var_set_int' | 'print_basic' | 'for_range_simple') => void;
}

function readDragPayload(e: React.DragEvent, fallback: DragPayload | null): DragPayload | null {
  try {
    const raw = e.dataTransfer.getData('application/x-localblocks');
    if (raw) return JSON.parse(raw) as DragPayload;
  } catch {
    // Ignore browser dragover restriction
  }
  return fallback;
}

export function BlockCanvas({
  lang,
  blocks,
  toast,
  cb,
  onDropAtRoot,
  onQuickStart,
}: BlockCanvasProps) {
  const s = getStrings(lang);
  const [hoverGap, setHoverGap] = useState<number | null>(null);

  const handleGapDragOver = (e: React.DragEvent, index: number) => {
    const p = readDragPayload(e, cb.activeDrag);
    if (!p) return;
    e.preventDefault();
    e.stopPropagation();
    setHoverGap(index);
  };

  const handleGapDrop = (e: React.DragEvent, index: number) => {
    const p = readDragPayload(e, cb.activeDrag);
    setHoverGap(null);
    if (!p) return;
    e.preventDefault();
    e.stopPropagation();
    onDropAtRoot(index, p);
  };

  return (
    <main
      className="relative h-full overflow-y-auto scroll-light paper-grid p-4 md:p-6 min-w-0"
      onClick={() => cb.onSelectSlot(null)}
      onDragOver={(e) => {
        if (cb.activeDrag) {
          e.preventDefault();
        }
      }}
      onDrop={(e) => {
        const p = readDragPayload(e, cb.activeDrag);
        setHoverGap(null);
        if (p) {
          e.preventDefault();
          onDropAtRoot(blocks.length, p);
        }
      }}
    >
      {/* Floating status/error toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`sticky top-0 z-30 mb-3 px-3.5 py-2 rounded-xl border-2 border-[#1e1b18] text-[12.5px] font-semibold shadow-[3px_3px_0_0_#1e1b18] ${
            toast.kind === 'error'
              ? 'bg-[#fbe8ec] text-[#922035]'
              : 'bg-[#e2f2ea] text-[#0a4935]'
          }`}
        >
          {toast.text}
        </div>
      )}

      {blocks.length === 0 ? (
        <div className="max-w-md mx-auto my-8 press-card p-6 text-center space-y-4">
          <FourShapesGraphic />
          <div className="space-y-1.5">
            <h2 className="font-display font-bold text-[22px] leading-tight text-[#1e1b18]">
              {s.emptyTitle}
            </h2>
            <p className="text-[13.5px] leading-relaxed text-[#574e45]">
              {s.emptyBody}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onQuickStart('var_set_int')}
              className="press-btn h-9 px-3 bg-[#e2f2ec] text-[#0e4e3a] text-[12.5px] font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Box className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{s.quickVar}</span>
            </button>
            <button
              type="button"
              onClick={() => onQuickStart('print_basic')}
              className="press-btn h-9 px-3 bg-[#eceaf7] text-[#372f6d] text-[12.5px] font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{s.quickPrint}</span>
            </button>
            <button
              type="button"
              onClick={() => onQuickStart('for_range_simple')}
              className="press-btn h-9 px-3 bg-[#f8eae3] text-[#853515] text-[12.5px] font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{s.quickLoop}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="max-w-3xl mx-auto pb-16">
          {/* Leading drop gap */}
          <DropGap
            active={hoverGap === 0}
            dragging={!!cb.activeDrag}
            onDragOver={(e) => handleGapDragOver(e, 0)}
            onDragLeave={() => setHoverGap(null)}
            onDrop={(e) => handleGapDrop(e, 0)}
          />
          {blocks.map((block, idx) => (
            <div key={block.id}>
              <BlockNodeView
                node={block}
                cb={cb}
                isFirst={idx === 0}
                isLast={idx === blocks.length - 1}
              />
              <DropGap
                active={hoverGap === idx + 1}
                dragging={!!cb.activeDrag}
                onDragOver={(e) => handleGapDragOver(e, idx + 1)}
                onDragLeave={() => setHoverGap(null)}
                onDrop={(e) => handleGapDrop(e, idx + 1)}
              />
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

function DropGap({
  active,
  dragging,
  onDragOver,
  onDragLeave,
  onDrop,
}: {
  active: boolean;
  dragging: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
}) {
  return (
    <div
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`transition-all rounded-lg ${
        active
          ? 'h-8 my-1 bg-[#e2f2ea] border-2 border-dashed border-[#0f7a58]'
          : dragging
            ? 'h-4 my-0.5 bg-[#0f7a58]/10 border border-dashed border-[#0f7a58]/35'
            : 'h-2'
      }`}
    />
  );
}
