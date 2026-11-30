/**
 * SpendTrack AI Theme Utility
 * Dark-only theme utility with backward-compatible preference migration.
 */

export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'spendtrack_theme_mode';

export function getStoredThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY) || localStorage.getItem('trackpay_theme');
    // Migrate every legacy appearance choice without touching unrelated storage.
    if (stored !== 'dark') localStorage.setItem(THEME_STORAGE_KEY, 'dark');
  } catch (err) {
    console.warn('Failed to read theme mode from localStorage:', err);
  }
  return 'dark';
}

export function applyThemeMode(_mode: ThemeMode = 'dark'): void {
  if (typeof window === 'undefined') return;

  try {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
  } catch (err) {
    console.warn('Failed to save theme mode to localStorage:', err);
  }

  const root = document.documentElement;
  root.classList.add('dark');
  root.classList.remove('amoled');
  root.dataset.theme = 'dark';
}
