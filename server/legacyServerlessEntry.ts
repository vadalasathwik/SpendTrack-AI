// Explicit opt-in legacy entrypoint retained outside Vercel's `api/` function
// discovery boundary. Use only from a separately reviewed database-backed
// deployment; the local-first Vercel deployment never imports this module.
import { createExpressApp } from './app.js';

const app = createExpressApp();

export default app;
