import { createLocalFinancialRepository, LocalEntityName } from './localFinancialRepository.js';
import { getStoredUserProfile } from './authService.js';
import { SecureVaultStore } from './secureVaultStore.js';
import { exportCalculations, importCalculations, type SavedCalculation } from './calculatorStorage.js';

const FORMAT = 'SPENDTRACK_DEVICE_BACKUP';
const VERSION = 3;
const ITERATIONS = 310_000;
const ENTITIES: LocalEntityName[] = ['expenses', 'incomes', 'categories', 'budgets', 'recurringBills', 'reminders', 'investments', 'savings', 'goals', 'loans', 'notebook'];
type Envelope = { format: string; version: number; salt: string; iv: string; ciphertext: string };
const b64 = (bytes: Uint8Array) => { let value = ''; for (const byte of bytes) value += String.fromCharCode(byte); return btoa(value); };
const unb64 = (value: string) => Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
function ownerKey(): string { const user = getStoredUserProfile(); const key = String(user?.id || '').trim(); if (!key || key.includes(':')) throw new Error('A verified local account is required for backup operations.'); return key; }
async function derive(passphrase: string, salt: Uint8Array): Promise<CryptoKey> { if (!passphrase || passphrase.length < 10) throw new Error('Backup passphrase must contain at least 10 characters.'); const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }

let activeBackupPassphrase: string | null = null;
let activeCalculatorPassphrase: string | null = null;
export function setBackupPassphrase(passphrase: string | null): void { activeBackupPassphrase = passphrase; }
export function setCalculatorBackupPassphrase(passphrase: string | null): void { activeCalculatorPassphrase = passphrase; }
function backupPassphrase(): string { if (!activeBackupPassphrase) throw new Error('Enter a backup passphrase before exporting.'); return activeBackupPassphrase; }

export async function exportLocalBackup(): Promise<Blob> {
  const owner = ownerKey(); const repo = createLocalFinancialRepository(owner); const records: Record<string, unknown[]> = {};
  for (const entity of ENTITIES) records[entity] = await repo.list(entity);
  const vault = await SecureVaultStore.exportOwner(owner);
  // Attachment portable recovery is intentionally deferred until dedicated
  // integrity, ownership and interrupted-restore tests are accepted.
  const attachments: Array<never> = [];
  const calculators: SavedCalculation[] = activeCalculatorPassphrase ? await exportCalculations(owner, activeCalculatorPassphrase) : [];
  const manifest = { entities: Object.fromEntries(ENTITIES.map((entity) => [entity, records[entity].length])), vault: Object.fromEntries(Object.entries(vault).map(([kind, values]) => [kind, values.length])), calculators: calculators.length, attachments: attachments.length, exclusions: ['legacy-wallet', 'legacy-migration'] };
  const payload = { format: FORMAT, version: VERSION, ownerKey: owner, exportedAt: new Date().toISOString(), manifest, records, vault, calculators, attachments };
  const salt = crypto.getRandomValues(new Uint8Array(16)); const iv = crypto.getRandomValues(new Uint8Array(12)); const key = await derive(backupPassphrase(), salt);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(`${FORMAT}|${VERSION}`) }, key, new TextEncoder().encode(JSON.stringify(payload)));
  return new Blob([JSON.stringify({ format: FORMAT, version: VERSION, salt: b64(salt), iv: b64(iv), ciphertext: b64(new Uint8Array(cipher)) } satisfies Envelope)], { type: 'application/octet-stream' });
}

async function decryptEnvelope(file: Blob, passphrase: string): Promise<any> {
  const envelope = JSON.parse(await file.text()) as Envelope;
  if (envelope.format !== FORMAT || envelope.version !== VERSION) throw new Error('Unsupported or invalid backup format.');
  const key = await derive(passphrase, unb64(envelope.salt));
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(envelope.iv), additionalData: new TextEncoder().encode(`${FORMAT}|${VERSION}`) }, key, unb64(envelope.ciphertext));
    const data = JSON.parse(new TextDecoder().decode(plain));
    if (data.format !== FORMAT || data.version !== VERSION || !data.records || !data.vault || !Array.isArray(data.calculators) || !Array.isArray(data.attachments)) throw new Error('Invalid backup payload.');
    return data;
  } catch { throw new Error('Incorrect backup passphrase or tampered backup.'); }
}

export async function previewLocalBackup(file: Blob, passphrase: string) {
  const data = await decryptEnvelope(file, passphrase); const counts: Record<string, number> = Object.fromEntries(ENTITIES.map((entity) => [entity, Array.isArray(data.records[entity]) ? data.records[entity].length : 0]));
  for (const [kind, values] of Object.entries(data.vault || {})) counts[`vault:${kind}`] = Array.isArray(values) ? values.length : 0;
  counts.calculators = data.calculators.length; counts.attachments = Number(data.manifest?.attachments || 0);
  return { version: data.version, exportedAt: data.exportedAt, counts, exclusions: data.manifest?.exclusions || [] };
}

export async function restoreLocalBackup(file: Blob, passphrase: string) {
  const data = await decryptEnvelope(file, passphrase); const owner = ownerKey();
  if (data.ownerKey !== owner) throw new Error('This backup belongs to a different local account.');
  const repo = createLocalFinancialRepository(owner); const mutations: any[] = [];
  for (const entity of ENTITIES) for (const value of data.records[entity] || []) { if (!value?.id || await repo.get(entity, value.id)) continue; mutations.push({ entity, action: 'create', id: String(value.id), value }); }
  if (mutations.length) await repo.atomic(mutations);
  const vaultResult = await SecureVaultStore.importOwner(owner, data.vault || {});
  const attachmentResult = { imported: 0, skipped: data.attachments?.length || 0 };
  const calculatorResult = activeCalculatorPassphrase ? await importCalculations(owner, data.calculators, activeCalculatorPassphrase) : { imported: 0, skipped: data.calculators.length };
  return { imported: mutations.length + vaultResult.imported + attachmentResult.imported + calculatorResult.imported, skipped: ENTITIES.reduce((sum, entity) => sum + (data.records[entity]?.length || 0), 0) - mutations.length + vaultResult.skipped + attachmentResult.skipped + calculatorResult.skipped, calculatorExcluded: !activeCalculatorPassphrase && data.calculators.length > 0 };
}
