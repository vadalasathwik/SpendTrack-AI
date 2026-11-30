import { GoogleGenAI } from '@google/genai';

/**
 * Server-only Gemini configuration and bounded provider execution.
 * Keep the API key out of client code, logs, and error messages.
 */
export const GEMINI_TEXT_MODEL = process.env.GEMINI_TEXT_MODEL?.trim() || 'gemini-3.5-flash-lite';
export const GEMINI_VISION_MODEL = process.env.GEMINI_VISION_MODEL?.trim() || 'gemini-3.5-flash-lite';

export type GeminiFailureKind =
  | 'CONFIGURATION'
  | 'AUTHENTICATION'
  | 'MODEL_UNAVAILABLE'
  | 'RATE_LIMITED'
  | 'TRANSIENT'
  | 'TIMEOUT'
  | 'INVALID_RESPONSE'
  | 'UNKNOWN';

export class GeminiProviderError extends Error {
  readonly kind: GeminiFailureKind;
  readonly status?: number;
  readonly retryAfterMs?: number;

  constructor(message: string, kind: GeminiFailureKind, status?: number, retryAfterMs?: number) {
    super(message);
    this.name = 'GeminiProviderError';
    this.kind = kind;
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

export function getGeminiApiKey(): string | null {
  const value = process.env.GEMINI_API_KEY?.trim();
  return value || null;
}

let client: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new GeminiProviderError('Gemini is not configured.', 'CONFIGURATION');
  }
  if (!client) {
    client = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'spendtrack-ai' } },
    });
  }
  return client;
}

export function getOptionalGeminiClient(): GoogleGenAI | null {
  return getGeminiApiKey() ? getGeminiClient() : null;
}

function statusOf(error: any): number | undefined {
  const value = error?.status ?? error?.statusCode ?? error?.response?.status;
  const status = Number(value);
  return Number.isFinite(status) ? status : undefined;
}

function retryAfterMsOf(error: any): number | undefined {
  const raw = error?.headers?.get?.('retry-after') ?? error?.response?.headers?.['retry-after'];
  const seconds = Number(raw);
  if (!Number.isFinite(seconds) || seconds < 0) return undefined;
  return Math.min(seconds * 1000, 10_000);
}

export function classifyGeminiError(error: any): GeminiProviderError {
  if (error instanceof GeminiProviderError) return error;
  const status = statusOf(error);
  const message = String(error?.message || 'Gemini provider request failed.');
  const normalized = message.toLowerCase();
  if (status === 400 || normalized.includes('api key not valid') || normalized.includes('invalid argument')) {
    return new GeminiProviderError('Gemini rejected the request or key.', 'AUTHENTICATION', status);
  }
  if (status === 401 || status === 403 || normalized.includes('unauthenticated') || normalized.includes('permission denied')) {
    return new GeminiProviderError('Gemini authentication or permission failed.', 'AUTHENTICATION', status);
  }
  if (status === 404 || normalized.includes('not_found') || normalized.includes('no longer available')) {
    return new GeminiProviderError('The configured Gemini model is unavailable.', 'MODEL_UNAVAILABLE', status);
  }
  if (status === 429 || normalized.includes('resource_exhausted') || normalized.includes('rate limit')) {
    return new GeminiProviderError('Gemini rate limit or quota was reached.', 'RATE_LIMITED', status, retryAfterMsOf(error));
  }
  if (normalized.includes('timeout')) {
    return new GeminiProviderError('Gemini request timed out.', 'TIMEOUT', status);
  }
  if (status === 408 || status === 500 || status === 502 || status === 503 || status === 504 || normalized.includes('unavailable')) {
    return new GeminiProviderError('Gemini is temporarily unavailable.', 'TRANSIENT', status);
  }
  return new GeminiProviderError('Gemini provider request failed.', 'UNKNOWN', status);
}

export interface GeminiGenerateOptions {
  timeoutMs?: number;
  maxAttempts?: number;
  baseDelayMs?: number;
  jitterRatio?: number;
}

export async function runWithGeminiRetry<T>(
  operation: () => Promise<T>,
  options: GeminiGenerateOptions = {}
): Promise<T> {
  const timeoutMs = Math.max(1_000, options.timeoutMs ?? 30_000);
  const maxAttempts = Math.min(3, Math.max(1, options.maxAttempts ?? 3));
  const baseDelayMs = Math.max(0, options.baseDelayMs ?? 400);
  const jitterRatio = Math.max(0, options.jitterRatio ?? 0.25);
  let lastError: GeminiProviderError | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new GeminiProviderError('Gemini request timed out.', 'TIMEOUT')), timeoutMs);
        timer.unref?.();
      });
      try {
        return await Promise.race([operation(), timeout]);
      } finally {
        if (timer) clearTimeout(timer);
      }
    } catch (error) {
      lastError = classifyGeminiError(error);
      const retryable = lastError.kind === 'RATE_LIMITED' || lastError.kind === 'TRANSIENT' || lastError.kind === 'TIMEOUT';
      if (!retryable || attempt >= maxAttempts) throw lastError;
      const exponential = baseDelayMs * (2 ** (attempt - 1));
      const jitter = exponential * jitterRatio * Math.random();
      await new Promise((resolve) => setTimeout(resolve, Math.min(lastError.retryAfterMs ?? exponential + jitter, 10_000)));
    }
  }
  throw lastError || new GeminiProviderError('Gemini provider request failed.', 'UNKNOWN');
}

/** Execute an idempotent generation request with bounded retries and timeout. */
export async function generateGeminiContent(
  request: any,
  options: GeminiGenerateOptions = {}
): Promise<any> {
  return runWithGeminiRetry(() => getGeminiClient().models.generateContent(request), options);
}

export function resetGeminiClientForTests(): void {
  client = null;
}
