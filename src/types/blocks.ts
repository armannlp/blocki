export type Lang = 'en' | 'fa';

export type NavTab = 'workspace' | 'samples' | 'specs' | 'qa';

export type BlockShape = 'statement' | 'container' | 'reporter' | 'boolean';

export type ValueType =
  | 'any'
  | 'number'
  | 'string'
  | 'boolean'
  | 'list'
  | 'tuple'
  | 'set'
  | 'dict';

export type CategoryId =
  | 'variables'
  | 'output'
  | 'loops'
  | 'logic'
  | 'math'
  | 'lists'
  | 'tuples'
  | 'sets'
  | 'dicts'
  | 'structure';

export type PaletteTabId =
  | 'all'
  | 'variables'
  | 'output'
  | 'loops'
  | 'logic'
  | 'math'
  | 'collections'
  | 'structure';

export type SampleTier = 'starter' | 'warmup' | 'stretch' | 'boss';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SlotDef {
  key: string;
  accepts: ValueType;
  required?: boolean;
  placeholder?: string;
}

export interface FieldDef {
  key: string;
  type: 'text' | 'number' | 'select' | 'ident';
  defaultValue: string;
  options?: SelectOption[];
  placeholder?: string;
  width?: 'xs' | 'sm' | 'md' | 'lg' | 'fluid';
}

export interface VariadicConfig {
  mode: 'items' | 'pairs' | 'print_items';
  min: number;
  max: number;
  defaultCount: number;
  addLabel: string;
  keyAccepts?: ValueType;
  valueAccepts?: ValueType;
}

export interface BlockDef {
  kind: string;
  tab: Exclude<PaletteTabId, 'all'>;
  category: CategoryId;
  shape: BlockShape;
  titleEn: string;
  titleFa: string;
  descEn: string;
  descFa: string;
  typeStamp?: string;
  outputType?: ValueType;
  fields?: FieldDef[];
  slots?: SlotDef[];
  extraBranches?: ('elif' | 'else')[];
  branchConditionSlot?: string;
  variadic?: VariadicConfig;
  loopOnly?: boolean;
  functionOnly?: boolean;
  /** Compact inline syntax chip text for palette preview */
  previewText: string;
  /** Optional default factory overrides */
  defaults?: {
    fields?: Record<string, string>;
    slots?: Record<string, BlockNode | null>;
    items?: (BlockNode | null)[];
    pairs?: { key: BlockNode | null; value: BlockNode | null }[];
    children?: BlockNode[];
    elifChildren?: BlockNode[];
    elseChildren?: BlockNode[];
  };
}

export interface DictPair {
  key: BlockNode | null;
  value: BlockNode | null;
}

export interface BlockNode {
  id: string;
  kind: string;
  fields: Record<string, string>;
  slots: Record<string, BlockNode | null>;
  items?: (BlockNode | null)[];
  pairs?: DictPair[];
  children?: BlockNode[];
  elifChildren?: BlockNode[];
  elseChildren?: BlockNode[];
}

export interface ProjectDoc {
  version: 1;
  name: string;
  description?: string;
  updatedAt: string;
  blocks: BlockNode[];
}

export interface SampleProject {
  id: string;
  tier: SampleTier;
  categoryEn: string;
  categoryFa: string;
  titleEn: string;
  titleFa: string;
  summaryEn: string;
  summaryFa: string;
  conceptsEn: string[];
  conceptsFa: string[];
  blocks: BlockNode[];
}

export interface CodeIssue {
  blockId: string;
  line?: number;
  severity: 'warning' | 'error';
  messageEn: string;
  messageFa: string;
}

export interface GeneratedCode {
  code: string;
  lines: string[];
  /** blockId -> array of 1-indexed line numbers */
  lineMap: Record<string, number[]>;
  issues: CodeIssue[];
}

export type ConsoleKind = 'stdout' | 'stderr' | 'system' | 'input' | 'info';

export interface ConsoleLine {
  id: string;
  kind: ConsoleKind;
  text: string;
}

export interface SelectedSlot {
  blockId: string;
  slotKey?: string;
  itemIndex?: number;
  pairIndex?: number;
  pairPart?: 'key' | 'value';
  accepts: ValueType;
  label: string;
}

export interface DragPayload {
  source: 'palette' | 'canvas';
  kind: string;
  blockId?: string;
  shape: BlockShape;
  outputType?: ValueType;
}

export interface QaCheckResult {
  id: string;
  group: 'offline' | 'blocks' | 'runtime';
  titleEn: string;
  titleFa: string;
  passed: boolean;
  detailEn: string;
  detailFa: string;
}
