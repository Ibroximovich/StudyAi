import type { User } from '@prisma/client';
import type { TelegramWebAppUser } from '../lib/telegramAuth.js';

declare global {
  namespace Express {
    interface Request {
      user?: User;
      telegramUser?: TelegramWebAppUser;
    }
  }
}

export {};
