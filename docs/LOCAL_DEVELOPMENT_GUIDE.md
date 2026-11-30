# Local Development Guide

Local URL: `http://localhost:3000` (`npm run dev`; Express starts Vite middleware). Set `.env.local` (ignored) with `NODE_ENV=development`, `PORT=3000`, `APP_URL=http://localhost:3000`, and your local `DATABASE_URL` for `spendtrack_dev`, plus a unique random `JWT_SECRET` and dedicated development Google OAuth values. Stop with Ctrl+C. In VS Code: open this folder, open integrated terminal, run `npm run dev`. Generate a local secret with `openssl rand -hex 32` and paste it only into `.env.local`.

`server.ts` loads `.env.local` before importing the app, so startup validation sees local values. Explicit terminal environment variables retain precedence. If port 3000 is occupied, use `lsof -nP -iTCP:3000 -sTCP:LISTEN` to identify the existing local process; do not start a second server.

Google development client: Google Cloud Console → APIs & Services → Credentials → Create OAuth client (Web application); authorize JavaScript origin `http://localhost:3000` and redirect URI `http://localhost:3000/api/auth/google/callback`; put client ID/secret only in `.env.local`. Never reuse production credentials.
