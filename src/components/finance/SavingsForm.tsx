import React, { useState } from 'react';
import { SavingItem } from '../../types.js';

type SavingType = 'RD' | 'FD' | 'EMERGENCY_FUND';

interface SavingsFormProps {
  initialValues?: Partial<SavingItem>;
  mode?: 'create' | 'edit';
  onSave: (data: Partial<SavingItem>) => Promise<void>;
  onCancel: () => void;
}

export const SavingsForm: React.FC<SavingsFormProps> = ({ initialValues, mode = 'create', onSave, onCancel }) => {
  const [title, setTitle] = useState(initialValues?.title ?? '');
  const [type, setType] = useState<SavingType>((initialValues?.type as SavingType) ?? 'RD');
  const [currentAmount, setCurrentAmount] = useState(initialValues?.currentAmount == null ? '' : String(initialValues.currentAmount));
  const [targetAmount, setTargetAmount] = useState(initialValues?.targetAmount == null ? '' : String(initialValues.targetAmount));
  const [monthlyContribution, setMonthlyContribution] = useState(initialValues?.monthlyContribution == null ? '' : String(initialValues.monthlyContribution));
  const [interestRate, setInterestRate] = useState(initialValues?.interestRate == null ? '' : String(initialValues.interestRate));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const values = [currentAmount, targetAmount, monthlyContribution].map(Number);
    if (!title.trim() || values.some(value => !Number.isFinite(value) || value < 0)) {
      setError('Enter a plan name and non-negative amounts.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({ title: title.trim(), type, currentAmount: values[0], targetAmount: values[1], monthlyContribution: values[2], interestRate: interestRate ? Number(interestRate) : undefined });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save savings plan.');
    } finally {
      setSaving(false);
    }
  };

  return <form onSubmit={submit} aria-label={mode === 'edit' ? 'Edit savings plan' : 'Add savings plan'} className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl">
    <div><h2 className="text-lg font-black">{mode === 'edit' ? 'Edit savings plan' : 'Add savings plan'}</h2><p className="text-xs text-slate-500 mt-1">Keep current balance, target and monthly contribution separate.</p></div>
    <label className="block text-xs font-bold">Plan name<input aria-label="Savings plan name" value={title} onChange={e => setTitle(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm dark:bg-slate-800" required /></label>
    <label className="block text-xs font-bold">Savings type<select aria-label="Savings type" value={type} onChange={e => setType(e.target.value as SavingType)} className="mt-1 w-full rounded-xl border p-3 text-sm dark:bg-slate-800"><option value="RD">Recurring Deposit</option><option value="FD">Fixed Deposit</option><option value="EMERGENCY_FUND">Emergency Fund</option></select></label>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><label className="block text-xs font-bold">Current balance (₹)<input aria-label="Current savings balance" type="number" min="0" step="0.01" value={currentAmount} onChange={e => setCurrentAmount(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm dark:bg-slate-800" required /></label><label className="block text-xs font-bold">Target amount (₹)<input aria-label="Savings target amount" type="number" min="0" step="0.01" value={targetAmount} onChange={e => setTargetAmount(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm dark:bg-slate-800" required /></label></div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><label className="block text-xs font-bold">Monthly contribution (₹)<input aria-label="Monthly savings contribution" type="number" min="0" step="0.01" value={monthlyContribution} onChange={e => setMonthlyContribution(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm dark:bg-slate-800" required /></label><label className="block text-xs font-bold">Interest rate % (optional)<input aria-label="Savings interest rate" type="number" min="0" step="0.01" value={interestRate} onChange={e => setInterestRate(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm dark:bg-slate-800" /></label></div>
    {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
    <div className="flex justify-end gap-2"><button type="button" onClick={onCancel} className="min-h-[44px] rounded-xl px-4 text-xs font-bold">Cancel</button><button type="submit" disabled={saving} className="min-h-[44px] rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white">{saving ? 'Saving…' : mode === 'edit' ? 'Save changes' : 'Save savings plan'}</button></div>
  </form>;
};
