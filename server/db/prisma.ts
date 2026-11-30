import { PrismaClient } from '@prisma/client';
import { isLocalFirstRuntime } from '../config/env.js';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

let client: PrismaClient | undefined = globalForPrisma.prisma;

function getClient(): PrismaClient {
  if (isLocalFirstRuntime()) {
    throw new Error('PostgreSQL is disabled in LOCAL_FIRST_MODE. Use the device-local repository.');
  }
  client ??= new PrismaClient();
  if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = client;
  return client;
}

// A lazy proxy prevents Prisma from initializing or opening a connection when
// the stateless local-first runtime is selected. Legacy routes still retain the
// same Prisma API and fail closed if called accidentally in local-first mode.
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property: string | symbol) {
    return (getClient() as any)[property];
  },
});
