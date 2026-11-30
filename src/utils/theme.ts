/**
 * SpendTrack AI Theme Utility
 * Manages the two supported themes with backward-compatible preference migration.
 */

export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'spendtrack_theme_mode';

export function getStoredThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY) || localStorage.getItem('trackpay_theme');
    if (stored === 'light' || stored === 'dark') return stored;
    if (stored === 'amoled') return 'dark';
    if (stored === 'system') {
      const resolved: ThemeMode = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      localStorage.setItem(THEME_STORAGE_KEY, resolved);
      return resolved;
    }
  } catch (err) {
    console.warn('Failed to read theme mode from localStorage:', err);
  }
  return 'dark';
}

export function applyThemeMode(mode: ThemeMode): void {
  if (typeof window === 'undefined') return;

  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch (err) {
    console.warn('Failed to save theme mode to localStorage:', err);
  }

  const root = document.documentElement;
  root.classList.toggle('dark', mode === 'dark');
  root.classList.remove('amoled');
  root.dataset.theme = mode;
}
