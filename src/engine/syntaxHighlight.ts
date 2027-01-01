export type TokenKind =
  | 'keyword'
  | 'literal'
  | 'number'
  | 'string'
  | 'interp'
  | 'builtin'
  | 'ident'
  | 'operator'
  | 'comment'
  | 'plain';

export interface HighlightToken {
  kind: TokenKind;
  text: string;
}

const KEYWORDS = new Set([
  'for', 'in', 'while', 'if', 'elif', 'else', 'def', 'return',
  'break', 'continue', 'pass', 'and', 'or', 'not', 'is',
]);

const LITERALS = new Set(['True', 'False', 'None']);

const BUILTINS = new Set([
  'print', 'input', 'range', 'len', 'str', 'int', 'float', 'bool',
  'abs', 'round', 'sum', 'min', 'max', 'type', 'list', 'tuple', 'set', 'dict',
  'append', 'add', 'discard', 'remove', 'keys', 'values', 'items', 'get',
  'sorted', 'reversed', 'enumerate', 'zip', 'pop', 'upper', 'lower', 'strip', 'split', 'join', 'replace',
]);

export const TOKEN_STYLES: Record<TokenKind, { color: string; fontWeight?: number; fontStyle?: 'italic' | 'normal' }> = {
  keyword: { color: '#d2a8ff', fontWeight: 600 },
  literal: { color: '#f0c078', fontWeight: 600 },
  number: { color: '#f0c078' },
  string: { color: '#6ee7b7' },
  interp: { color: '#8ec0e8' },
  builtin: { color: '#8ec0e8' },
  ident: { color: '#f8f1e5' },
  operator: { color: '#dfd3c3' },
  comment: { color: '#a5998c', fontStyle: 'italic' },
  plain: { color: '#f8f1e5' },
};

export function tokenizePythonLine(line: string): HighlightToken[] {
  const tokens: HighlightToken[] = [];
  let i = 0;
  const n = line.length;

  while (i < n) {
    const ch = line[i];

    // Comment
    if (ch === '#') {
      tokens.push({ kind: 'comment', text: line.slice(i) });
      break;
    }

      // f-string
      if ((ch === 'f' || ch === 'F') && (line[i + 1] === '"' || line[i + 1] === "'")) {
        const quote = line[i + 1];
        let j = i + 2;
        let buf = line.slice(i, j);
        while (j < n && line[j] !== quote) {
          if (line[j] === '\\' && j + 1 < n) {
            buf += line.slice(j, j + 2);
            j += 2;
            continue;
          }
          if (line[j] === '{' && line[j + 1] !== '{') {
            if (buf) {
              tokens.push({ kind: 'string', text: buf });
              buf = '';
            }
            let depth = 1;
            let k = j + 1;
            while (k < n && depth > 0) {
              if (line[k] === '{') depth += 1;
              else if (line[k] === '}') depth -= 1;
              k += 1;
            }
            tokens.push({ kind: 'interp', text: line.slice(j, k) });
            j = k;
            continue;
          }
          buf += line[j];
          j += 1;
        }
        if (j < n && line[j] === quote) {
          buf += quote;
          j += 1;
        }
        if (buf) tokens.push({ kind: 'string', text: buf });
        i = j;
        continue;
      }

    // Normal string
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let j = i + 1;
      while (j < n && line[j] !== quote) {
        if (line[j] === '\\' && j + 1 < n) j += 2;
        else j += 1;
      }
      if (j < n) j += 1;
      tokens.push({ kind: 'string', text: line.slice(i, j) });
      i = j;
      continue;
    }

    // Number
    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < n && /[0-9._]/.test(line[j])) j += 1;
      tokens.push({ kind: 'number', text: line.slice(i, j) });
      i = j;
      continue;
    }

    // Identifier / Keyword / Builtin
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_]/.test(line[j])) j += 1;
      const word = line.slice(i, j);
      if (KEYWORDS.has(word)) {
        tokens.push({ kind: 'keyword', text: word });
      } else if (LITERALS.has(word)) {
        tokens.push({ kind: 'literal', text: word });
      } else if (BUILTINS.has(word)) {
        tokens.push({ kind: 'builtin', text: word });
      } else {
        tokens.push({ kind: 'ident', text: word });
      }
      i = j;
      continue;
    }

    // Whitespace
    if (/\s/.test(ch)) {
      let j = i;
      while (j < n && /\s/.test(line[j])) j += 1;
      tokens.push({ kind: 'plain', text: line.slice(i, j) });
      i = j;
      continue;
    }

    // Operators / punctuation
    tokens.push({ kind: 'operator', text: ch });
    i += 1;
  }

  return tokens;
}
