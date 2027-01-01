import { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { TIER_META } from '../data/categories';
import { getStrings } from '../data/i18n';
import { SAMPLES } from '../data/samples';
import { generatePython } from '../engine/pythonGenerator';
import { TOKEN_STYLES, tokenizePythonLine } from '../engine/syntaxHighlight';
import type { Lang, SampleProject, SampleTier } from '../types/blocks';

interface SamplesViewProps {
  lang: Lang;
  onOpenSample: (sample: SampleProject) => void;
}

export function SamplesView({ lang, onOpenSample }: SamplesViewProps) {
  const s = getStrings(lang);
  const [tier, setTier] = useState<'all' | SampleTier>('all');
  const [query, setQuery] = useState('');

  const counts = useMemo(() => {
    const c = { all: SAMPLES.length, starter: 0, warmup: 0, stretch: 0, boss: 0 };
    for (const sp of SAMPLES) c[sp.tier] += 1;
    return c;
  }, []);

  const enriched = useMemo(() => {
    return SAMPLES.map((sample) => ({
      sample,
      gen: generatePython(sample.blocks),
    }));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter(({ sample, gen }) => {
      if (tier !== 'all' && sample.tier !== tier) return false;
      if (!q) return true;
      const hay = [
        sample.titleEn,
        sample.titleFa,
        sample.summaryEn,
        sample.summaryFa,
        sample.categoryEn,
        sample.categoryFa,
        ...sample.conceptsEn,
        ...sample.conceptsFa,
        gen.code,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [enriched, tier, query]);

  const tierFilters: { id: 'all' | SampleTier; label: string; count: number; color?: string }[] = [
    { id: 'all', label: s.samplesAll, count: counts.all },
    { id: 'starter', label: lang === 'fa' ? TIER_META.starter.labelFa : TIER_META.starter.labelEn, count: counts.starter, color: TIER_META.starter.color },
    { id: 'warmup', label: lang === 'fa' ? TIER_META.warmup.labelFa : TIER_META.warmup.labelEn, count: counts.warmup, color: TIER_META.warmup.color },
    { id: 'stretch', label: lang === 'fa' ? TIER_META.stretch.labelFa : TIER_META.stretch.labelEn, count: counts.stretch, color: TIER_META.stretch.color },
    { id: 'boss', label: lang === 'fa' ? TIER_META.boss.labelFa : TIER_META.boss.labelEn, count: counts.boss, color: TIER_META.boss.color },
  ];

  return (
    <div className="h-full overflow-y-auto scroll-light paper-grid">
      <div className="max-w-[1152px] mx-auto px-4 md:px-6 py-8 space-y-6">
        {/* Heading */}
        <header className="space-y-2">
          <h1 className="font-display font-extrabold text-[30px] leading-tight text-[#1e1b18] text-balance">
            {s.samplesTitle}
          </h1>
          <p className="text-[15px] text-[#574e45] max-w-2xl leading-relaxed">{s.samplesLead}</p>
        </header>

        {/* Filter bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {tierFilters.map((tf) => {
              const active = tier === tf.id;
              return (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setTier(tf.id)}
                  aria-pressed={active}
                  className={`press-btn h-9 px-3 text-[12.5px] font-bold flex items-center gap-1.5 whitespace-nowrap ${
                    active ? 'bg-[#1e1b18] text-[#fffcf6]' : 'bg-[#fffcf6] text-[#1e1b18]'
                  }`}
                  style={active && tf.color ? { backgroundColor: tf.color, color: '#fffcf6' } : undefined}
                >
                  <span>{tf.label}</span>
                  <span className="font-mono-code opacity-80 tabular-nums">({tf.count})</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <div className="relative flex-1 md:w-72">
              <Search
                className="w-4 h-4 text-[#574e45] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={s.searchSamples}
                aria-label={s.searchSamples}
                className="w-full h-10 ps-9 pe-3 bg-[#fffcf6] border-2 border-[#1e1b18] rounded-xl text-[13px] text-[#1e1b18] placeholder:text-[#574e45]/75 focus:outline-none focus:ring-2 focus:ring-[#0f7a58]"
              />
            </div>
            <span className="text-[12.5px] font-mono-code font-semibold text-[#574e45] whitespace-nowrap tabular-nums">
              {filtered.length} {s.resultsLabel}
            </span>
          </div>
        </div>

        {/* 2-column responsive sample grid */}
        {filtered.length === 0 ? (
          <div className="press-card p-10 text-center text-[#574e45]">
            {lang === 'fa' ? 'نمونه‌ای با این جست‌وجو پیدا نشد.' : 'No sample projects match your search.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filtered.map(({ sample, gen }) => {
              const tMeta = TIER_META[sample.tier];
              const concepts = (lang === 'fa' ? sample.conceptsFa : sample.conceptsEn).slice(0, 2);
              return (
                <article key={sample.id} className="press-card p-5 flex flex-col gap-3.5">
                  <div className="space-y-1.5">
                    <div className="flex items-center flex-wrap gap-1.5 text-[12px] text-[#574e45]">
                      <span className="font-bold" style={{ color: tMeta.color }}>
                        {lang === 'fa' ? tMeta.labelFa : tMeta.labelEn}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{lang === 'fa' ? sample.categoryFa : sample.categoryEn}</span>
                      {concepts.map((c) => (
                        <span key={c} className="inline-flex items-center gap-1.5">
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-code text-[11.5px]">{c}</span>
                        </span>
                      ))}
                    </div>

                    <h2 className="font-display font-bold text-[19px] leading-snug text-[#1e1b18]">
                      {lang === 'fa' ? sample.titleFa : sample.titleEn}
                    </h2>
                    <p className="text-[13.5px] leading-relaxed text-[#574e45]">
                      {lang === 'fa' ? sample.summaryFa : sample.summaryEn}
                    </p>
                  </div>

                  {/* Live-generated Python preview */}
                  <pre
                    dir="ltr"
                    className="dark-pane rounded-xl bg-[#1a1816] border-2 border-[#1e1b18] p-3 font-mono-code text-[12px] leading-[1.55] overflow-x-auto scroll-dark max-h-[168px] flex-1"
                  >
                    {gen.lines.map((line, i) => (
                      <div key={i}>
                        {tokenizePythonLine(line).map((tok, ti) => (
                          <span key={ti} style={TOKEN_STYLES[tok.kind]}>
                            {tok.text}
                          </span>
                        ))}
                      </div>
                    ))}
                  </pre>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span className="text-[12px] font-mono-code text-[#574e45] tabular-nums">
                      {gen.lines.length} {s.linesGenerated}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenSample(sample)}
                      className="press-btn h-9 px-3.5 bg-[#0f7a58] hover:bg-[#0a5f44] text-[#fffcf6] text-[12.5px] font-bold flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span>{s.openWorkspace}</span>
                      <ArrowRight className={`w-3.5 h-3.5 ${lang === 'fa' ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
