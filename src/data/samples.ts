import { createBlock } from '../engine/blockTree';
import type { BlockNode, SampleProject } from '../types/blocks';

// Compact deterministic builders so every sample is a real, runnable AST
const num = (v: number | string) => createBlock('expr_number', { fields: { value: String(v) } });
const str = (v: string) => createBlock('expr_string', { fields: { value: v } });
const v = (name: string) => createBlock('expr_var', { fields: { name } });
const none = () => createBlock('expr_none');
const boolLit = (val: boolean) => createBlock('bool_literal', { fields: { value: val ? 'True' : 'False' } });
const fstr = (template: string) => createBlock('expr_fstring', { fields: { template } });
const math = (op: string, left: BlockNode, right: BlockNode) =>
  createBlock('expr_math', { fields: { op }, slots: { left, right } });
const concat = (left: BlockNode, right: BlockNode) =>
  createBlock('expr_concat', { slots: { left, right } });
const cmp = (op: string, left: BlockNode, right: BlockNode) =>
  createBlock('bool_compare', { fields: { op }, slots: { left, right } });
const logic = (op: 'and' | 'or', left: BlockNode, right: BlockNode) =>
  createBlock('bool_logic', { fields: { op }, slots: { left, right } });
const notB = (value: BlockNode) => createBlock('bool_not', { slots: { value } });
const isB = (op: 'is' | 'is not', left: BlockNode, right: BlockNode) =>
  createBlock('bool_is', { fields: { op }, slots: { left, right } });
const builtin = (fn: string, arg: BlockNode) =>
  createBlock('expr_builtin', { fields: { fn }, slots: { arg } });
const listLit = (items: BlockNode[]) => createBlock('expr_list', { items });
const tupleLit = (items: BlockNode[]) => createBlock('expr_tuple', { items });
const setLit = (items: BlockNode[]) => createBlock('expr_set', { items });
const dictLit = (entries: [BlockNode, BlockNode][]) =>
  createBlock('expr_dict', { pairs: entries.map(([key, value]) => ({ key, value })) });
const listGet = (name: string, index: BlockNode) =>
  createBlock('expr_list_get', { fields: { name }, slots: { index } });
const dictGet = (name: string, key: BlockNode) =>
  createBlock('expr_dict_get', { fields: { name }, slots: { key } });
const dictMethod = (name: string, method: 'keys' | 'values' | 'items') =>
  createBlock('expr_dict_method', { fields: { name, method } });
const inputExpr = (prompt: string) => createBlock('expr_input', { fields: { prompt } });

// Statements
const setInt = (name: string, value: number) =>
  createBlock('var_set_int', { fields: { name, value: String(value) } });
const setFloat = (name: string, value: number | string) =>
  createBlock('var_set_float', { fields: { name, value: String(value) } });
const setStr = (name: string, value: string) =>
  createBlock('var_set_str', { fields: { name, value } });
const setBool = (name: string, value: boolean) =>
  createBlock('var_set_bool', { fields: { name, value: value ? 'True' : 'False' } });
const setList = (name: string, items: BlockNode[]) =>
  createBlock('var_set_list', { fields: { name }, items });
const setTuple = (name: string, items: BlockNode[]) =>
  createBlock('var_set_tuple', { fields: { name }, items });
const setSet = (name: string, items: BlockNode[]) =>
  createBlock('var_set_set', { fields: { name }, items });
const setDict = (name: string, entries: [BlockNode, BlockNode][]) =>
  createBlock('var_set_dict', { fields: { name }, pairs: entries.map(([key, value]) => ({ key, value })) });
const setExpr = (name: string, value: BlockNode) =>
  createBlock('var_set_expr', { fields: { name }, slots: { value } });
const change = (name: string, op: string, value: BlockNode) =>
  createBlock('var_change', { fields: { name, op }, slots: { value } });
const printV = (value: BlockNode) =>
  createBlock('print_basic', { slots: { value } });
const printM = (items: BlockNode[], sep = ' ', end = '\\n') =>
  createBlock('print_multi', { fields: { sep, end }, items });
const printF = (template: string) =>
  createBlock('print_fstring', { fields: { template } });
const printPair = (prefix: string, value: BlockNode, suffix = '') =>
  createBlock('print_pair_fstring', { fields: { prefix, suffix }, slots: { value } });
const askInput = (name: string, cast: 'str' | 'int' | 'float', prompt: string) =>
  createBlock('input_assign', { fields: { name, cast, prompt } });
const forN = (varName: string, stop: BlockNode, children: BlockNode[]) =>
  createBlock('for_range_simple', { fields: { var: varName }, slots: { stop }, children });
const forSS = (varName: string, start: BlockNode, stop: BlockNode, children: BlockNode[]) =>
  createBlock('for_range_start_stop', { fields: { var: varName }, slots: { start, stop }, children });
const forStep = (varName: string, start: BlockNode, stop: BlockNode, step: BlockNode, children: BlockNode[]) =>
  createBlock('for_range_step', { fields: { var: varName }, slots: { start, stop, step }, children });
const forEach = (varName: string, iterable: BlockNode, children: BlockNode[]) =>
  createBlock('for_each', { fields: { var: varName }, slots: { iterable }, children });
const whileL = (condition: BlockNode, children: BlockNode[]) =>
  createBlock('while_loop', { slots: { condition }, children });
const brk = () => createBlock('loop_break');
const cont = () => createBlock('loop_continue');
const ifOnly = (condition: BlockNode, children: BlockNode[]) =>
  createBlock('if_only', { slots: { condition }, children });
const ifElse = (condition: BlockNode, children: BlockNode[], elseChildren: BlockNode[]) =>
  createBlock('if_else', { slots: { condition }, children, elseChildren });
const ifElif = (
  condition: BlockNode,
  children: BlockNode[],
  elifCondition: BlockNode,
  elifChildren: BlockNode[],
  elseChildren: BlockNode[]
) =>
  createBlock('if_elif_else', {
    slots: { condition, elifCondition },
    children,
    elifChildren,
    elseChildren,
  });
const listAppend = (name: string, value: BlockNode) =>
  createBlock('list_append', { fields: { name }, slots: { value } });
const listSet = (name: string, index: BlockNode, value: BlockNode) =>
  createBlock('list_set_index', { fields: { name }, slots: { index, value } });
const setOp = (name: string, method: 'add' | 'discard' | 'remove', value: BlockNode) =>
  createBlock('set_op', { fields: { name, method }, slots: { value } });
const dictSet = (name: string, key: BlockNode, value: BlockNode) =>
  createBlock('dict_set_key', { fields: { name }, slots: { key, value } });
const defFn = (name: string, params: string, children: BlockNode[]) =>
  createBlock('func_def', { fields: { name, params }, children });
