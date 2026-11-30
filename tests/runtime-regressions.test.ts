import test from 'node:test';
import assert from 'node:assert/strict';
import { asFiniteNumber, formatFinancialValue } from '../src/utils/financialDisplay.js';
import { isSupportedQrImage, isValidUpiId } from '../src/utils/qrValidation.js';

test('Grow financial display treats null and invalid values as unavailable, not zero', () => {
  assert.equal(asFiniteNumber(null), null);
  assert.equal(asFiniteNumber(undefined), null);
  assert.equal(asFiniteNumber('not-a-number'), null);
  assert.equal(formatFinancialValue(null), 'Unavailable');
});

test('Grow financial display preserves a valid zero amount', () => {
  assert.equal(asFiniteNumber(0), 0);
  assert.equal(asFiniteNumber('0'), 0);
  assert.equal(formatFinancialValue(0), '0');
});

test('QR validation accepts valid UPI IDs and rejects malformed identifiers', () => {
  assert.equal(isValidUpiId('name@okaxis'), true);
  assert.equal(isValidUpiId('invalid-upi'), false);
  assert.equal(isValidUpiId('@bank'), false);
});

test('QR validation rejects unsupported or empty image uploads', () => {
  assert.equal(isSupportedQrImage({ type: 'image/png', size: 1 }), true);
  assert.equal(isSupportedQrImage({ type: 'image/svg+xml', size: 1 }), false);
  assert.equal(isSupportedQrImage({ type: 'image/jpeg', size: 0 }), false);
});
