/**
 * Canonical encrypted repository for sensitive Vault records.
 *
 * This repository is deliberately separate from the legacy QR/Wallet stores.
 * It requires the passphrase-unlocked key manager, never persists plaintext or
 * a raw key, and authenticates the owner and record identity as AES-GCM AAD.
 */
import { getUnlockedStorageKey } from './secureStorageKeyManager.js';

export type SecureVaultKind = 'upi' | 'bank' | 'wallet' | 'qr';

export interface SecureVaultValue {
  id?: string;
  [key: string]: unknown;
}

export interface SecureVaultMetadata {
  id: string;
  ownerKey: string;
  kind: SecureVaultKind;
  schemaVersion: 1;
  createdAt: string;
  updatedAt: string;
  iv: string;
  cipherText: string;
}

const DB_NAME = 'SpendTrackSecureVaultDB';
const DB_VERSION = 1;
const STORE = 'records';
const SCHEMA_VERSION = 1 as const;

function assertBrowserStorage(): void {
  if (typeof indexedDB === 'undefined' || typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Secure Vault storage is unavailable on this device.');
  }
}

function normalizeOwner(ownerKey: string): string {
  const owner = ownerKey.trim();
  if (!owner || owner.length > 256 || owner.includes(':') || owner.includes('/')) {
    throw new Error('A verified account owner is required.');
  }
  return owner;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

function recordKey(ownerKey: string, kind: SecureVaultKind, id: string): string {
  return `${ownerKey}:${kind}:${id}`;
}

function aad(ownerKey: string, kind: SecureVaultKind, id: string): Uint8Array {
  return new TextEncoder().encode(`spendtrack-vault-v1|${ownerKey}|${kind}|${id}`);
}

function openDatabase(): Promise<IDBDatabase> {
  assertBrowserStorage();
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (db.objectStoreNames.contains(STORE)) return;
      const store = db.createObjectStore(STORE, { keyPath: 'key' });
      store.createIndex('ownerKey', 'ownerKey', { unique: false });
      store.createIndex('kind', 'kind', { unique: false });
      store.createIndex('updatedAt', 'updatedAt', { unique: false });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('Unable to open secure Vault storage.'));
  });
}

async function encrypt(ownerKey: string, kind: SecureVaultKind, id: string, value: SecureVaultValue): Promise<{ iv: string; cipherText: string }> {
  const key = await getUnlockedStorageKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(JSON.stringify({ ...value, id }));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(ownerKey, kind, id) }, key, plaintext);
  return { iv: bytesToBase64(iv), cipherText: bytesToBase64(new Uint8Array(ciphertext)) };
}

async function decrypt(record: SecureVaultMetadata): Promise<SecureVaultValue> {
  const key = await getUnlockedStorageKey();
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(record.iv), additionalData: aad(record.ownerKey, record.kind, record.id) },
    key,
    base64ToBytes(record.cipherText),
  );
  const value = JSON.parse(new TextDecoder().decode(plaintext)) as SecureVaultValue;
  if (value.id !== record.id) throw new Error('Secure Vault record identity validation failed.');
  return value;
}

function transaction<T>(db: IDBDatabase, mode: IDBTransactionMode, action: (store: IDBObjectStore, setResult: (value: T) => void, reject: (reason?: unknown) => void) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    let result: T;
    action(tx.objectStore(STORE), (value) => { result = value; }, reject);
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(new Error('Secure Vault storage transaction failed.'));
    tx.onabort = () => reject(new Error('Secure Vault storage transaction was aborted.'));
  });
}

export function validateUpiId(value: string): boolean {
  return /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9._-]{1,63}$/.test(value.trim());
}

export function maskAccountNumber(value: string): string {
  const normalized = value.replace(/\s+/g, '');
  if (normalized.length <= 4) return normalized;
  return `•••• •••• ${normalized.slice(-4)}`;
}

