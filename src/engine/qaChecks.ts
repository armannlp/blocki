import {
  createBlock,
  isSlotCompatible,
  removeBlock,
  wrapBlockWithContainer,
} from './blockTree';
import { generatePython } from './pythonGenerator';
import { runPythonCode } from './pythonRunner';
import type { QaCheckResult } from '../types/blocks';

export async function runAllQaChecks(): Promise<QaCheckResult[]> {
  const results: QaCheckResult[] = [];

  // ── GROUP 1: Offline & Zero-Download (3 checks) ───────────────────────────
  // 1. Zero external DOM URLs
  let externalDomUrls = 0;
  if (typeof document !== 'undefined') {
    const els = document.querySelectorAll('link[href], script[src], img[src]');
    els.forEach((el) => {
      const url = el.getAttribute('href') || el.getAttribute('src') || '';
      if (/^https?:\/\//i.test(url)) {
        try {
          const parsed = new URL(url);
          if (parsed.origin !== window.location.origin) externalDomUrls += 1;
        } catch {
          externalDomUrls += 1;
        }
      }
    });
  }
  results.push({
    id: 'offline-dom-urls',
    group: 'offline',
    titleEn: 'Zero external DOM URLs',
    titleFa: 'عدم وجود آدرس خارجی در DOM',
    passed: externalDomUrls === 0,
    detailEn:
      externalDomUrls === 0
        ? 'All fonts, scripts, styles, and media resolve locally.'
        : `Found ${externalDomUrls} external DOM resource URL(s).`,
    detailFa:
      externalDomUrls === 0
        ? 'همه فونت‌ها، اسکریپت‌ها و استایل‌ها به‌صورت محلی بارگذاری می‌شوند.'
        : `${externalDomUrls} منبع خارجی در DOM پیدا شد.`,
  });

  // 2. Zero external network fetches
  let externalFetches = 0;
  if (typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function') {
    const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    for (const entry of entries) {
      if (/^https?:\/\//i.test(entry.name)) {
        try {
          const parsed = new URL(entry.name);
          if (typeof window !== 'undefined' && parsed.origin !== window.location.origin) {
            externalFetches += 1;
          }
        } catch {
          externalFetches += 1;
        }
      }
    }
  }
  results.push({
    id: 'offline-fetches',
    group: 'offline',
    titleEn: 'Zero external network fetches',
    titleFa: 'عدم وجود درخواست شبکه خارجی',
    passed: externalFetches === 0,
    detailEn:
      externalFetches === 0
        ? 'Performance resource log shows 0 third-party requests.'
        : `Detected ${externalFetches} external request(s).`,
    detailFa:
      externalFetches === 0
        ? 'هیچ درخواست شبکه خارجی ثبت نشده است.'
        : `${externalFetches} درخواست خارجی ثبت شد.`,
  });

  // 3. localStorage read/write check
  let storageOk = false;
  try {
    const testKey = '__localblocks_qa_probe__';
    window.localStorage.setItem(testKey, 'ok');
    storageOk = window.localStorage.getItem(testKey) === 'ok';
    window.localStorage.removeItem(testKey);
  } catch {
    storageOk = false;
  }
  results.push({
    id: 'offline-storage',
    group: 'offline',
    titleEn: 'localStorage read/write check',
    titleFa: 'بررسی خواندن و نوشتن localStorage',
    passed: storageOk,
    detailEn: storageOk
      ? 'Project JSON and language preferences persist locally.'
      : 'localStorage is unavailable or blocked.',
    detailFa: storageOk
      ? 'ذخیره‌سازی محلی پروژه و تنظیمات زبان فعال است.'
      : 'دسترسی به localStorage مسدود است.',
  });

  // ── GROUP 2: Block Merging & Nesting (5 checks) ───────────────────────────
  // 4. Typed socket rejection rules
  const stmtIntoAny = isSlotCompatible('any', 'statement');
  const numIntoBool = isSlotCompatible('boolean', 'reporter', 'number');
  const strIntoBool = isSlotCompatible('boolean', 'reporter', 'string');
  const boolIntoBool = isSlotCompatible('boolean', 'boolean', 'boolean');
  const anyVarIntoBool = isSlotCompatible('boolean', 'reporter', 'any');
  const socketOk =
    !stmtIntoAny.ok && !numIntoBool.ok && !strIntoBool.ok && boolIntoBool.ok && anyVarIntoBool.ok;
  results.push({
    id: 'blocks-socket-rules',
    group: 'blocks',
    titleEn: 'Typed socket rejection rules',
    titleFa: 'قوانین رد و پذیرش خانه‌های تایپ‌شده',
    passed: socketOk,
    detailEn: socketOk
      ? 'Rejects statements in slots and non-booleans in condition hexes; allows dynamic any.'
      : 'Socket compatibility check did not match expected rules.',
    detailFa: socketOk
      ? 'بلوک‌های دستوری و انواع ناسازگار به درستی رد و متغیرهای پویا پذیرفته شدند.'
      : 'قانون سازگاری خانه‌ها نادرست عمل کرد.',
  });

  // 5. Inline reporter snap
  const pBlock = createBlock('print_basic', {
    slots: { value: createBlock('expr_math', { fields: { op: '+' }, slots: { left: createBlock('expr_number', { fields: { value: '2' } }), right: createBlock('expr_number', { fields: { value: '5' } }) } }) },
  });
  const snapGen = generatePython([pBlock]);
  const snapOk = snapGen.code === 'print((2 + 5))';
  results.push({
    id: 'blocks-reporter-snap',
    group: 'blocks',
    titleEn: 'Inline reporter snap',
    titleFa: 'جای‌گذاری درخطی بلوک مقدار',
    passed: snapOk,
    detailEn: snapOk ? `Generated: ${snapGen.code}` : `Unexpected: ${snapGen.code}`,
    detailFa: snapOk ? `کد تولیدشده: ${snapGen.code}` : `خروجی غیرمنتظره: ${snapGen.code}`,
  });

  // 6. Wrap-in-container indentation
  const inner = createBlock('print_basic', {
    slots: { value: createBlock('expr_string', { fields: { value: 'hi' } }) },
  });
  const wrapper = createBlock('for_range_simple', {
    fields: { var: 'i' },
    slots: { stop: createBlock('expr_number', { fields: { value: '3' } }) },
  });
  const wrappedTree = wrapBlockWithContainer([inner], inner.id, wrapper);
  const wrapGen = generatePython(wrappedTree);
  const wrapOk = wrapGen.code === 'for i in range(3):\n    print("hi")';
  results.push({
    id: 'blocks-wrap-indent',
    group: 'blocks',
    titleEn: 'Wrap-in-container indentation',
    titleFa: 'تورفتگی هنگام دربرگرفتن بلوک',
    passed: wrapOk,
    detailEn: wrapOk ? '4-space indentation emitted cleanly inside wrapper.' : wrapGen.code,
    detailFa: wrapOk ? 'تورفتگی ۴ فاصله‌ای به درستی تولید شد.' : wrapGen.code,
  });

  // 7. Safe child detach emitting pass
  const detached = removeBlock(wrappedTree, inner.id).nodes;
  const detachGen = generatePython(detached);
  const detachOk = detachGen.code.includes('pass # add blocks inside');
  results.push({
    id: 'blocks-empty-pass',
    group: 'blocks',
    titleEn: 'Safe child detach emitting pass',
    titleFa: 'تولید pass هنگام خالی شدن بدنه',
    passed: detachOk,
    detailEn: detachOk ? 'Empty container body emits valid `pass # add blocks inside`.' : detachGen.code,
    detailFa: detachOk ? 'بدنه خالی حلقه دستور pass معتبر تولید کرد.' : detachGen.code,
  });

  // 8. Empty required slot warning
  const emptyIf = createBlock('if_only');
  const warnGen = generatePython([emptyIf]);
  const warnOk = warnGen.issues.length > 0 && warnGen.code.includes('TODO: missing condition');
  results.push({
    id: 'blocks-missing-warning',
    group: 'blocks',
    titleEn: 'Empty required slot warning',
    titleFa: 'هشدار خانه ضروری خالی',
    passed: warnOk,
    detailEn: warnOk ? `Reported ${warnGen.issues.length} warning and placeholder comment.` : 'Missing expected warning.',
    detailFa: warnOk ? `${warnGen.issues.length} هشدار و یادداشت جایگزین تولید شد.` : 'هشدار مورد انتظار یافت نشد.',
  });

  // ── GROUP 3: Variables, Prints & Loops (4 checks) ─────────────────────────
  // 9. int/float/str/bool/list/+=/len()/f-string
  const res9 = await runPythonCode(
    [
      'n = 10',
      'n += 5',
      'pi = 3.5',
      'label = "Ada"',
      'ok = True',
      'items = [1, 2, 3]',
      'print(f"{label}:{n}:{pi}:{ok}:{len(items)}")',
    ].join('\n')
  );
  const ok9 = res9.status === 'done' && res9.stdout.join('\n') === 'Ada:15:3.5:True:3';
  results.push({
    id: 'runtime-types',
    group: 'runtime',
    titleEn: 'Types, +=, len() & f-string',
    titleFa: 'انواع داده، +=، len و f-string',
    passed: ok9,
    detailEn: ok9 ? `Output: ${res9.stdout[0]}` : res9.errorMessage || res9.stdout.join(' | '),
    detailFa: ok9 ? `خروجی: ${res9.stdout[0]}` : res9.errorMessage || res9.stdout.join(' | '),
  });

  // 10. Multi-item print with sep='-'
  const res10 = await runPythonCode(`print("a", "b", "c", sep="-")`);
  const ok10 = res10.status === 'done' && res10.stdout[0] === 'a-b-c';
  results.push({
    id: 'runtime-print-sep',
    group: 'runtime',
    titleEn: "Multi-item print(..., sep='-')",
    titleFa: "چاپ چند مقداری با sep='-'",
    passed: ok10,
    detailEn: ok10 ? `Output: ${res10.stdout[0]}` : res10.errorMessage || res10.stdout.join(' | '),
    detailFa: ok10 ? `خروجی: ${res10.stdout[0]}` : res10.errorMessage || res10.stdout.join(' | '),
  });

  // 11. for k in range(0, 10, 3)
  const res11 = await runPythonCode(`out = []\nfor k in range(0, 10, 3):\n    out.append(k)\nprint(out)`);
  const ok11 = res11.status === 'done' && res11.stdout[0] === '[0, 3, 6, 9]';
  results.push({
    id: 'runtime-range-step',
    group: 'runtime',
    titleEn: 'for k in range(0, 10, 3)',
    titleFa: 'حلقه range(0, 10, 3)',
    passed: ok11,
    detailEn: ok11 ? `Output: ${res11.stdout[0]}` : res11.errorMessage || res11.stdout.join(' | '),
    detailFa: ok11 ? `خروجی: ${res11.stdout[0]}` : res11.errorMessage || res11.stdout.join(' | '),
  });

  // 12. Infinite while True stopped by step guard (LoopLimitError)
  const res12 = await runPythonCode(`while True:\n    x = 1`, { stepLimit: 25000 });
  const ok12 = res12.status === 'error' && (res12.errorMessage ?? '').includes('LoopLimitError');
  results.push({
    id: 'runtime-loop-guard',
    group: 'runtime',
    titleEn: 'Infinite loop stopped (LoopLimitError)',
    titleFa: 'مهار حلقه بی‌نهایت (LoopLimitError)',
    passed: ok12,
    detailEn: ok12 ? `Stopped cleanly after ${res12.steps.toLocaleString()} steps.` : `Status: ${res12.status}`,
    detailFa: ok12 ? `پس از ${res12.steps.toLocaleString()} گام به شکل ایمن متوقف شد.` : `وضعیت: ${res12.status}`,
  });

  return results;
}
