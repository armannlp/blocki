import type { Lang, ProjectDoc } from '../types/blocks';

export const PROJECT_STORAGE_KEY = 'localblocks_studio_project_v1';
export const PREFS_STORAGE_KEY = 'localblocks_studio_prefs_v1';

export interface StoredPrefs {
  lang: Lang;
}

export function loadProject(): ProjectDoc | null {
  try {
    const raw = window.localStorage.getItem(PROJECT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.blocks)) {
      return parsed as ProjectDoc;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveProject(doc: ProjectDoc): void {
  try {
    window.localStorage.setItem(PROJECT_STORAGE_KEY, JSON.stringify(doc));
  } catch {
    // Ignore quota errors silently
  }
}

export function loadPrefs(): StoredPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { lang: 'en' };
    const parsed = JSON.parse(raw);
    return { lang: parsed?.lang === 'fa' ? 'fa' : 'en' };
  } catch {
    return { lang: 'en' };
  }
}

export function savePrefs(prefs: StoredPrefs): void {
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota errors silently
  }
}
