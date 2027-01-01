/* ───────────────────────────────────────────────────────────────────────────
 * LocalBlocks Studio — Offline Python 3 Subset Lexer, Parser & Evaluator
 * Zero network calls, 25,000-step budget guard (LoopLimitError), abortable,
 * supports async input() bridging and line-level execution callbacks.
 * ─────────────────────────────────────────────────────────────────────────── */

export class PythonRuntimeError extends Error {
  line: number;
  errorType: string;
  constructor(errorType: string, message: string, line = 1) {
    super(`${errorType}: ${message}`);
    this.name = 'PythonRuntimeError';
    this.errorType = errorType;
    this.line = line;
  }
}

export class LoopLimitError extends PythonRuntimeError {
  constructor(limit: number, line: number) {
    super('LoopLimitError', `Execution stopped after ${limit.toLocaleString()} steps (possible infinite loop).`, line);
    this.name = 'LoopLimitError';
  }
}

export class StoppedError extends Error {
  constructor() {
    super('Execution stopped by user.');
    this.name = 'StoppedError';
  }
}

interface PyTuple {
  __pyType: 'tuple';
  items: PyValue[];
}

interface PySet {
  __pyType: 'set';
  items: PyValue[];
}

interface PyDict {
  __pyType: 'dict';
  entries: [PyValue, PyValue][];
}

interface PyFunction {
  __pyType: 'function';
  name: string;
  params: { name: string; defaultExpr?: ExprNode }[];
  body: StmtNode[];
  closure: Env;
}

interface PyBuiltin {
  __pyType: 'builtin';
  name: string;
  call: (args: PyValue[], kwargs: Record<string, PyValue>, line: number) => Promise<PyValue> | PyValue;
}

export type PyValue =
  | null
  | boolean
  | number
  | string
  | PyValue[]
  | PyTuple
  | PySet
  | PyDict
  | PyFunction
  | PyBuiltin;

function isTuple(v: PyValue): v is PyTuple {
  return !!v && typeof v === 'object' && !Array.isArray(v) && (v as PyTuple).__pyType === 'tuple';
}
function isSet(v: PyValue): v is PySet {
  return !!v && typeof v === 'object' && !Array.isArray(v) && (v as PySet).__pyType === 'set';
}
function isDict(v: PyValue): v is PyDict {
  return !!v && typeof v === 'object' && !Array.isArray(v) && (v as PyDict).__pyType === 'dict';
}
function isFunc(v: PyValue): v is PyFunction {
  return !!v && typeof v === 'object' && !Array.isArray(v) && (v as PyFunction).__pyType === 'function';
}
function isBuiltin(v: PyValue): v is PyBuiltin {
  return !!v && typeof v === 'object' && !Array.isArray(v) && (v as PyBuiltin).__pyType === 'builtin';
}

function makeTuple(items: PyValue[]): PyTuple {
  return { __pyType: 'tuple', items };
}
function makeSet(items: PyValue[] = []): PySet {
  const s: PySet = { __pyType: 'set', items: [] };
  for (const it of items) setAdd(s, it);
  return s;
}
function makeDict(entries: [PyValue, PyValue][] = []): PyDict {
  const d: PyDict = { __pyType: 'dict', entries: [] };
  for (const [k, v] of entries) dictSet(d, k, v);
  return d;
}

function pyEqual(a: PyValue, b: PyValue): boolean {
  if (a === b) return true;
  if (typeof a === 'boolean' && typeof b === 'number') return (a ? 1 : 0) === b;
  if (typeof a === 'number' && typeof b === 'boolean') return a === (b ? 1 : 0);
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => pyEqual(v, b[i]));
  }
  if (isTuple(a) && isTuple(b)) {
    return a.items.length === b.items.length && a.items.every((v, i) => pyEqual(v, b.items[i]));
  }
  if (isSet(a) && isSet(b)) {
    return a.items.length === b.items.length && a.items.every((v) => setHas(b, v));
  }
  if (isDict(a) && isDict(b)) {
    if (a.entries.length !== b.entries.length) return false;
    return a.entries.every(([k, v]) => {
      const idx = dictFindIndex(b, k);
      return idx !== -1 && pyEqual(b.entries[idx][1], v);
    });
  }
  return false;
}

function pyIs(a: PyValue, b: PyValue): boolean {
  if (a === null && b === null) return true;
  if (typeof a === 'boolean' && typeof b === 'boolean') return a === b;
  if (typeof a === 'number' && typeof b === 'number') return a === b;
  if (typeof a === 'string' && typeof b === 'string') return a === b;
  return a === b;
}

function setHas(s: PySet, v: PyValue): boolean {
  return s.items.some((x) => pyEqual(x, v));
}
function setAdd(s: PySet, v: PyValue): void {
  if (!setHas(s, v)) s.items.push(v);
}
function setDiscard(s: PySet, v: PyValue): boolean {
  const idx = s.items.findIndex((x) => pyEqual(x, v));
  if (idx !== -1) {
    s.items.splice(idx, 1);
    return true;
  }
  return false;
}

function dictFindIndex(d: PyDict, key: PyValue): number {
  return d.entries.findIndex(([k]) => pyEqual(k, key));
}
function dictSet(d: PyDict, key: PyValue, val: PyValue): void {
  const idx = dictFindIndex(d, key);
  if (idx !== -1) d.entries[idx][1] = val;
  else d.entries.push([key, val]);
}
function dictGet(d: PyDict, key: PyValue): PyValue | undefined {
  const idx = dictFindIndex(d, key);
  return idx !== -1 ? d.entries[idx][1] : undefined;
}