export const SecureVaultStore = {
  async exportOwner(ownerKey: string): Promise<Record<SecureVaultKind, SecureVaultValue[]>> {
    const owner = normalizeOwner(ownerKey);
    return {
      upi: await this.list('upi', owner),
      qr: await this.list('qr', owner),
      bank: await this.list('bank', owner),
      wallet: await this.list('wallet', owner),
    };
  },

  async importOwner(ownerKey: string, records: Partial<Record<SecureVaultKind, SecureVaultValue[]>>): Promise<{ imported: number; skipped: number }> {
    const owner = normalizeOwner(ownerKey);
    let imported = 0; let skipped = 0;
    for (const kind of ['upi', 'qr', 'bank', 'wallet'] as SecureVaultKind[]) {
      for (const value of records[kind] || []) {
        if (!value?.id) { skipped++; continue; }
        if (await this.get(kind, owner, String(value.id))) { skipped++; continue; }
        await this.create(kind, owner, value);
        imported++;
      }
    }
    return { imported, skipped };
  },

  async create(kind: SecureVaultKind, ownerKey: string, value: SecureVaultValue): Promise<SecureVaultValue> {
    const owner = normalizeOwner(ownerKey);
    const id = String(value.id || crypto.randomUUID());
    const db = await openDatabase();
    const now = new Date().toISOString();
    const encrypted = await encrypt(owner, kind, id, value);
    const record: SecureVaultMetadata & { key: string } = {
      key: recordKey(owner, kind, id), id, ownerKey: owner, kind, schemaVersion: SCHEMA_VERSION,
      createdAt: now, updatedAt: now, ...encrypted,
    };
    await transaction<void>(db, 'readwrite', (store, resolve, reject) => {
      const request = store.add(record);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(new Error('Secure Vault record already exists or could not be saved.'));
    });
    return { ...value, id };
  },

  async get(kind: SecureVaultKind, ownerKey: string, id: string): Promise<SecureVaultValue | null> {
    const owner = normalizeOwner(ownerKey);
    const db = await openDatabase();
    const record = await transaction<SecureVaultMetadata | undefined>(db, 'readonly', (store, resolve, reject) => {
      const request = store.get(recordKey(owner, kind, id));
      request.onsuccess = () => resolve(request.result as SecureVaultMetadata | undefined);
      request.onerror = () => reject(new Error('Unable to read secure Vault metadata.'));
    });
    return record ? decrypt(record) : null;
  },

  async list(kind: SecureVaultKind, ownerKey: string): Promise<SecureVaultValue[]> {
    const owner = normalizeOwner(ownerKey);
    const db = await openDatabase();
    const records = await transaction<SecureVaultMetadata[]>(db, 'readonly', (store, resolve, reject) => {
      const request = store.index('ownerKey').getAll(owner);
      request.onsuccess = () => resolve((request.result as SecureVaultMetadata[]).filter((item) => item.kind === kind));
      request.onerror = () => reject(new Error('Unable to list secure Vault metadata.'));
    });
    return Promise.all(records.map(decrypt));
  },

  async update(kind: SecureVaultKind, ownerKey: string, id: string, patch: SecureVaultValue): Promise<SecureVaultValue> {
    const owner = normalizeOwner(ownerKey);
    const db = await openDatabase();
    const existing = await transaction<SecureVaultMetadata | undefined>(db, 'readonly', (store, resolve, reject) => {
      const request = store.get(recordKey(owner, kind, id));
      request.onsuccess = () => resolve(request.result as SecureVaultMetadata | undefined);
      request.onerror = () => reject(new Error('Unable to read secure Vault metadata.'));
    });
    if (!existing) throw new Error('Secure Vault record was not found.');
    const current = await decrypt(existing);
    const next = { ...current, ...patch, id };
    const encrypted = await encrypt(owner, kind, id, next);
    const updated: SecureVaultMetadata & { key: string } = { ...existing, key: recordKey(owner, kind, id), updatedAt: new Date().toISOString(), ...encrypted };
    await transaction<void>(db, 'readwrite', (store, resolve, reject) => {
      const request = store.put(updated);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(new Error('Unable to update secure Vault record.'));
    });
    return next;
  },

  async remove(kind: SecureVaultKind, ownerKey: string, id: string): Promise<boolean> {
    const owner = normalizeOwner(ownerKey);
    const db = await openDatabase();
    return transaction<boolean>(db, 'readwrite', (store, resolve, reject) => {
      const key = recordKey(owner, kind, id);
      const lookup = store.get(key);
      lookup.onsuccess = () => {
        if (!lookup.result) return resolve(false);
        const request = store.delete(key);
        request.onsuccess = () => resolve(true);
        request.onerror = () => reject(new Error('Unable to delete secure Vault record.'));
      };
      lookup.onerror = () => reject(new Error('Unable to locate secure Vault record.'));
    });
  },
};
