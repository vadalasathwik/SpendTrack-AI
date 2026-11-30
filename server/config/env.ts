const isProduction = () => process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);

/** Explicit server-side switch for the database-independent local-first runtime. */
export function isLocalFirstRuntime(): boolean {
  return process.env.LOCAL_FIRST_MODE === "true";
}

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} environment variable is required in production.`);
  return value;
}

export function validateEnvironment(): void {
  if (!isProduction()) return;
  if (!isLocalFirstRuntime()) required("DATABASE_URL");
  required("JWT_SECRET");
  const appUrl = new URL(required("APP_URL"));
  if (appUrl.protocol !== "https:") throw new Error("APP_URL must use HTTPS in production.");
  required("GOOGLE_CLIENT_ID");
  required("GOOGLE_CLIENT_SECRET");
}

export function isSecureCookieEnvironment(): boolean {
  return isProduction();
}
