import { useRef, useState } from 'react';
import { AlertTriangle, Check, Copy, Download, RefreshCw } from 'lucide-react';
import { getStrings } from '../data/i18n';
import { TOKEN_STYLES, tokenizePythonLine } from '../engine/syntaxHighlight';
import type { CodeIssue, Lang } from '../types/blocks';

interface CodeEditorPaneProps {
  lang: Lang;
  code: string;
  isCustom: boolean;
  onChangeCode: (next: string) => void;
  onSyncFromBlocks: () => void;
  onRunShortcut: () => void;
  hoveredLines: number[];
  activeLine: number | null;
  errorLine: number | null;
  issues: CodeIssue[];
  onDownloadPy: () => void;
}

export function CodeEditorPane({
  lang,
  code,
  isCustom,
  onChangeCode,
  onSyncFromBlocks,
  onRunShortcut,
  hoveredLines,
  activeLine,
  errorLine,
  issues,
  onDownloadPy,
}: CodeEditorPaneProps) {
  const s = getStrings(lang);
  const [copied, setCopied] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const underlayRef = useRef<HTMLDivElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  const lines = code.length === 0 ? [''] : code.split('\n');
  const hoveredSet = new Set(hoveredLines);

  const syncScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (underlayRef.current) {
      underlayRef.current.scrollTop = ta.scrollTop;
      underlayRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      onRunShortcut();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const ta = e.currentTarget;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      if (!e.shiftKey) {
        const next = code.slice(0, start) + '    ' + code.slice(end);
        onChangeCode(next);
        requestAnimationFrame(() => {
          ta.selectionStart = ta.selectionEnd = start + 4;
        });
      } else {
        const lineStart = code.lastIndexOf('\n', start - 1) + 1;
        const prefix = code.slice(lineStart, lineStart + 4);
        const removeCount = prefix.match(/^ {1,4}/)?.[0].length ?? 0;
        if (removeCount > 0) {
          const next = code.slice(0, lineStart) + code.slice(lineStart + removeCount);
          onChangeCode(next);
          requestAnimationFrame(() => {
            ta.selectionStart = Math.max(lineStart, start - removeCount);
            ta.selectionEnd = Math.max(lineStart, end - removeCount);
          });
        }
      }
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard fallback unavailable in restricted frames
    }
  };

  return (
    <section
      dir="ltr"
      className="dark-pane flex flex-col bg-[#1a1816] text-[#f8f1e5] min-h-0"
      style={{ flex: 1.25 }}
      aria-label="Python 3 code editor"
    >
      {/* Header */}
      <div
        dir="ltr"
        className="h-[42px] px-3 bg-[#141210] border-b border-[#2e2a25] flex items-center justify-between gap-2 shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono-code text-[12.5px] font-semibold text-[#f8f1e5] whitespace-nowrap">
            {s.pythonHeader}
          </span>
          <span className="text-[#7c7165]" aria-hidden="true">·</span>
          <span dir={lang === 'fa' ? 'rtl' : 'ltr'} className="font-mono-code text-[11.5px] text-[#a5998c] tabular-nums whitespace-nowrap">
            {lines.length} {s.linesWord}
          </span>
          <span
            className={`text-[10.5px] font-mono-code font-semibold px-1.5 py-0.5 rounded whitespace-nowrap ${
              isCustom
                ? 'bg-[#451a03] text-[#fde68a] border border-[#f0c078]/40'
                : 'bg-[#0f7a58]/25 text-[#6ee7b7] border border-[#0f7a58]/40'
            }`}
          >
            {isCustom ? s.custom : s.editable}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isCustom && (
            <button
              type="button"
              onClick={onSyncFromBlocks}
              className="h-7 px-2 rounded bg-[#2e2a25] hover:bg-[#3f3932] text-[#fde68a] text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              <span>{s.sync}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="h-7 px-2 rounded bg-[#2e2a25] hover:bg-[#3f3932] text-[#f8f1e5] text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            aria-label={s.copy}
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-[#6ee7b7]" aria-hidden="true" />
                <span className="text-[#6ee7b7]">{s.copied}</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" aria-hidden="true" />
                <span>{s.copy}</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onDownloadPy}
            aria-label={s.downloadPy}
            className="h-7 px-2 rounded bg-[#2e2a25] hover:bg-[#3f3932] text-[#f8f1e5] text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3 h-3" aria-hidden="true" />
            <span>.py</span>
          </button>
        </div>
      </div>

      {/* Synchronized gutter + syntax underlay + transparent editable textarea */}
      <div className="relative flex-1 flex min-h-0 overflow-hidden">
        {/* Gutter */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-[44px] shrink-0 bg-[#161412] border-r border-[#2e2a25] overflow-hidden select-none py-3 font-mono-code text-[12px] leading-[1.65]"
        >
          {lines.map((_, idx) => {
            const ln = idx + 1;
            const isActive = activeLine === ln;
            const isErr = errorLine === ln;
            const isHover = hoveredSet.has(ln);
            return (
              <div
                key={ln}
                className={`px-2 text-right tabular-nums ${
                  isErr
                    ? 'bg-[#bd2d46]/35 text-[#fca5a5] font-semibold'
                    : isActive
                      ? 'bg-[#0f7a58]/35 text-[#6ee7b7] font-semibold'
                      : isHover
                        ? 'bg-[#2e2924] text-[#f0c078]'
                        : 'text-[#7c7165]'
                }`}
              >
                {ln}
              </div>
            );
          })}
        </div>

        {/* Highlighted code stack */}
        <div className="relative flex-1 min-w-0 overflow-hidden">
          <div
            ref={underlayRef}
            aria-hidden="true"
            className="absolute inset-0 overflow-hidden pointer-events-none py-3 font-mono-code text-[13px] leading-[1.65] whitespace-pre"
          >
            {lines.map((line, idx) => {
              const ln = idx + 1;
              const isActive = activeLine === ln;
              const isErr = errorLine === ln;
              const isHover = hoveredSet.has(ln);
              const tokens = tokenizePythonLine(line);
              return (
                <div
                  key={ln}
                  className={`px-3 min-h-[1.65em] ${
                    isErr
                      ? 'bg-[#bd2d46]/30'
                      : isActive
                        ? 'bg-[#0f7a58]/30'
                        : isHover
                          ? 'bg-[#2e2924]'
                          : ''
                  }`}
                >
                  {tokens.length === 0 ? (
                    ' '
                  ) : (
                    tokens.map((tok, ti) => (
                      <span key={ti} style={TOKEN_STYLES[tok.kind]}>
                        {tok.text}
                      </span>
                    ))
                  )}
                </div>
              );
            })}
          </div>

          <textarea
            ref={textareaRef}
            value={code}
            onChange={(e) => onChangeCode(e.target.value)}
            onScroll={syncScroll}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            aria-label="Editable Python 3 source code"
            className="relative z-10 w-full h-full resize-none bg-transparent text-transparent caret-[#f8f1e5] py-3 px-3 font-mono-code text-[13px] leading-[1.65] whitespace-pre overflow-auto scroll-dark focus:outline-none"
          />
        </div>
      </div>

      {/* Pre-run warning bar (up to 3 static issues) */}
      {issues.length > 0 && (
        <div
          dir={lang === 'fa' ? 'rtl' : 'ltr'}
          className="px-3 py-2 bg-[#2a2117] border-t border-[#f0c078]/35 text-[#f0c078] text-[11.5px] space-y-0.5 shrink-0"
        >
          {issues.slice(0, 3).map((iss, idx) => (
            <div key={`${iss.blockId}-${idx}`} className="flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {iss.line ? `L${iss.line}: ` : ''}
                {lang === 'fa' ? iss.messageFa : iss.messageEn}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
