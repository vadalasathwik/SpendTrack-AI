export function encryptBackupData(data: any, passkey: string = 'TrackPay2026'): string {
  void data;
  void passkey;
  throw new Error('Secure backup export is not available yet. Legacy Base64 backup encoding is not encryption.');
}

export function decryptBackupData(encryptedStr: string, passkey: string = 'TrackPay2026'): any {
  if (!encryptedStr.startsWith('TRACKPAY_ENC_V5:')) {
    // Fallback to unencrypted JSON
    return JSON.parse(encryptedStr);
  }

  // Recovery-only support for existing legacy files. The format is encoded
  // plaintext, not encrypted; new exports are intentionally blocked above.

  const parts = encryptedStr.split(':');
  const storedPasskey = parts[1];
  const payload = parts[2];

  if (storedPasskey !== passkey) {
    throw new Error('Invalid backup decryption passkey');
  }

  const decoded = decodeURIComponent(atob(payload));
  return JSON.parse(decoded);
}
