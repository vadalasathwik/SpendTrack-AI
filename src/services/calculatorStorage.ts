import { decryptCalculatorValue, encryptCalculatorValue } from '../utils/calculatorCrypto.js';

export type CalculatorType = 'emi' | 'salary';
export interface SavedCalculation {
  id: string;
  type: CalculatorType;
  name: string;
  inputs: Record<string, number | string>;
  formulaVersion: 'v1';
  createdAt: string;
  updatedAt: string;
}

const DB_NAME = 'SpendTrackFinancialCalculatorsDB';
const DB_VERSION = 1;
const STORE = 'calculations';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('Offline calculator storage is unavailable in this browser.'));
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: 'id' }); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Unable to open calculator storage.'));
  });
}

export async function saveCalculation(ownerId: string, calculation: SavedCalculation, passphrase: string): Promise<void> {
  if (!ownerId || passphrase.length < 8) throw new Error('Use a protection passphrase of at least 8 characters.');
  const db = await openDb();
  const encrypted = await encryptCalculatorValue({ ...calculation, ownerId }, passphrase);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put({ id: `${ownerId}:${calculation.id}`, ownerId, encrypted });
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error || new Error('Unable to save calculation.'));
  });
}

export async function loadCalculations(ownerId: string, passphrase: string): Promise<SavedCalculation[]> {
  const db = await openDb();
  const records = await new Promise<any[]>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly'); const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result || []); req.onerror = () => reject(req.error || new Error('Unable to read calculator storage.'));
  });
  const owned = records.filter((record) => record.ownerId === ownerId);
  try { return await Promise.all(owned.map((record) => decryptCalculatorValue<SavedCalculation>(record.encrypted, passphrase))); }
  catch { throw new Error('Unable to unlock saved calculations. Check the protection passphrase.'); }
}

export async function deleteCalculation(ownerId: string, id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => { const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).delete(`${ownerId}:${id}`); tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error || new Error('Unable to delete calculation.')); });
}

/** Export decrypted scenarios only for immediate inclusion in an independently
 * encrypted backup. The passphrase is supplied by the user and never stored. */
export async function exportCalculations(ownerId: string, passphrase: string): Promise<SavedCalculation[]> {
  return loadCalculations(ownerId, passphrase);
}

/** Restore scenarios using the target device's existing calculator repository. */
export async function importCalculations(ownerId: string, calculations: SavedCalculation[], passphrase: string): Promise<{ imported: number; skipped: number }> {
  const existing = new Set((await loadCalculations(ownerId, passphrase)).map((item) => item.id));
  let imported = 0; let skipped = 0;
  for (const calculation of calculations) {
    if (!calculation?.id || existing.has(calculation.id)) { skipped++; continue; }
    await saveCalculation(ownerId, calculation, passphrase);
    existing.add(calculation.id);
    imported++;
  }
  return { imported, skipped };
}
