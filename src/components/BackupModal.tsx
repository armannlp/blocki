import { useRef, useState } from 'react';
import { Download, FileCode, FileJson, Upload, X } from 'lucide-react';
import { getStrings } from '../data/i18n';
import { validateProjectJson } from '../engine/blockTree';
import type { Lang, ProjectDoc } from '../types/blocks';

interface BackupModalProps {
  lang: Lang;
  projectDoc: ProjectDoc;
  pythonCode: string;
  onClose: () => void;
  onImportDoc: (doc: ProjectDoc) => void;
}

export function BackupModal({
  lang,
  projectDoc,
  pythonCode,
  onClose,
  onImportDoc,
}: BackupModalProps) {
  const s = getStrings(lang);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pasted, setPasted] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);

  const safeSlug = (name: string) =>
    name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'localblocks-project';

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const json = JSON.stringify(projectDoc, null, 2);
    triggerDownload(json, `${safeSlug(projectDoc.name)}.lbs.json`, 'application/json');
    setFeedback({
      kind: 'success',
      text: lang === 'fa' ? 'فایل JSON پروژه دانلود شد.' : 'Project JSON exported.',
    });
  };

  const handleExportPy = () => {
    triggerDownload(pythonCode, `${safeSlug(projectDoc.name)}.py`, 'text/x-python');
    setFeedback({
      kind: 'success',
      text: lang === 'fa' ? 'فایل پایتون (.py) دانلود شد.' : 'Python script exported.',
    });
  };

  const processJsonText = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      setFeedback({
        kind: 'error',
        text: lang === 'fa' ? 'لطفاً ابتدا متن JSON را وارد کنید.' : 'Please paste JSON before loading.',
      });
      return;
    }
    const res = validateProjectJson(trimmed);
    if (!res.ok) {
      setFeedback({ kind: 'error', text: res.error });
      return;
    }
    onImportDoc(res.doc);
    setFeedback({
      kind: 'success',
      text:
        lang === 'fa'
          ? `پروژه «${res.doc.name}» بارگذاری شد.`
          : `Loaded "${res.doc.name}" into workspace.`,
    });
    setTimeout(() => onClose(), 650);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      processJsonText(String(reader.result ?? ''));
    };
    reader.onerror = () => {
      setFeedback({
        kind: 'error',
        text: lang === 'fa' ? 'خواندن فایل ممکن نشد.' : 'Could not read the selected file.',
      });
    };
    reader.readAsText(file);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(30, 27, 24, 0.55)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[512px] press-card p-5 space-y-5 bg-[#fffcf6] text-[#1e1b18] max-h-[90vh] overflow-y-auto scroll-light"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="backup-modal-title" className="font-display font-bold text-[20px] leading-tight">
              {s.backupTitle}
            </h2>
            <p className="text-[13px] text-[#574e45] mt-1">{s.backupDesc}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={s.close}
            className="w-8 h-8 rounded-lg border-2 border-[#1e1b18] bg-[#ebe1d0] hover:bg-[#fbe8ec] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Export actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="press-btn h-10 px-3 bg-[#0f7a58] hover:bg-[#0a5f44] text-[#fffcf6] text-[13px] font-bold flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <FileJson className="w-4 h-4" aria-hidden="true" />
            <span>{s.exportJson}</span>
          </button>
          <button
            type="button"
            onClick={handleExportPy}
            className="press-btn h-10 px-3 bg-[#ebe1d0] hover:bg-[#e2f2ea] text-[#1e1b18] text-[13px] font-bold flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <FileCode className="w-4 h-4" aria-hidden="true" />
            <span>{s.exportPy}</span>
          </button>
        </div>

        <hr className="border-t-2 border-[#ebe1d0]" />

        {/* Import section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display font-bold text-[15px]">{s.importTitle}</h3>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="press-btn h-8 px-3 bg-[#ebe1d0] text-[#1e1b18] text-[12px] font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{s.chooseJson}</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <label className="block text-[12.5px] text-[#574e45]" htmlFor="paste-json-area">
            {s.pasteJsonHint}
          </label>
          <textarea
            id="paste-json-area"
            dir="ltr"
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            rows={5}
            placeholder='{ "version": 1, "name": "My Project", "blocks": [...] }'
            className="w-full p-2.5 rounded-xl border-2 border-[#1e1b18] bg-[#f4ede1] text-[#1e1b18] font-mono-code text-[12px] focus:outline-none focus:ring-2 focus:ring-[#0f7a58]"
          />

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => processJsonText(pasted)}
              className="press-btn h-9 px-3.5 bg-[#1e1b18] text-[#fffcf6] text-[12.5px] font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 rotate-180" aria-hidden="true" />
              <span>{s.loadPasted}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="h-9 px-3 text-[13px] font-semibold text-[#574e45] hover:text-[#1e1b18] cursor-pointer"
            >
              {s.close}
            </button>
          </div>

          {feedback && (
            <div
              role="status"
              className={`px-3 py-2 rounded-lg border-[1.5px] text-[12.5px] font-semibold ${
                feedback.kind === 'error'
                  ? 'bg-[#fbe8ec] border-[#bd2d46] text-[#922035]'
                  : 'bg-[#e2f2ea] border-[#0f7a58] text-[#0a4935]'
              }`}
            >
              {feedback.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
