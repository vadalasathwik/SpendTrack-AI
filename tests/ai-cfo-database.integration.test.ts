import assert from 'node:assert/strict';
import test from 'node:test';
import { prisma } from '../server/db/prisma.js';
import { createExpressApp } from '../server/app.js';
import { signJWT } from '../server/auth/jwt.js';
import { handleCfoMessage } from '../server/services/aiCfoAgent.service.js';

const enabled = process.env.RUN_CFO_DB_TESTS === '1' && process.env.DATABASE_URL?.includes('spendtrack_test');

test('authenticated CFO API uses real PostgreSQL records and preserves exact filters', { skip: !enabled }, async () => {
  process.env.NODE_ENV = 'test';
  process.env.AI_CFO_NOW = '2026-11-29T12:00:00+05:30';
  process.env.JWT_SECRET ||= 'cfo-integration-test-secret';
  process.env.GEMINI_API_KEY = '';
  const suffix = `cfo-${Date.now()}`;
  const user = await prisma.user.create({ data: { googleId: suffix, email: `${suffix}@test.invalid`, name: 'CFO Fixture' } });
  const groceries = await prisma.category.create({ data: { userId: user.id, name: 'Groceries', color: '#16A34A' } });
  const food = await prisma.category.create({ data: { userId: user.id, name: 'Food & Dining', color: '#2563EB' } });
  const at = (day: string) => new Date(`${day}T12:00:00+05:30`);
  const rows = [
    ['Swiggy', 240, '2026-11-29', food.id], ['Groceries', 350, '2026-11-28', groceries.id], ['Food', 150, '2026-11-28', food.id],
    ['Groceries', 1748.26, '2026-11-26', groceries.id], ['Groceries', 500, '2026-11-20', groceries.id], ['Shopping', 200, '2026-11-19', food.id],
    ['Groceries', 800, '2026-10-15', groceries.id], ['Food', 200, '2026-10-15', food.id],
  ] as const;
  await prisma.expense.createMany({ data: rows.map(([title, amount, day, categoryId]) => ({ userId: user.id, title, amount, spentAt: at(day), categoryId })) });
  const token = signJWT({ user: { id: user.id, email: user.email, name: user.name, provider: 'test' } });
  const app = createExpressApp();
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => resolve(app.listen(0)));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const ask = async (message: string) => {
    const response = await fetch(`http://127.0.0.1:${port}/api/ai/cfo`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ message }) });
    assert.equal(response.status, 200);
    return response.json() as Promise<any>;
  };
  try {
    const today = await ask('How much did I spend today?');
    assert.equal(today.tool, 'getSpendingSummary'); assert.equal(today.intent.dateRange, 'today'); assert.equal(today.message.includes('₹240'), true);
    const groceryToday = await ask('Only groceries');
    assert.equal(groceryToday.tool, 'getCategorySpending'); assert.equal(groceryToday.intent.category, 'groceries'); assert.equal(groceryToday.intent.dateRange, 'today'); assert.equal(groceryToday.message.includes('₹0'), true);
    const groceryYesterday = await ask('What about yesterday?');
    assert.equal(groceryYesterday.intent.dateRange, 'yesterday'); assert.equal(groceryYesterday.message.includes('₹350'), true);
    const allYesterday = await ask('Show all categories');
    assert.equal(allYesterday.tool, 'getSpendingSummary'); assert.equal(allYesterday.intent.category, undefined); assert.equal(allYesterday.message.includes('₹500'), true);
    const range = await ask('Show my expenses between 20 and 26 November 2026');
    assert.equal(range.intent.startDate, '2026-11-20'); assert.equal(range.intent.endDate, '2026-11-26'); assert.equal(range.message.includes('₹2,248.26'), true);
    const explicit = await ask('What did I spend on 26 November 2026?');
    assert.equal(explicit.intent.startDate, '2026-11-26'); assert.equal(explicit.intent.endDate, '2026-11-26'); assert.equal(explicit.message.includes('₹1,748.26'), true);
    const rolling = await ask('How much did I spend in the last seven days?');
    assert.equal(rolling.intent.dateRange, 'last_7_days'); assert.equal(rolling.message.includes('₹2,488.26'), true);
    const monthly = await ask('How much did I spend this month?');
    assert.equal(monthly.message.includes('₹3,188.26'), true);
    const merchant = await ask('How much did I spend at Swiggy this month?');
    assert.equal(merchant.tool, 'getMerchantSpending'); assert.equal(merchant.intent.merchant, 'swiggy'); assert.equal(merchant.message.includes('₹240'), true);
    const recent = await ask('Show my last five expenses');
    assert.equal(recent.tool, 'getTransactions'); assert.equal(recent.intent.limit, 5); assert.equal((recent.message.match(/•/g) || []).length, 5);
    const comparison = await ask('Compare grocery spending this month with last month');
    assert.equal(comparison.tool, 'compareSpendingPeriods'); assert.equal(comparison.message.includes('₹2,598.26'), true); assert.equal(comparison.message.includes('₹800'), true);
    const generalComparison = await ask('Compare this month with last month');
    assert.equal(generalComparison.message.includes('₹3,188.26'), true); assert.equal(generalComparison.message.includes('₹1,000'), true); assert.equal(generalComparison.message.includes('₹2,188.26'), true);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.user.delete({ where: { id: user.id } });
    delete process.env.AI_CFO_NOW;
  }
});
