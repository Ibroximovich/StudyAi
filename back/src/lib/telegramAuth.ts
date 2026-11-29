import crypto from 'node:crypto';
import { z } from 'zod';
import { UnauthorizedError } from './errors.js';

const telegramUserSchema = z.object({
  id: z.number().int().positive(),
  first_name: z.string().min(1),
  last_name: z.string().optional(),
  username: z.string().optional(),
  language_code: z.string().optional(),
  is_premium: z.boolean().optional(),
});

export type TelegramWebAppUser = z.infer<typeof telegramUserSchema>;

export interface VerifiedTelegramInitData {
  user: TelegramWebAppUser;
  authDate: number;
  queryId?: string;
  startParam?: string;
}

/**
 * Verifies Telegram Mini App `initData` using HMAC-SHA256 according to
 * Telegram's official WebApp validation specification.
 */
export function verifyTelegramInitData(
  initDataRaw: string,
  botToken: string,
  maxAgeSeconds: number
): VerifiedTelegramInitData {
  if (!initDataRaw || initDataRaw.trim().length === 0) {
    throw new UnauthorizedError('Telegram initData taqdim etilmadi');
  }

  const params = new URLSearchParams(initDataRaw);
  const receivedHash = params.get('hash');

  if (!receivedHash || !/^[a-f0-9]{64}$/i.test(receivedHash)) {
    throw new UnauthorizedError('Telegram initData imzosi (hash) yaroqsiz');
  }

  const authDateRaw = params.get('auth_date');
  const authDate = authDateRaw ? Number(authDateRaw) : NaN;
  if (!Number.isInteger(authDate) || authDate <= 0) {
    throw new UnauthorizedError('Telegram auth_date yaroqsiz');
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (nowSeconds - authDate > maxAgeSeconds) {
    throw new UnauthorizedError('Telegram sessiya muddati tugagan. Mini App ni qayta oching');
  }

  // Build data_check_string: sorted key=value pairs excluding 'hash', joined by '\n'
  const pairs: string[] = [];
  params.forEach((value, key) => {
    if (key !== 'hash') {
      pairs.push(`${key}=${value}`);
    }
  });
  pairs.sort((a, b) => a.localeCompare(b));
  const dataCheckString = pairs.join('\n');

  // secret_key = HMAC_SHA256("WebAppData", bot_token)
  const secretKey = crypto
    .createHmac('sha256', 'WebAppData')
    .update(botToken)
    .digest();

  // calculated_hash = hex(HMAC_SHA256(secret_key, data_check_string))
  const calculatedHashHex = crypto
    .createHmac('sha256', secretKey)
    .update(dataCheckString)
    .digest('hex');

  const receivedBuffer = Buffer.from(receivedHash.toLowerCase(), 'utf8');
  const calculatedBuffer = Buffer.from(calculatedHashHex.toLowerCase(), 'utf8');

  if (
    receivedBuffer.length !== calculatedBuffer.length ||
    !crypto.timingSafeEqual(receivedBuffer, calculatedBuffer)
  ) {
    throw new UnauthorizedError('Telegram initData kriptografik imzosi tasdiqlanmadi');
  }

  const userRaw = params.get('user');
  if (!userRaw) {
    throw new UnauthorizedError('Telegram user ma‘lumoti topilmadi');
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(userRaw);
  } catch {
    throw new UnauthorizedError('Telegram user JSON formati noto‘g‘ri');
  }

  const userResult = telegramUserSchema.safeParse(parsedJson);
  if (!userResult.success) {
    throw new UnauthorizedError('Telegram user maydonlari yaroqsiz');
  }

  return {
    user: userResult.data,
    authDate,
    queryId: params.get('query_id') ?? undefined,
    startParam: params.get('start_param') ?? undefined,
  };
}
