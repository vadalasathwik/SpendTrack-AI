import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyGeminiError,
  GEMINI_TEXT_MODEL,
  GEMINI_VISION_MODEL,
  GeminiProviderError,
  runWithGeminiRetry,
} from '../server/services/geminiProvider.js';

test('Gemini defaults use the verified low-cost text and vision model', () => {
  assert.equal(GEMINI_TEXT_MODEL, process.env.GEMINI_TEXT_MODEL || 'gemini-3.5-flash-lite');
  assert.equal(GEMINI_VISION_MODEL, process.env.GEMINI_VISION_MODEL || 'gemini-3.5-flash-lite');
});

test('Gemini errors classify permanent and retryable failures without exposing details', () => {
  assert.equal(classifyGeminiError({ status: 400, message: 'API key not valid' }).kind, 'AUTHENTICATION');
  assert.equal(classifyGeminiError({ status: 404, message: 'model no longer available' }).kind, 'MODEL_UNAVAILABLE');
  assert.equal(classifyGeminiError({ status: 429, message: 'resource exhausted' }).kind, 'RATE_LIMITED');
  assert.equal(classifyGeminiError({ status: 503, message: 'high demand' }).kind, 'TRANSIENT');
  assert.equal(classifyGeminiError(new Error('network timeout')).kind, 'TIMEOUT');
  assert.doesNotMatch(classifyGeminiError({ status: 400, message: 'API key not valid: secret-value' }).message, /secret-value/);
});

test('Gemini retries transient failures with bounded attempts', async () => {
  let attempts = 0;
  const result = await runWithGeminiRetry(async () => {
    attempts += 1;
    if (attempts < 3) throw { status: 503, message: 'temporarily unavailable' };
    return 'synthetic-success';
  }, { maxAttempts: 3, baseDelayMs: 0, jitterRatio: 0 });
  assert.equal(result, 'synthetic-success');
  assert.equal(attempts, 3);
});

test('Gemini does not retry permanent authentication failures', async () => {
  let attempts = 0;
  await assert.rejects(
    runWithGeminiRetry(async () => {
      attempts += 1;
      throw { status: 401, message: 'permission denied' };
    }, { maxAttempts: 3, baseDelayMs: 0 }),
    (error: unknown) => error instanceof GeminiProviderError && error.kind === 'AUTHENTICATION'
  );
  assert.equal(attempts, 1);
});

test('Gemini honors bounded Retry-After for rate limits', async () => {
  let attempts = 0;
  const started = Date.now();
  await assert.rejects(
    runWithGeminiRetry(async () => {
      attempts += 1;
      throw { status: 429, message: 'rate limit', headers: { get: () => '0' } };
    }, { maxAttempts: 2, baseDelayMs: 0, jitterRatio: 0 }),
    (error: unknown) => error instanceof GeminiProviderError && error.kind === 'RATE_LIMITED'
  );
  assert.equal(attempts, 2);
  assert.ok(Date.now() - started < 1000);
});
