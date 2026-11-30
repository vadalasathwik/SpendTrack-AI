/** A deliberately small client-side guard; provider-specific validation is not assumed. */
export function isValidUpiId(value: string): boolean {
  const normalized = value.trim();
  return /^[A-Za-z0-9._-]{2,}@[A-Za-z0-9._-]{2,}$/.test(normalized);
}

export function isSupportedQrImage(file: Pick<File, 'type' | 'size'>): boolean {
  return ['image/png', 'image/jpeg', 'image/webp'].includes(file.type) && file.size > 0;
}
