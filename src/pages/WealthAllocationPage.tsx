import React, { useState, useEffect } from 'react';
import {
  PieChart as PieIcon,
  TrendingUp,
  CreditCard,
  PiggyBank,
  DollarSign,
  ShieldCheck,
  Sparkles,
  Award,
  AlertCircle,
  TrendingDown,
  Wallet,
  Landmark,
  Edit3,
  Trash2,
  Plus,
} from 'lucide-react';
import { InvestmentItem, SavingItem } from '../types.js';
import { formatCurrency } from '../utils/calculations.js';
import { SpendTrackApi } from '../services/api.js';
import { asFiniteNumber, formatFinancialValue } from '../utils/financialDisplay.js';
import { InvestmentForm } from '../components/finance/InvestmentForm.js';
import { SavingsForm } from '../components/finance/SavingsForm.js';

interface WealthAllocationPageProps {
  onAddInvestment: (data: Partial<InvestmentItem>) => Promise<void>;
  investments: InvestmentItem[];
  savings: SavingItem[];
  onUpdateInvestment: (id: string, data: Partial<InvestmentItem>) => Promise<void>;
  onDeleteInvestment: (id: string) => Promise<void>;
  onAddSaving: (data: Partial<SavingItem>) => Promise<void>;
  onUpdateSaving: (id: string, data: Partial<SavingItem>) => Promise<void>;
  onDeleteSaving: (id: string) => Promise<void>;
  onNavigateToWorkspace?: (tab: string) => void;
}

