import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeExpense } from '../server/services/receipt.service.js';

const relianceFixture = {
  merchant: 'Reliance Smart Superstore',
  date: '2026-11-26',
  currency: 'INR',
  category: 'Groceries',
  paymentMethod: 'UPI',
  subtotal: 1715,
  discount: 50,
  taxableAmount: 1665,
  cgst: 41.63,
  sgst: 41.63,
  totalTax: 83.26,
  grandTotal: 1748.26,
  lineItems: [
    { name: 'Basmati Rice', quantity: 1, pricePerUnit: 699, amount: 699 },
    { name: 'Aashirvaad Atta', quantity: 1, pricePerUnit: 299, amount: 299 },
    { name: 'Toor Dal', quantity: 1, pricePerUnit: 149, amount: 149 },
    { name: 'Sunflower Oil', quantity: 2, pricePerUnit: 159, amount: 318 },
    { name: 'Milk', quantity: 2, pricePerUnit: 62, amount: 124 },
    { name: 'Bananas', quantity: 1, pricePerUnit: 48, amount: 48 },
    { name: 'Onions', quantity: 1, pricePerUnit: 36, amount: 36 },
    { name: 'Tomatoes', quantity: 1, pricePerUnit: 42, amount: 42 },
  ],
};

test('receipt normalization prioritizes printed grand total and reconciles GST', () => {
  const result = normalizeExpense(relianceFixture);
  assert.equal(result.amount, 1748.26);
  assert.equal(result.grandTotal, 1748.26);
  assert.equal(result.reconciliation.lineItemsSubtotal, 1715);
  assert.equal(result.reconciliation.calculatedGrandTotal, 1748.26);
  assert.equal(result.reconciliation.status, 'MATCH');
  assert.equal(result.currency, 'INR');
  assert.equal(result.confidences.amount, 'High');
});

test('ambiguous legacy amount is not treated as payable when subtotal is present', () => {
  const result = normalizeExpense({ merchant: 'Test Store', subtotal: 100, amount: 100, currency: 'INR' });
  assert.equal(result.amount, null);
  assert.equal(result.reconciliation.status, 'INSUFFICIENT_DATA');
  assert.notEqual(result.confidences.amount, 'High');
});

test('foreign currency remains explicit and tax-inclusive totals are not double-counted', () => {
  const result = normalizeExpense({ merchant: 'Synthetic Market', currency: 'USD', subtotal: 100, totalTax: 0, grandTotal: 100 });
  assert.equal(result.currency, 'USD');
  assert.equal(result.amount, 100);
  assert.equal(result.reconciliation.status, 'MATCH');
});

test('mismatched printed and calculated totals remain visible as a warning', () => {
  const result = normalizeExpense({ merchant: 'Synthetic Store', currency: 'INR', subtotal: 100, cgst: 5, sgst: 5, grandTotal: 120 });
  assert.equal(result.reconciliation.status, 'MISMATCH');
  assert.equal(result.reconciliation.difference, 10);
  assert.equal(result.amount, 120);
});
