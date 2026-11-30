import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, Plus, QrCode, ShieldCheck, Trash2, Unlock, WalletCards } from 'lucide-react';
import { useUser } from '../context/UserContext.js';
import { generateQRCodeDataUrl } from '../utils/qrGenerator.js';
import { hasSecureStorageSetup, isStorageUnlocked, lockSecureStorage, setupSecureStorage, unlockSecureStorage } from '../services/secureStorageKeyManager.js';
import { maskAccountNumber, SecureVaultStore, validateUpiId, type SecureVaultKind, type SecureVaultValue } from '../services/secureVaultStore.js';
import { exportLocalBackup, previewLocalBackup, restoreLocalBackup, setBackupPassphrase, setCalculatorBackupPassphrase } from '../services/localBackupService.js';

type VaultTab = 'upi' | 'qr' | 'bank';

interface SecureVaultPageProps { initialTab?: VaultTab; onBack?: () => void; }

function errorMessage(error: unknown): string { return error instanceof Error ? error.message : 'Secure Vault operation failed.'; }

export const SecureVaultPage: React.FC<SecureVaultPageProps> = ({ initialTab = 'upi', onBack }) => {
  const { user } = useUser();
  const owner = user?.id || '';
  const [configured, setConfigured] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [tab, setTab] = useState<VaultTab>(initialTab);
  const [passphrase, setPassphrase] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [items, setItems] = useState<SecureVaultValue[]>([]);
  const [editing, setEditing] = useState<SecureVaultValue | null>(null);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [backupPassphrase, setBackupPassphraseState] = useState('');
  const [calculatorPassphrase, setCalculatorPassphrase] = useState('');
  const [backupStatus, setBackupStatus] = useState('');
  const [form, setForm] = useState<Record<string, string>>({ name: '', upiId: '', notes: '', bankName: '', accountHolderName: '', accountNumber: '', ifsc: '', accountType: 'Savings' });

  const isSetup = configured && unlocked;
  const records = useMemo(() => items, [items]);

  useEffect(() => {
    let mounted = true;
    void hasSecureStorageSetup().then((value) => { if (mounted) { setConfigured(value); setUnlocked(value && isStorageUnlocked()); } }).catch(() => {});
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!isSetup || !owner) return;
    void loadRecords();
  }, [isSetup, owner, tab]);

  async function loadRecords(): Promise<void> {
    try { setItems(await SecureVaultStore.list(tab, owner)); setError(''); } catch (err) { setError(errorMessage(err)); }
  }

  function resetForm(): void {
    setForm({ name: '', upiId: '', notes: '', bankName: '', accountHolderName: '', accountNumber: '', ifsc: '', accountType: 'Savings' });
    setEditing(null);
  }

  async function handleSetup(): Promise<void> {
    setError('');
    if (!passphrase || passphrase !== confirmation) { setError('Passphrases must match.'); return; }
    try { await setupSecureStorage(passphrase); setConfigured(true); setUnlocked(true); setPassphrase(''); setConfirmation(''); } catch (err) { setError(errorMessage(err)); }
  }

  async function handleUnlock(): Promise<void> {
    setError('');
    try { await unlockSecureStorage(passphrase); setUnlocked(true); setPassphrase(''); } catch (err) { setError('Incorrect passphrase or corrupted secure metadata.'); }
  }

  function lock(): void { lockSecureStorage(); setUnlocked(false); setItems([]); setRevealed({}); resetForm(); }

  async function exportBackup(): Promise<void> {
    setBackupStatus('');
    try {
      if (backupPassphrase.length < 10) throw new Error('Use a backup passphrase of at least 10 characters.');
      setBackupPassphrase(backupPassphrase);
      setCalculatorBackupPassphrase(calculatorPassphrase || null);
      const blob = await exportLocalBackup();
      const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `spendtrack-backup-${new Date().toISOString().slice(0, 10)}.stbackup`; anchor.click(); URL.revokeObjectURL(url);
      setBackupStatus('Encrypted backup downloaded. Keep the backup passphrase separately.');
    } catch (err) { setBackupStatus(errorMessage(err)); } finally { setBackupPassphrase(null); setCalculatorBackupPassphrase(null); }
  }

  async function restoreBackup(file: File): Promise<void> {
    setBackupStatus('');
    try {
      if (backupPassphrase.length < 10) throw new Error('Use the backup passphrase (10+ characters).');
      const preview = await previewLocalBackup(file, backupPassphrase);
      const total = Object.values(preview.counts).reduce((sum, count) => sum + Number(count), 0);
      if (!window.confirm(`Restore ${total} encrypted records? Existing records will not be overwritten.`)) return;
      setBackupPassphrase(backupPassphrase);
      setCalculatorBackupPassphrase(calculatorPassphrase || null);
      const result = await restoreLocalBackup(file, backupPassphrase);
      setBackupStatus(`Restore verified: ${result.imported} imported, ${result.skipped} skipped.`);
      await loadRecords();
    } catch (err) { setBackupStatus(errorMessage(err)); } finally { setBackupPassphrase(null); setCalculatorBackupPassphrase(null); }
  }

  async function save(event: React.FormEvent): Promise<void> {
    event.preventDefault(); setError('');
    try {
      let value: SecureVaultValue;
      if (tab === 'upi') {
        if (!form.name.trim() || !validateUpiId(form.upiId)) throw new Error('Enter a valid UPI ID and label.');
        value = { name: form.name.trim(), upiId: form.upiId.trim(), notes: form.notes.trim() || undefined };
      } else if (tab === 'qr') {
        if (!form.name.trim() || !validateUpiId(form.upiId)) throw new Error('Enter a valid UPI ID and label.');
        value = { name: form.name.trim(), upiId: form.upiId.trim(), notes: form.notes.trim() || undefined, qrData: `upi://${form.upiId.trim()}` };
        value.qrDataUrl = await generateQRCodeDataUrl(String(value.qrData));
      } else {
        if (!form.bankName.trim() || !form.accountHolderName.trim() || !form.accountNumber.trim()) throw new Error('Bank name, account holder and account number are required.');
        value = { bankName: form.bankName.trim(), accountHolderName: form.accountHolderName.trim(), accountNumber: form.accountNumber.trim(), ifsc: form.ifsc.trim().toUpperCase() || undefined, accountType: form.accountType, notes: form.notes.trim() || undefined };
      }
      if (editing?.id) await SecureVaultStore.update(tab, owner, String(editing.id), value);
      else await SecureVaultStore.create(tab, owner, value);
      resetForm(); await loadRecords();
    } catch (err) { setError(errorMessage(err)); }
  }

  async function remove(id: string): Promise<void> {
    if (!window.confirm('Delete this secure Vault record?')) return;
    try { await SecureVaultStore.remove(tab, owner, id); await loadRecords(); } catch (err) { setError(errorMessage(err)); }
  }

  function edit(item: SecureVaultValue): void { setEditing(item); setForm(Object.fromEntries(Object.entries(item).map(([key, value]) => [key, String(value ?? '')]))); }

  if (!isSetup) {
    return <section className="mx-auto max-w-xl space-y-5 pb-28" aria-labelledby="secure-vault-title">
      <header className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div className="mb-3 flex items-center gap-3"><span className="rounded-2xl bg-blue-100 p-3 text-blue-700 dark:bg-blue-500/20 dark:text-blue-200"><Lock aria-hidden="true" /></span><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-200">Device-local protection</p><h1 id="secure-vault-title" className="text-2xl font-black text-slate-900 dark:text-white">Financial Vault</h1></div></div>
        <p className="text-sm text-slate-600 dark:text-slate-300">Your Vault is protected by a passphrase. The passphrase is never saved; forgotten passphrases cannot be reset without losing access to encrypted records.</p>
      </header>
      <form onSubmit={(event) => { event.preventDefault(); void (configured ? handleUnlock() : handleSetup()); }} className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <h2 className="text-lg font-black text-slate-900 dark:text-white">{configured ? 'Unlock Vault' : 'Set up Vault'}</h2>
        <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">Passphrase<input aria-label="Vault passphrase" type="password" minLength={10} required value={passphrase} onChange={(event) => setPassphrase(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-600" /></label>
        {!configured && <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">Confirm passphrase<input aria-label="Confirm Vault passphrase" type="password" minLength={10} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-600" /></label>}
        {error && <p role="alert" className="text-sm font-bold text-rose-700 dark:text-rose-300">{error}</p>}
        <button className="min-h-11 w-full rounded-xl bg-blue-700 px-4 font-bold text-white hover:bg-blue-800">{configured ? 'Unlock Vault' : 'Create encrypted Vault'}</button>
      </form>
    </section>;
  }

  return <section className="mx-auto max-w-3xl space-y-5 pb-28" aria-labelledby="secure-vault-title">
    <header className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-start justify-between gap-3"><div className="flex items-center gap-3">{onBack && <button type="button" aria-label="Back to Vault" onClick={onBack} className="min-h-11 min-w-11 rounded-xl border border-slate-300 dark:border-slate-600"><ArrowLeft className="mx-auto" /></button>}<div><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300"><ShieldCheck size={15} /> Unlocked on this device</p><h1 id="secure-vault-title" className="text-2xl font-black text-slate-900 dark:text-white">Financial Vault</h1></div></div><button type="button" onClick={lock} className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-bold text-slate-700 dark:border-slate-600 dark:text-slate-200"><Lock size={16} className="mr-1 inline" /> Lock</button></div>
      <div className="mt-4 grid grid-cols-3 gap-2" role="tablist" aria-label="Vault categories">{(['upi', 'qr', 'bank'] as VaultTab[]).map((value) => <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => { setTab(value); resetForm(); }} className={`min-h-11 rounded-xl px-2 text-sm font-bold ${tab === value ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'}`}>{value === 'upi' ? 'UPI IDs' : value === 'qr' ? 'QR Passes' : 'Bank Accounts'}</button>)}</div>
    </header>
    <form onSubmit={(event) => void save(event)} className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <h2 className="text-lg font-black text-slate-900 dark:text-white">{editing ? 'Edit record' : `Add ${tab === 'bank' ? 'bank account' : tab === 'qr' ? 'QR pass' : 'UPI ID'}`}</h2>
      {tab !== 'bank' ? <><label className="block text-sm font-bold text-slate-700 dark:text-slate-200">Name / label<input aria-label="Vault record name" required value={form.name || ''} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-600" /></label><label className="block text-sm font-bold text-slate-700 dark:text-slate-200">UPI ID<input aria-label="Vault UPI ID" required value={form.upiId || ''} onChange={(event) => setForm({ ...form, upiId: event.target.value })} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-600" /></label></> : <><label className="block text-sm font-bold text-slate-700 dark:text-slate-200">Bank name<input aria-label="Vault bank name" required value={form.bankName || ''} onChange={(event) => setForm({ ...form, bankName: event.target.value })} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-600" /></label><label className="block text-sm font-bold text-slate-700 dark:text-slate-200">Account holder<input aria-label="Vault account holder" required value={form.accountHolderName || ''} onChange={(event) => setForm({ ...form, accountHolderName: event.target.value })} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-600" /></label><label className="block text-sm font-bold text-slate-700 dark:text-slate-200">Account number<input aria-label="Vault account number" required inputMode="numeric" value={form.accountNumber || ''} onChange={(event) => setForm({ ...form, accountNumber: event.target.value })} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-600" /></label><label className="block text-sm font-bold text-slate-700 dark:text-slate-200">IFSC<input aria-label="Vault IFSC" value={form.ifsc || ''} onChange={(event) => setForm({ ...form, ifsc: event.target.value })} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 uppercase dark:border-slate-600" /></label></>}
      <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">Notes<textarea aria-label="Vault notes" value={form.notes || ''} onChange={(event) => setForm({ ...form, notes: event.target.value })} className="mt-1 min-h-20 w-full rounded-xl border border-slate-300 bg-transparent p-3 dark:border-slate-600" /></label>
      {error && <p role="alert" className="text-sm font-bold text-rose-700 dark:text-rose-300">{error}</p>}<div className="flex gap-2"><button type="submit" className="min-h-11 rounded-xl bg-blue-700 px-4 font-bold text-white"><Plus className="mr-1 inline" size={16} />{editing ? 'Update record' : 'Save securely'}</button>{editing && <button type="button" onClick={resetForm} className="min-h-11 rounded-xl border border-slate-300 px-4 font-bold dark:border-slate-600">Cancel</button>}</div>
    </form>
    <div className="space-y-3" aria-live="polite">{records.length === 0 ? <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-600 dark:border-slate-600 dark:text-slate-300">No secure records yet.</p> : records.map((item) => { const id = String(item.id); const account = String(item.accountNumber || ''); const isRevealed = Boolean(revealed[id]); return <article key={id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800"><div className="flex items-start justify-between gap-3"><div><h3 className="font-black text-slate-900 dark:text-white">{String(item.name || item.bankName || 'Secure record')}</h3>{tab === 'bank' ? <p className="text-sm text-slate-600 dark:text-slate-300">{String(item.accountHolderName || '')} · {isRevealed ? account : maskAccountNumber(account)}</p> : <p className="text-sm text-slate-600 dark:text-slate-300">{String(item.upiId || '')}</p>}{item.notes && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{String(item.notes)}</p>}</div><div className="flex gap-2"><button type="button" className="min-h-11 min-w-11 rounded-xl border border-slate-300 dark:border-slate-600" aria-label={isRevealed ? 'Hide account number' : 'Reveal account number'} onClick={() => setRevealed({ ...revealed, [id]: !isRevealed })}>{isRevealed ? <EyeOff className="mx-auto" size={17} /> : <Eye className="mx-auto" size={17} />}</button><button type="button" className="min-h-11 min-w-11 rounded-xl border border-slate-300 dark:border-slate-600" aria-label="Edit secure record" onClick={() => edit(item)}>✎</button><button type="button" className="min-h-11 min-w-11 rounded-xl border border-rose-300 text-rose-700 dark:border-rose-500/50 dark:text-rose-300" aria-label="Delete secure record" onClick={() => void remove(id)}><Trash2 className="mx-auto" size={17} /></button></div></div>{tab === 'qr' && item.qrDataUrl && <img className="mt-3 h-32 w-32 rounded-xl border border-slate-200 p-2 dark:border-slate-600" src={String(item.qrDataUrl)} alt="Encrypted local QR pass" />}</article>; })}</div>
    <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800" aria-labelledby="backup-title"><h2 id="backup-title" className="text-lg font-black text-slate-900 dark:text-white">Backup &amp; Restore</h2><p className="text-xs text-slate-600 dark:text-slate-300">Includes financial records and UPI, QR, bank, and optionally saved calculator scenarios. Attachments, legacy Wallet records, and document catalogs remain excluded.</p><input aria-label="Backup passphrase" type="password" minLength={10} placeholder="Backup passphrase (10+ characters)" value={backupPassphrase} onChange={(event) => setBackupPassphraseState(event.target.value)} className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-600" /><input aria-label="Calculator passphrase" type="password" minLength={8} placeholder="Calculator passphrase (optional)" value={calculatorPassphrase} onChange={(event) => setCalculatorPassphrase(event.target.value)} className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-600" /><div className="flex flex-wrap gap-2"><button type="button" onClick={() => void exportBackup()} className="min-h-11 rounded-xl bg-blue-700 px-4 font-bold text-white">Create encrypted backup</button><label className="min-h-11 cursor-pointer rounded-xl border border-slate-300 px-4 py-3 text-sm font-bold dark:border-slate-600">Restore backup<input type="file" accept=".stbackup,application/octet-stream" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void restoreBackup(file); event.currentTarget.value = ''; }} /></label></div>{backupStatus && <p role="status" className="text-sm text-slate-700 dark:text-slate-200">{backupStatus}</p>}</section>
    <p className="text-xs text-slate-500 dark:text-slate-400"><Unlock size={13} className="mr-1 inline" /> Records are stored locally in encrypted IndexedDB. No ordinary Vault operation sends data to the network.</p>
  </section>;
};
