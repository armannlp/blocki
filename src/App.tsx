import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Redo2, Save, Trash2, Undo2 } from 'lucide-react';
import { BLOCK_MAP } from './data/blockCatalog';
import { getStrings } from './data/i18n';
import { SAMPLES } from './data/samples';
import {
  cloneBlockWithNewIds,
  collectVariables,
  countBlocks,
  createBlock,
  createPaletteBlock,
  duplicateBlockInList,
  findFirstCompatibleSlot,
  insertBlockAt,
  isDescendant,
  isSlotCompatible,
  moveBlockInList,
  removeBlock,
  updateBlock,
  wrapBlockWithContainer,
  type BranchKey,
} from './engine/blockTree';
import { generatePython } from './engine/pythonGenerator';
import { runPythonCode } from './engine/pythonRunner';
import { loadPrefs, loadProject, savePrefs, saveProject } from './engine/storage';
import { BackupModal } from './components/BackupModal';
import { BlockCanvas } from './components/BlockCanvas';
import type { BlockEditorCallbacks } from './components/BlockNodeView';
import { BlockPalette } from './components/BlockPalette';
import { CodeEditorPane } from './components/CodeEditorPane';
import { ConsolePane } from './components/ConsolePane';
import { QaTestsView } from './components/QaTestsView';
import { SamplesView } from './components/SamplesView';
import { SpecsView } from './components/SpecsView';
import { TopBar } from './components/TopBar';
import type {
  BlockDef,
  BlockNode,
  ConsoleLine,
  DragPayload,
  Lang,
  NavTab,
  ProjectDoc,
  SampleProject,
  SelectedSlot,
  ValueType,
} from './types/blocks';

const HISTORY_CAP = 40;

let consoleSeq = 1;
function mkConsoleLine(kind: ConsoleLine['kind'], text: string): ConsoleLine {
  consoleSeq += 1;
  return { id: `c_${consoleSeq}`, kind, text };
}

function getInitialProject(): ProjectDoc {
  const saved = loadProject();
  if (saved) return saved;
  const starter = SAMPLES[0];
  return {
    version: 1,
    name: starter.titleEn,
    description: starter.summaryEn,
    updatedAt: new Date().toISOString(),
    blocks: starter.blocks.map(cloneBlockWithNewIds),
  };
}

type MobilePane = 'palette' | 'blocks' | 'python' | 'console';