const ret = (value?: BlockNode) =>
  createBlock('func_return', { slots: value ? { value } : {} });
const note = (text: string) => createBlock('comment', { fields: { text } });

export const SAMPLES: SampleProject[] = [
  // ── FIRST STEP / STARTER (15) ───────────────────────────────────────────────
  {
    id: 'hello-world',
    tier: 'starter',
    categoryEn: 'Basics',
    categoryFa: 'مقدمات',
    titleEn: 'Hello, World!',
    titleFa: 'سلام، دنیا!',
    summaryEn: 'Greet the workshop with a variable and a formatted print.',
    summaryFa: 'خوش‌آمدگویی با یک متغیر متنی و چاپ قالب‌بندی‌شده.',
    conceptsEn: ['string', 'f-string'],
    conceptsFa: ['متن', 'f-string'],
    blocks: [
      note('First print workshop sketch'),
      setStr('name', 'Ada'),
      printF('Hello, {name}! Welcome to LocalBlocks.'),
    ],
  },
  {
    id: 'two-numbers-sum',
    tier: 'starter',
    categoryEn: 'Math',
    categoryFa: 'ریاضی',
    titleEn: 'Sum Two Numbers',
    titleFa: 'جمع دو عدد',
    summaryEn: 'Store two integers and print their sum.',
    summaryFa: 'ذخیره دو عدد صحیح و چاپ حاصل جمع آن‌ها.',
    conceptsEn: ['int', 'arithmetic'],
    conceptsFa: ['عدد صحیح', 'ریاضی'],
    blocks: [
      setInt('a', 14),
      setInt('b', 28),
      setExpr('total', math('+', v('a'), v('b'))),
      printPair('Total = ', v('total')),
    ],
  },
  {
    id: 'favorite-color',
    tier: 'starter',
    categoryEn: 'Basics',
    categoryFa: 'مقدمات',
    titleEn: 'Favorite Color Banner',
    titleFa: 'بنر رنگ مورد علاقه',
    summaryEn: 'Join strings with + to build a simple banner.',
    summaryFa: 'اتصال دو رشته متنی با عملگر +.',
    conceptsEn: ['string', 'concat'],
    conceptsFa: ['متن', 'اتصال رشته'],
    blocks: [
      setStr('color', 'Emerald'),
      printV(concat(str('Favorite ink: '), v('color'))),
    ],
  },
  {
    id: 'price-decimal',
    tier: 'starter',
    categoryEn: 'Variables',
    categoryFa: 'متغیرها',
    titleEn: 'Notebook Price',
    titleFa: 'قیمت دفترچه',
    summaryEn: 'Multiply a decimal float price by quantity.',
    summaryFa: 'ضرب قیمت اعشاری در تعداد.',
    conceptsEn: ['float', 'multiply'],
    conceptsFa: ['اعشاری', 'ضرب'],
    blocks: [
      setFloat('price', 4.5),
      setInt('qty', 3),
      setExpr('bill', math('*', v('price'), v('qty'))),
      printF('Total bill: ${bill}'),
    ],
  },
  {
    id: 'boolean-lamp',
    tier: 'starter',
    categoryEn: 'Logic',
    categoryFa: 'منطق',
    titleEn: 'Desk Lamp Switch',
    titleFa: 'کلید چراغ مطالعه',
    summaryEn: 'Check a boolean flag with an if/else branch.',
    summaryFa: 'بررسی یک متغیر بولی با شرط if/else.',
    conceptsEn: ['bool', 'if/else'],
    conceptsFa: ['بولی', 'if/else'],
    blocks: [
      setBool('lamp_on', true),
      ifElse(v('lamp_on'), [printV(str('Lamp is glowing.'))], [printV(str('Room is dark.'))]),
    ],
  },
  {
    id: 'count-to-five',
    tier: 'starter',
    categoryEn: 'Loops',
    categoryFa: 'حلقه‌ها',
    titleEn: 'Count 0 to 4',
    titleFa: 'شمارش از ۰ تا ۴',
    summaryEn: 'Use a simple repeat loop to count numbers.',
    summaryFa: 'استفاده از حلقه تکرار ساده برای شمارش.',
    conceptsEn: ['for', 'range'],
    conceptsFa: ['for', 'range'],
    blocks: [
      forN('i', num(5), [printPair('Step: ', v('i'))]),
    ],
  },
  {
    id: 'sep-dash',
    tier: 'starter',
    categoryEn: 'Output',
    categoryFa: 'چاپ',
    titleEn: 'Custom Print Separator',
    titleFa: 'جداکننده سفارشی چاپ',
    summaryEn: 'Print multiple items separated by hyphens.',
    summaryFa: 'چاپ چند مقدار با جداکننده خط تیره.',
    conceptsEn: ['print', 'sep'],
    conceptsFa: ['print', 'sep'],
    blocks: [
      printM([str('2027'), str('01'), str('01')], '-', '\\n'),
    ],
  },
  {
    id: 'inline-print',
    tier: 'starter',
    categoryEn: 'Output',
    categoryFa: 'چاپ',
    titleEn: 'Print on Same Line',
    titleFa: 'چاپ در یک خط',
    summaryEn: 'Print values side-by-side using end=" ".',
    summaryFa: 'چاپ مقادیر کنار هم با تنظیم end.',
    conceptsEn: ['print', 'end'],
    conceptsFa: ['print', 'end'],
    blocks: [
      forN('n', num(5), [printM([v('n')], ' ', ' ')]),
      printV(str('Done!')),
    ],
  },
  {
    id: 'score-boost',
    tier: 'starter',
    categoryEn: 'Variables',
    categoryFa: 'متغیرها',
    titleEn: 'Score Power-Up',
    titleFa: 'افزایش امتیاز',
    summaryEn: 'Update a score variable with += and -=.',
    summaryFa: 'به‌روزرسانی متغیر با عملگرهای ترکیبی.',
    conceptsEn: ['compound', '+='],
    conceptsFa: ['ترکیبی', '+='],
    blocks: [
      setInt('score', 10),
      change('score', '+=', num(15)),
      change('score', '-=', num(3)),
      printPair('Score: ', v('score')),
    ],
  },
  {
    id: 'empty-none-check',
    tier: 'starter',
    categoryEn: 'Logic',
    categoryFa: 'منطق',
    titleEn: 'Checking for None',
    titleFa: 'بررسی مقدار خالی None',
    summaryEn: 'Use `is None` to inspect an unset variable.',
    summaryFa: 'استفاده از is None برای بررسی مقدار خالی.',
    conceptsEn: ['None', 'is'],
    conceptsFa: ['None', 'is'],
    blocks: [
      setExpr('winner', none()),
      ifOnly(isB('is', v('winner'), none()), [printV(str('No winner yet.'))]),
    ],
  },
  {
    id: 'first-list',
    tier: 'starter',
    categoryEn: 'Lists',
    categoryFa: 'لیست‌ها',
    titleEn: 'My First List',
    titleFa: 'اولین لیست من',
    summaryEn: 'Create a list and print its length and first item.',
    summaryFa: 'ساخت یک لیست و چاپ طول و عضو اول آن.',
    conceptsEn: ['list', 'len'],
    conceptsFa: ['لیست', 'len'],
    blocks: [
      setList('fruits', [str('fig'), str('date'), str('pear')]),
      printPair('First: ', listGet('fruits', num(0))),
      printPair('Count: ', builtin('len', v('fruits'))),
    ],
  },
  {
    id: 'tuple-coords',
    tier: 'starter',
    categoryEn: 'Tuples',
    categoryFa: 'تاپل‌ها',
    titleEn: 'Map Coordinates',
    titleFa: 'مختصات نقشه',
    summaryEn: 'Store an immutable (x, y) tuple point.',
    summaryFa: 'ذخیره یک نقطه ثابت به‌صورت تاپل.',
    conceptsEn: ['tuple', 'immutable'],
    conceptsFa: ['تاپل', 'ثابت'],
    blocks: [
      setTuple('origin', [num(35), num(51)]),
      printPair('Point: ', v('origin')),
    ],
  },
  {
    id: 'type-inspector',
    tier: 'starter',
    categoryEn: 'Built-ins',
    categoryFa: 'توابع درونی',
    titleEn: 'Inspect Data Types',
    titleFa: 'بررسی نوع داده‌ها',
    summaryEn: 'Use type() on an integer, float, and string.',
    summaryFa: 'استفاده از type() برای مشاهده نوع مقادیر.',
    conceptsEn: ['type', 'built-in'],
    conceptsFa: ['type', 'تابع درونی'],
    blocks: [
      printV(builtin('type', num(42))),
      printV(builtin('type', num(3.14))),
      printV(builtin('type', str('ink'))),
    ],
  },
  {
    id: 'greet-user-input',
    tier: 'starter',
    categoryEn: 'Input',
    categoryFa: 'ورودی',
    titleEn: 'Interactive Greeting',
    titleFa: 'خوش‌آمدگویی تعاملی',
    summaryEn: 'Ask the user for their name using input().',
    summaryFa: 'دریافت نام کاربر با دستور input().',
    conceptsEn: ['input', 'f-string'],
    conceptsFa: ['input', 'f-string'],
    blocks: [
      askInput('user_name', 'str', 'Your name: '),
      printF('Nice to meet you, {user_name}!'),
    ],
  },
  {
    id: 'comment-blueprint',
    tier: 'starter',
    categoryEn: 'Notes',
    categoryFa: 'یادداشت',
    titleEn: 'Documented Sketch',
    titleFa: 'طرح مستندسازی‌شده',
    summaryEn: 'Pair clear # comments with basic arithmetic.',
    summaryFa: 'استفاده از یادداشت‌های توضیحی در کنار محاسبات.',
    conceptsEn: ['comment', 'math'],
    conceptsFa: ['یادداشت', 'ریاضی'],
    blocks: [
      note('Rectangle area calculator'),
      setInt('width', 8),
      setInt('height', 5),
      setExpr('area', math('*', v('width'), v('height'))),
      printF('Area = {area} sq units'),
    ],
  },

  // ── WARM-UP (17) ────────────────────────────────────────────────────────────
  {
    id: 'countdown-while',
    tier: 'warmup',
    categoryEn: 'Loops',
    categoryFa: 'حلقه‌ها',
    titleEn: 'Rocket Countdown',
    titleFa: 'شمارش معکوس موشک',
    summaryEn: 'Count down from 5 to 1 with a while loop.',
    summaryFa: 'شمارش معکوس از ۵ تا ۱ با حلقه while.',
    conceptsEn: ['while', '-='],
    conceptsFa: ['while', '-='],
    blocks: [
      setInt('n', 5),
      whileL(cmp('>', v('n'), num(0)), [
        printV(v('n')),
        change('n', '-=', num(1)),
      ]),
      printV(str('Liftoff!')),
    ],
  },
  {
    id: 'even-or-odd',
    tier: 'warmup',
    categoryEn: 'Logic',
    categoryFa: 'منطق',
    titleEn: 'Even or Odd Check',
    titleFa: 'تشخیص زوج یا فرد',
    summaryEn: 'Use modulo (%) inside if/else to classify a number.',
    summaryFa: 'استفاده از باقیمانده (%) برای تشخیص زوج یا فرد.',
    conceptsEn: ['modulo', 'if/else'],
    conceptsFa: ['باقیمانده', 'if/else'],
    blocks: [
      setInt('number', 17),
      ifElse(
        cmp('==', math('%', v('number'), num(2)), num(0)),
        [printF('{number} is even')],
        [printF('{number} is odd')]
      ),
    ],
  },
  {
    id: 'step-by-three',
    tier: 'warmup',
    categoryEn: 'Loops',
    categoryFa: 'حلقه‌ها',
    titleEn: 'Skip Count by 3',
    titleFa: 'شمارش ۳ تا ۳ تا',
    summaryEn: 'Use range(0, 15, 3) to jump in steps of three.',
    summaryFa: 'استفاده از range با گام ۳.',
    conceptsEn: ['range', 'step'],
    conceptsFa: ['range', 'گام'],
    blocks: [
      forStep('k', num(0), num(15), num(3), [printV(v('k'))]),
    ],
  },
  {
    id: 'grade-classifier',
    tier: 'warmup',
    categoryEn: 'Logic',
    categoryFa: 'منطق',
    titleEn: 'Exam Grade Band',
    titleFa: 'طبقه‌بندی نمره آزمون',
    summaryEn: 'Chain if, elif, and else to assign a letter grade.',
    summaryFa: 'استفاده از if / elif / else برای تعیین رتبه.',
    conceptsEn: ['elif', 'compare'],
    conceptsFa: ['elif', 'مقایسه'],
    blocks: [
      setInt('score', 82),
      ifElif(
        cmp('>=', v('score'), num(90)),
        [printV(str('Grade: A'))],
        cmp('>=', v('score'), num(75)),
        [printV(str('Grade: B'))],
        [printV(str('Grade: C'))]
      ),
    ],
  },
  {
    id: 'list-append-demo',
    tier: 'warmup',
    categoryEn: 'Lists',
    categoryFa: 'لیست‌ها',
    titleEn: 'Growing Shopping List',
    titleFa: 'لیست خرید رو به رشد',
    summaryEn: 'Append items dynamically and update by index.',
    summaryFa: 'افزودن عضو جدید و تغییر مقدار با اندیس.',
    conceptsEn: ['append', 'index'],
    conceptsFa: ['append', 'اندیس'],
    blocks: [
      setList('bag', [str('tea'), str('bread')]),
      listAppend('bag', str('honey')),
      listSet('bag', num(0), str('green tea')),
      printV(v('bag')),
    ],
  },
  {
    id: 'sum-list-loop',
    tier: 'warmup',
    categoryEn: 'Lists',
    categoryFa: 'لیست‌ها',
    titleEn: 'Sum a List with Loop',
    titleFa: 'جمع اعضای لیست با حلقه',
    summaryEn: 'Iterate over prices and accumulate a total.',
    summaryFa: 'پیمایش لیست قیمت‌ها و محاسبه مجموع.',
    conceptsEn: ['for each', 'accumulator'],
    conceptsFa: ['for each', 'انباشتگر'],
    blocks: [
      setList('prices', [num(4), num(8), num(15), num(16)]),
      setInt('total', 0),
      forEach('p', v('prices'), [change('total', '+=', v('p'))]),
      printPair('Sum = ', v('total')),
    ],
  },
  {
    id: 'unique-tags-set',
    tier: 'warmup',
    categoryEn: 'Sets',
    categoryFa: 'مجموعه‌ها',
    titleEn: 'Unique Workshop Tags',
    titleFa: 'برچسب‌های یکتا با مجموعه',
    summaryEn: 'Add and discard elements inside a Python set.',
    summaryFa: 'افزودن و حذف عضو در یک set پایتون.',
    conceptsEn: ['set', 'add/discard'],
    conceptsFa: ['set', 'add/discard'],
    blocks: [
      setSet('tags', [str('ink'), str('paper'), str('ink')]),
      setOp('tags', 'add', str('brass')),
      setOp('tags', 'discard', str('paper')),
      printPair('Count: ', builtin('len', v('tags'))),
    ],
  },
  {
    id: 'dict-profile',
    tier: 'warmup',
    categoryEn: 'Dictionaries',
    categoryFa: 'دیکشنری‌ها',
    titleEn: 'Maker Profile Card',
    titleFa: 'کارت پروفایل سازنده',
    summaryEn: 'Create a dict, add a key, and read a value back.',
    summaryFa: 'ساخت دیکشنری، ثبت کلید جدید و خواندن مقدار.',
    conceptsEn: ['dict', 'lookup'],
    conceptsFa: ['dict', 'جست‌وجو'],
    blocks: [
      setDict('maker', [
        [str('name'), str('Nima')],
        [str('craft'), str('print')],
      ]),
      dictSet('maker', str('city'), str('Yazd')),
      printPair('City: ', dictGet('maker', str('city'))),
      printV(dictMethod('maker', 'keys')),
    ],
  },
  {
    id: 'temp-converter',
    tier: 'warmup',
    categoryEn: 'Math',
    categoryFa: 'ریاضی',
    titleEn: 'Celsius to Fahrenheit',
    titleFa: 'تبدیل سلسیوس به فارنهایت',
    summaryEn: 'Convert 25°C using F = C * 9 / 5 + 32.',
    summaryFa: 'تبدیل دمای ۲۵ درجه با فرمول استاندارد.',
    conceptsEn: ['float', 'formula'],
    conceptsFa: ['اعشاری', 'فرمول'],
    blocks: [
      setFloat('c', 25.0),
      setExpr('f', math('+', math('/', math('*', v('c'), num(9)), num(5)), num(32))),
      printF('{c} C = {f} F'),
    ],
  },
  {
    id: 'multiplication-row',
    tier: 'warmup',
    categoryEn: 'Loops',
    categoryFa: 'حلقه‌ها',
    titleEn: 'Times Table for 7',
    titleFa: 'جدول ضرب عدد ۷',
    summaryEn: 'Print 7 × 1 through 7 × 5 using range(1, 6).',
    summaryFa: 'چاپ جدول ضرب ۷ از ۱ تا ۵.',
    conceptsEn: ['for range', 'multiply'],
    conceptsFa: ['for range', 'ضرب'],
    blocks: [
      setInt('base', 7),
      forSS('i', num(1), num(6), [
        setExpr('prod', math('*', v('base'), v('i'))),
        printF('{base} x {i} = {prod}'),
      ]),
    ],
  },
  {
    id: 'min-max-summary',
    tier: 'warmup',
    categoryEn: 'Built-ins',
    categoryFa: 'توابع درونی',
    titleEn: 'Min, Max & Sum',
    titleFa: 'کمینه، بیشینه و مجموع',
    summaryEn: 'Summarize a list of test scores in 3 built-in calls.',
    summaryFa: 'خلاصه‌سازی یک لیست نمرات با توابع آماده.',
    conceptsEn: ['min', 'max', 'sum'],
    conceptsFa: ['min', 'max', 'sum'],
    blocks: [
      setList('scores', [num(78), num(95), num(64), num(88)]),
      printPair('Min: ', builtin('min', v('scores'))),
      printPair('Max: ', builtin('max', v('scores'))),
      printPair('Sum: ', builtin('sum', v('scores'))),
    ],
  },
  {
    id: 'break-at-four',
    tier: 'warmup',
    categoryEn: 'Loops',
    categoryFa: 'حلقه‌ها',
    titleEn: 'Stop Early with Break',
    titleFa: 'توقف زودهنگام با break',
    summaryEn: 'Exit a loop immediately once a target is reached.',
    summaryFa: 'خروج فوری از حلقه هنگام رسیدن به عدد هدف.',
    conceptsEn: ['break', 'if'],
    conceptsFa: ['break', 'if'],
    blocks: [
      forN('i', num(10), [
        ifOnly(cmp('==', v('i'), num(4)), [brk()]),
        printV(v('i')),
      ]),
      printV(str('Stopped at 4')),
    ],
  },
  {
    id: 'skip-odds-continue',
    tier: 'warmup',
    categoryEn: 'Loops',
    categoryFa: 'حلقه‌ها',
    titleEn: 'Skip Odd Numbers',
    titleFa: 'رد کردن اعداد فرد',
    summaryEn: 'Use continue to print only even values in range.',
    summaryFa: 'استفاده از continue برای چاپ فقط اعداد زوج.',
    conceptsEn: ['continue', 'modulo'],
    conceptsFa: ['continue', 'باقیمانده'],
    blocks: [
      forN('i', num(8), [
        ifOnly(cmp('!=', math('%', v('i'), num(2)), num(0)), [cont()]),
        printV(v('i')),
      ]),
    ],
  },
  {
    id: 'logic-and-gate',
    tier: 'warmup',
    categoryEn: 'Logic',
    categoryFa: 'منطق',
    titleEn: 'Ticket Gate Rules',
    titleFa: 'قانون ورود با بلیت',
    summaryEn: 'Require both a ticket and age >= 12 using `and`.',
    summaryFa: 'ترکیب دو شرط همزمان با عملگر منطقی and.',
    conceptsEn: ['and', 'boolean'],
    conceptsFa: ['and', 'منطقی'],
    blocks: [
      setBool('has_ticket', true),
      setInt('age', 15),
      ifElse(
        logic('and', v('has_ticket'), cmp('>=', v('age'), num(12))),
        [printV(str('Entry allowed'))],
        [printV(str('Entry denied'))]
      ),
    ],
  },
  {
    id: 'not-empty-check',
    tier: 'warmup',
    categoryEn: 'Logic',
    categoryFa: 'منطق',
    titleEn: 'Boolean Not Toggle',
    titleFa: 'معکوس‌سازی شرط با not',
    summaryEn: 'Use `not` to flip a flag into its opposite.',
    summaryFa: 'استفاده از not برای برعکس کردن وضعیت.',
    conceptsEn: ['not', 'bool'],
    conceptsFa: ['not', 'بولی'],
    blocks: [
      setBool('offline', true),
      ifOnly(notB(boolLit(false)), [printV(str('Running safely offline!'))]),
      printPair('Offline flag: ', v('offline')),
    ],
  },
  {
    id: 'power-and-floor',
    tier: 'warmup',
    categoryEn: 'Math',
    categoryFa: 'ریاضی',
    titleEn: 'Powers & Floor Division',
    titleFa: 'توان و تقسیم صحیح',
    summaryEn: 'Compare **, //, and % on integers.',
    summaryFa: 'مقایسه توان، تقسیم صحیح و باقیمانده.',
    conceptsEn: ['**', '//', '%'],
    conceptsFa: ['**', '//', '%'],
    blocks: [
      printPair('2 ** 5 = ', math('**', num(2), num(5))),
      printPair('17 // 3 = ', math('//', num(17), num(3))),
      printPair('17 % 3 = ', math('%', num(17), num(3))),
    ],
  },
  {
    id: 'square-function',
    tier: 'warmup',
    categoryEn: 'Functions',
    categoryFa: 'توابع',
    titleEn: 'First Helper Function',
    titleFa: 'اولین تابع کمکی',
    summaryEn: 'Define square(n) and print the returned value.',
    summaryFa: 'تعریف تابع مربع عدد و چاپ خروجی آن.',
    conceptsEn: ['def', 'return'],
    conceptsFa: ['def', 'return'],
    blocks: [
      defFn('square', 'n', [ret(math('*', v('n'), v('n')))]),
      setInt('x', 9),
      printF('9 squared is {square(x)}'),
    ],
  },

  // ── STRETCH (18) ────────────────────────────────────────────────────────────
  {
    id: 'input-calculator',
    tier: 'stretch',
    categoryEn: 'Input',
    categoryFa: 'ورودی',
    titleEn: 'Interactive Adder',
    titleFa: 'جمع‌کننده تعاملی',
    summaryEn: 'Read two integers from the user and sum them.',
    summaryFa: 'دریافت دو عدد از کاربر و چاپ جمع آن‌ها.',
    conceptsEn: ['input', 'int'],
    conceptsFa: ['input', 'int'],
    blocks: [
      askInput('first', 'int', 'First number: '),
      askInput('second', 'int', 'Second number: '),
      setExpr('total', math('+', v('first'), v('second'))),
      printF('{first} + {second} = {total}'),
    ],
  },
  {
    id: 'factorial-loop',
    tier: 'stretch',
    categoryEn: 'Math',
    categoryFa: 'ریاضی',
    titleEn: 'Factorial of 6',
    titleFa: 'فاکتوریل عدد ۶',
    summaryEn: 'Compute 6! = 720 with an accumulator loop.',
    summaryFa: 'محاسبه فاکتوریل ۶ با حلقه و ضرب تجمعی.',
    conceptsEn: ['for', '*='],
    conceptsFa: ['for', '*='],
    blocks: [
      setInt('n', 6),
      setInt('fact', 1),
      forSS('i', num(1), math('+', v('n'), num(1)), [change('fact', '*=', v('i'))]),
      printF('{n}! = {fact}'),
    ],
  },
  {
    id: 'reverse-countdown-step',
    tier: 'stretch',
    categoryEn: 'Loops',
    categoryFa: 'حلقه‌ها',
    titleEn: 'Negative Step Range',
    titleFa: 'حلقه معکوس با گام منفی',
    summaryEn: 'Count backward from 10 to 2 by twos.',
    summaryFa: 'شمارش معکوس از ۱۰ تا ۲ دو تا دو تا.',
    conceptsEn: ['range', 'negative step'],
    conceptsFa: ['range', 'گام منفی'],
    blocks: [
      forStep('n', num(10), num(0), num(-2), [printPair('n = ', v('n'))]),
    ],
  },
  {
    id: 'filter-passing',
    tier: 'stretch',
    categoryEn: 'Lists',
    categoryFa: 'لیست‌ها',
    titleEn: 'Filter Passing Scores',
    titleFa: 'جدا کردن نمرات قبولی',
    summaryEn: 'Build a second list keeping only scores >= 70.',
    summaryFa: 'ساخت لیست جدید فقط با نمرات ۷۰ و بالاتر.',
    conceptsEn: ['list', 'filter'],
    conceptsFa: ['لیست', 'فیلتر'],
    blocks: [
      setList('raw', [num(55), num(72), num(89), num(61), num(94)]),
      setList('passed', []),
      forEach('s', v('raw'), [
        ifOnly(cmp('>=', v('s'), num(70)), [listAppend('passed', v('s'))]),
      ]),
      printPair('Passed: ', v('passed')),
    ],
  },
  {
    id: 'find-maximum',
    tier: 'stretch',
    categoryEn: 'Lists',
    categoryFa: 'لیست‌ها',
    titleEn: 'Manual Max Finder',
    titleFa: 'پیدا کردن بیشینه بدون max()',
    summaryEn: 'Track the largest number across a loop.',
    summaryFa: 'یافتن بزرگ‌ترین مقدار با پیمایش دستی.',
    conceptsEn: ['algorithm', 'loop'],
    conceptsFa: ['الگوریتم', 'حلقه'],
    blocks: [
      setList('nums', [num(12), num(47), num(9), num(83), num(31)]),
      setExpr('best', listGet('nums', num(0))),
      forEach('n', v('nums'), [
        ifOnly(cmp('>', v('n'), v('best')), [setExpr('best', v('n'))]),
      ]),
      printPair('Largest = ', v('best')),
    ],
  },
  {
    id: 'vowel-counter',
    tier: 'stretch',
    categoryEn: 'Strings',
    categoryFa: 'متن',
    titleEn: 'Count Vowels in Word',
    titleFa: 'شمارش حروف صدادار',
    summaryEn: 'Iterate over characters and check membership with `in`.',
    summaryFa: 'پیمایش حروف کلمه و بررسی عضویت با in.',
    conceptsEn: ['string', 'in'],
    conceptsFa: ['متن', 'in'],
    blocks: [
      setStr('word', 'workshop'),
      setStr('vowels', 'aeiou'),
      setInt('count', 0),
      forEach('ch', v('word'), [
        ifOnly(cmp('in', v('ch'), v('vowels')), [change('count', '+=', num(1))]),
      ]),
      printF('Vowels in "{word}": {count}'),
    ],
  },
  {
    id: 'fizzbuzz-mini',
    tier: 'stretch',
    categoryEn: 'Logic',
    categoryFa: 'منطق',
    titleEn: 'Mini FizzBuzz (1–15)',
    titleFa: 'فیزباز کوتاه (۱ تا ۱۵)',
    summaryEn: 'Classic divisibility test with chained conditions.',
    summaryFa: 'مسئله کلاسیک بخش‌پذیری با شرط‌های زنجیره‌ای.',
    conceptsEn: ['elif', 'modulo'],
    conceptsFa: ['elif', 'باقیمانده'],
    blocks: [
      forSS('n', num(1), num(16), [
        ifElif(
          cmp('==', math('%', v('n'), num(15)), num(0)),
          [printV(str('FizzBuzz'))],
          cmp('==', math('%', v('n'), num(3)), num(0)),
          [printV(str('Fizz'))],
          [
            ifElse(
              cmp('==', math('%', v('n'), num(5)), num(0)),
              [printV(str('Buzz'))],
              [printV(v('n'))]
            ),
          ]
        ),
      ]),
    ],
  },
  {
    id: 'dict-inventory-total',
    tier: 'stretch',
    categoryEn: 'Dictionaries',
    categoryFa: 'دیکشنری‌ها',
    titleEn: 'Inventory Value Sum',
    titleFa: 'مجموع موجودی انبار',
    summaryEn: 'Sum dictionary .values() using built-in sum().',
    summaryFa: 'جمع زدن مقادیر دیکشنری با تابع sum().',
    conceptsEn: ['dict', 'values'],
    conceptsFa: ['dict', 'values'],
    blocks: [
      setDict('stock', [
        [str('notebooks'), num(12)],
        [str('pens'), num(25)],
        [str('rulers'), num(8)],
      ]),
      setExpr('total', builtin('sum', dictMethod('stock', 'values'))),
      printPair('Total items: ', v('total')),
    ],
  },
  {
    id: 'set-dedupe-list',
    tier: 'stretch',
    categoryEn: 'Sets',
    categoryFa: 'مجموعه‌ها',
    titleEn: 'Remove Duplicates with Set',
    titleFa: 'حذف تکراری‌ها با مجموعه',
    summaryEn: 'Convert a list with duplicates into a unique set.',
    summaryFa: 'تبدیل لیست دارای تکرار به مجموعه یکتا.',
    conceptsEn: ['set()', 'list'],
    conceptsFa: ['set()', 'لیست'],
    blocks: [
      setList('raw', [str('a'), str('b'), str('a'), str('c'), str('b')]),
      setExpr('unique', builtin('set', v('raw'))),
      printPair('Unique count: ', builtin('len', v('unique'))),
    ],
  },
  {
    id: 'average-calculator',
    tier: 'stretch',
    categoryEn: 'Math',
    categoryFa: 'ریاضی',
    titleEn: 'Rounded Average',
    titleFa: 'میانگین گرد‌شده',
    summaryEn: 'Divide sum by len and format with round().',
    summaryFa: 'محاسبه میانگین و گرد کردن نتیجه.',
    conceptsEn: ['sum', 'len', 'round'],
    conceptsFa: ['sum', 'len', 'round'],
    blocks: [
      setList('vals', [num(14), num(19), num(22), num(17)]),
      setExpr('avg', math('/', builtin('sum', v('vals')), builtin('len', v('vals')))),
      printPair('Average: ', builtin('round', v('avg'))),
    ],
  },
  {
    id: 'dict-loop-keys',
    tier: 'stretch',
    categoryEn: 'Dictionaries',
    categoryFa: 'دیکشنری‌ها',
    titleEn: 'Print Menu Prices',
    titleFa: 'چاپ منوی قیمت‌ها',
    summaryEn: 'Walk every key in a dict and print key: price.',
    summaryFa: 'پیمایش کلیدهای دیکشنری و چاپ قیمت هر مورد.',
    conceptsEn: ['dict', 'for each'],
    conceptsFa: ['dict', 'for each'],
    blocks: [
      setDict('menu', [
        [str('espresso'), num(3)],
        [str('tea'), num(2)],
        [str('cake'), num(5)],
      ]),
      forEach('item', dictMethod('menu', 'keys'), [
        setExpr('price', dictGet('menu', v('item'))),
        printF('{item}: ${price}'),
      ]),
    ],
  },
  {
    id: 'nested-grid-coords',
    tier: 'stretch',
    categoryEn: 'Loops',
    categoryFa: 'حلقه‌ها',
    titleEn: '3×3 Coordinate Grid',
    titleFa: 'شبکه مختصات ۳×۳',
    summaryEn: 'Nest two for-loops to print grid coordinates.',
    summaryFa: 'دو حلقه تودرتو برای چاپ مختصات شبکه.',
    conceptsEn: ['nested loops', 'tuple'],
    conceptsFa: ['حلقه تودرتو', 'تاپل'],
    blocks: [
      forN('r', num(3), [
        forN('c', num(3), [
          printV(tupleLit([v('r'), v('c')])),
        ]),
      ]),
    ],
  },
  {
    id: 'absolute-diff',
    tier: 'stretch',
    categoryEn: 'Built-ins',
    categoryFa: 'توابع درونی',
    titleEn: 'Distance Between Points',
    titleFa: 'فاصله بین دو عدد',
    summaryEn: 'Compute positive distance using abs().',
    summaryFa: 'محاسبه فاصله مثبت با تابع abs().',
    conceptsEn: ['abs', 'subtract'],
    conceptsFa: ['abs', 'تفریق'],
    blocks: [
      setInt('p1', 12),
      setInt('p2', 31),
      setExpr('dist', builtin('abs', math('-', v('p1'), v('p2')))),
      printF('Distance = {dist}'),
    ],
  },
  {
    id: 'triangle-stars',
    tier: 'stretch',
    categoryEn: 'Loops',
    categoryFa: 'حلقه‌ها',
    titleEn: 'Star Staircase',
    titleFa: 'پلکان ستاره‌ای',
    summaryEn: 'Grow a text string on each loop turn.',
    summaryFa: 'رشد یک رشته ستاره‌ای در هر دور حلقه.',
    conceptsEn: ['while', 'concat'],
    conceptsFa: ['while', 'اتصال رشته'],
    blocks: [
      setStr('row', ''),
      setInt('i', 0),
      whileL(cmp('<', v('i'), num(5)), [
        setExpr('row', concat(v('row'), str('* '))),
        printV(v('row')),
        change('i', '+=', num(1)),
      ]),
    ],
  },
  {
    id: 'while-doubler',
    tier: 'stretch',
    categoryEn: 'Loops',
    categoryFa: 'حلقه‌ها',
    titleEn: 'Powers of 2 Under 100',
    titleFa: 'توان‌های ۲ کمتر از ۱۰۰',
    summaryEn: 'Double a number repeatedly while it stays < 100.',
    summaryFa: 'دو برابر کردن عدد تا وقتی کمتر از ۱۰۰ است.',
    conceptsEn: ['while', '*='],
    conceptsFa: ['while', '*='],
    blocks: [
      setInt('val', 1),
      whileL(cmp('<', v('val'), num(100)), [
        printV(v('val')),
        change('val', '*=', num(2)),
      ]),
    ],
  },
  {
    id: 'or-weekend-check',
    tier: 'stretch',
    categoryEn: 'Logic',
    categoryFa: 'منطق',
    titleEn: 'Weekend Detector',
    titleFa: 'تشخیص آخر هفته',
    summaryEn: 'Use `or` to match either Saturday or Sunday.',
    summaryFa: 'بررسی دو حالت هم‌ارز با عملگر منطقی or.',
    conceptsEn: ['or', 'compare'],
    conceptsFa: ['or', 'مقایسه'],
    blocks: [
      setStr('day', 'Saturday'),
      ifElse(
        logic('or', cmp('==', v('day'), str('Saturday')), cmp('==', v('day'), str('Sunday'))),
        [printV(str('Enjoy the weekend!'))],
        [printV(str('Workshop workday.'))]
      ),
    ],
  },
  {
    id: 'dict-safe-lookup',
    tier: 'stretch',
    categoryEn: 'Dictionaries',
    categoryFa: 'دیکشنری‌ها',
    titleEn: 'Check Key Before Read',
    titleFa: 'بررسی کلید پیش از خواندن',
    summaryEn: 'Guard dictionary lookup using `in`.',
    summaryFa: 'محافظت از خواندن دیکشنری با عملگر in.',
    conceptsEn: ['in', 'dict'],
    conceptsFa: ['in', 'dict'],
    blocks: [
      setDict('capitals', [
        [str('Iran'), str('Tehran')],
        [str('Japan'), str('Tokyo')],
      ]),
      setStr('country', 'Iran'),
      ifElse(
        cmp('in', v('country'), v('capitals')),
        [printPair('Capital: ', dictGet('capitals', v('country')))],
        [printV(str('Not found'))]
      ),
    ],
  },
  {
    id: 'func-greeting-helper',
    tier: 'stretch',
    categoryEn: 'Functions',
    categoryFa: 'توابع',
    titleEn: 'Reusable Greeting Function',
    titleFa: 'تابع خوش‌آمدگویی قابل استفاده مجدد',
    summaryEn: 'Call a custom function inside a for-each loop.',
    summaryFa: 'فراخوانی یک تابع سفارشی درون حلقه.',
    conceptsEn: ['def', 'for each'],
    conceptsFa: ['def', 'for each'],
    blocks: [
      defFn('salute', 'person', [printF('Good morning, {person}!')]),
      setList('team', [str('Sara'), str('Ali'), str('Mina')]),
      forEach('member', v('team'), [
        printPair('>> ', fstr('{member}')),
      ]),
    ],
  },

  // ── BOSS (10) ───────────────────────────────────────────────────────────────
  {
    id: 'fibonacci-seq',
    tier: 'boss',
    categoryEn: 'Algorithms',
    categoryFa: 'الگوریتم',
    titleEn: 'Fibonacci Sequence',
    titleFa: 'دنباله فیبوناچی',
    summaryEn: 'Generate the first 10 Fibonacci numbers into a list.',
    summaryFa: 'تولید ۱۰ جمله اول دنباله فیبوناچی درون لیست.',
    conceptsEn: ['list', 'loop'],
    conceptsFa: ['لیست', 'حلقه'],
    blocks: [
      setInt('a', 0),
      setInt('b', 1),
      setList('seq', []),
      forN('i', num(10), [
        listAppend('seq', v('a')),
        setExpr('nxt', math('+', v('a'), v('b'))),
        setExpr('a', v('b')),
        setExpr('b', v('nxt')),
      ]),
      printPair('Fibonacci: ', v('seq')),
    ],
  },
  {
    id: 'word-frequency',
    tier: 'boss',
    categoryEn: 'Dictionaries',
    categoryFa: 'دیکشنری‌ها',
    titleEn: 'Word Frequency Counter',
    titleFa: 'شمارنده فراوانی کلمات',
    summaryEn: 'Count how many times each word appears in a list.',
    summaryFa: 'شمارش تعداد تکرار هر کلمه با دیکشنری.',
    conceptsEn: ['dict', 'in'],
    conceptsFa: ['dict', 'in'],
    blocks: [
      setList('words', [str('ink'), str('pen'), str('ink'), str('grid'), str('pen'), str('ink')]),
      setDict('counts', []),
      forEach('w', v('words'), [
        ifElse(
          cmp('in', v('w'), v('counts')),
          [dictSet('counts', v('w'), math('+', dictGet('counts', v('w')), num(1)))],
          [dictSet('counts', v('w'), num(1))]
        ),
      ]),
      printPair('Frequencies: ', v('counts')),
    ],
  },
  {
    id: 'prime-checker',
    tier: 'boss',
    categoryEn: 'Algorithms',
    categoryFa: 'الگوریتم',
    titleEn: 'Prime Number Finder',
    titleFa: 'یافتن اعداد اول',
    summaryEn: 'List all prime numbers between 2 and 25.',
    summaryFa: 'پیدا کردن همه اعداد اول بین ۲ تا ۲۵.',
    conceptsEn: ['nested loops', 'break'],
    conceptsFa: ['حلقه تودرتو', 'break'],
    blocks: [
      setList('primes', []),
      forSS('n', num(2), num(26), [
        setBool('is_prime', true),
        forSS('d', num(2), v('n'), [
          ifOnly(cmp('==', math('%', v('n'), v('d')), num(0)), [
            setBool('is_prime', false),
            brk(),
          ]),
        ]),
        ifOnly(v('is_prime'), [listAppend('primes', v('n'))]),
      ]),
      printPair('Primes: ', v('primes')),
    ],
  },
  {
    id: 'collatz-steps',
    tier: 'boss',
    categoryEn: 'Algorithms',
    categoryFa: 'الگوریتم',
    titleEn: 'Collatz Conjecture Steps',
    titleFa: 'مراحل حدس کولاتز',
    summaryEn: 'Count how many steps 27 takes to reach 1.',
    summaryFa: 'شمارش تعداد گام‌های رسیدن عدد ۲۷ به ۱.',
    conceptsEn: ['while', 'if/else'],
    conceptsFa: ['while', 'if/else'],
    blocks: [
      setInt('n', 27),
      setInt('steps', 0),
      whileL(cmp('!=', v('n'), num(1)), [
        ifElse(
          cmp('==', math('%', v('n'), num(2)), num(0)),
          [setExpr('n', math('//', v('n'), num(2)))],
          [setExpr('n', math('+', math('*', v('n'), num(3)), num(1)))]
        ),
        change('steps', '+=', num(1)),
      ]),
      printF('Reached 1 in {steps} steps'),
    ],
  },
  {
    id: 'running-stats',
    tier: 'boss',
    categoryEn: 'Collections',
    categoryFa: 'مجموعه‌ها',
    titleEn: 'Ledger Running Balance',
    titleFa: 'ترازنامه جاری دفتر',
    summaryEn: 'Process deposits/withdrawals and track peak balance.',
    summaryFa: 'ثبت واریز و برداشت و نگهداری بیشترین موجودی.',
    conceptsEn: ['for each', 'state'],
    conceptsFa: ['for each', 'وضعیت'],
    blocks: [
      setList('tx', [num(50), num(-15), num(40), num(-20), num(10)]),
      setInt('balance', 100),
      setInt('peak', 100),
      forEach('amount', v('tx'), [
        change('balance', '+=', v('amount')),
        ifOnly(cmp('>', v('balance'), v('peak')), [setExpr('peak', v('balance'))]),
      ]),
      printF('Final: {balance}, Peak: {peak}'),
    ],
  },
  {
    id: 'list-reversal',
    tier: 'boss',
    categoryEn: 'Lists',
    categoryFa: 'لیست‌ها',
    titleEn: 'Reverse a List Manually',
    titleFa: 'معکوس‌کردن دستی لیست',
    summaryEn: 'Build a reversed list using negative step indexing.',
    summaryFa: 'ساخت نسخه معکوس لیست با حلقه گام منفی.',
    conceptsEn: ['range', 'index'],
    conceptsFa: ['range', 'اندیس'],
    blocks: [
      setList('items', [str('A'), str('B'), str('C'), str('D')]),
      setList('rev', []),
      setExpr('last', math('-', builtin('len', v('items')), num(1))),
      forStep('i', v('last'), num(-1), num(-1), [
        listAppend('rev', listGet('items', v('i'))),
      ]),
      printPair('Reversed: ', v('rev')),
    ],
  },
  {
    id: 'student-report',
    tier: 'boss',
    categoryEn: 'Dictionaries',
    categoryFa: 'دیکشنری‌ها',
    titleEn: 'Class Pass/Fail Report',
    titleFa: 'گزارش قبولی و مردودی کلاس',
    summaryEn: 'Evaluate a dictionary of grades and count passes.',
    summaryFa: 'بررسی دیکشنری نمرات و شمارش تعداد قبول‌شدگان.',
    conceptsEn: ['dict', 'elif'],
    conceptsFa: ['dict', 'elif'],
    blocks: [
      setDict('grades', [
        [str('Ada'), num(96)],
        [str('Ben'), num(62)],
        [str('Lia'), num(84)],
        [str('Omar'), num(71)],
      ]),
      setInt('pass_count', 0),
      forEach('student', dictMethod('grades', 'keys'), [
        setExpr('g', dictGet('grades', v('student'))),
        ifElse(
          cmp('>=', v('g'), num(70)),
          [
            change('pass_count', '+=', num(1)),
            printF('{student}: PASS ({g})'),
          ],
          [printF('{student}: REVIEW ({g})')]
        ),
      ]),
      printF('Total passed: {pass_count}'),
    ],
  },
  {
    id: 'gcd-euclid',
    tier: 'boss',
    categoryEn: 'Algorithms',
    categoryFa: 'الگوریتم',
    titleEn: 'Euclidean GCD',
    titleFa: 'بزرگ‌ترین مقسوم‌علیه مشترک',
    summaryEn: 'Find gcd(48, 18) with the classic while loop.',
    summaryFa: 'یافتن ب‌م‌م ۴۸ و ۱۸ با الگوریتم اقلیدس.',
    conceptsEn: ['while', 'modulo'],
    conceptsFa: ['while', 'باقیمانده'],
    blocks: [
      setInt('a', 48),
      setInt('b', 18),
      whileL(cmp('!=', v('b'), num(0)), [
        setExpr('rem', math('%', v('a'), v('b'))),
        setExpr('a', v('b')),
        setExpr('b', v('rem')),
      ]),
      printPair('GCD = ', v('a')),
    ],
  },
  {
    id: 'digital-root',
    tier: 'boss',
    categoryEn: 'Algorithms',
    categoryFa: 'الگوریتم',
    titleEn: 'Sum of Digits',
    titleFa: 'مجموع ارقام یک عدد',
    summaryEn: 'Peel digits off 9425 using % 10 and // 10.',
    summaryFa: 'جدا کردن و جمع زدن ارقام یک عدد صحیح.',
    conceptsEn: ['while', '//', '%'],
    conceptsFa: ['while', '//', '%'],
    blocks: [
      setInt('n', 9425),
      setInt('total', 0),
      whileL(cmp('>', v('n'), num(0)), [
        change('total', '+=', math('%', v('n'), num(10))),
        setExpr('n', math('//', v('n'), num(10))),
      ]),
      printPair('Digit sum = ', v('total')),
    ],
  },
  {
    id: 'linear-search',
    tier: 'boss',
    categoryEn: 'Algorithms',
    categoryFa: 'الگوریتم',
    titleEn: 'Linear Search Index',
    titleFa: 'جست‌وجوی خطی با اندیس',
    summaryEn: 'Return the index of a target item or -1 if missing.',
    summaryFa: 'برگرداندن اندیس عضو هدف یا ۱- در صورت نبودن.',
    conceptsEn: ['for', 'break'],
    conceptsFa: ['for', 'break'],
    blocks: [
      setList('shelf', [str('map'), str('ink'), str('nib'), str('seal')]),
      setStr('target', 'nib'),
      setInt('found', -1),
      forN('i', builtin('len', v('shelf')), [
        ifOnly(cmp('==', listGet('shelf', v('i')), v('target')), [
          setExpr('found', v('i')),
          brk(),
        ]),
      ]),
      printF('Found "{target}" at index {found}'),
    ],
  },
];
