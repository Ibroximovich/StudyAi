import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { UnauthorizedError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { verifyTelegramInitData } from '../lib/telegramAuth.js';

function extractInitData(req: Request): string | null {
  const headerVal = req.header('x-telegram-init-data');
  if (headerVal && headerVal.trim().length > 0) {
    return headerVal.trim();
  }

  const authHeader = req.header('authorization');
  if (authHeader && authHeader.toLowerCase().startsWith('tma ')) {
    return authHeader.slice(4).trim();
  }

  return null;
}

export async function authMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawInitData = extractInitData(req);
    if (!rawInitData) {
      if (env.NODE_ENV === 'development') {
        const devUser = await prisma.user.upsert({
          where: { telegramId: env.ADMIN_TELEGRAM_ID },
          create: {
            telegramId: env.ADMIN_TELEGRAM_ID,
            firstName: 'Local Admin',
            role: 'ADMIN',
          },
          update: {
            role: 'ADMIN',
          },
        });
        req.user = devUser;
        next();
        return;
      }

      throw new UnauthorizedError('Telegram initData sarlavhasi topilmadi');
    }

    const verified = verifyTelegramInitData(
      rawInitData,
      env.BOT_TOKEN,
      env.TELEGRAM_AUTH_MAX_AGE_SECONDS
    );

    const telegramId = BigInt(verified.user.id);
    const isAdmin = telegramId === env.ADMIN_TELEGRAM_ID;

    let user = await prisma.user.upsert({
      where: { telegramId },
      create: {
        telegramId,
        username: verified.user.username ?? null,
        firstName: verified.user.first_name,
        lastName: verified.user.last_name ?? null,
        languageCode: verified.user.language_code ?? 'uz',
        role: isAdmin ? 'ADMIN' : 'USER',
      },
      update: {
        username: verified.user.username ?? null,
        firstName: verified.user.first_name,
        lastName: verified.user.last_name ?? null,
        languageCode: verified.user.language_code ?? 'uz',
        ...(isAdmin ? { role: 'ADMIN' } : {}),
      },
    });

    // Automatically downgrade expired PRO subscriptions
    if (
      user.subscriptionTier === 'PRO' &&
      user.proExpiresAt !== null &&
      user.proExpiresAt.getTime() < Date.now()
    ) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          subscriptionTier: 'FREE',
          proExpiresAt: null,
        },
      });
    }

    req.user = user;
    req.telegramUser = verified.user;
    next();
  } catch (error) {
    next(error);
  }
}
