import type {
  CategoryItem,
  EmiItem,
  Expense,
  FinancialNote,
  GoalItem,
  IncomeItem,
  InvestmentItem,
  RecurringExpense,
  ReminderItem,
  SavingItem,
} from '../types.js';
import { decryptLocalDataStrict, encryptLocalDataStrict } from '../utils/localAesCrypto.js';

export type LocalEntityName =
  | 'expenses'
  | 'incomes'
  | 'categories'
  | 'budgets'
  | 'recurringBills'
  | 'reminders'
  | 'investments'
  | 'savings'
  | 'goals'
  | 'loans'
  | 'notebook';

export interface LocalEntityMap {
  expenses: Expense;
  incomes: IncomeItem;
  categories: CategoryItem;
  budgets: Record<string, unknown>;
  recurringBills: RecurringExpense;
  reminders: ReminderItem;
  investments: InvestmentItem;
  savings: SavingItem;
  goals: GoalItem;
  loans: EmiItem;
  notebook: FinancialNote;
}

export interface LocalRecord<T> {
  key: string;
  ownerKey: string;
  id: string;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
  cipherText: string;
  value?: T;
}

export interface LocalListOptions<T> {
  filter?: Partial<Record<keyof T & string, unknown>>;
  sortBy?: keyof T & string;
  direction?: 'asc' | 'desc';
  limit?: number;
}

export interface LocalMutation<T extends { id: string }> {
  entity: LocalEntityName;
  action: 'create' | 'update' | 'delete';
  id: string;
  value?: T;
  mutationId?: string;
}

export class LocalStorageError extends Error {
  readonly code: 'UNAVAILABLE' | 'OPEN_FAILED' | 'READ_FAILED' | 'WRITE_FAILED' | 'NOT_FOUND' | 'INVALID_OWNER' | 'INVALID_RECORD';

  constructor(code: LocalStorageError['code'], message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'LocalStorageError';
    this.code = code;
  }
}

export const LOCAL_FINANCIAL_DB_NAME = 'SpendTrackLocalFinancialDB';
export const LOCAL_FINANCIAL_DB_VERSION = 1;
export const LOCAL_FINANCIAL_SCHEMA_VERSION = 1;

const ENTITY_NAMES: LocalEntityName[] = [
  'expenses', 'incomes', 'categories', 'budgets', 'recurringBills', 'reminders',
  'investments', 'savings', 'goals', 'loans', 'notebook',
];
const MUTATION_LEDGER = 'mutation_ledger';

type StoredEnvelope = Omit<LocalRecord<unknown>, 'value'>;

