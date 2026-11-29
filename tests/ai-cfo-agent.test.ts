import assert from 'node:assert/strict';
import test from 'node:test';
import { dateRangeFromMessage, fallbackIntent, normalizeIntent } from '../server/services/aiCfoAgent.service.js';

test('CFO intent validation allowlists intents and rejects SQL/user authority', () => {
  assert.equal(normalizeIntent({ intent: 'spending_summary', userId: 'other-user', sql: 'select *' })?.intent, 'spending_summary');
  assert.equal(normalizeIntent({ intent: 'arbitrary_tool' }), null);
  assert.equal(normalizeIntent({ intent: 'affordability_analysis', requestedAmount: -1 }), null);
});

test('deterministic CFO fallback resolves date, category, EMI and affordability intents', () => {
  assert.deepEqual(fallbackIntent('What did I spend on groceries on 26/11/2026?').intent, 'category_spending');
  assert.deepEqual(fallbackIntent('What about yesterday?', { intent: 'spending_summary', dateRange: 'this_month' }).intent, 'spending_summary');
  assert.deepEqual(fallbackIntent('When is my next EMI?').intent, 'next_emi');
  assert.deepEqual(fallbackIntent('Can I afford ₹5,000?').intent, 'affordability_analysis');
});

test('CFO regression phrases preserve and replace conversation filters deterministically', () => {
  const today = fallbackIntent('How much did I spend today?');
  const groceries = fallbackIntent('Only groceries', today);
  const yesterday = fallbackIntent('What about yesterday?', groceries);
  const all = fallbackIntent('Show all categories', yesterday);
  const lastWeek = fallbackIntent('What about last week?', all);
  assert.equal(today.dateRange, 'today');
  assert.equal(groceries.intent, 'category_spending');
  assert.equal(groceries.category, 'groceries');
  assert.equal(groceries.dateRange, 'today');
  assert.equal(yesterday.dateRange, 'yesterday');
  assert.equal(yesterday.category, 'groceries');
  assert.equal(all.intent, 'spending_summary');
  assert.equal(all.category, undefined);
  assert.equal(all.dateRange, 'yesterday');
  assert.equal(lastWeek.intent, 'spending_summary');
  assert.equal(lastWeek.dateRange, 'last_week');
});

test('CFO regression phrases select merchant and bounded recent-transaction tools', () => {
  const merchant = fallbackIntent('How much did I spend at Swiggy this month?');
  const recent = fallbackIntent('Show my last five expenses');
  assert.equal(merchant.intent, 'merchant_spending');
  assert.equal(merchant.merchant, 'swiggy');
  assert.equal(recent.intent, 'transaction_search');
  assert.equal(recent.limit, 5);
});

test('date ranges are inclusive and do not collapse a multi-day request to its end date', () => {
  process.env.AI_CFO_NOW = '2026-11-29T12:00:00+05:30';
  assert.deepEqual(dateRangeFromMessage('Show my expenses between 20 and 26 November 2026'), { dateRange: 'custom', startDate: '2026-11-20', endDate: '2026-11-26' });
  assert.deepEqual(dateRangeFromMessage('How much did I spend in the last seven days'), { dateRange: 'last_7_days' });
  delete process.env.AI_CFO_NOW;
});
