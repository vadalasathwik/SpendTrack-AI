import { Router } from "express";
import crypto from "crypto";
import { OAuth2Client } from "google-auth-library";
import { signJWT, verifyJWT } from "./jwt.js";
import { ApiErrorCodes, sendApiError } from "../middleware/apiError.js";
import { authGoogleRateLimit } from "../middleware/rateLimit.js";
import { prisma } from "../db/prisma.js";
import {
  generateGoogleAuthUrl,
  handleGoogleCallback,
  refreshSession,
  revokeSession,
  revokeAllUserSessions,
  revokeSessionById,
  getUserActiveSessions,
  hashToken,
  getAppUrl,
  exchangeGoogleCallbackStateless,
} from "../services/auth.service.js";
import { isLocalFirstRuntime, isSecureCookieEnvironment } from "../config/env.js";

const router = Router();
const OAUTH_STATE_COOKIE = "spendtrack_oauth_state";
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const LOCAL_SESSION_COOKIE = "spendtrack_local_session";
const LOCAL_SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

const cookieOptions = () => ({ httpOnly: true, secure: isSecureCookieEnvironment(), sameSite: "lax" as const, path: "/" });
const getCookie = (req: any, name: string): string | null => {
  const match = String(req.headers.cookie || "").match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
};
const safeEqual = (left: string, right: string) => {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

function assertE2ETestRuntime(): void {
  const databaseUrl = process.env.DATABASE_URL || "";
  let databaseName = "";
  try {
    databaseName = new URL(databaseUrl).pathname.replace(/^\//, "").split("/")[0];
  } catch {
    // The following rejection intentionally does not reveal configuration.
  }
  if (process.env.NODE_ENV !== "test" || process.env.E2E_TEST_MODE !== "true" || databaseName !== "spendtrack_test") {
    throw new Error("E2E test authentication is unavailable.");
  }
}

// Helper to extract refresh token from cookies or authorization header/body
const parseRefreshToken = (req: any): string | null => {
  if (req.cookies && req.cookies.trackpay_refresh_token) {
    return req.cookies.trackpay_refresh_token;
  }
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const match = cookieHeader.match(/trackpay_refresh_token=([^;]+)/);
    if (match) return match[1];
  }
  return req.body?.refreshToken || null;
};

const localUserFromProfile = (profile: { id: string; email: string; name: string; picture?: string; googleId: string; provider: string }) => ({
  id: profile.id, email: profile.email, name: profile.name, picture: profile.picture || "", googleId: profile.googleId, provider: profile.provider,
});

const issueLocalSession = (res: any, user: any) => {
  const accessToken = signJWT({ user, iss: "spendtrack", aud: "spendtrack-client" }, 15 * 60);
  const sessionToken = signJWT({ user, session: true, iss: "spendtrack", aud: "spendtrack-client" }, LOCAL_SESSION_TTL_SECONDS);
  res.cookie(LOCAL_SESSION_COOKIE, sessionToken, { ...cookieOptions(), maxAge: LOCAL_SESSION_TTL_SECONDS * 1000 });
  return accessToken;
};

// 1. GET /api/auth/google - OAuth Redirect
router.get("/google", (req, res) => {
  try {
    const state = crypto.randomBytes(32).toString("base64url");
    const codeVerifier = crypto.randomBytes(48).toString("base64url");
    res.cookie(OAUTH_STATE_COOKIE, JSON.stringify({ state, codeVerifier, issuedAt: Date.now() }), {
      ...cookieOptions(), maxAge: OAUTH_STATE_TTL_MS,
    });
    const authUrl = generateGoogleAuthUrl(state, codeVerifier);
    res.redirect(authUrl);
  } catch (err: any) {
    sendApiError(res, req, 500, ApiErrorCodes.SERVER_MISCONFIGURED, err.message || "Failed to generate Google Auth URL");
  }
});

// 2. GET /api/auth/google/callback - OAuth Callback
router.get("/google/callback", async (req, res) => {
  try {
    const code = req.query.code as string;
    const state = req.query.state as string;
    let stored: { state?: string; codeVerifier?: string; issuedAt?: number } | null = null;
    try { const raw = getCookie(req, OAUTH_STATE_COOKIE); stored = raw ? JSON.parse(raw) : null; } catch { stored = null; }
    res.clearCookie(OAUTH_STATE_COOKIE, cookieOptions());
    if (!code || !state || !stored?.state || !stored.codeVerifier || !stored.issuedAt || Date.now() - stored.issuedAt > OAUTH_STATE_TTL_MS || !safeEqual(state, stored.state)) {
      return sendApiError(res, req, 400, ApiErrorCodes.BAD_REQUEST, "Invalid or expired OAuth authorization request");
    }

    const reqInfo = {
      userAgent: req.headers["user-agent"],
      ip: req.ip || req.socket?.remoteAddress,
    };

    if (isLocalFirstRuntime()) {
      const profile = await exchangeGoogleCallbackStateless(code, stored.codeVerifier);
      const user = localUserFromProfile(profile);
      const accessToken = issueLocalSession(res, user);
      const appUrl = getAppUrl();
      return res.redirect(`${appUrl}/#access_token=${accessToken}`);
    }

    const { accessToken, refreshToken } = await handleGoogleCallback(code, stored.codeVerifier, reqInfo);
    const appUrl = getAppUrl();

    // Set 7-day HTTP-Only Refresh Cookie
    res.cookie("trackpay_refresh_token", refreshToken, {
      ...cookieOptions(),
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      path: "/",
    });

    res.redirect(`${appUrl}/#access_token=${accessToken}`);
  } catch (err: any) {
    console.error("Google OAuth callback failed", { message: err?.message });
    const appUrl = getAppUrl();
    res.redirect(`${appUrl}/#oauth_error=${encodeURIComponent(err.message || "OAuth Authentication Failed")}`);
  }
});

// 3. POST /api/auth/google - Directly process idToken or code
router.post("/google", authGoogleRateLimit, async (req, res) => {
  try {
    const { idToken, code } = req.body;

    if (code) return sendApiError(res, req, 400, ApiErrorCodes.BAD_REQUEST, "Authorization code exchange must use the browser callback flow");

    if (!idToken) {
      return sendApiError(res, req, 400, ApiErrorCodes.BAD_REQUEST, "Missing idToken or code");
    }

    const googleClientId = process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID;

    if (!googleClientId) {
      return sendApiError(
        res,
        req,
        500,
        ApiErrorCodes.SERVER_MISCONFIGURED,
        "Server misconfiguration: Google client ID is not set"
      );
    }

    const oauthClient = new OAuth2Client(googleClientId);

    let payload;
    try {
      const ticket = await oauthClient.verifyIdToken({
        idToken,
        audience: googleClientId,
      });
      payload = ticket.getPayload();
    } catch (err) {
      return sendApiError(
        res,
        req,
        401,
        ApiErrorCodes.GOOGLE_ID_TOKEN_INVALID,
        "Invalid Google ID token"
      );
    }

    if (!payload?.sub) {
      return sendApiError(
        res,
        req,
        401,
        ApiErrorCodes.GOOGLE_ID_TOKEN_INVALID,
        "Invalid Google token payload"
      );
    }

    const googleId = payload.sub;
    const email = payload.email || "";
    const name = payload.name || email.split("@")[0];
    const pictureUrl = payload.picture || "";

    if (isLocalFirstRuntime()) {
      const user = localUserFromProfile({
        id: `google_${String(googleId).replace(/[^a-zA-Z0-9_-]/g, "_")}`,
        googleId,
        email,
        name,
        picture: pictureUrl,
        provider: "google",
      });
      const accessToken = issueLocalSession(res, user);
      return res.json({ token: accessToken, accessToken, user, isNewUser: false });
    }

    let dbUser = await prisma.user.findFirst({
      where: { OR: [{ googleId }, { email }] },
    });

    let isNewUser = false;
    if (!dbUser) {
      isNewUser = true;
      dbUser = await prisma.user.create({
        data: {
          googleId,
          email,
          name,
          picture: pictureUrl || null,
          avatar: pictureUrl || null,
          provider: "google",
          categories: {
            create: {
              name: "General",
              color: "#6366F1",
              icon: "wallet",
            },
          },
        },
      });
    } else {
      dbUser = await prisma.user.update({
        where: { id: dbUser.id },
        data: {
          name: name || dbUser.name,
          picture: pictureUrl || dbUser.picture,
          avatar: pictureUrl || dbUser.avatar,
          googleId,
        },
      });
    }

    const userPayload = {
      id: dbUser.id,
      email: dbUser.email,
      name: dbUser.name,
      picture: dbUser.picture || dbUser.avatar || "",
      googleId: dbUser.googleId,
      provider: dbUser.provider,
    };

    const accessToken = signJWT({ user: userPayload }, 15 * 60);

    const rawRefreshToken = crypto.randomBytes(40).toString("hex");
    const refreshTokenHash = hashToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await prisma.session.create({
      data: {
        userId: dbUser.id,
        refreshTokenHash,
        device: req.headers["user-agent"] || "Unknown Device",
        ipAddress: req.ip || req.socket?.remoteAddress || "127.0.0.1",
        expiresAt,
      },
    });

    res.cookie("trackpay_refresh_token", rawRefreshToken, {
      ...cookieOptions(),
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/",
    });

    res.json({
      token: accessToken,
      accessToken,
      user: userPayload,
      isNewUser,
    });
  } catch (err: unknown) {
    console.error("Google token verification failed:", err);
    return sendApiError(
      res,
      req,
      401,
      ApiErrorCodes.GOOGLE_ID_TOKEN_INVALID,
      "Invalid Google token"
    );
  }
});

// This endpoint is intentionally absent outside an isolated test process. It
// establishes a normal refresh session so browser tests exercise the usual
// JWT refresh and API authorization flow without automating a real provider.
router.post("/test/session", async (req, res) => {
  try {
    assertE2ETestRuntime();
    const requestedLabel = typeof req.body?.label === "string" ? req.body.label.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 32) : "a";
    const label = requestedLabel.startsWith("cfo-regression") ? requestedLabel : requestedLabel === "b" ? "b" : "a";
    const email = `e2e-user-${label}@test.invalid`;
    const user = await prisma.user.upsert({
      where: { email },
      update: { name: `E2E User ${label.toUpperCase()}` },
      create: { email, name: `E2E User ${label.toUpperCase()}`, googleId: `e2e-google-${label}`, provider: "test" },
    });
    if (requestedLabel.startsWith("cfo-regression")) {
      const now = new Date();
      await prisma.monthlyBudget.upsert({
        where: { month_year_userId: { month: now.getMonth() + 1, year: now.getFullYear(), userId: user.id } },
        update: { budget: 50000 },
        create: { month: now.getMonth() + 1, year: now.getFullYear(), budget: 50000, userId: user.id },
      });
    }
    await prisma.session.deleteMany({ where: { userId: user.id, device: "Playwright E2E" } });
    const refreshToken = crypto.randomBytes(40).toString("hex");
    await prisma.session.create({
      data: {
        userId: user.id,
        refreshTokenHash: hashToken(refreshToken),
        device: "Playwright E2E",
        ipAddress: req.ip || "127.0.0.1",
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    res.cookie("trackpay_refresh_token", refreshToken, { ...cookieOptions(), maxAge: 60 * 60 * 1000 });
    res.status(204).end();
  } catch {
    return sendApiError(res, req, 404, ApiErrorCodes.NOT_FOUND, "Not found");
  }
});

// 4. POST /api/auth/refresh - Silent Access Token Refresh via HTTP-Only Cookie
router.post("/refresh", async (req, res) => {
  try {
    if (isLocalFirstRuntime()) {
      const sessionToken = getCookie(req, LOCAL_SESSION_COOKIE);
      if (!sessionToken) return sendApiError(res, req, 401, ApiErrorCodes.UNAUTHORIZED, "Missing local session cookie");
      const decoded = verifyJWT(sessionToken);
      if (!(decoded as any).session || !decoded.user?.id) throw new Error("Invalid local session");
      const accessToken = issueLocalSession(res, decoded.user);
      return res.json({ accessToken, token: accessToken, user: decoded.user });
    }
    const refreshToken = parseRefreshToken(req);
    if (!refreshToken) {
      return sendApiError(res, req, 401, ApiErrorCodes.UNAUTHORIZED, "Missing refresh token cookie");
    }

    const { accessToken, refreshToken: rotatedRefreshToken, user } = await refreshSession(refreshToken);
    res.cookie("trackpay_refresh_token", rotatedRefreshToken, {
      ...cookieOptions(), maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.json({
      accessToken,
      token: accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        picture: user.picture || user.avatar || "",
        googleId: user.googleId,
        provider: user.provider,
      },
    });
  } catch (err: any) {
    res.clearCookie("trackpay_refresh_token", cookieOptions());
    sendApiError(res, req, 401, ApiErrorCodes.UNAUTHORIZED, err.message || "Failed to refresh session");
  }
});

// 5. POST /api/auth/logout - Single Device Logout
router.post("/logout", async (req, res) => {
  try {
    if (isLocalFirstRuntime()) {
      res.clearCookie(LOCAL_SESSION_COOKIE, cookieOptions());
      return res.json({ success: true, message: "Logged out successfully" });
    }
    const refreshToken = parseRefreshToken(req);
    if (refreshToken) {
      await revokeSession(refreshToken);
    }
    res.clearCookie("trackpay_refresh_token", cookieOptions());
    res.json({ success: true, message: "Logged out successfully" });
  } catch (err: any) {
    res.clearCookie("trackpay_refresh_token", cookieOptions());
    res.json({ success: true });
  }
});

// 6. POST /api/auth/logout-all - Logout All Devices
router.post("/logout-all", async (req: any, res: any) => {
  try {
    if (isLocalFirstRuntime()) {
      res.clearCookie(LOCAL_SESSION_COOKIE, cookieOptions());
      return res.json({ success: true, message: "Local session cleared; other devices are not server-tracked" });
    }
    const userId = req.user?.userId || req.user?.id || req.user?.uid;
    if (!userId) {
      return sendApiError(res, req, 401, ApiErrorCodes.UNAUTHORIZED, "Unauthorized");
    }
    await revokeAllUserSessions(userId);
    res.clearCookie("trackpay_refresh_token", cookieOptions());
    res.json({ success: true, message: "Logged out from all devices" });
  } catch (err: any) {
    sendApiError(res, req, 500, ApiErrorCodes.INTERNAL_ERROR, err.message);
  }
});

// 7. GET /api/auth/me - Current User Profile
router.get("/me", async (req: any, res: any) => {
  try {
    if (isLocalFirstRuntime()) return res.json({ user: req.user });
    const userId = req.user?.userId || req.user?.id || req.user?.uid;
    if (!userId) {
      return sendApiError(res, req, 401, ApiErrorCodes.UNAUTHORIZED, "Unauthorized");
    }

    const dbUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!dbUser) {
      return sendApiError(res, req, 401, ApiErrorCodes.UNAUTHORIZED, "User not found");
    }

    res.json({
      user: {
        id: dbUser.id,
        name: dbUser.name,
        email: dbUser.email,
        picture: dbUser.picture || dbUser.avatar || "",
        googleId: dbUser.googleId,
        provider: dbUser.provider,
        avatar: dbUser.avatar,
        createdAt: dbUser.createdAt,
        updatedAt: dbUser.updatedAt,
      },
    });
  } catch (err: any) {
    sendApiError(res, req, 500, ApiErrorCodes.INTERNAL_ERROR, err.message);
  }
});

// 8. GET /api/auth/sessions - Active User Sessions
router.get("/sessions", async (req: any, res: any) => {
  try {
    if (isLocalFirstRuntime()) return res.json({ sessions: [], mode: "stateless-local" });
    const userId = req.user?.userId || req.user?.id || req.user?.uid;
    if (!userId) {
      return sendApiError(res, req, 401, ApiErrorCodes.UNAUTHORIZED, "Unauthorized");
    }

    const sessions = await getUserActiveSessions(userId);
    res.json({ sessions });
  } catch (err: any) {
    sendApiError(res, req, 500, ApiErrorCodes.INTERNAL_ERROR, err.message);
  }
});

// 9. DELETE /api/auth/sessions/:sessionId - Revoke Specific Session
router.delete("/sessions/:sessionId", async (req: any, res: any) => {
  try {
    if (isLocalFirstRuntime()) return res.json({ success: true, message: "Local sessions are stateless and cannot be individually revoked" });
    const userId = req.user?.userId || req.user?.id || req.user?.uid;
    if (!userId) {
      return sendApiError(res, req, 401, ApiErrorCodes.UNAUTHORIZED, "Unauthorized");
    }

    await revokeSessionById(req.params.sessionId, userId);
    res.json({ success: true, message: "Session revoked" });
  } catch (err: any) {
    sendApiError(res, req, 500, ApiErrorCodes.INTERNAL_ERROR, err.message);
  }
});

export default router;
