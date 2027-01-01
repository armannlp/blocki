import { BLOCK_CATALOG } from '../data/blockCatalog';
import { CATEGORIES } from '../data/categories';
import { getStrings } from '../data/i18n';
import { SAMPLES } from '../data/samples';
import { generatePython } from '../engine/pythonGenerator';
import { TOKEN_STYLES, tokenizePythonLine } from '../engine/syntaxHighlight';
import type { Lang } from '../types/blocks';

interface SpecsViewProps {
  lang: Lang;
}

const FOLDER_TREE = `localblocks-studio/
├── index.html                  # Local entry shell
├── src/
│   ├── main.tsx                # Bundled @fontsource imports
│   ├── index.css               # Sunlit Print-Workshop tokens
│   ├── types/blocks.ts         # AST, slot, project & QA types
│   ├── data/
│   │   ├── categories.ts       # 10 semantic color definitions
│   │   ├── blockCatalog.ts     # All 53 block specifications
│   │   ├── samples.ts          # 60 pre-bundled AST projects
│   │   └── i18n.ts             # EN / FA bilingual dictionary
│   ├── engine/
│   │   ├── blockTree.ts        # Immutable tree & socket rules
│   │   ├── pythonGenerator.ts  # 4-space AST -> Python + lineMap
│   │   ├── pythonRunner.ts     # Offline Python subset VM
│   │   ├── syntaxHighlight.ts  # Espresso syntax tokenizer
│   │   ├── qaChecks.ts         # 12 deterministic self-checks
│   │   └── storage.ts          # localStorage persistence
│   └── components/             # Workspace, Palette, Canvas, Views`;