function assertBrowserStorage(): void {
  if (typeof indexedDB === 'undefined') {
    throw new LocalStorageError('UNAVAILABLE', 'Device-local financial storage is unavailable in this browser.');
  }
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `local_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function recordKey(ownerKey: string, id: string): string {
  return `${ownerKey}:${id}`;
}

function normalizeOwner(ownerKey: string): string {
  const normalized = ownerKey.trim();
  if (!normalized || normalized.length > 256 || normalized.includes(':')) {
    throw new LocalStorageError('INVALID_OWNER', 'A verified, non-empty owner key is required for local financial storage.');
  }
  return normalized;
}

function matches<T>(value: T, filter?: Partial<Record<keyof T & string, unknown>>): boolean {
  if (!filter) return true;
  return Object.entries(filter).every(([key, expected]) => (value as Record<string, unknown>)[key] === expected);
}

function compare<T>(a: T, b: T, field?: keyof T & string): number {
  if (!field) return 0;
  const left = (a as Record<string, unknown>)[field];
  const right = (b as Record<string, unknown>)[field];
  if (left === right) return 0;
  if (left === undefined || left === null) return -1;
  if (right === undefined || right === null) return 1;
  return left < right ? -1 : 1;
}

function openDatabase(): Promise<IDBDatabase> {
  assertBrowserStorage();
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(LOCAL_FINANCIAL_DB_NAME, LOCAL_FINANCIAL_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const entity of ENTITY_NAMES) {
        if (db.objectStoreNames.contains(entity)) continue;
        const store = db.createObjectStore(entity, { keyPath: 'key' });
        store.createIndex('ownerKey', 'ownerKey', { unique: false });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(MUTATION_LEDGER)) {
        const ledger = db.createObjectStore(MUTATION_LEDGER, { keyPath: 'key' });
        ledger.createIndex('ownerKey', 'ownerKey', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new LocalStorageError('OPEN_FAILED', 'Unable to open device-local financial storage.', { cause: request.error }));
    request.onblocked = () => reject(new LocalStorageError('OPEN_FAILED', 'Device-local financial storage is blocked by another browser tab.'));
  });
}

async function encryptValue<T>(value: T): Promise<string> {
  try {
    return await encryptLocalDataStrict(value);
  } catch (error) {
    throw new LocalStorageError('WRITE_FAILED', 'Unable to protect the local financial record.', { cause: error });
  }
}

async function decryptValue<T>(cipherText: string): Promise<T> {
  try {
    return await decryptLocalDataStrict<T>(cipherText);
  } catch (error) {
    throw new LocalStorageError('READ_FAILED', 'Unable to read the local financial record.', { cause: error });
  }
}

export interface LocalFinancialRepository {
  create<E extends LocalEntityName>(entity: E, value: Omit<LocalEntityMap[E], 'id'> & Partial<Pick<LocalEntityMap[E], 'id'>>): Promise<LocalEntityMap[E]>;
  get<E extends LocalEntityName>(entity: E, id: string): Promise<LocalEntityMap[E] | null>;
  list<E extends LocalEntityName>(entity: E, options?: LocalListOptions<LocalEntityMap[E]>): Promise<LocalEntityMap[E][]>;
  update<E extends LocalEntityName>(entity: E, id: string, patch: Partial<LocalEntityMap[E]>): Promise<LocalEntityMap[E]>;
  delete(entity: LocalEntityName, id: string): Promise<boolean>;
  atomic(mutations: LocalMutation<any>[]): Promise<void>;
  hasMutation(mutationId: string): Promise<boolean>;
}

export function createLocalFinancialRepository(ownerKey: string): LocalFinancialRepository {
  const owner = normalizeOwner(ownerKey);

  async function readEnvelope<E extends LocalEntityName>(entity: E, id: string): Promise<{ db: IDBDatabase; envelope: StoredEnvelope } | null> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const request = db.transaction(entity, 'readonly').objectStore(entity).get(recordKey(owner, id));
      request.onsuccess = () => resolve(request.result ? { db, envelope: request.result as StoredEnvelope } : null);
      request.onerror = () => reject(new LocalStorageError('READ_FAILED', 'Unable to read device-local financial storage.', { cause: request.error }));
    });
  }

  async function read<E extends LocalEntityName>(entity: E, id: string): Promise<LocalEntityMap[E] | null> {
    const result = await readEnvelope(entity, id);
    return result ? decryptValue<LocalEntityMap[E]>(result.envelope.cipherText) : null;
  }

  async function write(entity: LocalEntityName, value: any, id: string, action: 'create' | 'update'): Promise<void> {
    if (!value || typeof value !== 'object') throw new LocalStorageError('INVALID_RECORD', 'A local financial record must be an object.');
    const db = await openDatabase();
    const now = new Date().toISOString();
    const existing = action === 'update' ? await read(entity, id) : null;
    if (action === 'update' && !existing) throw new LocalStorageError('NOT_FOUND', `Local ${entity} record was not found.`);
    const createdAt = String((existing as any)?.createdAt || value.createdAt || now);
    const envelope: StoredEnvelope = {
      key: recordKey(owner, id), ownerKey: owner, id,
      schemaVersion: LOCAL_FINANCIAL_SCHEMA_VERSION,
      createdAt, updatedAt: now,
      cipherText: await encryptValue({ ...(existing as any || {}), ...value, id, createdAt, updatedAt: now }),
    };
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(entity, 'readwrite');
      transaction.objectStore(entity).put(envelope);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(new LocalStorageError('WRITE_FAILED', 'Unable to write device-local financial storage.', { cause: transaction.error }));
      transaction.onabort = () => reject(new LocalStorageError('WRITE_FAILED', 'The local financial write was aborted.', { cause: transaction.error }));
    });
  }

  return {
    async create(entity, value) {
      const id = String((value as any).id || makeId());
      if (await read(entity, id)) throw new LocalStorageError('WRITE_FAILED', `Local ${entity} record already exists.`);
      const record = { ...(value as any), id, createdAt: (value as any).createdAt || new Date().toISOString() };
      await write(entity, record, id, 'create');
      return record as LocalEntityMap[typeof entity];
    },
    get: read,
    async list(entity, options) {
      const db = await openDatabase();
      const envelopes = await new Promise<StoredEnvelope[]>((resolve, reject) => {
        const request = db.transaction(entity, 'readonly').objectStore(entity).index('ownerKey').getAll(owner);
        request.onsuccess = () => resolve((request.result || []) as StoredEnvelope[]);
        request.onerror = () => reject(new LocalStorageError('READ_FAILED', 'Unable to list local financial records.', { cause: request.error }));
      });
      const values = await Promise.all(envelopes.map((item) => decryptValue<LocalEntityMap[typeof entity]>(item.cipherText)));
      const filtered = values.filter((value) => matches(value, options?.filter));
      filtered.sort((a, b) => compare(a, b, options?.sortBy) * (options?.direction === 'desc' ? -1 : 1));
      return typeof options?.limit === 'number' ? filtered.slice(0, Math.max(0, options.limit)) : filtered;
    },
    async update(entity, id, patch) {
      const existing = await read(entity, id);
      if (!existing) throw new LocalStorageError('NOT_FOUND', `Local ${entity} record was not found.`);
      const updated = { ...existing, ...patch, id };
      await write(entity, updated, id, 'update');
      return updated as LocalEntityMap[typeof entity];
    },
    async delete(entity, id) {
      const db = await openDatabase();
      return new Promise<boolean>((resolve, reject) => {
        const transaction = db.transaction(entity, 'readwrite');
        const store = transaction.objectStore(entity);
        const lookup = store.get(recordKey(owner, id));
        lookup.onsuccess = () => {
          if (!lookup.result) { resolve(false); return; }
          const request = store.delete(recordKey(owner, id));
          request.onsuccess = () => resolve(true);
          request.onerror = () => reject(new LocalStorageError('WRITE_FAILED', 'Unable to delete the local financial record.', { cause: request.error }));
        };
        lookup.onerror = () => reject(new LocalStorageError('READ_FAILED', 'Unable to locate the local financial record for deletion.', { cause: lookup.error }));
      });
    },
    async atomic(mutations) {
      if (!mutations.length) return;
      const db = await openDatabase();
      const prepared: Array<{ entity: LocalEntityName; key: string; envelope?: StoredEnvelope; delete: boolean }> = [];
      const mutationIds = mutations.map((mutation) => mutation.mutationId).filter((id): id is string => Boolean(id));
      for (const mutationId of mutationIds) {
        if (await this.hasMutation(mutationId)) throw new LocalStorageError('WRITE_FAILED', 'This local mutation has already been applied.');
      }
      for (const mutation of mutations) {
        if (!mutation.id || !mutation.entity) throw new LocalStorageError('INVALID_RECORD', 'Atomic local mutations require an entity and ID.');
        if (mutation.action === 'delete') prepared.push({ entity: mutation.entity, key: recordKey(owner, mutation.id), delete: true });
        else {
          const existing = mutation.action === 'update' ? await read(mutation.entity, mutation.id) : null;
          if (mutation.action === 'update' && !existing) throw new LocalStorageError('NOT_FOUND', `Local ${mutation.entity} record was not found.`);
          if (mutation.action === 'create' && await read(mutation.entity, mutation.id)) throw new LocalStorageError('WRITE_FAILED', `Local ${mutation.entity} record already exists.`);
          const now = new Date().toISOString();
          const value = { ...(existing as any || {}), ...(mutation.value || {}), id: mutation.id, createdAt: (existing as any)?.createdAt || (mutation.value as any)?.createdAt || now, updatedAt: now };
          prepared.push({ entity: mutation.entity, key: recordKey(owner, mutation.id), delete: false, envelope: { key: recordKey(owner, mutation.id), ownerKey: owner, id: mutation.id, schemaVersion: LOCAL_FINANCIAL_SCHEMA_VERSION, createdAt: value.createdAt, updatedAt: now, cipherText: await encryptValue(value) } });
        }
      }
      const stores = [...new Set([...prepared.map((item) => item.entity), ...(mutationIds.length ? [MUTATION_LEDGER as LocalEntityName] : [])])];
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(stores, 'readwrite');
        for (const item of prepared) {
          const store = transaction.objectStore(item.entity);
          if (item.delete) store.delete(item.key);
          else store.put(item.envelope);
        }
        if (mutationIds.length) {
          const ledger = transaction.objectStore(MUTATION_LEDGER);
          for (const mutationId of mutationIds) ledger.put({ key: recordKey(owner, mutationId), ownerKey: owner, mutationId, appliedAt: new Date().toISOString() });
        }
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(new LocalStorageError('WRITE_FAILED', 'The atomic local financial transaction failed.', { cause: transaction.error }));
        transaction.onabort = () => reject(new LocalStorageError('WRITE_FAILED', 'The atomic local financial transaction was aborted.', { cause: transaction.error }));
      });
    },
    async hasMutation(mutationId) {
      const db = await openDatabase();
      return new Promise<boolean>((resolve, reject) => {
        const request = db.transaction(MUTATION_LEDGER, 'readonly').objectStore(MUTATION_LEDGER).get(recordKey(owner, mutationId));
        request.onsuccess = () => resolve(Boolean(request.result));
        request.onerror = () => reject(new LocalStorageError('READ_FAILED', 'Unable to read the local mutation ledger.', { cause: request.error }));
      });
    },
  };
}
