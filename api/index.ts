// The Vercel production/preview entrypoint is intentionally local-first.
// Keeping this import graph static prevents Prisma and the legacy database
// routes from being bundled into the database-free deployment.
import { createLocalFirstApp } from '../server/localFirstApp.js';

const app = createLocalFirstApp();

export default app;

