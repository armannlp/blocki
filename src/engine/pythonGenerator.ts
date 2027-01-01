import type { BlockNode, CodeIssue, GeneratedCode } from '../types/blocks';

function pyString(s: string): string {
  const escaped = s
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');
  return `"${escaped}"`;
}

function pyFString(template: string): string {
  const escaped = template.replace(/"/g, '\\"').replace(/\n/g, '\\n');
  return `f"${escaped}"`;
}

function sanitizeIdent(raw: string | undefined, fallback = 'x'): string {
  const cleaned = (raw ?? '').trim().replace(/[^A-Za-z0-9_]/g, '_');
  if (!cleaned) return fallback;
  if (/^[0-9]/.test(cleaned)) return `_${cleaned}`;
  return cleaned;
}

function parseNumberText(raw: string | undefined, fallback: string): string {
  const t = (raw ?? '').trim();
  if (!t) return fallback;
  if (/^-?\d+(\.\d+)?$/.test(t)) return t;
  return fallback;
}

export function generatePython(blocks: BlockNode[]): GeneratedCode {
  const lines: string[] = [];
  const lineMap: Record<string, number[]> = {};
  const issues: CodeIssue[] = [];

  const markLine = (blockId: string, lineNumber: number) => {
    if (!lineMap[blockId]) lineMap[blockId] = [];
    if (!lineMap[blockId].includes(lineNumber)) {
      lineMap[blockId].push(lineNumber);
    }
  };

  const emitLine = (text: string, indent: number, ownerIds: string[]) => {
    const pad = '    '.repeat(indent);
    const lineNum = lines.length + 1;
    lines.push(pad + text);
    for (const id of ownerIds) {
      markLine(id, lineNum);
    }
    return lineNum;
  };

  const addIssue = (
    blockId: string,
    severity: 'warning' | 'error',
    messageEn: string,
    messageFa: string,
    line?: number
  ) => {
    issues.push({ blockId, severity, messageEn, messageFa, line });
  };

  const emitExpr = (node: BlockNode | null | undefined, lineHint: number, owners: string[]): string => {
    if (!node) return '';
    const nextOwners = [...owners, node.id];
    markLine(node.id, lineHint);

    const slotExpr = (key: string, fallback: string, warnMissing?: string): string => {
      const child = node.slots[key];
      if (!child) {
        if (warnMissing) {
          addIssue(
            node.id,
            'warning',
            `Missing ${warnMissing} slot in ${node.kind}.`,
            `خانه ضروری ${warnMissing} در بلوک ${node.kind} خالی است.`,
            lineHint
          );
        }
        return fallback;
      }
      return emitExpr(child, lineHint, nextOwners);
    };

    switch (node.kind) {
      case 'expr_var':
        return sanitizeIdent(node.fields.name, 'x');
      case 'expr_none':
        return 'None';
      case 'expr_number':
        return parseNumberText(node.fields.value, '0');
      case 'expr_string':
        return pyString(node.fields.value ?? '');
      case 'expr_fstring':
        return pyFString(node.fields.template ?? '');
      case 'expr_input':
        return `input(${pyString(node.fields.prompt ?? '')})`;
      case 'bool_literal':
        return node.fields.value === 'False' ? 'False' : 'True';
      case 'bool_compare': {
        const op = node.fields.op || '==';
        const left = slotExpr('left', '0', 'left value');
        const right = slotExpr('right', '0', 'right value');
        return `${left} ${op} ${right}`;
      }
      case 'bool_is': {
        const op = node.fields.op === 'is not' ? 'is not' : 'is';
        const left = slotExpr('left', 'None', 'left value');
        const right = slotExpr('right', 'None', 'right value');
        return `${left} ${op} ${right}`;
      }
      case 'bool_logic': {
        const op = node.fields.op === 'or' ? 'or' : 'and';
        const left = slotExpr('left', 'True', 'left condition');
        const right = slotExpr('right', 'True', 'right condition');
        return `(${left} ${op} ${right})`;
      }
      case 'bool_not': {
        const val = slotExpr('value', 'False', 'condition');
        return `not (${val})`;
      }
      case 'expr_math': {
        const op = node.fields.op || '+';
        const left = slotExpr('left', '0', 'left number');
        const right = slotExpr('right', '0', 'right number');
        return `(${left} ${op} ${right})`;
      }
      case 'expr_concat': {
        const left = slotExpr('left', '""', 'left text');
        const right = slotExpr('right', '""', 'right text');
        return `${left} + ${right}`;
      }
      case 'expr_builtin': {
        const fn = node.fields.fn || 'len';
        const arg = slotExpr('arg', '0', 'argument');
        return `${fn}(${arg})`;
      }
      case 'expr_list': {
        const items = (node.items ?? []).filter(Boolean).map((it) => emitExpr(it, lineHint, nextOwners));
        return `[${items.join(', ')}]`;
      }
      case 'expr_tuple': {
        const items = (node.items ?? []).filter(Boolean).map((it) => emitExpr(it, lineHint, nextOwners));
        if (items.length === 1) return `(${items[0]},)`;
        return `(${items.join(', ')})`;
      }
      case 'expr_set': {
        const items = (node.items ?? []).filter(Boolean).map((it) => emitExpr(it, lineHint, nextOwners));
        if (items.length === 0) return 'set()';
        return `{${items.join(', ')}}`;
      }
      case 'expr_dict': {
        const pairs = (node.pairs ?? [])
          .filter((p) => p.key || p.value)
          .map((p) => `${emitExpr(p.key, lineHint, nextOwners) || '""'}: ${emitExpr(p.value, lineHint, nextOwners) || 'None'}`);
        return `{${pairs.join(', ')}}`;
      }
      case 'expr_list_get': {
        const name = sanitizeIdent(node.fields.name, 'items');
        const idx = slotExpr('index', '0', 'index');
        return `${name}[${idx}]`;
      }
      case 'expr_dict_get': {
        const name = sanitizeIdent(node.fields.name, 'user');
        const key = slotExpr('key', '""', 'key');
        return `${name}[${key}]`;
      }
      case 'expr_dict_method': {
        const name = sanitizeIdent(node.fields.name, 'user');
        const method = node.fields.method || 'keys';
        return `${name}.${method}()`;
      }
      default:
        return 'None';
    }
  };

  const emitBody = (children: BlockNode[] | undefined, indent: number, ctx: { inLoop: boolean; inFunc: boolean }, ownerId: string) => {
    if (!children || children.length === 0) {
      emitLine('pass # add blocks inside', indent, [ownerId]);
      return;
    }
    for (const child of children) {
      emitStmt(child, indent, ctx);
    }
  };

  const emitStmt = (node: BlockNode, indent: number, ctx: { inLoop: boolean; inFunc: boolean }) => {
    const lineNum = lines.length + 1;
    const owners = [node.id];

    const slotExpr = (key: string, fallback: string, warnMissing?: string): string => {
      const child = node.slots[key];
      if (!child) {
        if (warnMissing) {
          addIssue(
            node.id,
            'warning',
            `Empty required ${warnMissing} slot.`,
            `خانه ضروری ${warnMissing} خالی است.`,
            lineNum
          );
        }
        return fallback;
      }
      return emitExpr(child, lineNum, owners);
    };

    switch (node.kind) {
      case 'var_set_int': {
        const name = sanitizeIdent(node.fields.name, 'score');
        const val = parseNumberText(node.fields.value, '0');
        emitLine(`${name} = ${val}`, indent, owners);
        break;
      }
      case 'var_set_float': {
        const name = sanitizeIdent(node.fields.name, 'price');
        let val = parseNumberText(node.fields.value, '0.0');
        if (!val.includes('.')) val = `${val}.0`;
        emitLine(`${name} = ${val}`, indent, owners);
        break;
      }
      case 'var_set_str': {
        const name = sanitizeIdent(node.fields.name, 'name');
        emitLine(`${name} = ${pyString(node.fields.value ?? '')}`, indent, owners);
        break;
      }
      case 'var_set_bool': {
        const name = sanitizeIdent(node.fields.name, 'is_ready');
        const val = node.fields.value === 'False' ? 'False' : 'True';
        emitLine(`${name} = ${val}`, indent, owners);
        break;
      }
      case 'var_set_list': {
        const name = sanitizeIdent(node.fields.name, 'items');
        const items = (node.items ?? []).filter(Boolean).map((it) => emitExpr(it, lineNum, owners));
        emitLine(`${name} = [${items.join(', ')}]`, indent, owners);
        break;
      }
      case 'var_set_tuple': {
        const name = sanitizeIdent(node.fields.name, 'point');
        const items = (node.items ?? []).filter(Boolean).map((it) => emitExpr(it, lineNum, owners));
        const rhs = items.length === 1 ? `(${items[0]},)` : `(${items.join(', ')})`;
        emitLine(`${name} = ${rhs}`, indent, owners);
        break;
      }
      case 'var_set_set': {
        const name = sanitizeIdent(node.fields.name, 'tags');
        const items = (node.items ?? []).filter(Boolean).map((it) => emitExpr(it, lineNum, owners));
        emitLine(`${name} = ${items.length === 0 ? 'set()' : `{${items.join(', ')}}`}`, indent, owners);
        break;
      }
      case 'var_set_dict': {
        const name = sanitizeIdent(node.fields.name, 'user');
        const pairs = (node.pairs ?? [])
          .filter((p) => p.key || p.value)
          .map((p) => `${emitExpr(p.key, lineNum, owners) || '""'}: ${emitExpr(p.value, lineNum, owners) || 'None'}`);
        emitLine(`${name} = {${pairs.join(', ')}}`, indent, owners);
        break;
      }
      case 'var_set_expr': {
        const name = sanitizeIdent(node.fields.name, 'result');
        const val = slotExpr('value', 'None # TODO: missing value', 'value');
        emitLine(`${name} = ${val}`, indent, owners);
        break;
      }
      case 'var_change': {
        const name = sanitizeIdent(node.fields.name, 'score');
        const op = node.fields.op || '+=';
        const val = slotExpr('value', '1', 'value');
        emitLine(`${name} ${op} ${val}`, indent, owners);
        break;
      }
      case 'print_basic': {
        const val = slotExpr('value', '""', 'value');
        emitLine(`print(${val})`, indent, owners);
        break;
      }
      case 'print_multi': {
        const items = (node.items ?? []).filter(Boolean).map((it) => emitExpr(it, lineNum, owners));
        const args = items.length > 0 ? [...items] : ['""'];
        const sep = node.fields.sep ?? ' ';
        const end = node.fields.end ?? '\\n';
        if (sep !== ' ') {
          args.push(`sep=${pyString(sep)}`);
        }
        if (end !== '\\n') {
          args.push(`end=${pyString(end)}`);
        }
        emitLine(`print(${args.join(', ')})`, indent, owners);
        break;
      }
      case 'print_fstring': {
        emitLine(`print(${pyFString(node.fields.template ?? '')})`, indent, owners);
        break;
      }
      case 'print_pair_fstring': {
        const prefix = (node.fields.prefix ?? '').replace(/"/g, '\\"');
        const suffix = (node.fields.suffix ?? '').replace(/"/g, '\\"');
        const val = slotExpr('value', '""', 'value');
        emitLine(`print(f"${prefix}{${val}}${suffix}")`, indent, owners);
        break;
      }
      case 'input_assign': {
        const name = sanitizeIdent(node.fields.name, 'answer');
        const cast = node.fields.cast || 'str';
        const prompt = pyString(node.fields.prompt ?? '');
        const rhs = cast === 'str' ? `input(${prompt})` : `${cast}(input(${prompt}))`;
        emitLine(`${name} = ${rhs}`, indent, owners);
        break;
      }
      case 'for_range_simple': {
        const v = sanitizeIdent(node.fields.var, 'i');
        const stop = slotExpr('stop', '5', 'stop');
        emitLine(`for ${v} in range(${stop}):`, indent, owners);
        emitBody(node.children, indent + 1, { inLoop: true, inFunc: ctx.inFunc }, node.id);
        break;
      }
      case 'for_range_start_stop': {
        const v = sanitizeIdent(node.fields.var, 'i');
        const start = slotExpr('start', '0', 'start');
        const stop = slotExpr('stop', '5', 'stop');
        emitLine(`for ${v} in range(${start}, ${stop}):`, indent, owners);
        emitBody(node.children, indent + 1, { inLoop: true, inFunc: ctx.inFunc }, node.id);
        break;
      }
      case 'for_range_step': {
        const v = sanitizeIdent(node.fields.var, 'i');
        const start = slotExpr('start', '0', 'start');
        const stop = slotExpr('stop', '10', 'stop');
        const step = slotExpr('step', '1', 'step');
        emitLine(`for ${v} in range(${start}, ${stop}, ${step}):`, indent, owners);
        emitBody(node.children, indent + 1, { inLoop: true, inFunc: ctx.inFunc }, node.id);
        break;
      }
      case 'for_each': {
        const v = sanitizeIdent(node.fields.var, 'item');
        const iter = slotExpr('iterable', '[]', 'iterable');
        emitLine(`for ${v} in ${iter}:`, indent, owners);
        emitBody(node.children, indent + 1, { inLoop: true, inFunc: ctx.inFunc }, node.id);
        break;
      }
      case 'while_loop': {
        const cond = node.slots.condition
          ? emitExpr(node.slots.condition, lineNum, owners)
          : (addIssue(node.id, 'warning', 'Missing condition in while loop.', 'شرط حلقه while خالی است.', lineNum), 'False # TODO: missing condition');
        emitLine(`while ${cond}:`, indent, owners);
        emitBody(node.children, indent + 1, { inLoop: true, inFunc: ctx.inFunc }, node.id);
        break;
      }
      case 'loop_break': {
        if (!ctx.inLoop) {
          addIssue(node.id, 'warning', '`break` is outside a loop.', 'دستور break بیرون از حلقه قرار دارد.', lineNum);
        }
        emitLine('break', indent, owners);
        break;
      }
      case 'loop_continue': {
        if (!ctx.inLoop) {
          addIssue(node.id, 'warning', '`continue` is outside a loop.', 'دستور continue بیرون از حلقه قرار دارد.', lineNum);
        }
        emitLine('continue', indent, owners);
        break;
      }
      case 'if_only': {
        const cond = node.slots.condition
          ? emitExpr(node.slots.condition, lineNum, owners)
          : (addIssue(node.id, 'warning', 'Missing condition in if statement.', 'شرط بلوک if خالی است.', lineNum), 'False # TODO: missing condition');
        emitLine(`if ${cond}:`, indent, owners);
        emitBody(node.children, indent + 1, ctx, node.id);
        break;
      }
      case 'if_else': {
        const cond = node.slots.condition
          ? emitExpr(node.slots.condition, lineNum, owners)
          : (addIssue(node.id, 'warning', 'Missing condition in if/else statement.', 'شرط بلوک if/else خالی است.', lineNum), 'False # TODO: missing condition');
        emitLine(`if ${cond}:`, indent, owners);
        emitBody(node.children, indent + 1, ctx, node.id);
        emitLine('else:', indent, owners);
        emitBody(node.elseChildren, indent + 1, ctx, node.id);
        break;
      }
      case 'if_elif_else': {
        const cond = node.slots.condition
          ? emitExpr(node.slots.condition, lineNum, owners)
          : (addIssue(node.id, 'warning', 'Missing condition in if/elif/else statement.', 'شرط بلوک if/elif/else خالی است.', lineNum), 'False # TODO: missing condition');
        emitLine(`if ${cond}:`, indent, owners);
        emitBody(node.children, indent + 1, ctx, node.id);
        const elifLine = lines.length + 1;
        const elifCond = node.slots.elifCondition
          ? emitExpr(node.slots.elifCondition, elifLine, owners)
          : (addIssue(node.id, 'warning', 'Missing elif condition.', 'شرط elif خالی است.', elifLine), 'False # TODO: missing condition');
        emitLine(`elif ${elifCond}:`, indent, owners);
        emitBody(node.elifChildren, indent + 1, ctx, node.id);
        emitLine('else:', indent, owners);
        emitBody(node.elseChildren, indent + 1, ctx, node.id);
        break;
      }
      case 'list_append': {
        const name = sanitizeIdent(node.fields.name, 'items');
        const val = slotExpr('value', 'None', 'value');
        emitLine(`${name}.append(${val})`, indent, owners);
        break;
      }
      case 'list_set_index': {
        const name = sanitizeIdent(node.fields.name, 'items');
        const idx = slotExpr('index', '0', 'index');
        const val = slotExpr('value', 'None', 'value');
        emitLine(`${name}[${idx}] = ${val}`, indent, owners);
        break;
      }
      case 'set_op': {
        const name = sanitizeIdent(node.fields.name, 'tags');
        const method = node.fields.method || 'add';
        const val = slotExpr('value', '""', 'value');
        emitLine(`${name}.${method}(${val})`, indent, owners);
        break;
      }
      case 'dict_set_key': {
        const name = sanitizeIdent(node.fields.name, 'user');
        const key = slotExpr('key', '""', 'key');
        const val = slotExpr('value', 'None', 'value');
        emitLine(`${name}[${key}] = ${val}`, indent, owners);
        break;
      }
      case 'func_def': {
        const name = sanitizeIdent(node.fields.name, 'my_func');
        const params = (node.fields.params ?? '').trim();
        emitLine(`def ${name}(${params}):`, indent, owners);
        emitBody(node.children, indent + 1, { inLoop: false, inFunc: true }, node.id);
        break;
      }
      case 'func_return': {
        if (!ctx.inFunc) {
          addIssue(node.id, 'warning', '`return` is outside a function.', 'دستور return بیرون از تابع قرار دارد.', lineNum);
        }
        if (node.slots.value) {
          const val = emitExpr(node.slots.value, lineNum, owners);
          emitLine(`return ${val}`, indent, owners);
        } else {
          emitLine('return', indent, owners);
        }
        break;
      }
      case 'comment': {
        emitLine(`# ${node.fields.text ?? ''}`, indent, owners);
        break;
      }
      default:
        break;
    }
  };

  for (const blk of blocks) {
    emitStmt(blk, 0, { inLoop: false, inFunc: false });
  }

  return {
    code: lines.join('\n'),
    lines,
    lineMap,
    issues,
  };
}
