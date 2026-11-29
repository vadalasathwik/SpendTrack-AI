import assert from 'node:assert/strict';
import test from 'node:test';
import { parseAndExecuteLocalAiIntent } from '../src/services/localAiParser.js';
import type { LocalAiContext } from '../src/services/localAiParser.js';

const context: LocalAiContext = {
  expenses: [
    { id: 'e1', itemName: 'Groceries', merchant: 'CityMart', category: 'Groceries', totalPrice: 1200, purchaseDate: new Date().toISOString().split('T')[0] },
    { id: 'e2', itemName: 'Cab', merchant: 'MetroCab', category: 'Transportation', totalPrice: 300, purchaseDate: new Date().toISOString().split('T')[0] },
  ] as any,
  recurringExpenses: [],
  categories: [{ id: 'c1', name: 'Groceries', allocatedBudget: 5000 }] as any,
  incomes: [{ id: 'i1', title: 'Salary', amount: 5000 }],
  investments: [{ id: 'inv1', currentValue: 1200 }],
  savings: [{ id: 'sav1', currentAmount: 800, monthlyContribution: 100 }],
  emis: [{ id: 'emi1', title: 'Home Loan EMI', amount: 900, dueDay: 5 }],
};

test('AI CFO recognizes natural-language spending variations using supplied data', async () => {
  const result = await parseAndExecuteLocalAiIntent('show my spendings', context);
  assert.match(result.message, /1,500|1500/);
  assert.equal(result.actionExecuted, true);
});

// End of runtime workflow coverage.
test('AI CFO answers savings-capacity questions without inventing a bank balance', async () => {
  const result = await parseAndExecuteLocalAiIntent('How much can I save?', context);
  assert.match(result.message, /Savings Capacity/);
  assert.match(result.message, /cash-flow estimate/);
  assert.match(result.message, /3,500|3500/);
});
test('AI CFO recognizes today-spending questions', async () => {
  const result = await parseAndExecuteLocalAiIntent('What did I spend today?', context);
  assert.match(result.message, /Today's Spending/);
  assert.equal(result.actionExecuted, true);
});

test('AI CFO scopes category, income, savings, investment and EMI questions', async () => {
  assert.match((await parseAndExecuteLocalAiIntent('How much did I spend on groceries?', context)).message, /groceries spending/i);
  assert.match((await parseAndExecuteLocalAiIntent('What is my monthly income?', context)).message, /Recorded Income/);
  assert.match((await parseAndExecuteLocalAiIntent('Show my savings', context)).message, /Recorded Savings/);
  assert.match((await parseAndExecuteLocalAiIntent('Show my investments', context)).message, /Recorded Investments/);
  assert.match((await parseAndExecuteLocalAiIntent('When is my next EMI?', context)).message, /Next EMI/);
});

test('AI CFO affordability uses recorded cash flow instead of budget headroom', async () => {
  const result = await parseAndExecuteLocalAiIntent('Can I afford a purchase of ₹5,000?', context);
  assert.match(result.message, /CASH-FLOW SHORTFALL/);
  assert.match(result.message, /3,500|3500/);
});
// End of runtime workflow coverage.
