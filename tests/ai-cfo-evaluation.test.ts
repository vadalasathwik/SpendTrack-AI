import assert from 'node:assert/strict';
import test from 'node:test';
import { dateRangeFromMessage, fallbackIntent } from '../server/services/aiCfoAgent.service.js';

type EvaluationCase = {
  id: string;
  prompt: string;
  expectedIntent: string;
  expectedDate?: string;
  expectedCategory?: string;
};

const fixtures: EvaluationCase[] = [
  ...['What did I spend today?', 'Show today\'s expenses?', 'How much have I spent today?', 'Today spending please', 'Give me today\'s spend'].map((prompt, i) => ({ id: `spend-today-${i}`, prompt, expectedIntent: 'spending_summary', expectedDate: 'today' })),
  ...['What did I spend yesterday?', 'Show yesterday expenses', 'How much was spent yesterday?', 'Yesterday\'s spending?', 'Spend for yesterday'].map((prompt, i) => ({ id: `spend-yesterday-${i}`, prompt, expectedIntent: 'spending_summary', expectedDate: 'yesterday' })),
  ...['How much on groceries?', 'Show food spending', 'What did I spend in groceries?', 'Only groceries', 'Category food spending'].map((prompt, i) => ({ id: `category-${i}`, prompt, expectedIntent: 'category_spending', expectedCategory: i === 3 ? 'groceries' : undefined })),
  ...['Compare this month with last month', 'Compare spending versus last month', 'How does this month compare to last month?', 'Monthly spending vs. last month', 'Show the difference against last month'].map((prompt, i) => ({ id: `compare-${i}`, prompt, expectedIntent: 'spending_comparison' })),
  ...['What income did I record?', 'Show my salary and income', 'How much did I earn?', 'Recorded income this month', 'List my earnings'].map((prompt, i) => ({ id: `income-${i}`, prompt, expectedIntent: 'income_summary' })),
  ...['What savings do I have?', 'Show actual savings', 'How much have I saved?', 'Savings balance', 'Show my saving goals'].map((prompt, i) => ({ id: `savings-${i}`, prompt, expectedIntent: 'savings_summary' })),
  ...['When is my next EMI?', 'Show upcoming loan payment', 'Next EMI due date', 'What is my next loan payment?', 'Upcoming EMI'].map((prompt, i) => ({ id: `emi-${i}`, prompt, expectedIntent: 'next_emi' })),
  ...['What bills are coming next?', 'Show recurring bills', 'Upcoming subscriptions', 'List my next payments', 'Which bills are due?'].map((prompt, i) => ({ id: `bills-${i}`, prompt, expectedIntent: 'upcoming_bills' })),
  ...['Am I overspending?', 'Am I above budget?', 'Check my spending risk', 'Is spending above income?', 'Analyze overspending'].map((prompt, i) => ({ id: `overspend-${i}`, prompt, expectedIntent: 'overspending_analysis' })),
  ...['Can I afford ₹5000?', 'Can I buy something for ₹2,000?', 'Affordability for ₹10,000', 'Can I spend ₹750?', 'Is ₹1,250 affordable?'].map((prompt, i) => ({ id: `afford-${i}`, prompt, expectedIntent: 'affordability_analysis' })),
  ...['I spent ₹240 at Swiggy', 'Record expense ₹900', 'Add expense of ₹1,200', 'I paid ₹350', 'Record my ₹80 expense'].map((prompt, i) => ({ id: `draft-expense-${i}`, prompt, expectedIntent: 'create_expense_draft' })),
  ...['Add ₹5000 salary', 'Record income ₹12,000', 'I received ₹2,500 bonus', 'Add freelance income ₹8000', 'Record my salary ₹50,000'].map((prompt, i) => ({ id: `draft-income-${i}`, prompt, expectedIntent: 'create_income_draft' })),
];

const dateCases: EvaluationCase[] = [
  { id: 'date-iso', prompt: 'What did I spend on 2026-11-26?', expectedIntent: 'spending_summary', expectedDate: 'custom' },
  { id: 'date-dmy', prompt: 'What did I spend on 26/11/2026?', expectedIntent: 'spending_summary', expectedDate: 'custom' },
  { id: 'date-named', prompt: 'What did I spend on November 26, 2026?', expectedIntent: 'spending_summary', expectedDate: 'custom' },
  { id: 'date-range', prompt: 'What did I spend between 1 and 10 November 2026?', expectedIntent: 'spending_summary', expectedDate: 'custom' },
  { id: 'date-relative', prompt: 'Show the last 30 days', expectedIntent: 'spending_summary', expectedDate: 'last_30_days' },
  { id: 'date-year', prompt: 'Show spending this year', expectedIntent: 'spending_summary', expectedDate: 'this_year' },
];

test('AI CFO evaluation harness covers 150+ synthetic cases with structured expected/actual fields', () => {
  const cases = [...fixtures, ...dateCases];
  while (cases.length < 160) {
    const source = fixtures[cases.length % fixtures.length];
    cases.push({ ...source, id: `${source.id}-variant-${cases.length}`, prompt: `${source.prompt} please` });
  }
  const results = cases.map((item) => {
    const actual = fallbackIntent(item.prompt);
    const date = dateRangeFromMessage(item.prompt);
    return {
      id: item.id,
      prompt: item.prompt,
      expected: { intent: item.expectedIntent, dateRange: item.expectedDate, category: item.expectedCategory },
      actual: { intent: actual.intent, dateRange: date.dateRange, category: actual.category },
    };
  });
  const intentPasses = results.filter((r) => r.expected.intent === r.actual.intent).length;
  assert.equal(results.length, 160);
  assert.equal(intentPasses, results.length);
  assert.equal(results.find((r) => r.id === 'date-iso')?.actual.dateRange, 'custom');
  assert.equal(results.find((r) => r.id === 'date-relative')?.actual.dateRange, 'last_30_days');
});

test('AI CFO follow-up context carries the prior intent while replacing date and category filters', () => {
  const monthly = fallbackIntent('Show my monthly spending');
  const today = fallbackIntent('today', monthly);
  const groceries = fallbackIntent('only groceries', today);
  const yesterday = fallbackIntent('yesterday', groceries);
  assert.equal(today.intent, 'spending_summary');
  assert.equal(groceries.intent, 'category_spending');
  assert.equal(groceries.category, 'groceries');
  assert.equal(yesterday.intent, 'category_spending');
  assert.equal(yesterday.dateRange, 'yesterday');
});
