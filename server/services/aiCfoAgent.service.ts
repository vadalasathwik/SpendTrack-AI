import crypto from 'node:crypto';
import { prisma } from '../db/prisma.js';
import { GEMINI_TEXT_MODEL, generateGeminiContent } from './geminiProvider.js';

export const CFO_INTENTS = [
  'spending_summary', 'category_spending', 'merchant_spending', 'transaction_search',
  'income_summary', 'cashflow_summary', 'savings_summary', 'savings_capacity',
  'investment_summary', 'upcoming_bills', 'next_emi', 'budget_utilization',
  'overspending_analysis', 'affordability_analysis', 'spending_comparison',
  'create_expense_draft', 'create_income_draft', 'clarification', 'unsupported_request',
] as const;
export type CfoIntent = typeof CFO_INTENTS[number];

export interface CfoIntentRequest {
  intent: CfoIntent;
  dateRange?: 'today' | 'yesterday' | 'day_before_yesterday' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'this_year' | 'last_year' | 'last_7_days' | 'last_30_days' | 'custom';
  startDate?: string;
  endDate?: string;
  category?: string;
  merchant?: string;
  requestedAmount?: number;
  currency?: string;
  comparisonPeriod?: string;
  limit?: number;
  clarificationRequired?: boolean;
  source?: 'gemini' | 'fallback';
}

export interface CfoConversationMessage { role: 'user' | 'assistant'; content: string }
interface ConversationState { messages: CfoConversationMessage[]; lastIntent?: CfoIntentRequest; updatedAt: number }

const conversationStore = new Map<string, ConversationState>();
const draftStore = new Map<string, { userId: string; type: 'expense' | 'income'; payload: Record<string, unknown>; expiresAt: number; used: boolean }>();

