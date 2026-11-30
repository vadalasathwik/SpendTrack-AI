import { Router } from 'express';
import crypto from 'crypto';
import { signJWT, verifyJWT } from './jwt.js';
import { ApiErrorCodes, sendApiError } from '../middleware/apiError.js';
import { authGoogleRateLimit } from '../middleware/rateLimit.js';
import { getLocalAppUrl, generateLocalGoogleAuthUrl, exchangeLocalGoogleCode } from '../services/googleOAuth.service.js';
import { isSecureCookieEnvironment } from '../config/env.js';

const router = Router();
const STATE_COOKIE = 'spendtrack_oauth_state';
const SESSION_COOKIE = 'spendtrack_local_session';
const STATE_TTL = 10 * 60 * 1000;
const SESSION_TTL = 7 * 24 * 60 * 60;
const cookieOptions = () => ({ httpOnly: true, secure: isSecureCookieEnvironment(), sameSite: 'lax' as const, path: '/' });
const cookie = (req: any, name: string) => { const match = String(req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`)); return match ? decodeURIComponent(match[1]) : null; };
const safeEqual = (a: string, b: string) => { const left=Buffer.from(a), right=Buffer.from(b); return left.length===right.length && crypto.timingSafeEqual(left,right); };
const userOf = (profile: any) => ({ id: profile.id, email: profile.email, name: profile.name, picture: profile.picture || '', googleId: profile.googleId, provider: profile.provider });
function issue(res: any, user: any) { const accessToken=signJWT({ user, iss:'spendtrack', aud:'spendtrack-client' }, 900); const session=signJWT({ user, session:true, iss:'spendtrack', aud:'spendtrack-client' }, SESSION_TTL); res.cookie(SESSION_COOKIE, session, { ...cookieOptions(), maxAge: SESSION_TTL*1000 }); return accessToken; }

router.get('/google', (req, res) => { try { const state=crypto.randomBytes(32).toString('base64url'); const verifier=crypto.randomBytes(48).toString('base64url'); res.cookie(STATE_COOKIE, JSON.stringify({state,codeVerifier:verifier,issuedAt:Date.now()}), {...cookieOptions(),maxAge:STATE_TTL}); res.redirect(generateLocalGoogleAuthUrl(state,verifier)); } catch (e:any) { sendApiError(res,req,500,ApiErrorCodes.SERVER_MISCONFIGURED,e.message||'OAuth unavailable'); } });
router.get('/google/callback', async (req,res) => { try { const code=String(req.query.code||''); const state=String(req.query.state||''); let stored:any=null; try { const raw=cookie(req,STATE_COOKIE); stored=raw?JSON.parse(raw):null; } catch {} res.clearCookie(STATE_COOKIE,cookieOptions()); if(!code||!state||!stored?.state||!stored.codeVerifier||!stored.issuedAt||Date.now()-stored.issuedAt>STATE_TTL||!safeEqual(state,stored.state)) return sendApiError(res,req,400,ApiErrorCodes.BAD_REQUEST,'Invalid or expired OAuth authorization request'); const profile=await exchangeLocalGoogleCode(code,stored.codeVerifier); const accessToken=issue(res,userOf(profile)); res.redirect(`${getLocalAppUrl()}/#access_token=${accessToken}`); } catch(e:any) { const appUrl=getLocalAppUrl(); res.redirect(`${appUrl}/#oauth_error=${encodeURIComponent(e.message||'OAuth Authentication Failed')}`); } });
router.post('/refresh', (req,res) => { try { const token=cookie(req,SESSION_COOKIE); if(!token) return sendApiError(res,req,401,ApiErrorCodes.UNAUTHORIZED,'Missing local session cookie'); const decoded=verifyJWT(token) as any; if(!decoded.session||!decoded.user?.id) throw new Error('Invalid local session'); const accessToken=issue(res,decoded.user); res.json({accessToken,token:accessToken,user:decoded.user}); } catch(e:any) { res.clearCookie(SESSION_COOKIE,cookieOptions()); sendApiError(res,req,401,ApiErrorCodes.UNAUTHORIZED,e.message||'Invalid local session'); } });
router.post('/logout', (_req,res) => { res.clearCookie(SESSION_COOKIE,cookieOptions()); res.json({success:true}); });
router.post('/logout-all', (_req,res) => { res.clearCookie(SESSION_COOKIE,cookieOptions()); res.json({success:true,message:'Local session cleared; other devices are not server-tracked'}); });
router.post('/test/session', (req, res) => {
  if (process.env.NODE_ENV !== 'test' || process.env.E2E_TEST_MODE !== 'true') return sendApiError(res, req, 404, ApiErrorCodes.NOT_FOUND, 'Not found');
  const requestedLabel = typeof req.body?.label === 'string' ? req.body.label.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 32) : 'a';
  const label = requestedLabel || 'a';
  issue(res, { id: `local-e2e-${label}`, email: `local-e2e-${label}@test.invalid`, name: `Local E2E ${label.toUpperCase()}`, picture: '', googleId: `local-e2e-google-${label}`, provider: 'test' });
  return res.status(204).end();
});
router.get('/me', (req:any,res) => res.json({ user:req.user }));
router.get('/sessions', (_req,res) => res.json({sessions:[],mode:'stateless-local'}));
router.delete('/sessions/:id', (_req,res) => res.json({success:true,message:'Local sessions are stateless'}));
router.post('/google', authGoogleRateLimit, (_req,res) => sendApiError(res,_req,400,ApiErrorCodes.BAD_REQUEST,'Browser OAuth callback flow is required in local-first mode'));
export default router;