export const WealthAllocationPage: React.FC<WealthAllocationPageProps> = ({
  onAddInvestment,
  investments,
  savings,
  onUpdateInvestment,
  onDeleteInvestment,
  onAddSaving,
  onUpdateSaving,
  onDeleteSaving,
  onNavigateToWorkspace,
}) => {
  const [allocationData, setAllocationData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [allocationError, setAllocationError] = useState(false);
  const [section, setSection] = useState<'investments' | 'savings'>('investments');
  const [editingInvestment, setEditingInvestment] = useState<InvestmentItem | null>(null);
  const [isAddingInvestment, setIsAddingInvestment] = useState(false);
  const [editingSaving, setEditingSaving] = useState<SavingItem | null>(null);
  const [isAddingSaving, setIsAddingSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);

  const fetchAllocation = async () => {
    try {
      setLoading(true);
      setAllocationError(false);
      const data = await SpendTrackApi.getDynamicWealthAllocation();
      setAllocationData(data);
    } catch (err) {
      console.error("Failed to load wealth allocation:", err);
      setAllocationError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAllocation(); }, []);

  const hasVerifiedIncome = asFiniteNumber(allocationData?.totalIncome) !== null && asFiniteNumber(allocationData?.totalIncome)! > 0;
  const allocationRows = hasVerifiedIncome && Array.isArray(allocationData?.allocations)
    ? allocationData.allocations.filter((item: unknown): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    : [];

  const totalInvestments = investments.reduce((sum, item) => sum + (item.isActive === false ? 0 : Number(item.amount) || 0), 0);
  const totalSavings = savings.reduce((sum, item) => sum + (Number(item.currentAmount) || 0), 0);

  const confirmDelete = async (item: InvestmentItem) => {
    if (!window.confirm(`Delete investment “${item.title}”?`)) return;
    setIsDeleting(item.id);
    try { await onDeleteInvestment(item.id); } finally { setIsDeleting(null); }
  };

  const sections = [
    { id: 'investments', label: 'Investments', icon: TrendingUp },
    { id: 'savings', label: 'Savings', icon: PiggyBank },
  ] as const;

  return (
    <div className="space-y-8 pb-48 sm:pb-28 max-w-[1440px] mx-auto animate-in fade-in duration-300">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-[24px] border border-slate-200/80 dark:border-slate-800 soft-shadow">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white flex items-center gap-2.5"><TrendingUp className="w-7 h-7 text-emerald-600" />Grow</h1>
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">Manage your investments and savings.</p>
        <nav aria-label="Grow sections" className="mt-5 flex gap-2 overflow-x-auto pb-1">
          {sections.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => setSection(id)} aria-current={section === id ? 'page' : undefined} className={`min-h-[44px] shrink-0 rounded-xl px-3 py-2 text-xs font-bold flex items-center gap-2 ${section === id ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}><Icon className="w-4 h-4" />{label}</button>)}
        </nav>
        <div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3"><span className="block text-[10px] font-bold uppercase text-slate-400">Total invested contributions</span><strong className="text-lg">{formatCurrency(totalInvestments)}</strong></div><div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3"><span className="block text-[10px] font-bold uppercase text-slate-400">Total savings balance</span><strong className="text-lg">{formatCurrency(totalSavings)}</strong></div></div>
      </div>

      {section === 'overview' && <>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button type="button" onClick={() => onNavigateToWorkspace?.('networth')} className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"><span className="text-[10px] font-bold uppercase text-slate-400">Net worth</span><div className="mt-2 text-xl font-black">Unavailable</div><p className="mt-1 text-xs text-slate-500">Open Net Worth for verified assets and liabilities.</p></button>
          <button type="button" onClick={() => setSection('investments')} className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"><span className="text-[10px] font-bold uppercase text-slate-400">Investment contributions</span><div className="mt-2 text-xl font-black">{formatCurrency(totalInvestments)}</div><p className="mt-1 text-xs text-slate-500">Active monthly contributions.</p></button>
          <button type="button" onClick={() => setSection('savings')} className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"><span className="text-[10px] font-bold uppercase text-slate-400">Savings balance</span><div className="mt-2 text-xl font-black">{formatCurrency(totalSavings)}</div><p className="mt-1 text-xs text-slate-500">Current saved balances.</p></button>
          <button type="button" onClick={() => setSection('liabilities')} className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"><span className="text-[10px] font-bold uppercase text-slate-400">Liabilities</span><div className="mt-2 text-xl font-black">Unavailable</div><p className="mt-1 text-xs text-slate-500">Open Net Worth for verified outstanding balances.</p></button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3"><button type="button" onClick={onAddInvestment} className="min-h-[48px] rounded-xl bg-emerald-600 text-white text-xs font-bold">+ Add investment</button><button type="button" onClick={() => onNavigateToWorkspace?.('investments')} className="min-h-[48px] rounded-xl bg-slate-900 text-white text-xs font-bold">+ Add savings</button><button type="button" onClick={() => onNavigateToWorkspace?.('networth')} className="min-h-[48px] rounded-xl bg-slate-900 text-white text-xs font-bold">+ Add asset</button><button type="button" onClick={() => onNavigateToWorkspace?.('networth')} className="min-h-[48px] rounded-xl bg-slate-900 text-white text-xs font-bold">+ Add liability</button></div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"><h2 className="font-black">Recent investments</h2>{investments.length === 0 ? <p className="mt-2 text-sm text-slate-500">No investments added yet.</p> : <div className="mt-3 space-y-2">{investments.slice(0, 3).map(item => <div key={item.id} className="flex justify-between text-sm"><span>{item.title}</span><span className="font-bold">{formatCurrency(item.amount)}</span></div>)}</div>}</div>
      </>}

      {section === 'investments' && <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"><div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-black">Investments</h2><p className="text-xs text-slate-500">Recurring contributions and one-time amounts are shown separately; market value and returns are not stored.</p></div><button type="button" onClick={() => setIsAddingInvestment(true)} className="min-h-[44px] rounded-xl bg-emerald-600 text-white px-4 text-xs font-bold"><Plus className="inline w-4 h-4 mr-1" />Add investment</button></div>{investments.length === 0 ? <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-5 text-sm text-slate-500">No investments added yet.</div> : <div className="grid gap-3">{investments.map(item => <div key={item.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div><h3 className="font-bold">{item.title}</h3><p className="text-xs text-slate-500">{item.provider} · {item.type} · {formatCurrency(item.amount)} {item.frequency === 'ONCE' ? 'one-time' : '/mo'}</p><p className="text-[11px] text-slate-400">Created {new Date(item.createdAt).toLocaleDateString()}</p></div><div className="flex gap-2"><button type="button" aria-label={`Edit investment ${item.title}`} onClick={() => setEditingInvestment(item)} className="min-h-[40px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold"><Edit3 className="inline w-4 h-4 mr-1" />Edit</button><button type="button" aria-label={`Delete investment ${item.title}`} disabled={isDeleting === item.id} onClick={() => confirmDelete(item)} className="min-h-[40px] px-3 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold"><Trash2 className="inline w-4 h-4 mr-1" />Delete</button></div></div>)}</div>}</div>}
      {section === 'savings' && <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"><div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-black">Savings</h2><p className="text-xs text-slate-500">Current balances are separate from targets and monthly contributions.</p></div><button type="button" onClick={() => setIsAddingSaving(true)} className="min-h-[44px] rounded-xl bg-emerald-600 text-white px-4 text-xs font-bold"><Plus className="inline w-4 h-4 mr-1" />Add savings</button></div>{savings.length === 0 ? <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-5 text-sm text-slate-500">No savings plans added yet.</div> : <div className="grid gap-3">{savings.map(item => <div key={item.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between gap-3"><div><h3 className="font-bold">{item.title}</h3><p className="text-xs text-slate-500">{item.type} · Current balance {formatCurrency(item.currentAmount)} · Target {formatCurrency(item.targetAmount)}</p></div><div className="flex items-center gap-3"><span className="text-xs font-bold text-slate-500">{formatCurrency(item.monthlyContribution)}/mo</span><button type="button" aria-label={`Edit savings plan ${item.title}`} onClick={() => setEditingSaving(item)} className="min-h-[40px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold">Edit</button><button type="button" aria-label={`Delete savings plan ${item.title}`} onClick={async () => { if (!window.confirm(`Delete savings plan “${item.title}”?`)) return; await onDeleteSaving(item.id); }} className="min-h-[40px] px-3 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold">Delete</button></div></div>)}</div>}</div>}
      {(isAddingInvestment || editingInvestment) && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"><InvestmentForm mode={editingInvestment ? 'edit' : 'create'} initialValues={editingInvestment ?? undefined} onCancel={() => { setIsAddingInvestment(false); setEditingInvestment(null); }} onSave={async data => { if (editingInvestment) await onUpdateInvestment(editingInvestment.id, data); else await onAddInvestment(data); setIsAddingInvestment(false); setEditingInvestment(null); }} /></div>}
      {(isAddingSaving || editingSaving) && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"><SavingsForm mode={editingSaving ? 'edit' : 'create'} initialValues={editingSaving ?? undefined} onCancel={() => { setIsAddingSaving(false); setEditingSaving(null); }} onSave={async data => { if (editingSaving) await onUpdateSaving(editingSaving.id, data); else await onAddSaving(data); setIsAddingSaving(false); setEditingSaving(null); }} /></div>}
      {section === 'allocation' && <>
      {/* HEADER */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-[24px] border border-slate-200/80 dark:border-slate-800 soft-shadow flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-bold mb-2">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>Monthly Allocation</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <PieIcon className="w-7 h-7 text-emerald-600 dark:text-emerald-400" />
            <span>Monthly Allocation</span>
          </h1>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
            Understand how your income is allocated. Targets are rule-based defaults, not personalized financial advice.
          </p>
        </div>

        <button
          type="button"
          onClick={onAddInvestment}
          className="min-h-[44px] px-4 py-2 rounded-[14px] bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer self-start md:self-center"
        >
          <TrendingUp className="w-4 h-4" />
          <span>Add Investment</span>
        </button>
      </div>

      {/* AI RECOMMENDATION BANNER */}
      {hasVerifiedIncome && allocationData?.aiRecommendation && (
        <div className="theme-ai p-5 rounded-[24px] bg-gradient-to-r from-purple-500/10 via-transparent to-indigo-500/10 border border-purple-500/30 space-y-2 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center gap-2 text-purple-300 font-black text-sm">
            <Sparkles className="w-4 h-4 text-purple-400 animate-pulse" />
            <span>AI Wealth CFO Recommendation</span>
          </div>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] font-medium leading-relaxed">
            {allocationData.aiRecommendation}
          </p>
        </div>
      )}

      {/* Dynamic allocation cards display only verified API data. */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {allocationRows.map((item) => {
          const actualAmount = asFiniteNumber(item.actualAmount);
          const recommendedAmount = asFiniteNumber(item.recommendedAmount);
          const varianceAmount = asFiniteNumber(item.varianceAmount);
          const actualPct = asFiniteNumber(item.actualPct);
          const recommendedPct = asFiniteNumber(item.recommendedPct);
          let badgeColor = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
          if (item.status === 'OVER') badgeColor = 'bg-rose-500/10 text-rose-400 border-rose-500/20';
          else if (item.status === 'UNDER') badgeColor = 'bg-amber-500/10 text-amber-400 border-amber-500/20';

          return (
            <div
              key={item.category}
              className="p-5 rounded-[24px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-3 soft-shadow"
            >
              <div className="flex items-center justify-between">
                <span className="font-black text-sm text-slate-900 dark:text-white">{item.category}</span>
                <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${badgeColor}`}>
                  {item.status}
                </span>
              </div>

              <div className="space-y-1">
                <div className="text-xl font-black text-slate-900 dark:text-white font-mono">
                  {actualPct === null ? 'Unavailable' : `${actualPct}%`} <span className="text-xs font-semibold text-slate-400 font-sans">(₹{formatFinancialValue(actualAmount)})</span>
                </div>
                <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  Target: {recommendedPct === null ? 'Unavailable' : `${recommendedPct}%`} (₹{formatFinancialValue(recommendedAmount)})
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-extrabold">
                <span className="text-slate-400">Variance:</span>
                <span className={item.varianceAmount > 0 ? 'text-rose-500' : 'text-emerald-500'}>
                  {varianceAmount === null ? 'Unavailable' : ['Investments', 'Savings'].includes(String(item.category))
                    ? varianceAmount > 0 ? `₹${formatFinancialValue(varianceAmount)} short of target` : `₹${formatFinancialValue(Math.abs(varianceAmount))} above target`
                    : varianceAmount > 0 ? `₹${formatFinancialValue(varianceAmount)} above target` : `₹${formatFinancialValue(Math.abs(varianceAmount))} below target`}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {loading && (
        <div className="rounded-[24px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center" role="status">Loading allocation data…</div>
      )}

      {!loading && allocationError && (
        <div className="rounded-[24px] border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 p-6 text-center">
          <h2 className="text-base font-black text-slate-900 dark:text-white">Allocation data could not be loaded</h2>
          <button type="button" onClick={fetchAllocation} className="mt-3 min-h-[44px] rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white">Retry</button>
        </div>
      )}

      {!loading && !allocationError && !allocationRows.length && (
        <div className="rounded-[24px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center">
          <h2 className="text-base font-black text-slate-900 dark:text-white">Wealth allocation is not available yet</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Add income, savings, investments, or EMI records to see verified allocation data. No estimates are shown here.</p>
        </div>
      )}

      {/* COMPARISON TABLE: YOUR ALLOCATION VS RECOMMENDED */}
      {allocationRows.length > 0 && <div className="bg-white dark:bg-slate-900 p-6 rounded-[24px] border border-slate-200/80 dark:border-slate-800 space-y-4 shadow-xs">
        <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <Award className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          <span>Detailed Dynamic Allocation Breakdown</span>
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-bold uppercase text-[10px]">
                <th className="py-3 px-2">Category</th>
                <th className="py-3 px-2">Actual %</th>
                <th className="py-3 px-2">Actual Monthly ₹</th>
                <th className="py-3 px-2 text-emerald-600">AI Target %</th>
                <th className="py-3 px-2 text-emerald-600">AI Target ₹</th>
                <th className="py-3 px-2">Variance Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-semibold text-slate-800 dark:text-slate-200">
              {allocationRows.map((row) => (
                <tr key={row.category}>
                  <td className="py-3 px-2 font-bold text-slate-900 dark:text-white">{row.category}</td>
                  <td className="py-3 px-2">{formatFinancialValue(row.actualPct)}%</td>
                  <td className="py-3 px-2 font-mono">₹{formatFinancialValue(row.actualAmount)}</td>
                  <td className="py-3 px-2 font-bold text-emerald-600 font-mono">{formatFinancialValue(row.recommendedPct)}%</td>
                  <td className="py-3 px-2 font-bold text-emerald-600 font-mono">₹{formatFinancialValue(row.recommendedAmount)}</td>
                  <td className="py-3 px-2">
                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${row.status === 'OVER' ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'}`}>
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>}
      </>}
    </div>
  );
};

function WorkspaceLink({ title, description, onClick }: { title: string; description: string; onClick: () => void }) {
  return <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"><h2 className="text-lg font-black">{title}</h2><p className="mt-2 text-sm text-slate-500">{description}</p><button type="button" onClick={onClick} className="mt-4 min-h-[44px] rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white">Open {title.toLowerCase()} management</button></div>;
}

function InvestmentEditForm({ investment, onCancel, onSave }: { investment: InvestmentItem; onCancel: () => void; onSave: (data: Partial<InvestmentItem>) => Promise<void> }) {
  const [title, setTitle] = useState(investment.title);
  const [provider, setProvider] = useState(investment.provider);
  const [amount, setAmount] = useState(String(investment.amount));
  const [type, setType] = useState(investment.type);
  const [saving, setSaving] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const numericAmount = Number(amount);
    if (!title.trim() || !provider.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0 || saving) return;
    setSaving(true);
    try { await onSave({ title: title.trim(), provider: provider.trim(), amount: numericAmount, type }); } finally { setSaving(false); }
  };
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"><form onSubmit={submit} className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 p-5 space-y-3" aria-label="Edit investment"><h2 className="text-lg font-black">Edit investment</h2><input aria-label="Investment name" value={title} onChange={event => setTitle(event.target.value)} className="w-full rounded-xl border p-3 text-sm" required /><input aria-label="Investment provider" value={provider} onChange={event => setProvider(event.target.value)} className="w-full rounded-xl border p-3 text-sm" required /><input aria-label="Investment amount" type="number" min="0.01" step="0.01" value={amount} onChange={event => setAmount(event.target.value)} className="w-full rounded-xl border p-3 text-sm" required /><select aria-label="Investment type" value={type} onChange={event => setType(event.target.value)} className="w-full rounded-xl border p-3 text-sm"><option value="SIP">Mutual Fund SIP</option><option value="GOLD_SIP">Gold SIP</option><option value="STOCKS">Stock Investment</option><option value="MUTUAL_FUND">Lumpsum Fund</option></select><div className="flex justify-end gap-2"><button type="button" onClick={onCancel} className="min-h-[44px] rounded-xl px-4 text-xs font-bold">Cancel</button><button type="submit" disabled={saving} className="min-h-[44px] rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white">{saving ? 'Saving…' : 'Save changes'}</button></div></form></div>;
}