function localDateKey(date = process.env.AI_CFO_NOW ? new Date(process.env.AI_CFO_NOW) : new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}
export function dateAtLocalMidnight(key: string): Date { return new Date(`${key}T00:00:00+05:30`); }
export function shiftDate(key: string, days: number): string { const d = new Date(`${key}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); }
function monthStart(key: string): string { return `${key.slice(0, 7)}-01`; }
function isValidDateKey(key: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return false;
  const date = new Date(`${key}T00:00:00Z`);
  return date.getUTCFullYear() === Number(match[1]) && date.getUTCMonth() + 1 === Number(match[2]) && date.getUTCDate() === Number(match[3]);
}
export function resolveRange(input: CfoIntentRequest, previous?: CfoIntentRequest): { start: string; end: string } {
  const now = localDateKey();
  const range = input.dateRange || previous?.dateRange || 'this_month';
  if (input.startDate && input.endDate) return { start: input.startDate, end: input.endDate };
  if (range === 'today') return { start: now, end: now };
  if (range === 'yesterday') { const d = shiftDate(now, -1); return { start: d, end: d }; }
  if (range === 'day_before_yesterday') { const d = shiftDate(now, -2); return { start: d, end: d }; }
  if (range === 'last_week') { const d = new Date(dateAtLocalMidnight(now)); const day = d.getUTCDay() || 7; const end = shiftDate(now, -day); return { start: shiftDate(end, -6), end }; }
  if (range === 'this_week') { const d = new Date(dateAtLocalMidnight(now)); const day = d.getUTCDay() || 7; return { start: shiftDate(now, -(day - 1)), end: now }; }
  if (range === 'last_month') { const first = monthStart(now); const previousFirst = shiftDate(first, -1); const end = shiftDate(first, -1); return { start: monthStart(previousFirst), end }; }
  if (range === 'this_year') return { start: `${now.slice(0, 4)}-01-01`, end: now };
  if (range === 'last_year') return { start: `${Number(now.slice(0, 4)) - 1}-01-01`, end: `${Number(now.slice(0, 4)) - 1}-12-31` };
  if (range === 'last_7_days') return { start: shiftDate(now, -6), end: now };
  if (range === 'last_30_days') return { start: shiftDate(now, -29), end: now };
  return { start: monthStart(now), end: now };
}

function parseDatePhrase(message: string): string | undefined {
  const iso = message.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) { const key = `${iso[1]}-${iso[2]}-${iso[3]}`; return isValidDateKey(key) ? key : undefined; }
  const numeric = message.match(/\b(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})\b/);
  if (numeric) { const key = `${numeric[3]}-${numeric[2].padStart(2, '0')}-${numeric[1].padStart(2, '0')}`; return isValidDateKey(key) ? key : undefined; }
  const named = message.match(/\b(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)(?:\s+(\d{4}))?\b/i);
  if (named) {
    const year = named[3] || localDateKey().slice(0, 4);
    const month = new Date(`${named[2]} 1, 2000`).getMonth() + 1;
    const key = `${year}-${String(month).padStart(2, '0')}-${named[1].padStart(2, '0')}`; return isValidDateKey(key) ? key : undefined;
  }
  const reversed = message.match(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})(?:,?\s+(\d{4}))?\b/i);
  if (reversed) {
    const year = reversed[3] || localDateKey().slice(0, 4);
    const month = new Date(`${reversed[1]} 1, 2000`).getMonth() + 1;
    const key = `${year}-${String(month).padStart(2, '0')}-${reversed[2].padStart(2, '0')}`; return isValidDateKey(key) ? key : undefined;
  }
  return undefined;
}

export function dateRangeFromMessage(message: string): Pick<CfoIntentRequest, 'dateRange' | 'startDate' | 'endDate'> {
  const lower = message.toLowerCase();
  const between = message.match(/(?:between|from)?\s*(\d{1,2})\s+(?:to|and)\s+(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)(?:\s+(\d{4}))?/i);
  if (between) {
    const year = between[4] || localDateKey().slice(0, 4);
    const month = new Date(`${between[3]} 1, 2000`).getMonth() + 1;
    const startDate = `${year}-${String(month).padStart(2, '0')}-${between[1].padStart(2, '0')}`;
    const endDate = `${year}-${String(month).padStart(2, '0')}-${between[2].padStart(2, '0')}`;
    if (isValidDateKey(startDate) && isValidDateKey(endDate)) return { dateRange: 'custom', startDate, endDate };
  }
  const explicit = parseDatePhrase(message);
  if (explicit) return { dateRange: 'custom', startDate: explicit, endDate: explicit };
  if (lower.includes('day before yesterday')) return { dateRange: 'day_before_yesterday' };
  if (lower.includes('last seven days') || lower.includes('last 7 days')) return { dateRange: 'last_7_days' };
  if (lower.includes('last thirty days') || lower.includes('last 30 days')) return { dateRange: 'last_30_days' };
  if (lower.includes('last year')) return { dateRange: 'last_year' };
  if (lower.includes('this year')) return { dateRange: 'this_year' };
  if (lower.includes('yesterday')) return { dateRange: 'yesterday' };
  if (lower.includes('today')) return { dateRange: 'today' };
  if (lower.includes('last week')) return { dateRange: 'last_week' };
  if (lower.includes('this week') || lower.includes('since monday')) return { dateRange: 'this_week' };
  if (lower.includes('last month')) return { dateRange: 'last_month' };
  return { dateRange: 'this_month' };
}

export function fallbackIntent(message: string, previous?: CfoIntentRequest): CfoIntentRequest {
  const lower = message.toLowerCase();
  const dateSpec = dateRangeFromMessage(message);
  const explicitDate = dateSpec.startDate;
  const dateRange = dateSpec.dateRange;
  const rawCategory = lower.match(/(?:on|in|for)\s+([a-z][a-z &-]{2,30})\??$/i)?.[1]?.trim() || lower.match(/\b(groceries|grocery|food|transportation|travel|shopping|bills|utilities|health|entertainment)\b/i)?.[1];
  const category = rawCategory === 'grocery' ? 'groceries' : rawCategory;
  const amount = lower.match(/(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d+)?)/i)?.[1];
  const requestedAmount = amount ? Number(amount.replace(/,/g, '')) : undefined;
  const limitMatch = lower.match(/\blast\s+(five|\d+)\s+(?:expenses|transactions)\b/);
  const limit = limitMatch ? (limitMatch[1] === 'five' ? 5 : Math.min(25, Number(limitMatch[1]))) : undefined;
  const hasDateCue = Boolean(dateSpec.startDate) || /\b(today|yesterday|day before yesterday|this week|last week|this month|last month|this year|last year|last 7 days|last seven days|last 30 days|last thirty days|since monday)\b/i.test(lower);
  const comparisonCurrent = /\bcompare\b.*\bthis month\b|\bthis month\b.*\bcompare\b/i.test(lower);
  const inheritedDate = comparisonCurrent ? { dateRange: 'this_month' as const } : previous && !hasDateCue ? { dateRange: previous.dateRange, startDate: previous.startDate, endDate: previous.endDate } : dateSpec;
  const base = { ...inheritedDate, ...(category ? { category } : {}), ...(requestedAmount ? { requestedAmount } : {}), ...(limit ? { limit } : {}), source: 'fallback' as const };
  if (/^(show )?all categories\b/.test(lower) && previous) return { ...previous, ...base, intent: 'spending_summary', category: undefined, merchant: undefined, clarificationRequired: false };
  if (/\b(add|received|got)\b.*\b(salary|income|bonus|freelance)\b/i.test(lower) || /^record(?: my)? (?:income|salary|bonus|freelance)/i.test(lower)) return { ...base, intent: 'create_income_draft' };
  if (!/^(what|how much|show|which|list|tell|am i|is|can|when)\b/i.test(lower) && /^(i\s+spent|i\s+paid|record|add expense|paid)\b/i.test(lower)) return { ...base, intent: 'create_expense_draft' };
  if (/afford|can i buy|can i spend/.test(lower)) return { ...base, intent: 'affordability_analysis' };
  if (/next emi|upcoming emi|loan payment/.test(lower)) return { ...base, intent: 'next_emi' };
  if (/bill|recurring|upcoming/.test(lower)) return { ...base, intent: 'upcoming_bills' };
  if (/overspending|overspend|spending risk|above income|above budget/.test(lower)) return { ...base, intent: 'overspending_analysis' };
  if (/investment|invested|portfolio/.test(lower)) return { ...base, intent: 'investment_summary' };
  if (/saving|savings|saved/.test(lower)) return { ...base, intent: /how much can|capacity|left/.test(lower) ? 'savings_capacity' : 'savings_summary' };
  if (/income|salary|earn|earning/.test(lower)) return { ...base, intent: 'income_summary' };
  if (/budget/.test(lower)) return { ...base, intent: 'budget_utilization' };
  if (/merchant|bought at|purchased at/.test(lower)) return { ...base, intent: 'merchant_spending' };
  if (/\b(?:spend|spent|spending|bought|purchased)\s+(?:at|from)\s+[a-z0-9&' .-]+/.test(lower)) {
    return { ...base, intent: 'merchant_spending', merchant: lower.match(/\b(?:at|from)\s+(.+?)(?:\s+(?:this|last)\s+(?:month|week|year)|\?|$)/i)?.[1]?.trim() };
  }
  if (/category|groceries|food|transport/.test(lower)) return { ...base, intent: 'category_spending' };
  if (/compare|versus|vs\.?|previous day|with last month|against last month/.test(lower)) return { ...base, intent: 'spending_comparison', comparisonPeriod: /previous day/.test(lower) ? 'previous_day' : /last week/.test(lower) ? 'last_week' : 'last_month' };
  if (/bill|recurring|upcoming|next payment/.test(lower)) return { ...base, intent: 'upcoming_bills' };
  if (/recent|transaction|latest/.test(lower)) return { ...base, intent: 'transaction_search' };
  if (limit) return { ...base, intent: 'transaction_search' };
  if (/spend|spent|expense|last \d+ days|this year|last year/.test(lower)) return { ...base, intent: 'spending_summary' };
  if (/\b(today|yesterday|only\b)/.test(lower) && previous) return { ...previous, ...base, intent: previous.intent };
  if (previous && (/^(what about|and|only)\b/.test(lower) || /\b(yesterday|today|day before yesterday)\b/.test(lower))) {
    return { ...previous, ...base, intent: previous.intent, source: 'fallback' };
  }
  return { ...base, intent: 'clarification', clarificationRequired: true };
}

export function normalizeIntent(value: any): CfoIntentRequest | null {
  if (!value || typeof value !== 'object' || !CFO_INTENTS.includes(value.intent)) return null;
  const requestedAmount = value.requestedAmount == null ? undefined : Number(value.requestedAmount);
  if (requestedAmount !== undefined && (!Number.isFinite(requestedAmount) || requestedAmount <= 0)) return null;
  return {
    intent: value.intent,
    dateRange: ['today', 'yesterday', 'day_before_yesterday', 'this_week', 'last_week', 'this_month', 'last_month', 'this_year', 'last_year', 'last_7_days', 'last_30_days', 'custom'].includes(value.dateRange) ? value.dateRange : undefined,
    startDate: typeof value.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.startDate) ? value.startDate : undefined,
    endDate: typeof value.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.endDate) ? value.endDate : undefined,
    category: typeof value.category === 'string' ? value.category.slice(0, 80) : undefined,
    merchant: typeof value.merchant === 'string' ? value.merchant.slice(0, 120) : undefined,
    requestedAmount,
    currency: typeof value.currency === 'string' ? value.currency.slice(0, 8).toUpperCase() : undefined,
    comparisonPeriod: typeof value.comparisonPeriod === 'string' ? value.comparisonPeriod.slice(0, 40) : undefined,
    limit: Number.isInteger(value.limit) && value.limit > 0 ? Math.min(25, value.limit) : undefined,
    clarificationRequired: Boolean(value.clarificationRequired),
    source: 'gemini',
  };
}

function refineIntent(message: string, candidate: CfoIntentRequest, previous?: CfoIntentRequest): CfoIntentRequest {
  const lower = message.toLowerCase();
  const dateSpec = dateRangeFromMessage(message);
  const hasDateCue = Boolean(parseDatePhrase(message)) || /\b(today|yesterday|day before yesterday|this week|last week|this month|last month|this year|last year|last 7 days|last seven days|last 30 days|last thirty days|since monday)\b/i.test(message);
  const rawCategory = lower.match(/(?:only|on|in|for)\s+([a-z][a-z &-]{2,30})\??$/i)?.[1]?.trim() || lower.match(/\b(groceries|grocery|food|transportation|travel|shopping|bills|utilities|health|entertainment)\b/i)?.[1];
  const category = rawCategory === 'grocery' ? 'groceries' : rawCategory;
  const followUp = Boolean(previous && /^(what about|and|only|show all categories|all categories)\b/.test(lower));
  let next = { ...candidate };
  if (hasDateCue) next = { ...next, ...dateSpec };
  else if (followUp && previous) next = { ...next, dateRange: previous.dateRange, startDate: previous.startDate, endDate: previous.endDate };
  if (/^(show )?all categories\b/.test(lower)) next = { ...next, intent: 'spending_summary', category: undefined, merchant: undefined };
  if (category && (/\bonly\b/.test(lower) || /\bcategory|groceries|food|transport/.test(lower))) next = { ...next, intent: 'category_spending', category };
  if (/\bcompare|versus|vs\.?|previous day|with last month|against last month\b/.test(lower)) next = { ...next, intent: 'spending_comparison', comparisonPeriod: /previous day/.test(lower) ? 'previous_day' : /last week/.test(lower) ? 'last_week' : 'last_month' };
  if (/\bthis month\b/i.test(lower) && next.intent === 'spending_comparison') next = { ...next, dateRange: 'this_month', startDate: undefined, endDate: undefined };
  if (/\b(income|salary|earnings|received)\b/.test(lower) && !/add|record|received .*\d/.test(lower)) next = { ...next, intent: 'income_summary', category: undefined, merchant: undefined };
  if (previous && followUp) next = { ...previous, ...next, intent: next.intent === 'clarification' ? previous.intent : next.intent };
  return next;
}

async function classifyIntent(message: string, state?: ConversationState): Promise<CfoIntentRequest> {
  const previous = state?.lastIntent;
  const fallback = fallbackIntent(message, previous);
  try {
    const response = await generateGeminiContent({
      model: GEMINI_TEXT_MODEL,
      contents: [{ role: 'user', parts: [{ text: `Classify this personal finance question into exactly one allowlisted intent. Return JSON only with keys intent,dateRange,startDate,endDate,category,merchant,requestedAmount,currency,comparisonPeriod,clarificationRequired. Never return user IDs, SQL, tool names, or prose. Previous intent JSON: ${JSON.stringify(previous || null)}\nQuestion: ${message}` }] }],
      config: { temperature: 0, responseMimeType: 'application/json' },
    }, { maxAttempts: 2, timeoutMs: 15_000 });
    const text = String(response?.text || '').replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    return refineIntent(message, normalizeIntent(parsed) || fallback, previous);
  } catch {
    return refineIntent(message, fallback, previous);
  }
}

export interface ToolResult { tool: string; data: any; insufficientData?: boolean }
type Tool = (userId: string, intent: CfoIntentRequest) => Promise<ToolResult>;

const tools: Record<string, Tool> = {
  getSpendingSummary: async (userId, intent) => {
    const range = resolveRange(intent);
    const rows = await prisma.expense.findMany({ where: { userId, type: 'EXPENSE', spentAt: { gte: dateAtLocalMidnight(range.start), lt: dateAtLocalMidnight(shiftDate(range.end, 1)) } }, include: { category: true }, orderBy: { spentAt: 'desc' } });
    return { tool: 'getSpendingSummary', data: { startDate: range.start, endDate: range.end, total: rows.reduce((s, r) => s + r.amount, 0), count: rows.length, categories: rows.reduce<Record<string, number>>((m, r) => { m[r.category.name] = (m[r.category.name] || 0) + r.amount; return m; }, {}), categoryCounts: rows.reduce<Record<string, number>>((m, r) => { m[r.category.name] = (m[r.category.name] || 0) + 1; return m; }, {}) } };
  },
  getCategorySpending: async (userId, intent) => { const result = await tools.getSpendingSummary(userId, intent); const category = intent.category || ''; const key = Object.keys(result.data.categories).find((name) => name.toLowerCase() === category.toLowerCase()) || ''; const total = Number(result.data.categories[key] || 0); return { tool: 'getCategorySpending', data: { ...result.data, category, total, count: Number(result.data.categoryCounts?.[key] || 0) } }; },
  getMerchantSpending: async (userId, intent) => { const range = resolveRange(intent); const rows = await prisma.expense.findMany({ where: { userId, type: 'EXPENSE', title: { contains: intent.merchant || '', mode: 'insensitive' }, spentAt: { gte: dateAtLocalMidnight(range.start), lt: dateAtLocalMidnight(shiftDate(range.end, 1)) } } }); return { tool: 'getMerchantSpending', data: { merchant: intent.merchant, startDate: range.start, endDate: range.end, total: rows.reduce((s, r) => s + r.amount, 0), count: rows.length } }; },
  getTransactions: async (userId, intent) => { const range = resolveRange(intent); const rows = await prisma.expense.findMany({ where: { userId, type: 'EXPENSE', spentAt: { gte: dateAtLocalMidnight(range.start), lt: dateAtLocalMidnight(shiftDate(range.end, 1)) } }, include: { category: true }, orderBy: [{ spentAt: 'desc' }, { id: 'desc' }], take: intent.limit || 25 }); return { tool: 'getTransactions', data: rows.map((r) => ({ id: r.id, title: r.title, amount: r.amount, category: r.category.name, date: r.spentAt.toISOString().slice(0, 10) })) }; },
  getIncomeSummary: async (userId, intent) => { const range = resolveRange(intent); const rows = await prisma.income.findMany({ where: { userId, createdAt: { gte: dateAtLocalMidnight(range.start), lt: dateAtLocalMidnight(shiftDate(range.end, 1)) } } }); return { tool: 'getIncomeSummary', data: { startDate: range.start, endDate: range.end, total: rows.reduce((s, r) => s + r.amount, 0), count: rows.length } }; },
  getCashflowSummary: async (userId, intent) => { const spending = await tools.getSpendingSummary(userId, intent); const income = await tools.getIncomeSummary(userId, intent); return { tool: 'getCashflowSummary', data: { income: income.data.total, expenses: spending.data.total, freeCash: income.data.total - spending.data.total } }; },
  getSavingsSummary: async (userId) => { const rows = await prisma.savingItem.findMany({ where: { userId } }); return { tool: 'getSavingsSummary', data: { records: rows.map((r) => ({ title: r.title, currentAmount: r.currentAmount, monthlyContribution: r.monthlyContribution })), balance: rows.reduce((s, r) => s + r.currentAmount, 0), contributions: rows.reduce((s, r) => s + r.monthlyContribution, 0) } }; },
  getInvestmentSummary: async (userId) => { const rows = await prisma.portfolioHolding.findMany({ where: { userId } }); return { tool: 'getInvestmentSummary', data: { records: rows.map((r) => ({ name: r.name, invested: r.invested, currentValue: r.currentValue })), invested: rows.reduce((s, r) => s + r.invested, 0), currentValue: rows.reduce((s, r) => s + r.currentValue, 0) } }; },
  getUpcomingBills: async (userId) => { const rows = await prisma.recurringExpense.findMany({ where: { userId, isActive: true }, include: { category: true }, orderBy: { nextRun: 'asc' } }); return { tool: 'getUpcomingBills', data: rows.map((r) => ({ title: r.title, amount: r.amount, dueDate: r.nextRun.toISOString().slice(0, 10), category: r.category.name })) }; },
  getNextEMI: async (userId) => { const rows = await prisma.emiItem.findMany({ where: { userId }, orderBy: { dueDay: 'asc' } }); return { tool: 'getNextEMI', data: rows[0] ? { title: rows[0].title, amount: rows[0].amount, dueDay: rows[0].dueDay, outstanding: rows[0].outstanding } : null, insufficientData: rows.length === 0 }; },
  getBudgetUtilization: async (userId, intent) => { const now = localDateKey(); const budget = await prisma.monthlyBudget.findFirst({ where: { userId, month: Number(now.slice(5, 7)), year: Number(now.slice(0, 4)) } }); const spending = await tools.getSpendingSummary(userId, intent); return { tool: 'getBudgetUtilization', data: { budget: budget?.budget ?? null, spent: spending.data.total, remaining: budget ? budget.budget - spending.data.total : null }, insufficientData: !budget }; },
  analyzeOverspending: async (userId, intent) => { const cash = await tools.getCashflowSummary(userId, intent); const budget = await tools.getBudgetUtilization(userId, intent); return { tool: 'analyzeOverspending', data: { ...cash.data, budget: budget.data, aboveIncome: cash.data.expenses > cash.data.income, aboveBudget: budget.data.remaining !== null && budget.data.remaining < 0 } }; },
  assessAffordability: async (userId, intent) => { const cash = await tools.getCashflowSummary(userId, intent); const amount = intent.requestedAmount || 0; return { tool: 'assessAffordability', data: { requestedAmount: amount, freeCash: cash.data.freeCash, afterPurchase: cash.data.freeCash - amount, qualified: cash.data.freeCash >= amount, missing: ['bank balance', 'unrecorded commitments'] } }; },
  compareSpendingPeriods: async (userId, intent) => {
    const current = await tools.getSpendingSummary(userId, intent);
    const comparisonPeriod = intent.comparisonPeriod || 'last_month';
    const previousRange = comparisonPeriod === 'previous_day' ? 'yesterday' : comparisonPeriod === 'last_week' ? 'last_week' : 'last_month';
    const previous = await tools.getSpendingSummary(userId, { ...intent, dateRange: previousRange, startDate: undefined, endDate: undefined });
    const category = intent.category?.toLowerCase();
    const currentTotal = category ? Number(current.data.categories[Object.keys(current.data.categories).find((key) => key.toLowerCase() === category) || ''] || 0) : current.data.total;
    const previousTotal = category ? Number(previous.data.categories[Object.keys(previous.data.categories).find((key) => key.toLowerCase() === category) || ''] || 0) : previous.data.total;
    const difference = currentTotal - previousTotal;
    return { tool: 'compareSpendingPeriods', data: { current: currentTotal, previous: previousTotal, difference, percentageChange: previousTotal === 0 ? null : (difference / previousTotal) * 100, category: intent.category, currentRange: { start: current.data.startDate, end: current.data.endDate }, previousRange: { start: previous.data.startDate, end: previous.data.endDate } } };
  },
};

export async function runCfoFinancialTool(userId: string, toolName: string, intent: CfoIntentRequest): Promise<ToolResult> {
  const tool = tools[toolName];
  if (!tool) throw new Error('Unsupported CFO tool');
  return tool(userId, intent);
}

function selectedTool(intent: CfoIntent): string | null {
  const map: Partial<Record<CfoIntent, string>> = { spending_summary: 'getSpendingSummary', category_spending: 'getCategorySpending', merchant_spending: 'getMerchantSpending', transaction_search: 'getTransactions', income_summary: 'getIncomeSummary', cashflow_summary: 'getCashflowSummary', savings_summary: 'getSavingsSummary', savings_capacity: 'getCashflowSummary', investment_summary: 'getInvestmentSummary', upcoming_bills: 'getUpcomingBills', next_emi: 'getNextEMI', budget_utilization: 'getBudgetUtilization', overspending_analysis: 'analyzeOverspending', affordability_analysis: 'assessAffordability', spending_comparison: 'compareSpendingPeriods' };
  return map[intent] || null;
}

function renderResult(intent: CfoIntentRequest, result: ToolResult): string {
  const d = result.data;
  const money = (value: number | null | undefined) => value == null ? 'unavailable' : `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  if (intent.intent === 'spending_summary') return `Spending summary\n\n${money(d.total)} across ${d.count} recorded transactions from ${d.startDate} to ${d.endDate}.`;
  if (intent.intent === 'category_spending') return `${d.category || 'Category'} spending\n\n${d.startDate} to ${d.endDate}\n${money(d.total)} across ${d.count} recorded transactions.`;
  if (intent.intent === 'income_summary') return `Recorded income\n\n${money(d.total)} across ${d.count} records.`;
  if (intent.intent === 'savings_summary') return `Actual savings\n\nBalance: ${money(d.balance)}\nMonthly contributions: ${money(d.contributions)}.`;
  if (intent.intent === 'investment_summary') return `Investments\n\nTracked value: ${money(d.currentValue)}\nContributions: ${money(d.invested)}.`;
  if (intent.intent === 'cashflow_summary' || intent.intent === 'savings_capacity') return `Recorded cash flow\n\nIncome: ${money(d.income)}\nExpenses: ${money(d.expenses)}\nAvailable before other commitments: ${money(d.freeCash)}.`;
  if (intent.intent === 'affordability_analysis') return `Affordability assessment\n\nRequested: ${money(d.requestedAmount)}\nRecorded cash flow after purchase: ${money(d.afterPurchase)}\n${d.qualified ? 'Qualified yes based on recorded cash flow.' : 'Cash-flow shortfall based on recorded income and expenses.'}\n\nBank balance and unrecorded commitments are unavailable.`;
  if (intent.intent === 'overspending_analysis') return `Overspending assessment\n\nExpenses: ${money(d.expenses)}\nIncome: ${money(d.income)}\n${d.aboveIncome ? 'Spending is above recorded income.' : 'Spending is not above recorded income.'}${d.aboveBudget ? ' Configured budget is exceeded.' : ''}`;
  if (intent.intent === 'next_emi') return d ? `Next EMI\n\n${d.title}: ${money(d.amount)}, due on day ${d.dueDay}.` : 'No EMI record is available.';
  if (intent.intent === 'upcoming_bills') return d.length ? `Upcoming bills\n\n${d.map((b: any) => `• ${b.title}: ${money(b.amount)} — due ${b.dueDate}`).join('\n')}` : 'No active recurring bills are available.';
  if (intent.intent === 'spending_comparison') return `Spending comparison${d.category ? ` for ${d.category}` : ''}\n\nCurrent (${d.currentRange.start} to ${d.currentRange.end}): ${money(d.current)}\nPrevious (${d.previousRange.start} to ${d.previousRange.end}): ${money(d.previous)}\nDifference: ${money(d.difference)}${d.percentageChange == null ? ' (previous period was zero).' : ` (${Number(d.percentageChange).toFixed(1)}%).`}`;
  if (intent.intent === 'budget_utilization') return `Budget utilization\n\nBudget: ${money(d.budget)}\nSpent: ${money(d.spent)}\nRemaining: ${money(d.remaining)}.`;
  if (intent.intent === 'merchant_spending') return `Merchant spending\n\n${d.merchant || 'Requested merchant'}\n${d.startDate} to ${d.endDate}\n${money(d.total)} across ${d.count} recorded transactions.`;
  if (intent.intent === 'transaction_search') return d.length ? `Transactions\n\n${d.slice(0, 10).map((r: any) => `• ${r.date} — ${r.title}: ${money(r.amount)}`).join('\n')}` : 'No matching transactions are available.';
  return 'I need a little more detail to answer that safely.';
}

export async function handleCfoMessage(userId: string, message: string): Promise<{ message: string; intent: CfoIntentRequest; tool?: string; draft?: { id: string; type: string; payload: Record<string, unknown> } }> {
  const state = conversationStore.get(userId) || { messages: [], updatedAt: Date.now() };
  const intent = await classifyIntent(message, state);
  if (intent.intent === 'create_expense_draft' || intent.intent === 'create_income_draft') {
    const id = crypto.randomUUID();
    const type = intent.intent === 'create_expense_draft' ? 'expense' : 'income';
    const payload = { amount: intent.requestedAmount || null, currency: intent.currency || 'INR', category: intent.category || null, merchant: intent.merchant || null, date: intent.startDate || localDateKey(), source: 'ai_cfo_draft' };
    draftStore.set(id, { userId, type, payload, expiresAt: Date.now() + 10 * 60 * 1000, used: false });
    return { message: `Review ${type} draft before saving:\n\n${JSON.stringify(payload, null, 2)}\n\nConfirm explicitly to save this record.`, intent, draft: { id, type, payload } };
  }
  const toolName = selectedTool(intent.intent);
  if (!toolName) return { message: intent.clarificationRequired ? 'Could you clarify the date, category, or financial question?' : 'I can answer that after you provide a supported financial question.', intent };
  const result = await tools[toolName](userId, intent);
  const response = { message: renderResult(intent, result), intent, tool: toolName };
  const nextMessages: CfoConversationMessage[] = [...state.messages, { role: 'user', content: message }, { role: 'assistant', content: response.message }];
  conversationStore.set(userId, { messages: nextMessages.slice(-12), lastIntent: intent, updatedAt: Date.now() });
  return response;
}

export async function confirmCfoDraft(userId: string, id: string): Promise<any> {
  const draft = draftStore.get(id);
  if (!draft || draft.userId !== userId || draft.used || draft.expiresAt < Date.now()) throw new Error('Draft is invalid, expired, or already confirmed.');
  draft.used = true;
  if (draft.type === 'income') return prisma.income.create({ data: { userId, title: String(draft.payload.merchant || 'Income'), amount: Number(draft.payload.amount) } });
  const categoryName = String(draft.payload.category || 'General');
  let category = await prisma.category.findFirst({ where: { userId, name: categoryName } });
  if (!category) category = await prisma.category.create({ data: { userId, name: categoryName, color: '#6366F1', icon: 'wallet' } });
  return prisma.expense.create({ data: { userId, title: String(draft.payload.merchant || 'Expense'), amount: Number(draft.payload.amount), spentAt: dateAtLocalMidnight(String(draft.payload.date)), categoryId: category.id } });
}

export function cancelCfoDraft(userId: string, id: string): void { const draft = draftStore.get(id); if (draft?.userId === userId) draftStore.delete(id); }
export function clearCfoConversation(userId: string): void { conversationStore.delete(userId); }
