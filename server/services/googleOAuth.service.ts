import crypto from 'crypto';
import { CodeChallengeMethod, OAuth2Client } from 'google-auth-library';

const clientId = () => (process.env.GOOGLE_CLIENT_ID || '').trim();
const clientSecret = () => (process.env.GOOGLE_CLIENT_SECRET || '').trim();

export function getLocalAppUrl(): string {
  const configured = (process.env.APP_URL || 'http://localhost:5173').trim();
  const url = new URL(configured);
  if ((process.env.NODE_ENV === 'production' || process.env.VERCEL) && url.protocol !== 'https:') throw new Error('APP_URL must use HTTPS in production');
  return url.origin;
}
export function getLocalRedirectUri(): string { return new URL('/api/auth/google/callback', getLocalAppUrl()).toString(); }
export function generateLocalGoogleAuthUrl(state: string, codeVerifier: string): string {
  const id = clientId(); if (!id) throw new Error('GOOGLE_CLIENT_ID is not configured');
  const oauth = new OAuth2Client(id, clientSecret(), getLocalRedirectUri());
  return oauth.generateAuthUrl({ access_type: 'offline', scope: ['https://www.googleapis.com/auth/userinfo.profile','https://www.googleapis.com/auth/userinfo.email'], prompt: 'select_account', state, code_challenge_method: CodeChallengeMethod.S256, code_challenge: crypto.createHash('sha256').update(codeVerifier).digest('base64url') });
}
export async function exchangeLocalGoogleCode(code: string, codeVerifier: string) {
  const id = clientId(); if (!id) throw new Error('GOOGLE_CLIENT_ID is not configured');
  const oauth = new OAuth2Client(id, clientSecret(), getLocalRedirectUri());
  const { tokens } = await oauth.getToken({ code, codeVerifier }); oauth.setCredentials(tokens);
  const response = await oauth.request<any>({ url: 'https://www.googleapis.com/oauth2/v2/userinfo' });
  const profile = response.data || {};
  if (!profile.id || !profile.email) throw new Error('Failed to retrieve profile from Google OAuth');
  return { id: `google_${String(profile.id).replace(/[^a-zA-Z0-9_-]/g, '_')}`, googleId: String(profile.id), email: String(profile.email), name: String(profile.name || String(profile.email).split('@')[0]), picture: String(profile.picture || ''), provider: 'google' };
}
