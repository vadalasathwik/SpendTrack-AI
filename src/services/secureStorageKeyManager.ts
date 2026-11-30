/**
 * Passphrase-wrapped device encryption key management.
 * The wrapping record contains only KDF metadata and AES-GCM ciphertext; the
 * unwrapped data key is retained in memory for the current unlock session.
 */
const DB_NAME = 'SpendTrackSecureKeyDB';
const DB_VERSION = 1;
const STORE = 'key_metadata';
const KEY_ID = 'primary';
const PBKDF2_ITERATIONS = 310_000;
const memory = { key: null as CryptoKey | null, unlockedAt: 0 };
const AUTO_LOCK_MS = 15 * 60 * 1000;

export interface SecureKeyMetadata {
  version: 1;
  algorithm: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA-256';
  iterations: number;
  salt: string;
  iv: string;
  wrappedKey: string;
  createdAt: string;
}

function browserCrypto(): Crypto {
  if (typeof window === 'undefined' || !window.crypto?.subtle) throw new Error('Secure Web Crypto is unavailable on this device.');
  return window.crypto;
}
function bytesToB64(bytes: Uint8Array): string { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); }
function b64ToBytes(value: string): Uint8Array { const s = atob(value); return Uint8Array.from(s, c => c.charCodeAt(0)); }
function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('Secure key storage is unavailable.'));
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(new Error('Unable to open secure key storage.'));
  });
}
async function readMetadata(): Promise<SecureKeyMetadata | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(KEY_ID);
    req.onsuccess = () => resolve(req.result ? (req.result.metadata as SecureKeyMetadata) : null);
    req.onerror = () => reject(new Error('Unable to read secure key metadata.'));
  });
}
async function writeMetadata(metadata: SecureKeyMetadata): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put({ id: KEY_ID, metadata });
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(new Error('Unable to save secure key metadata.'));
  });
}
async function deriveWrappingKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  if (!passphrase || passphrase.length < 10) throw new Error('Storage passphrase must contain at least 10 characters.');
  const cryptoApi = browserCrypto();
  const base = await cryptoApi.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return cryptoApi.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function hasSecureStorageSetup(): Promise<boolean> { return Boolean(await readMetadata()); }
export function isStorageUnlocked(): boolean {
  if (memory.key && Date.now() - memory.unlockedAt > AUTO_LOCK_MS) lockSecureStorage();
  return Boolean(memory.key);
}
export async function setupSecureStorage(passphrase: string): Promise<void> {
  if (await hasSecureStorageSetup()) throw new Error('Secure storage is already configured.');
  const cryptoApi = browserCrypto();
  const raw = cryptoApi.getRandomValues(new Uint8Array(32));
  const salt = cryptoApi.getRandomValues(new Uint8Array(16));
  const iv = cryptoApi.getRandomValues(new Uint8Array(12));
  const wrappingKey = await deriveWrappingKey(passphrase, salt);
  const wrapped = await cryptoApi.subtle.encrypt({ name: 'AES-GCM', iv }, wrappingKey, raw);
  await writeMetadata({ version: 1, algorithm: 'AES-256-GCM', kdf: 'PBKDF2-SHA-256', iterations: PBKDF2_ITERATIONS, salt: bytesToB64(salt), iv: bytesToB64(iv), wrappedKey: bytesToB64(new Uint8Array(wrapped)), createdAt: new Date().toISOString() });
  memory.key = await cryptoApi.subtle.importKey('raw', raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  memory.unlockedAt = Date.now(); raw.fill(0);
}
export async function unlockSecureStorage(passphrase: string): Promise<void> {
  const metadata = await readMetadata();
  if (!metadata) throw new Error('Secure storage has not been configured.');
  const cryptoApi = browserCrypto();
  try {
    const wrappingKey = await deriveWrappingKey(passphrase, b64ToBytes(metadata.salt));
    const raw = await cryptoApi.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(metadata.iv) }, wrappingKey, b64ToBytes(metadata.wrappedKey));
    memory.key = await cryptoApi.subtle.importKey('raw', raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    memory.unlockedAt = Date.now(); new Uint8Array(raw).fill(0);
  } catch { throw new Error('Incorrect storage passphrase or corrupted secure key metadata.'); }
}
export function touchSecureStorage(): void { if (memory.key) memory.unlockedAt = Date.now(); }
export function lockSecureStorage(): void { memory.key = null; memory.unlockedAt = 0; }
export async function getUnlockedStorageKey(): Promise<CryptoKey> {
  if (!isStorageUnlocked()) throw new Error('Local financial storage is locked. Unlock it with your storage passphrase.');
  touchSecureStorage(); return memory.key as CryptoKey;
}
