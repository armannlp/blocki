import { useState } from 'react';
import { CheckCircle2, Play, XCircle } from 'lucide-react';
import { getStrings } from '../data/i18n';
import { runAllQaChecks } from '../engine/qaChecks';
import type { Lang, QaCheckResult } from '../types/blocks';

interface QaTestsViewProps {
  lang: Lang;
}

const GROUPS: { id: QaCheckResult['group']; en: string; fa: string; count: number }[] = [
  { id: 'offline', en: 'Offline & Zero-Download', fa: 'آفلاین و بدون دانلود', count: 3 },
  { id: 'blocks', en: 'Block Merging & Nesting', fa: 'ادغام و تودرتوسازی بلوک‌ها', count: 5 },
  { id: 'runtime', en: 'Variables, Prints & Loops', fa: 'متغیرها، چاپ و حلقه‌ها', count: 4 },
];

export function QaTestsView({ lang }: QaTestsViewProps) {
  const s = getStrings(lang);
  const [results, setResults] = useState<QaCheckResult[] | null>(null);
  const [running, setRunning] = useState(false);

  const handleRun = async () => {
    setRunning(true);
    try {
      const res = await runAllQaChecks();
      setResults(res);
    } finally {
      setRunning(false);
    }
  };

  const passed = results?.filter((r) => r.passed).length ?? 0;
  const failed = results?.filter((r) => !r.passed).length ?? 0;
  const total = results?.length ?? 12;

  return (
    <div className="h-full overflow-y-auto scroll-light paper-grid">
      <div className="max-w-[1024px] mx-auto px-4 md:px-6 py-8 space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <h1 className="font-display font-extrabold text-[30px] leading-tight text-[#1e1b18] text-balance">
              {s.qaTitle}
            </h1>
            <p className="text-[15px] text-[#574e45] max-w-2xl leading-relaxed">{s.qaLead}</p>
          </div>

          <button
            type="button"
            onClick={handleRun}
            disabled={running}
            className="press-btn h-10 px-4 bg-[#0f7a58] hover:bg-[#0a5f44] text-[#fffcf6] text-[13.5px] font-bold flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Play className="w-4 h-4 fill-current" aria-hidden="true" />
            <span>{running ? (lang === 'fa' ? 'در حال بررسی...' : 'Running...') : s.runAllChecks}</span>
          </button>
        </header>

        {/* Live summary */}
        <div className="press-card-sm px-4 py-3 bg-[#fffcf6] flex items-center flex-wrap gap-3 text-[13.5px] font-mono-code tabular-nums">
          {results === null ? (
            <span className="text-[#574e45]">{s.qaNotRun} · {total} {s.totalWord}</span>
          ) : (
            <>
              <span className="font-bold text-[#0a4935]">
                {passed} {s.passedWord}
              </span>
              <span className="text-[#574e45]" aria-hidden="true">·</span>
              <span className={`font-bold ${failed > 0 ? 'text-[#bd2d46]' : 'text-[#574e45]'}`}>
                {failed} {s.failedWord}
              </span>
              <span className="text-[#574e45]" aria-hidden="true">·</span>
              <span className="text-[#1e1b18]">
                {total} {s.totalWord}
              </span>
            </>
          )}
        </div>

        {/* 3 Check Cards */}
        <div className="space-y-4">
          {GROUPS.map((grp) => {
            const groupItems = results?.filter((r) => r.group === grp.id) ?? [];
            return (
              <section key={grp.id} className="press-card p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-[#1e1b18]/15 pb-2.5">
                  <h2 className="font-display font-bold text-[18px] text-[#1e1b18]">
                    {lang === 'fa' ? grp.fa : grp.en}
                  </h2>
                  <span className="font-mono-code text-[12px] text-[#574e45] tabular-nums">
                    {grp.count} {lang === 'fa' ? 'بررسی' : 'checks'}
                  </span>
                </div>

                {groupItems.length === 0 ? (
                  <p className="text-[13px] text-[#574e45] py-1">
                    {lang === 'fa'
                      ? 'برای اجرای این بررسی‌ها دکمه «اجرای همه آزمون‌ها» را بزنید.'
                      : 'Click "Run All Checks" above to execute these checks live.'}
                  </p>
                ) : (
                  <ul className="divide-y divide-[#1e1b18]/15">
                    {groupItems.map((item) => (
                      <li key={item.id} className="py-2.5 flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          {item.passed ? (
                            <CheckCircle2 className="w-4 h-4 text-[#0f7a58] shrink-0 mt-0.5" aria-hidden="true" />
                          ) : (
                            <XCircle className="w-4 h-4 text-[#bd2d46] shrink-0 mt-0.5" aria-hidden="true" />
                          )}
                          <div className="min-w-0">
                            <div className="text-[13.5px] font-bold text-[#1e1b18]">
                              {lang === 'fa' ? item.titleFa : item.titleEn}
                            </div>
                            <div className="text-[12px] font-mono-code text-[#574e45] break-words">
                              {lang === 'fa' ? item.detailFa : item.detailEn}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-mono-code font-bold px-2 py-0.5 rounded shrink-0 ${
                            item.passed
                              ? 'bg-[#e2f2ea] text-[#0a4935]'
                              : 'bg-[#fbe8ec] text-[#922035]'
                          }`}
                        >
                          {item.passed ? 'PASS' : 'FAIL'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
