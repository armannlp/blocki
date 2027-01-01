import type { CategoryId, PaletteTabId, SampleTier, ValueType } from '../types/blocks';

export interface CategoryMeta {
  id: CategoryId;
  labelEn: string;
  labelFa: string;
  icon: 'Box' | 'Terminal' | 'Repeat' | 'GitBranch' | 'Calculator' | 'List' | 'Lock' | 'CircleDot' | 'BookOpen' | 'Braces';
  bg: string;
  bgDark: string;
  bgLight: string;
  accentText: string;
  border: string;
}

export const CATEGORIES: Record<CategoryId, CategoryMeta> = {
  variables: {
    id: 'variables',
    labelEn: 'Variables',
    labelFa: 'متغیرها',
    icon: 'Box',
    bg: '#157054',
    bgDark: '#0e4e3a',
    bgLight: '#e2f2ec',
    accentText: '#0e4e3a',
    border: '#1e1b18',
  },
  output: {
    id: 'output',
    labelEn: 'Print & Input',
    labelFa: 'چاپ و ورودی',
    icon: 'Terminal',
    bg: '#4e4396',
    bgDark: '#372f6d',
    bgLight: '#eceaf7',
    accentText: '#372f6d',
    border: '#1e1b18',
  },
  loops: {
    id: 'loops',
    labelEn: 'Loops',
    labelFa: 'حلقه‌ها',
    icon: 'Repeat',
    bg: '#b84c20',
    bgDark: '#853515',
    bgLight: '#f8eae3',
    accentText: '#853515',
    border: '#1e1b18',
  },
  logic: {
    id: 'logic',
    labelEn: 'Logic & Control',
    labelFa: 'منطق و شرط',
    icon: 'GitBranch',
    bg: '#1d649b',
    bgDark: '#13466d',
    bgLight: '#e4f0f8',
    accentText: '#13466d',
    border: '#1e1b18',
  },
  math: {
    id: 'math',
    labelEn: 'Math & Text',
    labelFa: 'ریاضی و متن',
    icon: 'Calculator',
    bg: '#0f756e',
    bgDark: '#0a524d',
    bgLight: '#e2f2f0',
    accentText: '#0a524d',
    border: '#1e1b18',
  },
  lists: {
    id: 'lists',
    labelEn: 'Collections',
    labelFa: 'مجموعه‌ها',
    icon: 'List',
    bg: '#a8324c',
    bgDark: '#782235',
    bgLight: '#f8e6ea',
    accentText: '#782235',
    border: '#1e1b18',
  },
  tuples: {
    id: 'tuples',
    labelEn: 'Tuples',
    labelFa: 'تاپل‌ها',
    icon: 'Lock',
    bg: '#8a5624',
    bgDark: '#613c18',
    bgLight: '#f6ede3',
    accentText: '#613c18',
    border: '#1e1b18',
  },
  sets: {
    id: 'sets',
    labelEn: 'Sets',
    labelFa: 'مجموعه‌های یکتا',
    icon: 'CircleDot',
    bg: '#536e2b',
    bgDark: '#394c1d',
    bgLight: '#edf2e3',
    accentText: '#394c1d',
    border: '#1e1b18',
  },
  dicts: {
    id: 'dicts',
    labelEn: 'Dictionaries',
    labelFa: 'دیکشنری‌ها',
    icon: 'BookOpen',
    bg: '#9c6610',
    bgDark: '#6f480a',
    bgLight: '#f8f0df',
    accentText: '#6f480a',
    border: '#1e1b18',
  },
  structure: {
    id: 'structure',
    labelEn: 'Functions & Notes',
    labelFa: 'توابع و یادداشت',
    icon: 'Braces',
    bg: '#4a423a',
    bgDark: '#312b26',
    bgLight: '#ebe1d0',
    accentText: '#312b26',
    border: '#1e1b18',
  },
};

export interface PaletteTabMeta {
  id: PaletteTabId;
  labelEn: string;
  labelFa: string;
  color: string;
  icon: CategoryMeta['icon'] | 'Layers';
}

export const PALETTE_TABS: PaletteTabMeta[] = [
  { id: 'all', labelEn: 'All', labelFa: 'همه', color: '#1e1b18', icon: 'Layers' },
  { id: 'variables', labelEn: 'Variables', labelFa: 'متغیرها', color: '#157054', icon: 'Box' },
  { id: 'output', labelEn: 'Print & Input', labelFa: 'چاپ و ورودی', color: '#4e4396', icon: 'Terminal' },
  { id: 'loops', labelEn: 'Loops', labelFa: 'حلقه‌ها', color: '#b84c20', icon: 'Repeat' },
  { id: 'logic', labelEn: 'Logic & Control', labelFa: 'منطق و شرط', color: '#1d649b', icon: 'GitBranch' },
  { id: 'math', labelEn: 'Math & Text', labelFa: 'ریاضی و متن', color: '#0f756e', icon: 'Calculator' },
  { id: 'collections', labelEn: 'Collections', labelFa: 'مجموعه‌ها', color: '#a8324c', icon: 'List' },
  { id: 'structure', labelEn: 'Functions & Notes', labelFa: 'توابع و یادداشت', color: '#4a423a', icon: 'Braces' },
];

export const SLOT_DOT_COLORS: Record<ValueType, string> = {
  any: '#f4ede1',
  number: '#7ee8dc',
  string: '#d8c9ff',
  boolean: '#93c5fd',
  list: '#fda4af',
  tuple: '#fde68a',
  set: '#fcd34d',
  dict: '#fbbf24',
};

export const TIER_META: Record<SampleTier, { labelEn: string; labelFa: string; color: string }> = {
  starter: { labelEn: 'First Step', labelFa: 'شروع ساده', color: '#0f766e' },
  warmup: { labelEn: 'Warm-up', labelFa: 'دست‌گرمی', color: '#0f7a58' },
  stretch: { labelEn: 'Stretch', labelFa: 'تمرین بیشتر', color: '#1565a6' },
  boss: { labelEn: 'Boss', labelFa: 'چالش ویژه', color: '#b94a17' },
};
