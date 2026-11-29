import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().min(1).default('*'),

  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required')
    .refine(
      (url) => url.startsWith('postgresql://') || url.startsWith('postgres://'),
      'DATABASE_URL must be a valid PostgreSQL connection string'
    ),

  BOT_TOKEN: z.string().min(10, 'BOT_TOKEN is required'),
  WEBAPP_URL: z.string().url('WEBAPP_URL must be a valid URL'),
  ADMIN_TELEGRAM_ID: z
    .string()
    .regex(/^\d+$/, 'ADMIN_TELEGRAM_ID must be a numeric Telegram user ID')
    .transform((val) => BigInt(val)),
  TELEGRAM_AUTH_MAX_AGE_SECONDS: z.coerce.number().int().positive().default(86400),

  GEMINI_API_KEY: z.string().min(1, 'GEMINI_API_KEY is required'),
  GEMINI_MODEL: z.string().min(1).default('gemini-2.0-flash'),

  FREE_DAILY_AI_LIMIT: z.coerce.number().int().min(0).default(3),
  PRO_MONTHLY_PRICE_UZS: z.coerce.number().int().positive().default(49000),

  PAYMENT_CARD_NUMBER: z.string().trim().default('8600 0000 0000 0000'),
  PAYMENT_CARD_HOLDER: z.string().trim().default('STUDYAI PLATFORM'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;
export type Env = typeof env;