export default function App() {
  const [lang, setLang] = useState<Lang>(() => loadPrefs().lang);
  const [activeTab, setActiveTab] = useState<NavTab>('workspace');
  const [mobilePane, setMobilePane] = useState<MobilePane>('blocks');

  const initialProj = useMemo(() => getInitialProject(), []);
  const [projectName, setProjectName] = useState<string>(initialProj.name);
  const [blocks, setBlocks] = useState<BlockNode[]>(initialProj.blocks);
  const [past, setPast] = useState<BlockNode[][]>([]);
  const [future, setFuture] = useState<BlockNode[][]>([]);

  const [customCode, setCustomCode] = useState<string | null>(null);
  const [hoveredBlockId, setHoveredBlockId] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<SelectedSlot | null>(null);
  const [activeDrag, setActiveDrag] = useState<DragPayload | null>(null);
  const [toast, setToast] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [backupOpen, setBackupOpen] = useState(false);

  // Runtime console state
  const [consoleLines, setConsoleLines] = useState<ConsoleLine[]>([]);
  const [runStatus, setRunStatus] = useState<'idle' | 'running' | 'done' | 'error' | 'stopped'>('idle');
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const [activeExecLine, setActiveExecLine] = useState<number | null>(null);
  const [errorLine, setErrorLine] = useState<number | null>(null);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const inputResolverRef = useRef<((val: string) => void) | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const s = getStrings(lang);

  // Sync document dir & language preference
  useEffect(() => {
    document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    savePrefs({ lang });
  }, [lang]);

  // Auto-save project locally
  useEffect(() => {
    const doc: ProjectDoc = {
      version: 1,
      name: projectName,
      updatedAt: new Date().toISOString(),
      blocks,
    };
    saveProject(doc);
  }, [projectName, blocks]);

  const showToast = useCallback((kind: 'info' | 'error', text: string) => {
    setToast({ kind, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const commitBlocks = useCallback((next: BlockNode[]) => {
    setBlocks((prev) => {
      setPast((p) => [...p.slice(-(HISTORY_CAP - 1)), prev]);
      setFuture([]);
      return next;
    });
  }, []);

  const handleUndo = () => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [blocks, ...f].slice(0, HISTORY_CAP));
    setBlocks(previous);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((p) => [...p, blocks].slice(-HISTORY_CAP));
    setBlocks(next);
  };

  // Code generation
  const generated = useMemo(() => generatePython(blocks), [blocks]);
  const displayedCode = customCode !== null ? customCode : generated.code;
  const isCustom = customCode !== null;

  const totalBlocks = useMemo(() => countBlocks(blocks), [blocks]);
  const totalVars = useMemo(() => collectVariables(blocks).length, [blocks]);

  const hoveredLines = useMemo(() => {
    if (!hoveredBlockId || isCustom) return [];
    return generated.lineMap[hoveredBlockId] ?? [];
  }, [hoveredBlockId, generated.lineMap, isCustom]);

  // Run & Stop handlers
  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    if (inputResolverRef.current) {
      inputResolverRef.current('');
      inputResolverRef.current = null;
      setPendingPrompt(null);
    }
  }, []);

  const handleRun = useCallback(async () => {
    if (runStatus === 'running') return;
    setActiveTab('workspace');
    setMobilePane('console');
    setRunStatus('running');
    setErrorLine(null);
    setActiveExecLine(null);
    setElapsedMs(null);
    setConsoleLines([mkConsoleLine('system', `Running "${projectName}"...`)]);

    const controller = new AbortController();
    abortRef.current = controller;

    const stdoutBuffer: string[] = [];
    let lastUiTick = 0;

    const result = await runPythonCode(displayedCode, {
      stepLimit: 25000,
      signal: controller.signal,
      onStdout: (line) => {
        stdoutBuffer.push(line);
      },
      onInput: (prompt) =>
        new Promise<string>((resolve) => {
          if (stdoutBuffer.length > 0) {
            const flushed = stdoutBuffer.splice(0, stdoutBuffer.length);
            setConsoleLines((prev) => [
              ...prev,
              ...flushed.map((t) => mkConsoleLine('stdout', t)),
            ]);
          }
          setPendingPrompt(prompt || 'input:');
          inputResolverRef.current = (val: string) => {
            setPendingPrompt(null);
            setConsoleLines((prev) => [...prev, mkConsoleLine('input', val)]);
            resolve(val);
          };
        }),
      onLine: (ln) => {
        const now = performance.now();
        if (now - lastUiTick > 120) {
          lastUiTick = now;
          setActiveExecLine(ln);
        }
      },
    });

    abortRef.current = null;
    setActiveExecLine(null);
    setElapsedMs(result.elapsedMs);

    const flushedEnd = stdoutBuffer.map((t) => mkConsoleLine('stdout', t));
    if (result.status === 'done') {
      setRunStatus('done');
      setConsoleLines((prev) => [
        ...prev,
        ...flushedEnd,
        mkConsoleLine('info', `Done in ${result.elapsedMs}ms · ${result.steps.toLocaleString()} steps`),
      ]);
    } else if (result.status === 'stopped') {
      setRunStatus('stopped');
      setConsoleLines((prev) => [
        ...prev,
        ...flushedEnd,
        mkConsoleLine('system', 'Execution stopped.'),
      ]);
    } else {
      setRunStatus('error');
      setErrorLine(result.errorLine ?? 1);
      setConsoleLines((prev) => [
        ...prev,
        ...flushedEnd,
        mkConsoleLine('stderr', result.errorMessage ?? 'Runtime error'),
      ]);
    }
  }, [runStatus, displayedCode, projectName]);

  const handleSubmitInput = (val: string) => {
    if (inputResolverRef.current) {
      const fn = inputResolverRef.current;
      inputResolverRef.current = null;
      fn(val);
    }
  };

  // Block placement helpers
  const placeInSlot = useCallback(
    (
      tree: BlockNode[],
      blockId: string,
      target: { slotKey?: string; itemIndex?: number; pairIndex?: number; pairPart?: 'key' | 'value' },
      childNode: BlockNode
    ): BlockNode[] =>
      updateBlock(tree, blockId, (b) => {
        if (target.slotKey !== undefined) {
          return { ...b, slots: { ...b.slots, [target.slotKey]: childNode } };
        }
        if (target.itemIndex !== undefined && b.items) {
          const items = [...b.items];
          items[target.itemIndex] = childNode;
          return { ...b, items };
        }
        if (target.pairIndex !== undefined && target.pairPart && b.pairs) {
          const pairs = b.pairs.map((p, idx) =>
            idx === target.pairIndex
              ? { ...p, [target.pairPart!]: childNode }
              : p
          );
          return { ...b, pairs };
        }
        return b;
      }),
    []
  );

  const handleQuickAddBlock = useCallback(
    (def: BlockDef) => {
      const created = createPaletteBlock(def.kind);
      if (def.shape === 'statement' || def.shape === 'container') {
        commitBlocks([...blocks, created]);
        showToast(
          'info',
          lang === 'fa'
            ? `بلوک «${def.titleFa}» اضافه شد.`
            : `Added ${def.titleEn}.`
        );
        return;
      }

      // Reporter or boolean: snap into selected slot if compatible
      if (selectedSlot) {
        const compat = isSlotCompatible(selectedSlot.accepts, def.shape, def.outputType);
        if (!compat.ok) {
          showToast('error', (lang === 'fa' ? compat.reasonFa : compat.reasonEn) ?? 'Incompatible slot.');
          return;
        }
        const next = placeInSlot(blocks, selectedSlot.blockId, selectedSlot, created);
        commitBlocks(next);
        setSelectedSlot(null);
        showToast(
          'info',
          lang === 'fa' ? 'بلوک در خانه انتخاب‌شده جای‌گذاری شد.' : `Snapped ${def.titleEn} into slot.`
        );
        return;
      }

      // Otherwise snap into first open compatible slot
      const firstOpen = findFirstCompatibleSlot(blocks, def.shape, def.outputType);
      if (firstOpen) {
        const next = placeInSlot(blocks, firstOpen.blockId, firstOpen, created);
        commitBlocks(next);
        showToast(
          'info',
          lang === 'fa'
            ? `بلوک در خانه «${firstOpen.label}» جای‌گذاری شد.`
            : `Snapped ${def.titleEn} into ${firstOpen.label}.`
        );
        return;
      }

      // Otherwise auto-wrap in print() or if()
      if (def.shape === 'boolean') {
        const wrapper = createBlock('if_only', { slots: { condition: created } });
        commitBlocks([...blocks, wrapper]);
        showToast(
          'info',
          lang === 'fa' ? 'شرط در بلوک if پیچیده شد.' : `Wrapped ${def.titleEn} in if().`
        );
      } else {
        const wrapper = createBlock('print_basic', { slots: { value: created } });
        commitBlocks([...blocks, wrapper]);
        showToast(
          'info',
          lang === 'fa' ? 'مقدار در بلوک print() پیچیده شد.' : `Wrapped ${def.titleEn} in print().`
        );
      }
    },
    [blocks, selectedSlot, lang, commitBlocks, placeInSlot, showToast]
  );

  const materializeDrag = useCallback(
    (payload: DragPayload): { tree: BlockNode[]; node: BlockNode } | null => {
      if (payload.source === 'palette') {
        return { tree: blocks, node: createPaletteBlock(payload.kind) };
      }
      if (payload.blockId) {
        const res = removeBlock(blocks, payload.blockId);
        if (!res.removed) return null;
        return { tree: res.nodes, node: res.removed };
      }
      return null;
    },
    [blocks]
  );

  const handleDropAtRoot = useCallback(
    (index: number, payload: DragPayload) => {
      if (payload.shape === 'reporter' || payload.shape === 'boolean') {
        const node =
          payload.source === 'palette'
            ? createPaletteBlock(payload.kind)
            : removeBlock(blocks, payload.blockId!).removed;
        if (!node) return;
        const base =
          payload.source === 'canvas' && payload.blockId
            ? removeBlock(blocks, payload.blockId).nodes
            : blocks;
        const wrapped =
          payload.shape === 'boolean'
            ? createBlock('if_only', { slots: { condition: node } })
            : createBlock('print_basic', { slots: { value: node } });
        commitBlocks(insertBlockAt(base, null, 'children', index, wrapped));
        showToast(
          'info',
          payload.shape === 'boolean' ? 'Wrapped condition in if().' : 'Wrapped value in print().'
        );
        return;
      }
      const mat = materializeDrag(payload);
      if (!mat) return;
      commitBlocks(insertBlockAt(mat.tree, null, 'children', index, mat.node));
    },
    [blocks, materializeDrag, commitBlocks, showToast]
  );

  const handleDropInBranch = useCallback(
    (parentId: string, branch: BranchKey, index: number, payload: DragPayload) => {
      if (payload.shape !== 'statement' && payload.shape !== 'container') {
        showToast(
          'error',
          lang === 'fa'
            ? 'بلوک‌های مقدار را داخل خانه‌های درخطی قرار دهید.'
            : 'Value and condition blocks snap into inline slots, not statement branches.'
        );
        return;
      }
      if (payload.blockId === parentId) return;
      const mat = materializeDrag(payload);
      if (!mat) return;
      if (isDescendant(mat.node, parentId)) {
        showToast('error', 'Cannot drop a wrapper inside itself.');
        return;
      }
      commitBlocks(insertBlockAt(mat.tree, parentId, branch, index, mat.node));
    },
    [lang, materializeDrag, commitBlocks, showToast]
  );

  const handleDropInSlot = useCallback(
    (
      blockId: string,
      payload: DragPayload,
      target: { slotKey?: string; itemIndex?: number; pairIndex?: number; pairPart?: 'key' | 'value' },
      accepts: ValueType
    ) => {
      const compat = isSlotCompatible(accepts, payload.shape, payload.outputType);
      if (!compat.ok) {
        showToast('error', (lang === 'fa' ? compat.reasonFa : compat.reasonEn) ?? 'Incompatible block type.');
        return;
      }
      if (payload.blockId === blockId) return;
      const mat = materializeDrag(payload);
      if (!mat) return;
      commitBlocks(placeInSlot(mat.tree, blockId, target, mat.node));
      setSelectedSlot(null);
    },
    [lang, materializeDrag, commitBlocks, placeInSlot, showToast]
  );

  const handleDropWrapBlock = useCallback(
    (targetId: string, payload: DragPayload) => {
      if (payload.shape !== 'container') return;
      const mat = materializeDrag(payload);
      if (!mat) return;
      if (isDescendant(mat.node, targetId)) return;
      commitBlocks(wrapBlockWithContainer(mat.tree, targetId, mat.node));
      showToast(
        'info',
        lang === 'fa' ? 'بلوک درون حلقه/شرط قرار گرفت.' : 'Wrapped block inside container.'
      );
    },
    [lang, materializeDrag, commitBlocks, showToast]
  );

  const handleAddVariadic = useCallback(
    (blockId: string) => {
      commitBlocks(
        updateBlock(blocks, blockId, (b) => {
          const def = BLOCK_MAP[b.kind];
          if (!def?.variadic) return b;
          if (def.variadic.mode === 'pairs') {
            const pairs = [...(b.pairs ?? [])];
            if (pairs.length >= def.variadic.max) return b;
            pairs.push({ key: null, value: null });
            return { ...b, pairs };
          }
          const items = [...(b.items ?? [])];
          if (items.length >= def.variadic.max) return b;
          items.push(null);
          return { ...b, items };
        })
      );
    },
    [blocks, commitBlocks]
  );

  const handleRemoveVariadic = useCallback(
    (blockId: string) => {
      commitBlocks(
        updateBlock(blocks, blockId, (b) => {
          const def = BLOCK_MAP[b.kind];
          if (!def?.variadic) return b;
          if (def.variadic.mode === 'pairs') {
            const pairs = [...(b.pairs ?? [])];
            if (pairs.length <= def.variadic.min) return b;
            pairs.pop();
            return { ...b, pairs };
          }
          const items = [...(b.items ?? [])];
          if (items.length <= def.variadic.min) return b;
          items.pop();
          return { ...b, items };
        })
      );
    },
    [blocks, commitBlocks]
  );

  const editorCallbacks: BlockEditorCallbacks = {
    lang,
    selectedSlot,
    activeDrag,
    onSelectSlot: setSelectedSlot,
    onUpdateField: (blockId, fieldKey, value) => {
      commitBlocks(
        updateBlock(blocks, blockId, (b) => ({
          ...b,
          fields: { ...b.fields, [fieldKey]: value },
        }))
      );
    },
    onDropInSlot: handleDropInSlot,
    onRemoveBlock: (blockId) => {
      commitBlocks(removeBlock(blocks, blockId).nodes);
    },
    onMoveBlock: (blockId, dir) => {
      commitBlocks(moveBlockInList(blocks, blockId, dir));
    },
    onDuplicateBlock: (blockId) => {
      commitBlocks(duplicateBlockInList(blocks, blockId));
    },
    onWrapBlock: (blockId, wrapperKind) => {
      const wrapper = createPaletteBlock(wrapperKind);
      commitBlocks(wrapBlockWithContainer(blocks, blockId, wrapper));
      showToast(
        'info',
        lang === 'fa' ? 'بلوک درون بلوک دربرگیر قرار گرفت.' : `Wrapped in ${wrapperKind}.`
      );
    },
    onDropInBranch: handleDropInBranch,
    onDropWrapBlock: handleDropWrapBlock,
    onAddVariadic: handleAddVariadic,
    onRemoveVariadic: handleRemoveVariadic,
    onHoverBlock: setHoveredBlockId,
    onDragStartBlock: setActiveDrag,
    onDragEndBlock: () => setActiveDrag(null),
  };

  const handleOpenSample = (sample: SampleProject) => {
    handleStop();
    setProjectName(lang === 'fa' ? sample.titleFa : sample.titleEn);
    setBlocks(sample.blocks.map(cloneBlockWithNewIds));
    setPast([]);
    setFuture([]);
    setCustomCode(null);
    setSelectedSlot(null);
    setErrorLine(null);
    setConsoleLines([
      mkConsoleLine(
        'system',
        `Loaded sample "${sample.titleEn}" (${sample.tier}). Press Run to execute.`
      ),
    ]);
    setRunStatus('idle');
    setActiveTab('workspace');
    setMobilePane('blocks');
  };

  const handleImportDoc = (doc: ProjectDoc) => {
    handleStop();
    setProjectName(doc.name);
    setBlocks(doc.blocks);
    setPast([]);
    setFuture([]);
    setCustomCode(null);
    setSelectedSlot(null);
    setConsoleLines([mkConsoleLine('system', `Imported project "${doc.name}".`)]);
    setRunStatus('idle');
  };

  const handleDownloadPy = () => {
    const slug =
      projectName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') ||
      'script';
    const blob = new Blob([displayedCode], { type: 'text/x-python' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}.py`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const currentDoc: ProjectDoc = {
    version: 1,
    name: projectName,
    updatedAt: new Date().toISOString(),
    blocks,
  };

  return (
    <div className="h-screen w-full flex flex-col overflow-hidden bg-[#f4ede1] text-[#1e1b18]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        lang={lang}
        onToggleLang={() => setLang((l) => (l === 'en' ? 'fa' : 'en'))}
        isRunning={runStatus === 'running'}
        onRun={handleRun}
        onStop={handleStop}
      />

      <div className="flex-1 min-h-0 overflow-hidden">
        {activeTab === 'workspace' && (
          <div className="h-full flex flex-col min-h-0">
            {/* Sub-Toolbar */}
            <div className="px-4 py-2 bg-[#fffcf6] border-b-2 border-[#1e1b18] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <input
                  type="text"
                  dir="auto"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  aria-label={s.projectNameAria}
                  className="font-display font-bold text-[16px] text-[#1e1b18] bg-transparent border-b-2 border-transparent hover:border-[#ebe1d0] focus:border-[#0f7a58] focus:outline-none px-1 py-0.5 min-w-[120px] max-w-[280px] truncate"
                />
                <div className="hidden lg:flex items-center gap-2 text-[12px] text-[#574e45] whitespace-nowrap tabular-nums">
                  <span>
                    {totalBlocks} {lang === 'en' && totalBlocks === 1 ? 'block' : s.blocksWord}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {totalVars} {lang === 'en' && totalVars === 1 ? 'variable' : s.variablesWord}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{s.savedLocally}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={past.length === 0}
                  aria-label={s.undo}
                  title={s.undo}
                  className="press-btn w-8 h-8 bg-[#ebe1d0] text-[#1e1b18] flex items-center justify-center"
                >
                  <Undo2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={future.length === 0}
                  aria-label={s.redo}
                  title={s.redo}
                  className="press-btn w-8 h-8 bg-[#ebe1d0] text-[#1e1b18] flex items-center justify-center"
                >
                  <Redo2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setBackupOpen(true)}
                  className="press-btn h-8 px-2.5 bg-[#ebe1d0] text-[#1e1b18] text-[12px] font-bold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{s.saveImport}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    commitBlocks([]);
                    setCustomCode(null);
                    setSelectedSlot(null);
                  }}
                  className="press-btn h-8 px-2.5 bg-[#fffcf6] hover:bg-[#fbe8ec] text-[#bd2d46] text-[12px] font-bold flex items-center gap-1 whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{s.clear}</span>
                </button>
              </div>
            </div>

            {/* Mobile 4-tab switcher (<768px) */}
            <div className="flex md:hidden border-b-2 border-[#1e1b18] bg-[#ebe1d0] p-1 gap-1 shrink-0">
              {(
                [
                  { id: 'palette', label: s.mobilePalette },
                  { id: 'blocks', label: s.mobileBlocks },
                  { id: 'python', label: s.mobilePython },
                  { id: 'console', label: s.mobileConsole },
                ] as { id: MobilePane; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMobilePane(tab.id)}
                  className={`flex-1 h-8 rounded-lg text-[12px] font-bold cursor-pointer ${
                    mobilePane === tab.id
                      ? 'bg-[#1e1b18] text-[#fffcf6]'
                      : 'text-[#1e1b18] hover:bg-[#fffcf6]/60'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* 3-Column Desktop Grid: 312px | minmax(0, 1fr) | minmax(360px, 36%) */}
            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[312px_minmax(0,1fr)_minmax(360px,36%)] overflow-hidden">
              <div className={`${mobilePane === 'palette' ? 'block' : 'hidden'} md:block min-h-0 h-full overflow-hidden`}>
                <BlockPalette
                  lang={lang}
                  selectedSlot={selectedSlot}
                  onCancelSlot={() => setSelectedSlot(null)}
                  onQuickAddBlock={handleQuickAddBlock}
                  onDragStartBlock={setActiveDrag}
                  onDragEndBlock={() => setActiveDrag(null)}
                />
              </div>

              <div className={`${mobilePane === 'blocks' ? 'block' : 'hidden'} md:block min-h-0 h-full overflow-hidden`}>
                <BlockCanvas
                  lang={lang}
                  blocks={blocks}
                  toast={toast}
                  cb={editorCallbacks}
                  onDropAtRoot={handleDropAtRoot}
                  onQuickStart={(kind) => {
                    const node = createPaletteBlock(kind);
                    commitBlocks([...blocks, node]);
                  }}
                />
              </div>

              <div
                className={`${
                  mobilePane === 'python' || mobilePane === 'console' ? 'flex' : 'hidden'
                } md:flex flex-col min-h-0 h-full md:border-s-2 border-[#1e1b18] overflow-hidden`}
              >
                <div className={`${mobilePane === 'console' ? 'hidden md:flex' : 'flex'} flex-col min-h-0`} style={{ flex: 1.25 }}>
                  <CodeEditorPane
                    lang={lang}
                    code={displayedCode}
                    isCustom={isCustom}
                    onChangeCode={(next) => setCustomCode(next)}
                    onSyncFromBlocks={() => setCustomCode(null)}
                    onRunShortcut={handleRun}
                    hoveredLines={hoveredLines}
                    activeLine={activeExecLine}
                    errorLine={errorLine}
                    issues={isCustom ? [] : generated.issues}
                    onDownloadPy={handleDownloadPy}
                  />
                </div>
                <div className={`${mobilePane === 'python' ? 'hidden md:flex' : 'flex'} flex-col min-h-0`} style={{ flex: 1 }}>
                  <ConsolePane
                    lang={lang}
                    lines={consoleLines}
                    status={runStatus}
                    elapsedMs={elapsedMs}
                    pendingPrompt={pendingPrompt}
                    onSubmitInput={handleSubmitInput}
                    onStop={handleStop}
                    onClear={() => {
                      setConsoleLines([]);
                      setRunStatus('idle');
                      setElapsedMs(null);
                      setErrorLine(null);
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'samples' && <SamplesView lang={lang} onOpenSample={handleOpenSample} />}
        {activeTab === 'specs' && <SpecsView lang={lang} />}
        {activeTab === 'qa' && <QaTestsView lang={lang} />}
      </div>

      {backupOpen && (
        <BackupModal
          lang={lang}
          projectDoc={currentDoc}
          pythonCode={displayedCode}
          onClose={() => setBackupOpen(false)}
          onImportDoc={handleImportDoc}
        />
      )}
    </div>
  );
}
