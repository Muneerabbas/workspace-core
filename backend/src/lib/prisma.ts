import { PrismaClient } from "@prisma/client";

/**
 * A single, shared PrismaClient instance (connection pool) for the whole app.
 * Stored on globalThis in non-production so hot-reload (ts-node-dev) doesn't
 * open a new pool on every restart and exhaust database connections.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
