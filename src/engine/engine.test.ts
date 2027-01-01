import test from 'node:test';
import assert from 'node:assert/strict';
import { BLOCK_CATALOG } from '../data/blockCatalog';
import { SAMPLES } from '../data/samples';
import {
  createBlock,
  isSlotCompatible,
  removeBlock,
  wrapBlockWithContainer,
} from './blockTree';
import { generatePython } from './pythonGenerator';
import { runPythonCode } from './pythonRunner';

test('block catalog matches exact 53 blocks, tab counts, and shape counts', () => {
  assert.equal(BLOCK_CATALOG.length, 53);

  const byTab: Record<string, number> = {};
  const byShape: Record<string, number> = {};
  for (const b of BLOCK_CATALOG) {
    byTab[b.tab] = (byTab[b.tab] ?? 0) + 1;
    byShape[b.shape] = (byShape[b.shape] ?? 0) + 1;
  }

  assert.equal(byTab.variables, 12);
  assert.equal(byTab.output, 6);
  assert.equal(byTab.loops, 7);
  assert.equal(byTab.logic, 8);
  assert.equal(byTab.math, 6);
  assert.equal(byTab.collections, 11);
  assert.equal(byTab.structure, 3);

  assert.equal(byShape.statement, 23);
  assert.equal(byShape.container, 9);
  assert.equal(byShape.reporter, 16);
  assert.equal(byShape.boolean, 5);
});

test('samples library matches exact 60 samples across 4 tiers', () => {
  assert.equal(SAMPLES.length, 60);
  const byTier: Record<string, number> = {};
  for (const s of SAMPLES) {
    byTier[s.tier] = (byTier[s.tier] ?? 0) + 1;
  }
  assert.equal(byTier.starter, 15);
  assert.equal(byTier.warmup, 17);
  assert.equal(byTier.stretch, 18);
  assert.equal(byTier.boss, 10);
});

test('typed slot compatibility enforces statement rejection and boolean rules', () => {
  assert.equal(isSlotCompatible('any', 'statement').ok, false);
  assert.equal(isSlotCompatible('any', 'container').ok, false);
  assert.equal(isSlotCompatible('boolean', 'reporter', 'number').ok, false);
  assert.equal(isSlotCompatible('boolean', 'reporter', 'string').ok, false);
  assert.equal(isSlotCompatible('boolean', 'boolean', 'boolean').ok, true);
  assert.equal(isSlotCompatible('boolean', 'reporter', 'any').ok, true);
  assert.equal(isSlotCompatible('number', 'reporter', 'number').ok, true);
  assert.equal(isSlotCompatible('number', 'reporter', 'string').ok, false);
  assert.equal(isSlotCompatible('number', 'reporter', 'any').ok, true);
});

test('generator wraps blocks with 4-space indent, emits pass on detach, and warns on empty condition', () => {
  const p = createBlock('print_basic', {
    slots: { value: createBlock('expr_string', { fields: { value: 'hello' } }) },
  });
  const loop = createBlock('for_range_simple', {
    fields: { var: 'i' },
    slots: { stop: createBlock('expr_number', { fields: { value: '3' } }) },
  });

  const wrapped = wrapBlockWithContainer([p], p.id, loop);
  const gen1 = generatePython(wrapped);
  assert.equal(gen1.code, 'for i in range(3):\n    print("hello")');
  assert.equal(gen1.issues.length, 0);

  const detached = removeBlock(wrapped, p.id).nodes;
  const gen2 = generatePython(detached);
  assert.match(gen2.code, /pass # add blocks inside/);

  const emptyIf = createBlock('if_only');
  const gen3 = generatePython([emptyIf]);
  assert.ok(gen3.issues.length > 0);
  assert.match(gen3.code, /TODO: missing condition/);
});

test('python runner executes types, sep/end, range step, and enforces LoopLimitError', async () => {
  const r1 = await runPythonCode('print("a", "b", "c", sep="-")');
  assert.equal(r1.status, 'done');
  assert.equal(r1.stdout[0], 'a-b-c');

  const r2 = await runPythonCode('out = []\nfor k in range(0, 10, 3):\n    out.append(k)\nprint(out)');
  assert.equal(r2.status, 'done');
  assert.equal(r2.stdout[0], '[0, 3, 6, 9]');

  const r3 = await runPythonCode('while True:\n    x = 1', { stepLimit: 25000 });
  assert.equal(r3.status, 'error');
  assert.match(r3.errorMessage ?? '', /LoopLimitError/);
});

test('every single one of the 60 samples generates code and runs cleanly', async () => {
  for (const sample of SAMPLES) {
    const gen = generatePython(sample.blocks);
    assert.ok(gen.code.length > 0, `Sample ${sample.id} generated empty code`);
    const res = await runPythonCode(gen.code, {
      stepLimit: 25000,
      onInput: async () => '5',
    });
    assert.equal(
      res.status,
      'done',
      `Sample ${sample.id} failed: ${res.errorMessage ?? res.status}\nCode:\n${gen.code}`
    );
  }
});
