import { useEffect, useRef, useState } from 'react';
import { Square, Trash2 } from 'lucide-react';
import { getStrings } from '../data/i18n';
import type { ConsoleLine, Lang } from '../types/blocks';

interface ConsolePaneProps {
  lang: Lang;
  lines: ConsoleLine[];
  status: 'idle' | 'running' | 'done' | 'error' | 'stopped';
  elapsedMs: number | null;
  pendingPrompt: string | null;
  onSubmitInput: (value: string) => void;
  onStop: () => void;
  onClear: () => void;
}

export function ConsolePane({
  lang,
  lines,
  status,
  elapsedMs,
  pendingPrompt,
  onSubmitInput,
  onStop,
  onClear,
}: ConsolePaneProps) {
  const s = getStrings(lang);
  const [inputValue, setInputValue] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
  }, [lines.length, pendingPrompt]);

  useEffect(() => {
    if (pendingPrompt !== null) {
      inputRef.current?.focus();
    }
  }, [pendingPrompt]);

  const kindColor = (kind: ConsoleLine['kind']) => {
    if (kind === 'stderr') return '#fca5a5';
    if (kind === 'system') return '#a5998c';
    if (kind === 'input') return '#8ec0e8';
    if (kind === 'info') return '#6ee7b7';
    return '#f8f1e5';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pendingPrompt === null) return;
    onSubmitInput(inputValue);
    setInputValue('');
  };

  return (
    <section
      dir="ltr"
      className="dark-pane flex flex-col bg-[#141210] text-[#f8f1e5] border-t-2 border-[#2e2a25] min-h-0"
      style={{ flex: 1 }}
      aria-label="Execution console"
    >
      {/* Header */}
      <div
        dir="ltr"
        className="h-[38px] px-3 bg-[#141210] border-b border-[#2e2a25] flex items-center justify-between gap-2 shrink-0"
      >
        <div className="flex items-center gap-2 text-[12px] font-mono-code min-w-0">
          <span className="font-semibold text-[#f8f1e5] whitespace-nowrap" dir="auto">
            {s.consoleTitle}
          </span>
          <span className="text-[#7c7165]" aria-hidden="true">·</span>
          <span
            dir="ltr"
            className={`truncate ${
              status === 'error'
                ? 'text-[#fca5a5]'
                : status === 'done'
                  ? 'text-[#6ee7b7]'
                  : status === 'running'
                    ? 'text-[#f0c078]'
                    : 'text-[#a5998c]'
            }`}
          >
            {status === 'running'
              ? s.statusRunning
              : status === 'done'
                ? (elapsedMs !== null ? `${elapsedMs}ms · ` : '') + s.statusDone
                : status === 'error'
                  ? (elapsedMs !== null ? `${elapsedMs}ms · ` : '') + s.statusError
                  : status === 'stopped'
                    ? s.statusStopped
                    : s.statusIdle}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {status === 'running' && (
            <button
              type="button"
              onClick={onStop}
              className="h-6 px-2 rounded bg-[#bd2d46] hover:bg-[#922035] text-[#fffcf6] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
              <span>{s.stop}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClear}
            className="h-6 px-2 rounded bg-[#2e2a25] hover:bg-[#3f3932] text-[#dfd3c3] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" aria-hidden="true" />
            <span>{s.clear}</span>
          </button>
        </div>
      </div>

      {/* Log output */}
      <div className="flex-1 overflow-y-auto scroll-dark py-2 px-3 font-mono-code text-[12.5px] leading-[1.6] min-h-0">
        {lines.length === 0 ? (
          <div className="text-[#7c7165] italic text-[12px] py-2">
            {lang === 'fa' ? 'برای دیدن خروجی، دکمه Run را بزنید.' : 'Press Run (or Ctrl+Enter) to execute Python locally.'}
          </div>
        ) : (
          lines.map((line, idx) => (
            <div key={line.id} className="flex items-start gap-2.5 py-[1px]">
              <span className="w-[28px] shrink-0 text-right text-[11px] text-[#7c7165] select-none tabular-nums">
                L{idx + 1}
              </span>
              <span
                className="flex-1 whitespace-pre-wrap break-words"
                style={{ color: kindColor(line.kind) }}
              >
                {line.kind === 'input' ? `> ${line.text}` : line.text}
              </span>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      {/* Interactive input() prompt bar */}
      {pendingPrompt !== null && (
        <form
          onSubmit={handleSubmit}
          className="px-3 py-2 bg-[#1a1816] border-t border-[#2e2a25] flex items-center gap-2 shrink-0"
        >
          <span className="font-mono-code text-[12px] text-[#8ec0e8] shrink-0 max-w-[160px] truncate">
            {pendingPrompt || 'input:'}
          </span>
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={s.inputPlaceholder}
            aria-label={pendingPrompt || 'Python input value'}
            className="flex-1 h-8 px-2.5 rounded bg-[#141210] border border-[#8ec0e8]/60 text-[#f8f1e5] font-mono-code text-[12.5px] focus:outline-none focus:ring-2 focus:ring-[#0f7a58]"
          />
          <button
            type="submit"
            className="h-8 px-3 rounded bg-[#0f7a58] hover:bg-[#0a5f44] text-[#fffcf6] text-[12px] font-bold cursor-pointer shrink-0"
          >
            {s.submit}
          </button>
        </form>
      )}
    </section>
  );
}
