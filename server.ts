import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import express from "express";

// Load environment variables (.env.local first, fallback to .env)
const cwd = process.cwd();
const envLocalPath = path.resolve(cwd, ".env.local");
const envPath = path.resolve(cwd, ".env");

// Explicit process variables always win. Load .env.local first, then .env only
// for values not already supplied. The app import is dynamic so its startup
// validation cannot run before this configuration is available.
dotenv.config({ path: envLocalPath, override: false });
dotenv.config({ path: envPath, override: false });

const localFirst = process.env.LOCAL_FIRST_MODE === "true";
const { createLocalFirstApp } = localFirst
  ? await import("./server/localFirstApp.js")
  : { createLocalFirstApp: undefined };
const { createExpressApp } = localFirst
  ? { createExpressApp: undefined }
  : await import("./server/app.js");
const app = localFirst ? createLocalFirstApp!() : createExpressApp!();
const PORT = process.env.PORT || 3000;
// Tests must exercise the current Vite source rather than a potentially stale
// production build. Only production serves the immutable dist directory.
const isDev = process.env.NODE_ENV !== "production";

function serveStatic(expressApp: express.Application) {
  const distPath = path.resolve(cwd, "dist");
  expressApp.use(express.static(distPath));
  expressApp.use("*", (_req, res) => {
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}

async function setupVite(expressApp: express.Application) {
  const { createServer: createViteServer } = await import("vite");
  const vite = await createViteServer({
    // The isolated Playwright middleware server does not need HMR. Disabling
    // it in test avoids a separate Vite websocket and keeps console-error
    // assertions focused on application failures.
    server: { middlewareMode: true, hmr: process.env.NODE_ENV === "test" ? false : undefined },
    appType: "custom",
  });

  expressApp.use(vite.middlewares);

  expressApp.use("*", async (req, res, next) => {
    try {
      const template = await fs.promises.readFile(path.resolve(cwd, "index.html"), "utf8");
      const html = await vite.transformIndexHtml(req.originalUrl, template);
      res.status(200).type("html").send(html);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

async function start() {
  if (isDev) {
    await setupVite(app);
  } else {
    serveStatic(app);
  }

  app.listen(PORT, () => {
    console.log(`SpendTrack AI running in ${isDev ? "development" : "production"} mode at http://localhost:${PORT}`);
  });
}

start();
