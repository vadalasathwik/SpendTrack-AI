import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateEmi, calculateSalary, validateEmiInput, validateSalaryInput } from '../src/utils/financialCalculators.js';

test('EMI reducing-balance formula and amortization reconcile', () => {
  const result = calculateEmi({ principal: 1_000_000, annualRate: 12, tenureMonths: 12 });
  assert.equal(result.monthlyEmi, 88848.79);
  assert.equal(result.schedule.length, 12);
  assert.equal(result.totalPrincipal, 1_000_000);
  assert.ok(Math.abs(result.totalRepayment - (result.totalPrincipal + result.totalInterest)) < 0.01);
  assert.equal(result.schedule.at(-1)?.closingBalance, 0);
});

test('zero-interest EMI divides principal evenly and has no interest', () => {
  const result = calculateEmi({ principal: 1200, annualRate: 0, tenureMonths: 12 });
  assert.equal(result.monthlyEmi, 100);
  assert.equal(result.totalInterest, 0);
  assert.equal(result.totalRepayment, 1200);
});

test('invalid EMI inputs are rejected', () => {
  assert.ok(validateEmiInput({ principal: -1, annualRate: 8, tenureMonths: 12 }));
  assert.ok(validateEmiInput({ principal: 1000, annualRate: Number.NaN, tenureMonths: 12 }));
  assert.ok(validateEmiInput({ principal: 1000, annualRate: 8, tenureMonths: 0 }));
});

test('salary gross, deductions and annual conversions are independent of actual income records', () => {
  const result = calculateSalary({ basic: 50000, hra: 20000, allowances: 10000, bonus: 5000, epf: 6000, professionalTax: 200, incomeTax: 5000, otherDeductions: 300 });
  assert.equal(result.monthlyGross, 85000);
  assert.equal(result.monthlyDeductions, 11500);
  assert.equal(result.monthlyTakeHome, 73500);
  assert.equal(result.annualGross, 1020000);
  assert.equal(result.annualTakeHome, 882000);
});

test('invalid salary values are rejected', () => {
  assert.ok(validateSalaryInput({ basic: 1, hra: -1, allowances: 0, bonus: 0, epf: 0, professionalTax: 0, incomeTax: 0, otherDeductions: 0 }));
  assert.throws(() => calculateSalary({ basic: Number.POSITIVE_INFINITY, hra: 0, allowances: 0, bonus: 0, epf: 0, professionalTax: 0, incomeTax: 0, otherDeductions: 0 }));
});