export function SpecsView({ lang }: SpecsViewProps) {
  const s = getStrings(lang);

  const exampleIds = ['hello-world', 'grade-classifier', 'fibonacci-seq'];
  const liveExamples = exampleIds
    .map((id) => SAMPLES.find((sp) => sp.id === id))
    .filter((sp): sp is NonNullable<typeof sp> => Boolean(sp))
    .map((sp) => ({ sample: sp, gen: generatePython(sp.blocks) }));

  return (
    <div className="h-full overflow-y-auto scroll-light paper-grid">
      <div className="max-w-[1024px] mx-auto px-4 md:px-6 py-8 space-y-8">
        <header className="space-y-2">
          <h1 className="font-display font-extrabold text-[30px] leading-tight text-[#1e1b18] text-balance">
            {s.specsTitle}
          </h1>
          <p className="text-[15px] text-[#574e45] max-w-2xl leading-relaxed">{s.specsLead}</p>
        </header>

        {/* 01. Architecture & Folder Layout */}
        <section className="press-card p-6 space-y-4">
          <h2 className="font-display font-bold text-[20px] text-[#1e1b18]">
            {lang === 'fa'
              ? '۰۱. معماری محلی بدون دانلود و ساختار پوشه‌ها'
              : '01. Local Zero-Download Architecture & Folder Layout'}
          </h2>
          <pre
            dir="ltr"
            className="dark-pane rounded-xl bg-[#1a1816] text-[#f8f1e5] border-2 border-[#1e1b18] p-4 font-mono-code text-[12px] leading-[1.6] overflow-x-auto scroll-dark"
          >
            {FOLDER_TREE}
          </pre>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              {
                titleEn: 'Loopback Portability',
                titleFa: 'حمل‌پذیری کامل آفلاین',
                bodyEn: 'All four font families (Bricolage Grotesque, Plus Jakarta Sans, Vazirmatn, JetBrains Mono) and the Python engine are bundled locally with zero CDN calls.',
                bodyFa: 'تمام چهار فونت و موتور اجرای پایتون به‌صورت محلی بسته‌بندی شده‌اند و هیچ درخواست اینترنتی ارسال نمی‌شود.',
              },
              {
                titleEn: 'Local Persistence',
                titleFa: 'ذخیره‌سازی محلی',
                bodyEn: 'Auto-saves project documents under localblocks_studio_project_v1 and UI language preferences under localblocks_studio_prefs_v1.',
                bodyFa: 'پروژه فعلی و زبان انتخاب‌شده به‌صورت خودکار در حافظه محلی مرورگر ذخیره می‌شوند.',
              },
              {
                titleEn: 'Bilingual BiDi Safety',
                titleFa: 'ایمنی دو‌جهته فارسی و انگلیسی',
                bodyEn: 'Switching between EN (LTR) and FA (RTL) flips interface chrome and headings while locking blocks, Python code, and console safely to dir="ltr".',
                bodyFa: 'با تغییر زبان، رابط کاربری راست‌به‌چپ می‌شود اما بلوک‌ها، کد پایتون و کنسول چپ‌به‌راست باقی می‌مانند.',
              },
            ].map((card) => (
              <div key={card.titleEn} className="press-card-sm p-4 bg-[#f4ede1] space-y-1.5">
                <h3 className="font-display font-bold text-[15px] text-[#1e1b18]">
                  {lang === 'fa' ? card.titleFa : card.titleEn}
                </h3>
                <p className="text-[12.5px] leading-relaxed text-[#574e45]">
                  {lang === 'fa' ? card.bodyFa : card.bodyEn}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 02. Block Merging, Snapping & Socket Rules */}
        <section className="press-card p-6 space-y-4">
          <h2 className="font-display font-bold text-[20px] text-[#1e1b18]">
            {lang === 'fa'
              ? '۰۲. قوانین ادغام، اتصال و خانه‌های بلوک‌ها'
              : '02. Block Merging, Snapping & Socket Rules'}
          </h2>
          <div className="overflow-x-auto rounded-xl border-2 border-[#1e1b18]">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead className="bg-[#ebe1d0] border-b-2 border-[#1e1b18]">
                <tr>
                  <th className="py-2.5 px-3 font-bold">{lang === 'fa' ? 'شکل' : 'Shape'}</th>
                  <th className="py-2.5 px-3 font-bold">{lang === 'fa' ? 'تعداد' : 'Count'}</th>
                  <th className="py-2.5 px-3 font-bold">{lang === 'fa' ? 'نشانه بصری' : 'Visual Cue'}</th>
                  <th className="py-2.5 px-3 font-bold">{lang === 'fa' ? 'مقصد مجاز' : 'Valid Targets'}</th>
                  <th className="py-2.5 px-3 font-bold">{lang === 'fa' ? 'رفتار رد' : 'Rejection Behavior'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e1b18]/20 bg-[#fffcf6]">
                <tr>
                  <td className="py-2.5 px-3 font-mono-code font-bold">statement</td>
                  <td className="py-2.5 px-3 tabular-nums">23</td>
                  <td className="py-2.5 px-3">Rounded card with top/bottom interlocking studs</td>
                  <td className="py-2.5 px-3">Root stack, container branches</td>
                  <td className="py-2.5 px-3 text-[#574e45]">Rejected from inline value/condition slots</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-mono-code font-bold">container</td>
                  <td className="py-2.5 px-3 tabular-nums">9</td>
                  <td className="py-2.5 px-3">C-wrapper with ribbed spine &amp; elif/else bars</td>
                  <td className="py-2.5 px-3">Root stack, branches, drop-to-wrap target</td>
                  <td className="py-2.5 px-3 text-[#574e45]">Blocks self-nesting &amp; inline slot drops</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-mono-code font-bold">reporter</td>
                  <td className="py-2.5 px-3 tabular-nums">16</td>
                  <td className="py-2.5 px-3">Smooth stadium capsule pill with type stamp</td>
                  <td className="py-2.5 px-3">Matching typed slot, any slot, variadic items</td>
                  <td className="py-2.5 px-3 text-[#574e45]">Typed boolean slots reject non-boolean literals</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-mono-code font-bold">boolean</td>
                  <td className="py-2.5 px-3 tabular-nums">5</td>
                  <td className="py-2.5 px-3">Sharp diamond-pointed hexagon</td>
                  <td className="py-2.5 px-3">Hex condition sockets &amp; any slots</td>
                  <td className="py-2.5 px-3 text-[#574e45]">Click palette auto-wraps in if() if no open slot</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 03. Live Code Examples + Complete 53-Block Catalog Table */}
        <section className="press-card p-6 space-y-5">
          <h2 className="font-display font-bold text-[20px] text-[#1e1b18]">
            {lang === 'fa'
              ? '۰۳. نمونه‌های تولید کد و فهرست کامل ۵۳ بلوک'
              : '03. Block Composition & Complete 53-Block Catalog'}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {liveExamples.map(({ sample, gen }) => (
              <div key={sample.id} className="space-y-1.5">
                <div className="text-[12.5px] font-bold text-[#1e1b18]">
                  {lang === 'fa' ? sample.titleFa : sample.titleEn}
                </div>
                <pre
                  dir="ltr"
                  className="dark-pane rounded-xl bg-[#1a1816] border-2 border-[#1e1b18] p-3 font-mono-code text-[11px] leading-[1.55] overflow-x-auto scroll-dark h-[165px]"
                >
                  {gen.lines.map((ln, idx) => (
                    <div key={idx}>
                      {tokenizePythonLine(ln).map((tok, ti) => (
                        <span key={ti} style={TOKEN_STYLES[tok.kind]}>
                          {tok.text}
                        </span>
                      ))}
                    </div>
                  ))}
                </pre>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto rounded-xl border-2 border-[#1e1b18] max-h-[420px] overflow-y-auto scroll-light">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead className="bg-[#ebe1d0] border-b-2 border-[#1e1b18] sticky top-0">
                <tr>
                  <th className="py-2 px-3 font-bold">{lang === 'fa' ? 'بلوک' : 'Block'}</th>
                  <th className="py-2 px-3 font-bold">{lang === 'fa' ? 'دسته' : 'Category'}</th>
                  <th className="py-2 px-3 font-bold">{lang === 'fa' ? 'شکل' : 'Shape'}</th>
                  <th className="py-2 px-3 font-bold">{lang === 'fa' ? 'کاربرد' : 'Purpose'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e1b18]/15 bg-[#fffcf6]">
                {BLOCK_CATALOG.map((blk) => {
                  const cat = CATEGORIES[blk.category];
                  return (
                    <tr key={blk.kind} className="hover:bg-[#f4ede1]/60">
                      <td className="py-2 px-3">
                        <div className="font-semibold text-[#1e1b18]">
                          {lang === 'fa' ? blk.titleFa : blk.titleEn}
                        </div>
                        <div className="font-mono-code text-[11px] text-[#574e45]">{blk.kind}</div>
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className="font-semibold"
                          style={{ color: cat.bg }}
                        >
                          {lang === 'fa' ? cat.labelFa : cat.labelEn}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono-code text-[11.5px]">{blk.shape}</td>
                      <td className="py-2 px-3 text-[#574e45]">
                        {lang === 'fa' ? blk.descFa : blk.descEn}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* 04. Code Generator & Execution Engine Design */}
        <section className="press-card p-6 space-y-3">
          <h2 className="font-display font-bold text-[20px] text-[#1e1b18]">
            {lang === 'fa'
              ? '۰۴. مولد کد و موتور اجرای محلی'
              : '04. Code Generator & Local Execution Engine Design'}
          </h2>
          <p className="text-[14px] leading-relaxed text-[#574e45]">
            {lang === 'fa'
              ? 'مولد کد درخت بلوک‌ها را به‌صورت قطعی به کد پایتون ۳ با تورفتگی ۴ فاصله‌ای تبدیل می‌کند و همزمان نقشه خطوط (lineMap) و هشدارهای پیش از اجرا را تولید می‌نماید. موتور اجرا یک مفسر کامل آفلاین (لکسر، پارسر بازگشتی و ارزیاب AST) با بودجه ایمنی ۲۵٬۰۰۰ گام برای مهار حلقه‌های بی‌نهایت و پشتیبانی از ورودی تعاملی input() است.'
              : 'The deterministic AST generator emits 4-space-indented Python 3 source alongside a bidirectional block-to-line map (lineMap) and static pre-run warnings (empty required conditions, break/continue outside loops, return outside functions). Execution runs inside a self-contained offline lexer → recursive-descent parser → async AST evaluator supporting int, float, str, bool, None, list, tuple, set, dict, functions/closures, f-strings, interactive input() bridging, and a 25,000-step LoopLimitError guard with immediate Stop/Abort support.'}
          </p>
        </section>
      </div>
    </div>
  );
}
