/**
 * Converts API values to a finite number without turning an unavailable value
 * into zero. Financial UIs use this to distinguish a real 0 from missing data.
 */
export function asFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function formatFinancialValue(value: unknown, locale = 'en-IN'): string {
  const amount = asFiniteNumber(value);
  return amount === null ? 'Unavailable' : amount.toLocaleString(locale);
}
