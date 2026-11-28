/**
 * Read-only discovery and explicitly confirmed recovery for pre-Sprint-1
 * browser data. Unknown data is quarantined: it is never assigned, replayed,
 * deleted, or decrypted outside the originating browser profile.
 */
import { decryptLocalData } from '../utils/localAesCrypto.js';
import { saveCachedItem } from './offlineStore.js';

export type RecoverySource = 'SpendTrackOfflineOSDB' | 'SpendTrackQRVault' | 'TrackPayOfflineDB' | 'WalletLocalStorage' | 'LegacyBackup';
export type RecoveryStatus = 'verified' | 'quarantined' | 'unreadable';
export interface LegacyRecoveryItem {
  source: RecoverySource;
  key: string;
  entity?: 'expenses' | 'incomes' | 'notes' | 'planner';
  status: RecoveryStatus;
  reason: string;
  payload?: any;
}

const domainStores = ['expenses', 'incomes', 'notes', 'planner'] as const;
const open = (name: string) => new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open(name);
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
const all = (db: IDBDatabase, store: string) => new Promise<any[]>((resolve, reject) => {
  if (!db.objectStoreNames.contains(store)) return resolve([]);
  const request = db.transaction(store, 'readonly').objectStore(store).getAll();
  request.onsuccess = () => resolve(request.result || []);
  request.onerror = () => reject(request.error);
});

export async function previewLegacyRecovery(userId: string): Promise<LegacyRecoveryItem[]> {
  const preview: LegacyRecoveryItem[] = [];
  try {
    const db = await open('SpendTrackOfflineOSDB');
    for (const entity of domainStores) for (const row of await all(db, entity)) {
      if (row.ownerId) continue;
      try {
        const payload = await decryptLocalData<any>(row.cipherText);
        const verified = payload?.userId === userId;
        preview.push({ source: 'SpendTrackOfflineOSDB', key: row.id, entity, status: verified ? 'verified' : 'quarantined', reason: verified ? 'Payload userId matches the signed-in account.' : 'No trustworthy owner match.', payload: verified ? payload : undefined });
      } catch { preview.push({ source: 'SpendTrackOfflineOSDB', key: row.id, entity, status: 'unreadable', reason: 'Cannot decrypt in this browser profile or data is corrupt.' }); }
    }
    for (const row of await all(db, 'write_queue')) if (!row.ownerId) preview.push({ source: 'SpendTrackOfflineOSDB', key: row.id, status: 'quarantined', reason: 'Legacy pending operations are never replayed automatically.' });
  } catch { /* unavailable browser storage is not an error */ }
  try { for (const row of await all(await open('SpendTrackQRVault'), 'qr_items')) if (!row.ownerId) preview.push({ source: 'SpendTrackQRVault', key: row.id, status: 'quarantined', reason: 'Encrypted QR metadata has no trustworthy account owner.' }); } catch {}
  try { const db = await open('TrackPayOfflineDB'); for (const store of ['cache_store', 'mutation_queue']) for (const row of await all(db, store)) preview.push({ source: 'TrackPayOfflineDB', key: String(row.key ?? row.id), status: 'quarantined', reason: 'Legacy store has no authenticated ownership metadata.' }); } catch {}
  for (const key of ['spendtrack_vault_upis', 'spendtrack_vault_bank_records']) if (localStorage.getItem(key)) preview.push({ source: 'WalletLocalStorage', key, status: 'quarantined', reason: 'Wallet records have no trustworthy owner.' });
  return preview;
}

/** Imports only selected, verified cache records after a user confirmation UI. */
export async function recoverVerifiedLegacyItems(items: LegacyRecoveryItem[], confirmed: boolean): Promise<number> {
  if (!confirmed) throw new Error('Recovery requires explicit confirmation.');
  let recovered = 0;
  for (const item of items) {
    if (item.source !== 'SpendTrackOfflineOSDB' || item.status !== 'verified' || !item.entity || !item.payload?.id) continue;
    await saveCachedItem(item.entity, item.payload);
    recovered++;
  }
  return recovered;
}
