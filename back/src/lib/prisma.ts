import { PrismaClient } from '@prisma/client';
import { env } from '../config/env.js';

declare global {
  // eslint-disable-next-line no-var
  var __studyAiPrisma: PrismaClient | undefined;
}

export const prisma: PrismaClient =
  globalThis.__studyAiPrisma ??
  new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['query', 'warn', 'error'] : ['warn', 'error'],
  });

if (env.NODE_ENV !== 'production') {
  globalThis.__studyAiPrisma = prisma;
}
