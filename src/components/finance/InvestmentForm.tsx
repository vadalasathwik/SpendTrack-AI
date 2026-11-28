import React, { useState } from 'react';
import { InvestmentItem } from '../../types.js';

type InvestmentType = 'SIP' | 'GOLD_SIP' | 'MUTUAL_FUND' | 'STOCKS';

interface InvestmentFormProps {
  initialValues?: Partial<InvestmentItem>;
  mode?: 'create' | 'edit';
  onSave: (data: Partial<InvestmentItem>) => Promise<void>;
  onCancel: () => void;
}

export const InvestmentForm: React.FC<InvestmentFormProps> = ({ initialValues, mode = 'create', onSave, onCancel }) => {
  const [title, setTitle] = useState(initialValues?.title ?? '');
  const [provider, setProvider] = useState(initialValues?.provider ?? '');
  const [amount, setAmount] = useState(initialValues?.amount == null ? '' : String(initialValues.amount));
  const [type, setType] = useState<InvestmentType>((initialValues?.type as InvestmentType) ?? 'SIP');
  const [isActive, setIsActive] = useState(initialValues?.isActive !== false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const numericAmount = Number(amount);
    if (!title.trim() || !provider.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter a name, provider and amount greater than zero.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({ title: title.trim(), provider: provider.trim(), amount: numericAmount, type, frequency: type === 'MUTUAL_FUND' ? 'ONCE' : 'MONTHLY', isActive });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save investment.');
    } finally {
      setSaving(false);
    }
  };

  return <form onSubmit={submit} aria-label={mode === 'edit' ? 'Edit investment' : 'Add investment'} className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl">
    <div><h2 className="text-lg font-black">{mode === 'edit' ? 'Edit investment' : 'Add investment'}</h2><p className="text-xs text-slate-500 mt-1">Track a recurring contribution or one-time investment.</p></div>
    <label className="block text-xs font-bold">Investment name<input aria-label="Investment name" value={title} onChange={e => setTitle(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm dark:bg-slate-800" required /></label>
    <label className="block text-xs font-bold">Provider<input aria-label="Investment provider" value={provider} onChange={e => setProvider(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm dark:bg-slate-800" required /></label>
    <label className="block text-xs font-bold">{type === 'MUTUAL_FUND' ? 'One-time amount (₹)' : 'Monthly contribution (₹)'}<input aria-label="Investment amount" type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm dark:bg-slate-800" required /></label>
    <label className="block text-xs font-bold">Investment type<select aria-label="Investment type" value={type} onChange={e => setType(e.target.value as InvestmentType)} className="mt-1 w-full rounded-xl border p-3 text-sm dark:bg-slate-800"><option value="SIP">Mutual Fund SIP</option><option value="GOLD_SIP">Gold SIP</option><option value="STOCKS">Stock Investment</option><option value="MUTUAL_FUND">Lumpsum Fund</option></select></label>
    {mode === 'edit' && <label className="flex items-center gap-2 text-xs font-bold"><input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} /> Active contribution</label>}
    {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
    <div className="flex justify-end gap-2"><button type="button" onClick={onCancel} className="min-h-[44px] rounded-xl px-4 text-xs font-bold">Cancel</button><button type="submit" disabled={saving} className="min-h-[44px] rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white">{saving ? 'Saving…' : mode === 'edit' ? 'Save changes' : 'Save investment'}</button></div>
  </form>;
};
