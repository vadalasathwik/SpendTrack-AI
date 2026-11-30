import assert from 'node:assert/strict';
import test from 'node:test';
import { validateEnvironment } from '../server/config/env.js';
import { getJwtSecret, signJWT, verifyJWT } from '../server/auth/jwt.js';
import { generateGoogleAuthUrl } from '../server/services/auth.service.js';
import { isOwnedByActiveUser } from '../src/services/offlineStore.js';
import { decryptBackupData, encryptBackupData } from '../src/utils/backupEncryption.js';
import { maskAccountNumber, validateUpiId } from '../src/services/secureVaultStore.js';

const savedEnv = { ...process.env };

function restoreEnv() {
  for (const key of Object.keys(process.env)) if (!(key in savedEnv)) delete process.env[key];
  Object.assign(process.env, savedEnv);
}

test('production configuration rejects missing JWT_SECRET', () => {
  process.env.NODE_ENV = 'production';
  process.env.DATABASE_URL = 'postgresql://example.invalid/test';
  process.env.APP_URL = 'https://spendtrack.example';
  delete process.env.JWT_SECRET;
  assert.throws(validateEnvironment, /JWT_SECRET/);
  restoreEnv();
});

test('invalid and expired JWTs are rejected', () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-secret-only';
  const token = signJWT({ user: { id: 'user-a', email: 'a@example.test', name: 'A' } }, -1);
  assert.throws(() => verifyJWT(token), /expired/);
  assert.throws(() => verifyJWT('not.a.jwt'), /Invalid JWT/);
  restoreEnv();
});

test('OAuth authorization URL binds state and PKCE S256 challenge', () => {
  process.env.NODE_ENV = 'test';
  process.env.GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com';
  process.env.GOOGLE_CLIENT_SECRET = 'test-secret';
  process.env.APP_URL = 'http://localhost:5173';
  const url = new URL(generateGoogleAuthUrl('state-value', 'verifier-value'));
  assert.equal(url.searchParams.get('state'), 'state-value');
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.ok(url.searchParams.get('code_challenge'));
  restoreEnv();
});

test('unowned and cross-user offline records are not readable', () => {
  assert.equal(isOwnedByActiveUser({}, 'user-a'), false);
  assert.equal(isOwnedByActiveUser({ ownerId: 'user-b' }, 'user-a'), false);
  assert.equal(isOwnedByActiveUser({ ownerId: 'user-a' }, 'user-a'), true);
});

test('production JWT configuration cannot use a fallback secret', () => {
  process.env.NODE_ENV = 'production';
  delete process.env.JWT_SECRET;
  assert.throws(getJwtSecret, /JWT_SECRET/);
  restoreEnv();
});

test('legacy encoded backups remain recoverable but new insecure backup exports are blocked', () => {
  const legacy = `TRACKPAY_ENC_V5:TrackPay2026:${btoa(encodeURIComponent(JSON.stringify({ data: { expenses: [] } })) )}`;
  assert.deepEqual(decryptBackupData(legacy), { data: { expenses: [] } });
  assert.throws(() => decryptBackupData('TRACKPAY_ENC_V5:TrackPay2026:not-base64'), /InvalidCharacterError|Unexpected token/);
  assert.throws(() => encryptBackupData({ data: {} }), /not available yet/);
});

test('secure Vault input validation never accepts malformed UPI identifiers and masks account numbers', () => {
  assert.equal(validateUpiId('alex@example'), true);
  assert.equal(validateUpiId('not-an-upi'), false);
  assert.equal(validateUpiId('alex@example<script>'), false);
  assert.equal(maskAccountNumber('123456789012'), '•••• •••• 9012');
});
