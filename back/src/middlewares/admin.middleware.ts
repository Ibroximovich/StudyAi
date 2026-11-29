import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { ForbiddenError, UnauthorizedError } from '../lib/errors.js';

export function adminMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    next(new UnauthorizedError('Avtorizatsiya talab qilinadi'));
    return;
  }

  const isAdmin =
    req.user.role === 'ADMIN' || req.user.telegramId === env.ADMIN_TELEGRAM_ID;

  if (!isAdmin) {
    next(new ForbiddenError('Faqat administratorlar uchun ruxsat berilgan'));
    return;
  }

  next();
}