function pyRepr(v: PyValue): string {
  if (v === null) return 'None';
  if (typeof v === 'boolean') return v ? 'True' : 'False';
  if (typeof v === 'number') {
    if (Object.is(v, -0)) return '0';
    return String(v);
  }
  if (typeof v === 'string') return `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  if (Array.isArray(v)) return `[${v.map(pyRepr).join(', ')}]`;
  if (isTuple(v)) {
    if (v.items.length === 1) return `(${pyRepr(v.items[0])},)`;
    return `(${v.items.map(pyRepr).join(', ')})`;
  }
  if (isSet(v)) {
    if (v.items.length === 0) return 'set()';
    return `{${v.items.map(pyRepr).join(', ')}}`;
  }
  if (isDict(v)) {
    return `{${v.entries.map(([k, val]) => `${pyRepr(k)}: ${pyRepr(val)}`).join(', ')}}`;
  }
  if (isFunc(v)) return `<function ${v.name}>`;
  if (isBuiltin(v)) return `<built-in function ${v.name}>`;
  return String(v);
}

export function pyStr(v: PyValue): string {
  if (typeof v === 'string') return v;
  return pyRepr(v);
}

function pyBool(v: PyValue): boolean {
  if (v === null) return false;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0 && !Number.isNaN(v);
  if (typeof v === 'string') return v.length > 0;
  if (Array.isArray(v)) return v.length > 0;
  if (isTuple(v)) return v.items.length > 0;
  if (isSet(v)) return v.items.length > 0;
  if (isDict(v)) return v.entries.length > 0;
  return true;
}

function pyTypeName(v: PyValue): string {
  if (v === null) return "<class 'NoneType'>";
  if (typeof v === 'boolean') return "<class 'bool'>";
  if (typeof v === 'number') return Number.isInteger(v) ? "<class 'int'>" : "<class 'float'>";
  if (typeof v === 'string') return "<class 'str'>";
  if (Array.isArray(v)) return "<class 'list'>";
  if (isTuple(v)) return "<class 'tuple'>";
  if (isSet(v)) return "<class 'set'>";
  if (isDict(v)) return "<class 'dict'>";
  if (isFunc(v)) return "<class 'function'>";
  if (isBuiltin(v)) return "<class 'builtin_function_or_method'>";
  return "<class 'object'>";
}

function toIterable(v: PyValue, line: number): PyValue[] {
  if (Array.isArray(v)) return [...v];
  if (isTuple(v)) return [...v.items];
  if (isSet(v)) return [...v.items];
  if (isDict(v)) return v.entries.map(([k]) => k);
  if (typeof v === 'string') return [...v];
  throw new PythonRuntimeError('TypeError', `Object of type ${pyTypeName(v)} is not iterable.`, line);
}

function pyLen(v: PyValue, line: number): number {
  if (typeof v === 'string') return v.length;
  if (Array.isArray(v)) return v.length;
  if (isTuple(v)) return v.items.length;
  if (isSet(v)) return v.items.length;
  if (isDict(v)) return dLen(v);
  throw new PythonRuntimeError('TypeError', `object of type ${pyTypeName(v)} has no len().`, line);
}
function dLen(d: PyDict): number {
  return d.entries.length;
}

function asNumber(v: PyValue, line: number): number {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  throw new PythonRuntimeError('TypeError', `Expected a number, got ${pyTypeName(v)}.`, line);
}

function pyMod(a: number, b: number, line: number): number {
  if (b === 0) throw new PythonRuntimeError('ZeroDivisionError', 'modulo by zero', line);
  return ((a % b) + b) % b;
}

// ── LEXER ────────────────────────────────────────────────────────────────────
type TokType =
  | 'NEWLINE' | 'INDENT' | 'DEDENT' | 'EOF'
  | 'NAME' | 'NUMBER' | 'STRING' | 'FSTRING'
  | 'OP' | 'LPAREN' | 'RPAREN' | 'LBRACK' | 'RBRACK' | 'LBRACE' | 'RBRACE'
  | 'COMMA' | 'COLON' | 'DOT' | 'EQ';

interface Token {
  type: TokType;
  value: string;
  line: number;
}

const MULTI_OPS = [
  '==', '!=', '<=', '>=', '//', '**', '+=', '-=', '*=', '/=', '%=', '//=', '**=',
];

const SINGLE_OPS = new Set(['+', '-', '*', '/', '%', '<', '>']);

function lex(source: string): Token[] {
  const tokens: Token[] = [];
  const rawLines = source.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const indentStack = [0];
  let bracketDepth = 0;

  for (let lineIdx = 0; lineIdx < rawLines.length; lineIdx += 1) {
    const lineNum = lineIdx + 1;
    const raw = rawLines[lineIdx];

    // Measure leading indentation (tabs = 4 spaces)
    let pos = 0;
    let indent = 0;
    while (pos < raw.length && (raw[pos] === ' ' || raw[pos] === '\t')) {
      indent += raw[pos] === '\t' ? 4 : 1;
      pos += 1;
    }

    // Blank or comment-only line
    if (pos >= raw.length || raw[pos] === '#') {
      continue;
    }

    if (bracketDepth === 0) {
      const top = indentStack[indentStack.length - 1];
      if (indent > top) {
        indentStack.push(indent);
        tokens.push({ type: 'INDENT', value: '', line: lineNum });
      } else {
        while (indent < indentStack[indentStack.length - 1]) {
          indentStack.pop();
          tokens.push({ type: 'DEDENT', value: '', line: lineNum });
        }
        if (indent !== indentStack[indentStack.length - 1]) {
          throw new PythonRuntimeError('IndentationError', 'unexpected indent', lineNum);
        }
      }
    }

    while (pos < raw.length) {
      const ch = raw[pos];
      if (ch === ' ' || ch === '\t') {
        pos += 1;
        continue;
      }
      if (ch === '#') {
        break;
      }

      // f-string or normal string
      const isF = (ch === 'f' || ch === 'F') && (raw[pos + 1] === '"' || raw[pos + 1] === "'");
      if (isF || ch === '"' || ch === "'") {
        const quote = isF ? raw[pos + 1] : ch;
        let j = isF ? pos + 2 : pos + 1;
        let str = '';
        let braceDepth = 0;
        while (j < raw.length && (raw[j] !== quote || braceDepth > 0)) {
          if (isF && raw[j] === '{') {
            if (braceDepth === 0 && raw[j + 1] === '{') {
              str += '{{';
              j += 2;
              continue;
            }
            braceDepth += 1;
            str += raw[j];
            j += 1;
            continue;
          }
          if (isF && raw[j] === '}' && braceDepth > 0) {
            braceDepth -= 1;
            str += raw[j];
            j += 1;
            continue;
          }
          if (braceDepth === 0 && raw[j] === '\\' && j + 1 < raw.length) {
            const nxt = raw[j + 1];
            if (nxt === 'n') str += '\n';
            else if (nxt === 't') str += '\t';
            else if (nxt === 'r') str += '\r';
            else if (nxt === '\\') str += '\\';
            else if (nxt === '"') str += '"';
            else if (nxt === "'") str += "'";
            else str += nxt;
            j += 2;
          } else {
            str += raw[j];
            j += 1;
          }
        }
        if (j >= raw.length) {
          throw new PythonRuntimeError('SyntaxError', 'unterminated string literal', lineNum);
        }
        tokens.push({ type: isF ? 'FSTRING' : 'STRING', value: str, line: lineNum });
        pos = j + 1;
        continue;
      }

      // Number
      if (/[0-9]/.test(ch)) {
        let j = pos;
        let hasDot = false;
        while (j < raw.length && (/[0-9_]/.test(raw[j]) || (raw[j] === '.' && !hasDot && /[0-9]/.test(raw[j + 1] || '')))) {
          if (raw[j] === '.') hasDot = true;
          j += 1;
        }
        tokens.push({ type: 'NUMBER', value: raw.slice(pos, j).replace(/_/g, ''), line: lineNum });
        pos = j;
        continue;
      }

      // Identifier
      if (/[A-Za-z_]/.test(ch)) {
        let j = pos;
        while (j < raw.length && /[A-Za-z0-9_]/.test(raw[j])) j += 1;
        tokens.push({ type: 'NAME', value: raw.slice(pos, j), line: lineNum });
        pos = j;
        continue;
      }

      // Multi-char operators (longest first)
      const three = raw.slice(pos, pos + 3);
      if (three === '//=' || three === '**=') {
        tokens.push({ type: 'OP', value: three, line: lineNum });
        pos += 3;
        continue;
      }
      const two = raw.slice(pos, pos + 2);
      if (MULTI_OPS.includes(two)) {
        tokens.push({ type: 'OP', value: two, line: lineNum });
        pos += 2;
        continue;
      }

      if (ch === '(') { bracketDepth += 1; tokens.push({ type: 'LPAREN', value: ch, line: lineNum }); pos += 1; continue; }
      if (ch === ')') { bracketDepth = Math.max(0, bracketDepth - 1); tokens.push({ type: 'RPAREN', value: ch, line: lineNum }); pos += 1; continue; }
      if (ch === '[') { bracketDepth += 1; tokens.push({ type: 'LBRACK', value: ch, line: lineNum }); pos += 1; continue; }
      if (ch === ']') { bracketDepth = Math.max(0, bracketDepth - 1); tokens.push({ type: 'RBRACK', value: ch, line: lineNum }); pos += 1; continue; }
      if (ch === '{') { bracketDepth += 1; tokens.push({ type: 'LBRACE', value: ch, line: lineNum }); pos += 1; continue; }
      if (ch === '}') { bracketDepth = Math.max(0, bracketDepth - 1); tokens.push({ type: 'RBRACE', value: ch, line: lineNum }); pos += 1; continue; }
      if (ch === ',') { tokens.push({ type: 'COMMA', value: ch, line: lineNum }); pos += 1; continue; }
      if (ch === ':') { tokens.push({ type: 'COLON', value: ch, line: lineNum }); pos += 1; continue; }
      if (ch === '.') { tokens.push({ type: 'DOT', value: ch, line: lineNum }); pos += 1; continue; }
      if (ch === '=') { tokens.push({ type: 'EQ', value: ch, line: lineNum }); pos += 1; continue; }
      if (SINGLE_OPS.has(ch)) { tokens.push({ type: 'OP', value: ch, line: lineNum }); pos += 1; continue; }

      throw new PythonRuntimeError('SyntaxError', `Unexpected character '${ch}'`, lineNum);
    }

    if (bracketDepth === 0) {
      tokens.push({ type: 'NEWLINE', value: '\n', line: lineNum });
    }
  }

  while (indentStack.length > 1) {
    indentStack.pop();
    tokens.push({ type: 'DEDENT', value: '', line: rawLines.length });
  }
  tokens.push({ type: 'EOF', value: '', line: rawLines.length });
  return tokens;
}

// ── AST ──────────────────────────────────────────────────────────────────────
type StmtNode =
  | { kind: 'assign'; target: ExprNode; value: ExprNode; line: number }
  | { kind: 'augassign'; target: ExprNode; op: string; value: ExprNode; line: number }
  | { kind: 'expr'; expr: ExprNode; line: number }
  | { kind: 'pass'; line: number }
  | { kind: 'break'; line: number }
  | { kind: 'continue'; line: number }
  | { kind: 'return'; value?: ExprNode; line: number }
  | { kind: 'if'; branches: { test: ExprNode; body: StmtNode[]; line: number }[]; elseBody: StmtNode[]; line: number }
  | { kind: 'for'; targets: string[]; iter: ExprNode; body: StmtNode[]; line: number }
  | { kind: 'while'; test: ExprNode; body: StmtNode[]; line: number }
  | { kind: 'def'; name: string; params: { name: string; defaultExpr?: ExprNode }[]; body: StmtNode[]; line: number };

type ExprNode =
  | { kind: 'literal'; value: PyValue; line: number }
  | { kind: 'name'; name: string; line: number }
  | { kind: 'fstring'; template: string; line: number }
  | { kind: 'list'; items: ExprNode[]; line: number }
  | { kind: 'tuple'; items: ExprNode[]; line: number }
  | { kind: 'set'; items: ExprNode[]; line: number }
  | { kind: 'dict'; entries: [ExprNode, ExprNode][]; line: number }
  | { kind: 'unary'; op: string; operand: ExprNode; line: number }
  | { kind: 'binary'; op: string; left: ExprNode; right: ExprNode; line: number }
  | { kind: 'boolop'; op: 'and' | 'or'; left: ExprNode; right: ExprNode; line: number }
  | { kind: 'compare'; left: ExprNode; ops: string[]; comparators: ExprNode[]; line: number }
  | { kind: 'call'; callee: ExprNode; args: ExprNode[]; kwargs: { name: string; value: ExprNode }[]; line: number }
  | { kind: 'attr'; obj: ExprNode; attr: string; line: number }
  | { kind: 'subscript'; obj: ExprNode; index: ExprNode; line: number }
  | { kind: 'slice'; obj: ExprNode; start?: ExprNode; stop?: ExprNode; step?: ExprNode; line: number };

// ── PARSER ───────────────────────────────────────────────────────────────────
class Parser {
  tokens: Token[];
  pos = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  peek(offset = 0): Token {
    return this.tokens[this.pos + offset] ?? this.tokens[this.tokens.length - 1];
  }

  next(): Token {
    const t = this.peek();
    this.pos += 1;
    return t;
  }

  expect(type: TokType, value?: string): Token {
    const t = this.peek();
    if (t.type !== type || (value !== undefined && t.value !== value)) {
      throw new PythonRuntimeError(
        'SyntaxError',
        `Expected ${value ?? type}, got '${t.value || t.type}'`,
        t.line
      );
    }
    return this.next();
  }

  matchKw(word: string): boolean {
    const t = this.peek();
    if (t.type === 'NAME' && t.value === word) {
      this.next();
      return true;
    }
    return false;
  }

  parseProgram(): StmtNode[] {
    const stmts: StmtNode[] = [];
    while (this.peek().type !== 'EOF') {
      if (this.peek().type === 'NEWLINE') {
        this.next();
        continue;
      }
      stmts.push(this.parseStmt());
    }
    return stmts;
  }

  parseBlock(): StmtNode[] {
    this.expect('COLON');
    this.expect('NEWLINE');
    this.expect('INDENT');
    const body: StmtNode[] = [];
    while (this.peek().type !== 'DEDENT' && this.peek().type !== 'EOF') {
      if (this.peek().type === 'NEWLINE') {
        this.next();
        continue;
      }
      body.push(this.parseStmt());
    }
    if (this.peek().type === 'DEDENT') this.next();
    return body;
  }

  parseStmt(): StmtNode {
    const t = this.peek();
    if (t.type === 'NAME') {
      if (t.value === 'pass') { this.next(); this.consumeLineEnd(); return { kind: 'pass', line: t.line }; }
      if (t.value === 'break') { this.next(); this.consumeLineEnd(); return { kind: 'break', line: t.line }; }
      if (t.value === 'continue') { this.next(); this.consumeLineEnd(); return { kind: 'continue', line: t.line }; }
      if (t.value === 'return') {
        this.next();
        let val: ExprNode | undefined;
        if (this.peek().type !== 'NEWLINE' && this.peek().type !== 'EOF') {
          val = this.parseExpr();
        }
        this.consumeLineEnd();
        return { kind: 'return', value: val, line: t.line };
      }
      if (t.value === 'if') return this.parseIf();
      if (t.value === 'for') return this.parseFor();
      if (t.value === 'while') return this.parseWhile();
      if (t.value === 'def') return this.parseDef();
    }

    const expr = this.parseExpr();
    const nxt = this.peek();
    if (nxt.type === 'EQ') {
      this.next();
      const val = this.parseTupleOrExpr();
      this.consumeLineEnd();
      return { kind: 'assign', target: expr, value: val, line: t.line };
    }
    if (nxt.type === 'OP' && ['+=', '-=', '*=', '/=', '%=', '//=', '**='].includes(nxt.value)) {
      const op = this.next().value;
      const val = this.parseExpr();
      this.consumeLineEnd();
      return { kind: 'augassign', target: expr, op, value: val, line: t.line };
    }
    this.consumeLineEnd();
    return { kind: 'expr', expr, line: t.line };
  }

  consumeLineEnd(): void {
    if (this.peek().type === 'NEWLINE') this.next();
    else if (this.peek().type !== 'EOF' && this.peek().type !== 'DEDENT') {
      throw new PythonRuntimeError('SyntaxError', `Unexpected token '${this.peek().value}'`, this.peek().line);
    }
  }

  parseIf(): StmtNode {
    const start = this.expect('NAME', 'if');
    const test = this.parseExpr();
    const body = this.parseBlock();
    const branches = [{ test, body, line: start.line }];
    let elseBody: StmtNode[] = [];
    while (this.peek().type === 'NAME' && this.peek().value === 'elif') {
      const el = this.next();
      const eTest = this.parseExpr();
      const eBody = this.parseBlock();
      branches.push({ test: eTest, body: eBody, line: el.line });
    }
    if (this.peek().type === 'NAME' && this.peek().value === 'else') {
      this.next();
      elseBody = this.parseBlock();
    }
    return { kind: 'if', branches, elseBody, line: start.line };
  }

  parseFor(): StmtNode {
    const start = this.expect('NAME', 'for');
    const targets: string[] = [this.expect('NAME').value];
    while (this.peek().type === 'COMMA') {
      this.next();
      targets.push(this.expect('NAME').value);
    }
    this.expect('NAME', 'in');
    const iter = this.parseExpr();
    const body = this.parseBlock();
    return { kind: 'for', targets, iter, body, line: start.line };
  }

  parseWhile(): StmtNode {
    const start = this.expect('NAME', 'while');
    const test = this.parseExpr();
    const body = this.parseBlock();
    return { kind: 'while', test, body, line: start.line };
  }

  parseDef(): StmtNode {
    const start = this.expect('NAME', 'def');
    const name = this.expect('NAME').value;
    this.expect('LPAREN');
    const params: { name: string; defaultExpr?: ExprNode }[] = [];
    while (this.peek().type !== 'RPAREN') {
      const pName = this.expect('NAME').value;
      let defaultExpr: ExprNode | undefined;
      if (this.peek().type === 'EQ') {
        this.next();
        defaultExpr = this.parseExpr();
      }
      params.push({ name: pName, defaultExpr });
      if (this.peek().type === 'COMMA') this.next();
      else break;
    }
    this.expect('RPAREN');
    const body = this.parseBlock();
    return { kind: 'def', name, params, body, line: start.line };
  }

  parseTupleOrExpr(): ExprNode {
    const first = this.parseExpr();
    if (this.peek().type !== 'COMMA') return first;
    const items = [first];
    while (this.peek().type === 'COMMA') {
      this.next();
      if (this.peek().type === 'NEWLINE' || this.peek().type === 'EOF') break;
      items.push(this.parseExpr());
    }
    return { kind: 'tuple', items, line: first.line };
  }

  parseExpr(): ExprNode {
    return this.parseOr();
  }

  parseOr(): ExprNode {
    let left = this.parseAnd();
    while (this.matchKw('or')) {
      const right = this.parseAnd();
      left = { kind: 'boolop', op: 'or', left, right, line: left.line };
    }
    return left;
  }

  parseAnd(): ExprNode {
    let left = this.parseNot();
    while (this.matchKw('and')) {
      const right = this.parseNot();
      left = { kind: 'boolop', op: 'and', left, right, line: left.line };
    }
    return left;
  }

  parseNot(): ExprNode {
    const t = this.peek();
    if (this.matchKw('not')) {
      return { kind: 'unary', op: 'not', operand: this.parseNot(), line: t.line };
    }
    return this.parseCompare();
  }

  parseCompare(): ExprNode {
    const left = this.parseAdd();
    const ops: string[] = [];
    const comparators: ExprNode[] = [];
    while (true) {
      const t = this.peek();
      if (t.type === 'OP' && ['==', '!=', '<', '<=', '>', '>='].includes(t.value)) {
        ops.push(this.next().value);
        comparators.push(this.parseAdd());
      } else if (t.type === 'NAME' && t.value === 'in') {
        this.next();
        ops.push('in');
        comparators.push(this.parseAdd());
      } else if (t.type === 'NAME' && t.value === 'not' && this.peek(1).type === 'NAME' && this.peek(1).value === 'in') {
        this.next();
        this.next();
        ops.push('not in');
        comparators.push(this.parseAdd());
      } else if (t.type === 'NAME' && t.value === 'is') {
        this.next();
        if (this.matchKw('not')) {
          ops.push('is not');
        } else {
          ops.push('is');
        }
        comparators.push(this.parseAdd());
      } else {
        break;
      }
    }
    if (ops.length === 0) return left;
    return { kind: 'compare', left, ops, comparators, line: left.line };
  }

  parseAdd(): ExprNode {
    let left = this.parseMul();
    while (this.peek().type === 'OP' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.next().value;
      const right = this.parseMul();
      left = { kind: 'binary', op, left, right, line: left.line };
    }
    return left;
  }

  parseMul(): ExprNode {
    let left = this.parseUnary();
    while (this.peek().type === 'OP' && ['*', '/', '//', '%'].includes(this.peek().value)) {
      const op = this.next().value;
      const right = this.parseUnary();
      left = { kind: 'binary', op, left, right, line: left.line };
    }
    return left;
  }

  parseUnary(): ExprNode {
    const t = this.peek();
    if (t.type === 'OP' && (t.value === '-' || t.value === '+')) {
      this.next();
      return { kind: 'unary', op: t.value, operand: this.parseUnary(), line: t.line };
    }
    return this.parsePow();
  }

  parsePow(): ExprNode {
    const base = this.parsePostfix();
    if (this.peek().type === 'OP' && this.peek().value === '**') {
      this.next();
      const exp = this.parseUnary();
      return { kind: 'binary', op: '**', left: base, right: exp, line: base.line };
    }
    return base;
  }

  parsePostfix(): ExprNode {
    let node = this.parsePrimary();
    while (true) {
      const t = this.peek();
      if (t.type === 'LPAREN') {
        this.next();
        const args: ExprNode[] = [];
        const kwargs: { name: string; value: ExprNode }[] = [];
        while (this.peek().type !== 'RPAREN') {
          if (this.peek().type === 'NAME' && this.peek(1).type === 'EQ') {
            const kName = this.next().value;
            this.next();
            kwargs.push({ name: kName, value: this.parseExpr() });
          } else {
            args.push(this.parseExpr());
          }
          if (this.peek().type === 'COMMA') this.next();
          else break;
        }
        this.expect('RPAREN');
        node = { kind: 'call', callee: node, args, kwargs, line: t.line };
      } else if (t.type === 'DOT') {
        this.next();
        const attr = this.expect('NAME').value;
        node = { kind: 'attr', obj: node, attr, line: t.line };
      } else if (t.type === 'LBRACK') {
        this.next();
        if (this.peek().type === 'COLON') {
          this.next();
          const stop = this.peek().type !== 'RBRACK' && this.peek().type !== 'COLON' ? this.parseExpr() : undefined;
          let step: ExprNode | undefined;
          if (this.peek().type === 'COLON') {
            this.next();
            if (this.peek().type !== 'RBRACK') step = this.parseExpr();
          }
          this.expect('RBRACK');
          node = { kind: 'slice', obj: node, stop, step, line: t.line };
        } else {
          const first = this.parseExpr();
          if (this.peek().type === 'COLON') {
            this.next();
            const stop = this.peek().type !== 'RBRACK' && this.peek().type !== 'COLON' ? this.parseExpr() : undefined;
            let step: ExprNode | undefined;
            if (this.peek().type === 'COLON') {
              this.next();
              if (this.peek().type !== 'RBRACK') step = this.parseExpr();
            }
            this.expect('RBRACK');
            node = { kind: 'slice', obj: node, start: first, stop, step, line: t.line };
          } else {
            this.expect('RBRACK');
            node = { kind: 'subscript', obj: node, index: first, line: t.line };
          }
        }
      } else {
        break;
      }
    }
    return node;
  }

  parsePrimary(): ExprNode {
    const t = this.peek();
    if (t.type === 'NUMBER') {
      this.next();
      return { kind: 'literal', value: t.value.includes('.') ? parseFloat(t.value) : parseInt(t.value, 10), line: t.line };
    }
    if (t.type === 'STRING') {
      this.next();
      return { kind: 'literal', value: t.value, line: t.line };
    }
    if (t.type === 'FSTRING') {
      this.next();
      return { kind: 'fstring', template: t.value, line: t.line };
    }
    if (t.type === 'NAME') {
      this.next();
      if (t.value === 'True') return { kind: 'literal', value: true, line: t.line };
      if (t.value === 'False') return { kind: 'literal', value: false, line: t.line };
      if (t.value === 'None') return { kind: 'literal', value: null, line: t.line };
      return { kind: 'name', name: t.value, line: t.line };
    }
    if (t.type === 'LPAREN') {
      this.next();
      if (this.peek().type === 'RPAREN') {
        this.next();
        return { kind: 'tuple', items: [], line: t.line };
      }
      const first = this.parseExpr();
      if (this.peek().type === 'COMMA') {
        const items = [first];
        while (this.peek().type === 'COMMA') {
          this.next();
          if (this.peek().type === 'RPAREN') break;
          items.push(this.parseExpr());
        }
        this.expect('RPAREN');
        return { kind: 'tuple', items, line: t.line };
      }
      this.expect('RPAREN');
      return first;
    }
    if (t.type === 'LBRACK') {
      this.next();
      const items: ExprNode[] = [];
      while (this.peek().type !== 'RBRACK') {
        items.push(this.parseExpr());
        if (this.peek().type === 'COMMA') this.next();
        else break;
      }
      this.expect('RBRACK');
      return { kind: 'list', items, line: t.line };
    }
    if (t.type === 'LBRACE') {
      this.next();
      if (this.peek().type === 'RBRACE') {
        this.next();
        return { kind: 'dict', entries: [], line: t.line };
      }
      const first = this.parseExpr();
      if (this.peek().type === 'COLON') {
        this.next();
        const firstVal = this.parseExpr();
        const entries: [ExprNode, ExprNode][] = [[first, firstVal]];
        while (this.peek().type === 'COMMA') {
          this.next();
          if (this.peek().type === 'RBRACE') break;
          const k = this.parseExpr();
          this.expect('COLON');
          const v = this.parseExpr();
          entries.push([k, v]);
        }
        this.expect('RBRACE');
        return { kind: 'dict', entries, line: t.line };
      } else {
        const items: ExprNode[] = [first];
        while (this.peek().type === 'COMMA') {
          this.next();
          if (this.peek().type === 'RBRACE') break;
          items.push(this.parseExpr());
        }
        this.expect('RBRACE');
        return { kind: 'set', items, line: t.line };
      }
    }
    throw new PythonRuntimeError('SyntaxError', `Unexpected token '${t.value || t.type}'`, t.line);
  }
}

// ── EVALUATOR ────────────────────────────────────────────────────────────────
class Env {
  vars: Map<string, PyValue> = new Map();
  parent: Env | null;
  constructor(parent: Env | null = null) {
    this.parent = parent;
  }
  get(name: string, line: number): PyValue {
    if (this.vars.has(name)) return this.vars.get(name)!;
    if (this.parent) return this.parent.get(name, line);
    throw new PythonRuntimeError('NameError', `name '${name}' is not defined`, line);
  }
  set(name: string, value: PyValue): void {
    this.vars.set(name, value);
  }
}

type Signal =
  | { kind: 'none' }
  | { kind: 'break' }
  | { kind: 'continue' }
  | { kind: 'return'; value: PyValue };

export interface RunOptions {
  stepLimit?: number;
  signal?: AbortSignal;
  onStdout?: (text: string) => void;
  onInput?: (prompt: string) => Promise<string>;
  onLine?: (line: number) => void;
}

export interface RunResult {
  status: 'done' | 'error' | 'stopped';
  steps: number;
  elapsedMs: number;
  stdout: string[];
  errorMessage?: string;
  errorLine?: number;
}

export async function runPythonCode(source: string, opts: RunOptions = {}): Promise<RunResult> {
  const stepLimit = opts.stepLimit ?? 25000;
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let steps = 0;
  const stdoutLines: string[] = [];
  let pendingLine = '';

  const emitChunk = (chunk: string) => {
    pendingLine += chunk;
    const parts = pendingLine.split('\n');
    pendingLine = parts.pop() ?? '';
    for (const p of parts) {
      stdoutLines.push(p);
      opts.onStdout?.(p);
    }
  };

  const flushPending = () => {
    if (pendingLine.length > 0) {
      stdoutLines.push(pendingLine);
      opts.onStdout?.(pendingLine);
      pendingLine = '';
    }
  };

  const tick = async (line: number) => {
    steps += 1;
    if (opts.signal?.aborted) throw new StoppedError();
    if (steps > stepLimit) throw new LoopLimitError(stepLimit, line);
    if (opts.onLine) opts.onLine(line);
    // Yield periodically to keep browser responsive during loops
    if (steps % 400 === 0 && typeof window !== 'undefined') {
      await new Promise((r) => setTimeout(r, 0));
    }
  };

  const globalEnv = new Env(null);

  const registerBuiltin = (name: string, call: PyBuiltin['call']) => {
    globalEnv.set(name, { __pyType: 'builtin', name, call });
  };

  registerBuiltin('print', (args, kwargs) => {
    const sep = kwargs.sep !== undefined ? pyStr(kwargs.sep) : ' ';
    const end = kwargs.end !== undefined ? pyStr(kwargs.end) : '\n';
    emitChunk(args.map(pyStr).join(sep) + end);
    return null;
  });

  registerBuiltin('input', async (args) => {
    const prompt = args[0] !== undefined ? pyStr(args[0]) : '';
    if (opts.onInput) {
      const answer = await opts.onInput(prompt);
      if (opts.signal?.aborted) throw new StoppedError();
      return answer;
    }
    return '';
  });

  registerBuiltin('range', (args, _kw, line) => {
    let start = 0;
    let stop = 0;
    let step = 1;
    if (args.length === 1) stop = Math.trunc(asNumber(args[0], line));
    else if (args.length === 2) {
      start = Math.trunc(asNumber(args[0], line));
      stop = Math.trunc(asNumber(args[1], line));
    } else if (args.length === 3) {
      start = Math.trunc(asNumber(args[0], line));
      stop = Math.trunc(asNumber(args[1], line));
      step = Math.trunc(asNumber(args[2], line));
    } else {
      throw new PythonRuntimeError('TypeError', 'range() expects 1 to 3 arguments', line);
    }
    if (step === 0) throw new PythonRuntimeError('ValueError', 'range() arg 3 must not be zero', line);
    const out: PyValue[] = [];
    if (step > 0) {
      for (let i = start; i < stop; i += step) {
        out.push(i);
        if (out.length > stepLimit) throw new LoopLimitError(stepLimit, line);
      }
    } else {
      for (let i = start; i > stop; i += step) {
        out.push(i);
        if (out.length > stepLimit) throw new LoopLimitError(stepLimit, line);
      }
    }
    return out;
  });

  registerBuiltin('len', (args, _kw, line) => pyLen(args[0] ?? null, line));
  registerBuiltin('str', (args) => (args.length === 0 ? '' : pyStr(args[0])));
  registerBuiltin('int', (args, _kw, line) => {
    if (args.length === 0) return 0;
    const v = args[0];
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (typeof v === 'number') return Math.trunc(v);
    if (typeof v === 'string') {
      const n = Number(v.trim());
      if (v.trim() === '' || Number.isNaN(n)) throw new PythonRuntimeError('ValueError', `invalid literal for int(): '${v}'`, line);
      return Math.trunc(n);
    }
    throw new PythonRuntimeError('TypeError', `cannot convert ${pyTypeName(v)} to int`, line);
  });
  registerBuiltin('float', (args, _kw, line) => {
    if (args.length === 0) return 0.0;
    const v = args[0];
    if (typeof v === 'boolean') return v ? 1.0 : 0.0;
    if (typeof v === 'number') return v;
    if (typeof v === 'string') {
      const n = Number(v.trim());
      if (v.trim() === '' || Number.isNaN(n)) throw new PythonRuntimeError('ValueError', `could not convert string to float: '${v}'`, line);
      return n;
    }
    throw new PythonRuntimeError('TypeError', `cannot convert ${pyTypeName(v)} to float`, line);
  });
  registerBuiltin('bool', (args) => (args.length === 0 ? false : pyBool(args[0])));
  registerBuiltin('abs', (args, _kw, line) => Math.abs(asNumber(args[0], line)));
  registerBuiltin('round', (args, _kw, line) => {
    const n = asNumber(args[0], line);
    const digits = args[1] !== undefined ? Math.trunc(asNumber(args[1], line)) : 0;
    const factor = 10 ** digits;
    return Math.round(n * factor) / factor;
  });
  registerBuiltin('sum', (args, _kw, line) => {
    const items = toIterable(args[0] ?? [], line);
    let acc = args[1] !== undefined ? asNumber(args[1], line) : 0;
    for (const it of items) acc += asNumber(it, line);
    return acc;
  });
  registerBuiltin('min', (args, _kw, line) => {
    const items = args.length === 1 ? toIterable(args[0], line) : args;
    if (items.length === 0) throw new PythonRuntimeError('ValueError', 'min() arg is an empty sequence', line);
    return items.reduce((best, cur) => (compareLess(cur, best, line) ? cur : best));
  });
  registerBuiltin('max', (args, _kw, line) => {
    const items = args.length === 1 ? toIterable(args[0], line) : args;
    if (items.length === 0) throw new PythonRuntimeError('ValueError', 'max() arg is an empty sequence', line);
    return items.reduce((best, cur) => (compareLess(best, cur, line) ? cur : best));
  });
  registerBuiltin('type', (args) => pyTypeName(args[0] ?? null));
  registerBuiltin('list', (args, _kw, line) => (args.length === 0 ? [] : toIterable(args[0], line)));
  registerBuiltin('tuple', (args, _kw, line) => (args.length === 0 ? makeTuple([]) : makeTuple(toIterable(args[0], line))));
  registerBuiltin('set', (args, _kw, line) => (args.length === 0 ? makeSet([]) : makeSet(toIterable(args[0], line))));
  registerBuiltin('dict', (args, kwargs, line) => {
    const d = makeDict();
    if (args.length > 0) {
      const src = args[0];
      if (isDict(src)) {
        for (const [k, v] of src.entries) dictSet(d, k, v);
      } else {
        for (const pair of toIterable(src, line)) {
          const items = toIterable(pair, line);
          if (items.length !== 2) throw new PythonRuntimeError('ValueError', 'dictionary update sequence element must have length 2', line);
          dictSet(d, items[0], items[1]);
        }
      }
    }
    for (const [k, v] of Object.entries(kwargs)) dictSet(d, k, v);
    return d;
  });
  registerBuiltin('sorted', (args, kwargs, line) => {
    const items = toIterable(args[0] ?? [], line);
    const rev = kwargs.reverse ? pyBool(kwargs.reverse) : false;
    items.sort((a, b) => {
      if (pyEqual(a, b)) return 0;
      return compareLess(a, b, line) ? -1 : 1;
    });
    if (rev) items.reverse();
    return items;
  });
  registerBuiltin('reversed', (args, _kw, line) => toIterable(args[0] ?? [], line).reverse());
  registerBuiltin('enumerate', (args, _kw, line) => {
    const items = toIterable(args[0] ?? [], line);
    const start = args[1] !== undefined ? Math.trunc(asNumber(args[1], line)) : 0;
    return items.map((v, idx) => makeTuple([start + idx, v]));
  });
  registerBuiltin('zip', (args, _kw, line) => {
    const lists = args.map((a) => toIterable(a, line));
    const minLen = lists.length === 0 ? 0 : Math.min(...lists.map((l) => l.length));
    const out: PyValue[] = [];
    for (let i = 0; i < minLen; i += 1) {
      out.push(makeTuple(lists.map((l) => l[i])));
    }
    return out;
  });

  function compareLess(a: PyValue, b: PyValue, line: number): boolean {
    if (typeof a === 'number' && typeof b === 'number') return a < b;
    if (typeof a === 'string' && typeof b === 'string') return a < b;
    if (typeof a === 'boolean' || typeof b === 'boolean') {
      if ((typeof a === 'boolean' || typeof a === 'number') && (typeof b === 'boolean' || typeof b === 'number')) {
        return Number(a) < Number(b);
      }
    }
    throw new PythonRuntimeError('TypeError', `'<' not supported between ${pyTypeName(a)} and ${pyTypeName(b)}`, line);
  }

  function applyBinary(op: string, l: PyValue, r: PyValue, line: number): PyValue {
    if (op === '+') {
      if (typeof l === 'string' && typeof r === 'string') return l + r;
      if (Array.isArray(l) && Array.isArray(r)) return [...l, ...r];
      if (isTuple(l) && isTuple(r)) return makeTuple([...l.items, ...r.items]);
      return asNumber(l, line) + asNumber(r, line);
    }
    if (op === '-') {
      if (isSet(l) && isSet(r)) return makeSet(l.items.filter((x) => !setHas(r, x)));
      return asNumber(l, line) - asNumber(r, line);
    }
    if (op === '*') {
      if (typeof l === 'string' && typeof r === 'number') return l.repeat(Math.max(0, Math.trunc(r)));
      if (typeof l === 'number' && typeof r === 'string') return r.repeat(Math.max(0, Math.trunc(l)));
      if (Array.isArray(l) && typeof r === 'number') {
        const out: PyValue[] = [];
        for (let i = 0; i < Math.trunc(r); i += 1) out.push(...l);
        return out;
      }
      return asNumber(l, line) * asNumber(r, line);
    }
    if (op === '/') {
      const b = asNumber(r, line);
      if (b === 0) throw new PythonRuntimeError('ZeroDivisionError', 'division by zero', line);
      return asNumber(l, line) / b;
    }
    if (op === '//') {
      const b = asNumber(r, line);
      if (b === 0) throw new PythonRuntimeError('ZeroDivisionError', 'integer division or modulo by zero', line);
      return Math.floor(asNumber(l, line) / b);
    }
    if (op === '%') {
      return pyMod(asNumber(l, line), asNumber(r, line), line);
    }
    if (op === '**') {
      return asNumber(l, line) ** asNumber(r, line);
    }
    throw new PythonRuntimeError('SyntaxError', `Unsupported operator '${op}'`, line);
  }

  function applyCompare(op: string, l: PyValue, r: PyValue, line: number): boolean {
    if (op === '==') return pyEqual(l, r);
    if (op === '!=') return !pyEqual(l, r);
    if (op === 'is') return pyIs(l, r);
    if (op === 'is not') return !pyIs(l, r);
    if (op === '<') return compareLess(l, r, line);
    if (op === '<=') return compareLess(l, r, line) || pyEqual(l, r);
    if (op === '>') return compareLess(r, l, line);
    if (op === '>=') return compareLess(r, l, line) || pyEqual(l, r);
    if (op === 'in' || op === 'not in') {
      let found = false;
      if (typeof r === 'string') found = r.includes(pyStr(l));
      else if (Array.isArray(r)) found = r.some((x) => pyEqual(x, l));
      else if (isTuple(r)) found = r.items.some((x) => pyEqual(x, l));
      else if (isSet(r)) found = setHas(r, l);
      else if (isDict(r)) found = dictFindIndex(r, l) !== -1;
      else throw new PythonRuntimeError('TypeError', `argument of type ${pyTypeName(r)} is not iterable`, line);
      return op === 'in' ? found : !found;
    }
    return false;
  }

  function resolveAttr(obj: PyValue, attr: string, line: number): PyValue {
    if (Array.isArray(obj)) {
      if (attr === 'append') return { __pyType: 'builtin', name: 'append', call: (a) => { obj.push(a[0] ?? null); return null; } };
      if (attr === 'extend') return { __pyType: 'builtin', name: 'extend', call: (a) => { obj.push(...toIterable(a[0] ?? [], line)); return null; } };
      if (attr === 'pop') return { __pyType: 'builtin', name: 'pop', call: (a) => {
        if (obj.length === 0) throw new PythonRuntimeError('IndexError', 'pop from empty list', line);
        if (a.length === 0) return obj.pop()!;
        let idx = Math.trunc(asNumber(a[0], line));
        if (idx < 0) idx += obj.length;
        return obj.splice(idx, 1)[0] ?? null;
      }};
      if (attr === 'insert') return { __pyType: 'builtin', name: 'insert', call: (a) => {
        const idx = Math.trunc(asNumber(a[0], line));
        obj.splice(idx, 0, a[1] ?? null);
        return null;
      }};
      if (attr === 'remove') return { __pyType: 'builtin', name: 'remove', call: (a) => {
        const idx = obj.findIndex((x) => pyEqual(x, a[0] ?? null));
        if (idx === -1) throw new PythonRuntimeError('ValueError', 'list.remove(x): x not in list', line);
        obj.splice(idx, 1);
        return null;
      }};
      if (attr === 'clear') return { __pyType: 'builtin', name: 'clear', call: () => { obj.length = 0; return null; } };
      if (attr === 'sort') return { __pyType: 'builtin', name: 'sort', call: (_a, kw) => {
        obj.sort((x, y) => (pyEqual(x, y) ? 0 : compareLess(x, y, line) ? -1 : 1));
        if (kw.reverse && pyBool(kw.reverse)) obj.reverse();
        return null;
      }};
      if (attr === 'reverse') return { __pyType: 'builtin', name: 'reverse', call: () => { obj.reverse(); return null; } };
      if (attr === 'count') return { __pyType: 'builtin', name: 'count', call: (a) => obj.filter((x) => pyEqual(x, a[0] ?? null)).length };
      if (attr === 'index') return { __pyType: 'builtin', name: 'index', call: (a) => {
        const idx = obj.findIndex((x) => pyEqual(x, a[0] ?? null));
        if (idx === -1) throw new PythonRuntimeError('ValueError', 'x is not in list', line);
        return idx;
      }};
    }
    if (isSet(obj)) {
      if (attr === 'add') return { __pyType: 'builtin', name: 'add', call: (a) => { setAdd(obj, a[0] ?? null); return null; } };
      if (attr === 'discard') return { __pyType: 'builtin', name: 'discard', call: (a) => { setDiscard(obj, a[0] ?? null); return null; } };
      if (attr === 'remove') return { __pyType: 'builtin', name: 'remove', call: (a) => {
        if (!setDiscard(obj, a[0] ?? null)) throw new PythonRuntimeError('KeyError', pyRepr(a[0] ?? null), line);
        return null;
      }};
      if (attr === 'clear') return { __pyType: 'builtin', name: 'clear', call: () => { obj.items = []; return null; } };
      if (attr === 'union') return { __pyType: 'builtin', name: 'union', call: (a) => makeSet([...obj.items, ...toIterable(a[0] ?? [], line)]) };
      if (attr === 'intersection') return { __pyType: 'builtin', name: 'intersection', call: (a) => {
        const other = makeSet(toIterable(a[0] ?? [], line));
        return makeSet(obj.items.filter((x) => setHas(other, x)));
      }};
      if (attr === 'difference') return { __pyType: 'builtin', name: 'difference', call: (a) => {
        const other = makeSet(toIterable(a[0] ?? [], line));
        return makeSet(obj.items.filter((x) => !setHas(other, x)));
      }};
    }
    if (isDict(obj)) {
      if (attr === 'keys') return { __pyType: 'builtin', name: 'keys', call: () => obj.entries.map(([k]) => k) };
      if (attr === 'values') return { __pyType: 'builtin', name: 'values', call: () => obj.entries.map(([, v]) => v) };
      if (attr === 'items') return { __pyType: 'builtin', name: 'items', call: () => obj.entries.map(([k, v]) => makeTuple([k, v])) };
      if (attr === 'get') return { __pyType: 'builtin', name: 'get', call: (a) => {
        const hit = dictGet(obj, a[0] ?? null);
        return hit !== undefined ? hit : (a[1] ?? null);
      }};
      if (attr === 'pop') return { __pyType: 'builtin', name: 'pop', call: (a) => {
        const idx = dictFindIndex(obj, a[0] ?? null);
        if (idx === -1) {
          if (a.length > 1) return a[1];
          throw new PythonRuntimeError('KeyError', pyRepr(a[0] ?? null), line);
        }
        return obj.entries.splice(idx, 1)[0][1];
      }};
      if (attr === 'clear') return { __pyType: 'builtin', name: 'clear', call: () => { obj.entries = []; return null; } };
    }
    if (typeof obj === 'string') {
      if (attr === 'upper') return { __pyType: 'builtin', name: 'upper', call: () => obj.toUpperCase() };
      if (attr === 'lower') return { __pyType: 'builtin', name: 'lower', call: () => obj.toLowerCase() };
      if (attr === 'strip') return { __pyType: 'builtin', name: 'strip', call: () => obj.trim() };
      if (attr === 'title') return { __pyType: 'builtin', name: 'title', call: () => obj.replace(/\b\w/g, (c) => c.toUpperCase()) };
      if (attr === 'split') return { __pyType: 'builtin', name: 'split', call: (a) => (a.length === 0 ? obj.trim().split(/\s+/).filter(Boolean) : obj.split(pyStr(a[0]))) };
      if (attr === 'join') return { __pyType: 'builtin', name: 'join', call: (a) => toIterable(a[0] ?? [], line).map(pyStr).join(obj) };
      if (attr === 'replace') return { __pyType: 'builtin', name: 'replace', call: (a) => obj.split(pyStr(a[0])).join(pyStr(a[1])) };
      if (attr === 'startswith') return { __pyType: 'builtin', name: 'startswith', call: (a) => obj.startsWith(pyStr(a[0])) };
      if (attr === 'endswith') return { __pyType: 'builtin', name: 'endswith', call: (a) => obj.endsWith(pyStr(a[0])) };
      if (attr === 'find') return { __pyType: 'builtin', name: 'find', call: (a) => obj.indexOf(pyStr(a[0])) };
      if (attr === 'count') return { __pyType: 'builtin', name: 'count', call: (a) => obj.split(pyStr(a[0])).length - 1 };
    }
    throw new PythonRuntimeError('AttributeError', `${pyTypeName(obj)} object has no attribute '${attr}'`, line);
  }

  async function evalFString(template: string, env: Env, line: number): Promise<string> {
    let out = '';
    let i = 0;
    while (i < template.length) {
      const ch = template[i];
      if (ch === '{') {
        if (template[i + 1] === '{') { out += '{'; i += 2; continue; }
        let depth = 1;
        let j = i + 1;
        while (j < template.length && depth > 0) {
          if (template[j] === '{') depth += 1;
          else if (template[j] === '}') depth -= 1;
          j += 1;
        }
        if (depth !== 0) throw new PythonRuntimeError('SyntaxError', "f-string: expecting '}'", line);
        const inner = template.slice(i + 1, j - 1);
        // Optional format spec (e.g., x:.2f)
        let exprSrc = inner;
        let fmtSpec = '';
        const colonIdx = findTopLevelColon(inner);
        if (colonIdx !== -1) {
          exprSrc = inner.slice(0, colonIdx);
          fmtSpec = inner.slice(colonIdx + 1).trim();
        }
        const subTokens = lex(exprSrc.trim());
        const subParser = new Parser(subTokens);
        const subExpr = subParser.parseExpr();
        const val = await evalExpr(subExpr, env);
        if (fmtSpec && typeof val === 'number') {
          const m = fmtSpec.match(/^\.(\d+)f$/);
          if (m) out += val.toFixed(parseInt(m[1], 10));
          else out += pyStr(val);
        } else {
          out += pyStr(val);
        }
        i = j;
      } else if (ch === '}' && template[i + 1] === '}') {
        out += '}';
        i += 2;
      } else {
        out += ch;
        i += 1;
      }
    }
    return out;
  }

  function findTopLevelColon(src: string): number {
    let depth = 0;
    for (let i = 0; i < src.length; i += 1) {
      const c = src[i];
      if (c === '(' || c === '[' || c === '{') depth += 1;
      else if (c === ')' || c === ']' || c === '}') depth -= 1;
      else if (c === ':' && depth === 0) return i;
    }
    return -1;
  }

  async function evalExpr(node: ExprNode, env: Env): Promise<PyValue> {
    if (opts.signal?.aborted) throw new StoppedError();
    switch (node.kind) {
      case 'literal':
        return node.value;
      case 'name':
        return env.get(node.name, node.line);
      case 'fstring':
        return evalFString(node.template, env, node.line);
      case 'list': {
        const items: PyValue[] = [];
        for (const it of node.items) items.push(await evalExpr(it, env));
        return items;
      }
      case 'tuple': {
        const items: PyValue[] = [];
        for (const it of node.items) items.push(await evalExpr(it, env));
        return makeTuple(items);
      }
      case 'set': {
        const items: PyValue[] = [];
        for (const it of node.items) items.push(await evalExpr(it, env));
        return makeSet(items);
      }
      case 'dict': {
        const entries: [PyValue, PyValue][] = [];
        for (const [k, v] of node.entries) {
          entries.push([await evalExpr(k, env), await evalExpr(v, env)]);
        }
        return makeDict(entries);
      }
      case 'unary': {
        const v = await evalExpr(node.operand, env);
        if (node.op === 'not') return !pyBool(v);
        if (node.op === '-') return -asNumber(v, node.line);
        if (node.op === '+') return +asNumber(v, node.line);
        return v;
      }
      case 'binary': {
        const l = await evalExpr(node.left, env);
        const r = await evalExpr(node.right, env);
        return applyBinary(node.op, l, r, node.line);
      }
      case 'boolop': {
        const l = await evalExpr(node.left, env);
        if (node.op === 'and') return pyBool(l) ? evalExpr(node.right, env) : l;
        return pyBool(l) ? l : evalExpr(node.right, env);
      }
      case 'compare': {
        let cur = await evalExpr(node.left, env);
        for (let i = 0; i < node.ops.length; i += 1) {
          const nxt = await evalExpr(node.comparators[i], env);
          if (!applyCompare(node.ops[i], cur, nxt, node.line)) return false;
          cur = nxt;
        }
        return true;
      }
      case 'attr': {
        const obj = await evalExpr(node.obj, env);
        return resolveAttr(obj, node.attr, node.line);
      }
      case 'subscript': {
        const obj = await evalExpr(node.obj, env);
        const idx = await evalExpr(node.index, env);
        if (isDict(obj)) {
          const hit = dictGet(obj, idx);
          if (hit === undefined) throw new PythonRuntimeError('KeyError', pyRepr(idx), node.line);
          return hit;
        }
        if (typeof obj === 'string') {
          let i = Math.trunc(asNumber(idx, node.line));
          if (i < 0) i += obj.length;
          if (i < 0 || i >= obj.length) throw new PythonRuntimeError('IndexError', 'string index out of range', node.line);
          return obj[i];
        }
        if (Array.isArray(obj)) {
          let i = Math.trunc(asNumber(idx, node.line));
          if (i < 0) i += obj.length;
          if (i < 0 || i >= obj.length) throw new PythonRuntimeError('IndexError', 'list index out of range', node.line);
          return obj[i];
        }
        if (isTuple(obj)) {
          let i = Math.trunc(asNumber(idx, node.line));
          if (i < 0) i += obj.items.length;
          if (i < 0 || i >= obj.items.length) throw new PythonRuntimeError('IndexError', 'tuple index out of range', node.line);
          return obj.items[i];
        }
        throw new PythonRuntimeError('TypeError', `${pyTypeName(obj)} object is not subscriptable`, node.line);
      }
      case 'slice': {
        const obj = await evalExpr(node.obj, env);
        const startVal = node.start ? Math.trunc(asNumber(await evalExpr(node.start, env), node.line)) : undefined;
        const stopVal = node.stop ? Math.trunc(asNumber(await evalExpr(node.stop, env), node.line)) : undefined;
        const stepVal = node.step ? Math.trunc(asNumber(await evalExpr(node.step, env), node.line)) : 1;
        if (stepVal === 0) throw new PythonRuntimeError('ValueError', 'slice step cannot be zero', node.line);
        const seq = typeof obj === 'string' ? [...obj] : Array.isArray(obj) ? obj : isTuple(obj) ? obj.items : null;
        if (!seq) throw new PythonRuntimeError('TypeError', `${pyTypeName(obj)} object is not subscriptable`, node.line);
        const n = seq.length;
        const norm = (x: number) => (x < 0 ? Math.max(0, n + x) : Math.min(n, x));
        const out: PyValue[] = [];
        if (stepVal > 0) {
          const s = startVal === undefined ? 0 : norm(startVal);
          const e = stopVal === undefined ? n : norm(stopVal);
          for (let i = s; i < e; i += stepVal) out.push(seq[i]);
        } else {
          const s = startVal === undefined ? n - 1 : (startVal < 0 ? n + startVal : Math.min(n - 1, startVal));
          const e = stopVal === undefined ? -1 : (stopVal < 0 ? n + stopVal : stopVal);
          for (let i = s; i > e; i += stepVal) if (i >= 0 && i < n) out.push(seq[i]);
        }
        if (typeof obj === 'string') return out.join('');
        if (isTuple(obj)) return makeTuple(out);
        return out;
      }
      case 'call': {
        const callee = await evalExpr(node.callee, env);
        const args: PyValue[] = [];
        for (const a of node.args) args.push(await evalExpr(a, env));
        const kwargs: Record<string, PyValue> = {};
        for (const kw of node.kwargs) kwargs[kw.name] = await evalExpr(kw.value, env);

        if (isBuiltin(callee)) {
          return await callee.call(args, kwargs, node.line);
        }
        if (isFunc(callee)) {
          await tick(node.line);
          const local = new Env(callee.closure);
          for (let i = 0; i < callee.params.length; i += 1) {
            const p = callee.params[i];
            if (i < args.length) local.set(p.name, args[i]);
            else if (kwargs[p.name] !== undefined) local.set(p.name, kwargs[p.name]);
            else if (p.defaultExpr) local.set(p.name, await evalExpr(p.defaultExpr, callee.closure));
            else throw new PythonRuntimeError('TypeError', `${callee.name}() missing required argument '${p.name}'`, node.line);
          }
          const sig = await execBlock(callee.body, local);
          if (sig.kind === 'return') return sig.value;
          return null;
        }
        throw new PythonRuntimeError('TypeError', `${pyTypeName(callee)} object is not callable`, node.line);
      }
    }
  }

  async function assignTarget(target: ExprNode, value: PyValue, env: Env, line: number): Promise<void> {
    if (target.kind === 'name') {
      env.set(target.name, value);
      return;
    }
    if (target.kind === 'subscript') {
      const obj = await evalExpr(target.obj, env);
      const idx = await evalExpr(target.index, env);
      if (isDict(obj)) {
        dictSet(obj, idx, value);
        return;
      }
      if (Array.isArray(obj)) {
        let i = Math.trunc(asNumber(idx, line));
        if (i < 0) i += obj.length;
        if (i < 0 || i >= obj.length) throw new PythonRuntimeError('IndexError', 'list assignment index out of range', line);
        obj[i] = value;
        return;
      }
      throw new PythonRuntimeError('TypeError', `${pyTypeName(obj)} object does not support item assignment`, line);
    }
    if (target.kind === 'tuple' || target.kind === 'list') {
      const vals = toIterable(value, line);
      if (vals.length !== target.items.length) {
        throw new PythonRuntimeError('ValueError', `cannot unpack ${vals.length} values into ${target.items.length} targets`, line);
      }
      for (let i = 0; i < target.items.length; i += 1) {
        await assignTarget(target.items[i], vals[i], env, line);
      }
      return;
    }
    throw new PythonRuntimeError('SyntaxError', 'cannot assign to expression', line);
  }

  async function execBlock(stmts: StmtNode[], env: Env): Promise<Signal> {
    for (const stmt of stmts) {
      await tick(stmt.line);
      switch (stmt.kind) {
        case 'pass':
          break;
        case 'break':
          return { kind: 'break' };
        case 'continue':
          return { kind: 'continue' };
        case 'return':
          return { kind: 'return', value: stmt.value ? await evalExpr(stmt.value, env) : null };
        case 'expr':
          await evalExpr(stmt.expr, env);
          break;
        case 'assign': {
          const val = await evalExpr(stmt.value, env);
          await assignTarget(stmt.target, val, env, stmt.line);
          break;
        }
        case 'augassign': {
          const baseOp = stmt.op.slice(0, -1);
          const cur = await evalExpr(stmt.target, env);
          const rhs = await evalExpr(stmt.value, env);
          const updated = applyBinary(baseOp, cur, rhs, stmt.line);
          await assignTarget(stmt.target, updated, env, stmt.line);
          break;
        }
        case 'if': {
          let ran = false;
          for (const br of stmt.branches) {
            if (pyBool(await evalExpr(br.test, env))) {
              const sig = await execBlock(br.body, env);
              if (sig.kind !== 'none') return sig;
              ran = true;
              break;
            }
          }
          if (!ran && stmt.elseBody.length > 0) {
            const sig = await execBlock(stmt.elseBody, env);
            if (sig.kind !== 'none') return sig;
          }
          break;
        }
        case 'for': {
          const items = toIterable(await evalExpr(stmt.iter, env), stmt.line);
          for (const item of items) {
            await tick(stmt.line);
            if (stmt.targets.length === 1) {
              env.set(stmt.targets[0], item);
            } else {
              const unpacked = toIterable(item, stmt.line);
              if (unpacked.length !== stmt.targets.length) {
                throw new PythonRuntimeError('ValueError', `cannot unpack ${unpacked.length} values into ${stmt.targets.length} targets`, stmt.line);
              }
              stmt.targets.forEach((name, i) => env.set(name, unpacked[i]));
            }
            const sig = await execBlock(stmt.body, env);
            if (sig.kind === 'break') break;
            if (sig.kind === 'continue') continue;
            if (sig.kind === 'return') return sig;
          }
          break;
        }
        case 'while': {
          while (pyBool(await evalExpr(stmt.test, env))) {
            await tick(stmt.line);
            const sig = await execBlock(stmt.body, env);
            if (sig.kind === 'break') break;
            if (sig.kind === 'continue') continue;
            if (sig.kind === 'return') return sig;
          }
          break;
        }
        case 'def': {
          const fn: PyFunction = {
            __pyType: 'function',
            name: stmt.name,
            params: stmt.params,
            body: stmt.body,
            closure: env,
          };
          env.set(stmt.name, fn);
          break;
        }
      }
    }
    return { kind: 'none' };
  }

  try {
    const tokens = lex(source);
    const parser = new Parser(tokens);
    const ast = parser.parseProgram();
    await execBlock(ast, globalEnv);
    flushPending();
    const elapsedMs = Math.max(0, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - started));
    return { status: 'done', steps, elapsedMs, stdout: stdoutLines };
  } catch (err) {
    flushPending();
    const elapsedMs = Math.max(0, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - started));
    if (err instanceof StoppedError) {
      return { status: 'stopped', steps, elapsedMs, stdout: stdoutLines };
    }
    if (err instanceof PythonRuntimeError) {
      return {
        status: 'error',
        steps,
        elapsedMs,
        stdout: stdoutLines,
        errorMessage: `${err.message} (line ${err.line})`,
        errorLine: err.line,
      };
    }
    return {
      status: 'error',
      steps,
      elapsedMs,
      stdout: stdoutLines,
      errorMessage: err instanceof Error ? err.message : String(err),
      errorLine: 1,
    };
  }
}
