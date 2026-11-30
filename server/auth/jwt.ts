import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { ApiErrorCodes, sendApiError } from '../middleware/apiError.js';

export interface JWTUserPayload {
  id: string;
  email: string;
  name: string;
  picture?: string;
  googleId?: string;
  provider?: string;
  uid?: string;
  photoURL?: string;
}

export interface JWTPayload {
  user: JWTUserPayload;
  iat: number;
  exp: number;
  iss?: string;
  aud?: string;
  session?: boolean;
}

function isProductionRuntime(): boolean {
  return process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
}

/**
 * Resolves JWT_SECRET. In production (NODE_ENV=production or VERCEL set),
 * a missing secret fails loudly so the server cannot start with a hardcoded key.
 * JWT signing always requires explicit configuration; there is no fallback.
 */
export function getJwtSecret(): string {
  const secret = (process.env.JWT_SECRET || '').trim();
  if (secret) {
    return secret;
  }
  throw new Error(
    isProductionRuntime()
      ? 'JWT_SECRET environment variable is required in production. Set JWT_SECRET before starting the server.'
      : 'JWT_SECRET environment variable is required. Set it in .env.local for local development.'
  );
}

/** Call during app startup so missing production secrets fail immediately. */
export function assertJwtSecretConfigured(): void {
  getJwtSecret();
}

/**
 * Base64URL encoding helper
 */
function base64UrlEncode(str: string | Buffer): string {
  const base64 = typeof str === 'string' ? Buffer.from(str).toString('base64') : str.toString('base64');
  return base64.replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

/**
 * Base64URL decoding helper
 */
function base64UrlDecode(str: string): string {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  return Buffer.from(base64, 'base64').toString('utf8');
}

/**
 * Signs a JWT access token using HMAC-SHA256 (default: 15 minutes)
 */
export function signJWT(payloadData: Record<string, unknown>, expiresInSeconds: number = 15 * 60): string {
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    ...payloadData,
    iat: now,
    exp: now + expiresInSeconds,
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const dataToSign = `${encodedHeader}.${encodedPayload}`;
  const jwtSecret = getJwtSecret();

  const signature = crypto
    .createHmac('sha256', jwtSecret)
    .update(dataToSign)
    .digest();

  const encodedSignature = base64UrlEncode(signature);
  return `${dataToSign}.${encodedSignature}`;
}

/**
 * Verifies a JWT token signature and expiration
 */
export function verifyJWT(token: string): JWTPayload {
  if (!token || typeof token !== 'string') {
    throw new Error('JWT token is required.');
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid JWT format.');
  }

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  const dataToSign = `${encodedHeader}.${encodedPayload}`;
  const jwtSecret = getJwtSecret();

  const expectedSignature = base64UrlEncode(
    crypto.createHmac('sha256', jwtSecret).update(dataToSign).digest()
  );

  // Timing safe equal comparison for signatures
  const sigBuffer = Buffer.from(encodedSignature);
  const expectedBuffer = Buffer.from(expectedSignature);
  if (sigBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(sigBuffer, expectedBuffer)) {
    throw new Error('Invalid JWT signature.');
  }

  const payload: JWTPayload = JSON.parse(base64UrlDecode(encodedPayload));
  const now = Math.floor(Date.now() / 1000);

  if (payload.exp && payload.exp < now) {
    throw new Error('JWT token has expired.');
  }

  // New stateless local-first tokens are issuer/audience-bound. Legacy DB
  // tokens remain valid during the transition because they omit these claims.
  if (payload.iss !== undefined && payload.iss !== 'spendtrack') throw new Error('Invalid JWT issuer.');
  if (payload.aud !== undefined && payload.aud !== 'spendtrack-client') throw new Error('Invalid JWT audience.');

  return payload;
}

/**
 * Middleware to protect API routes with JWT verification.
 * Populates req.user.id for every protected API.
 */
export function authenticateJWT(req: Request, res: Response, next: NextFunction) {
  // Public routes (health check & initial login/refresh/debug endpoints) bypass JWT check
  const rawPath = (req.originalUrl || req.url || req.path || '').split('?')[0];
  const publicPaths = [
    '/api/auth/google',
    '/api/auth/google/callback',
    '/api/auth/refresh',
    '/api/health',
  ];

  if (!rawPath.startsWith('/api/') || publicPaths.includes(rawPath)) {
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return sendApiError(
      res,
      req,
      401,
      ApiErrorCodes.UNAUTHORIZED,
      'Unauthorized: Missing or invalid Bearer JWT.'
    );
  }

  const token = authHeader.substring(7);

  try {
    const decoded = verifyJWT(token);
    const rawUser = decoded.user || (decoded as any);
    const id = rawUser.id || (rawUser as any).userId || rawUser.uid;

    if (!id) {
      return sendApiError(
        res,
        req,
        401,
        ApiErrorCodes.UNAUTHORIZED,
        'Unauthorized: Invalid user payload in JWT.'
      );
    }

    const user: JWTUserPayload = {
      id,
      email: rawUser.email || '',
      name: rawUser.name || '',
      picture: rawUser.picture || rawUser.photoURL,
      googleId: rawUser.googleId,
      provider: rawUser.provider || 'google',
      uid: id,
      photoURL: rawUser.picture || rawUser.photoURL,
    };

    (req as any).user = user;
    next();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Invalid authentication token.';
    return sendApiError(
      res,
      req,
      401,
      ApiErrorCodes.UNAUTHORIZED,
      `Unauthorized: ${message}`
    );
  }
}
