import type { User } from '@prisma/client';
import { z } from 'zod';
import { bot } from '../../bot/index.js';
import { env } from '../../config/env.js';
import { NotFoundError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';

export const selectPlanSchema = z.object({
  planId: z.string().min(1, 'planId kiritilishi shart'),
});

export type SelectPlanInput = z.infer<typeof selectPlanSchema>;

export async function listActivePlans() {
  return prisma.subscriptionPlan.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: 'asc' },
    select: {
      id: true,
      code: true,
      nameUz: true,
      description: true,
      priceUzs: true,
      durationDays: true,
    },
  });
}

export async function selectPaymentPlan(user: User, input: SelectPlanInput) {
  const plan = await prisma.subscriptionPlan.findFirst({
    where: { id: input.planId, isActive: true },
    select: {
      id: true,
      code: true,
      nameUz: true,
      priceUzs: true,
      durationDays: true,
    },
  });

  if (!plan) {
    throw new NotFoundError('Tanlangan tarif topilmadi');
  }

  const paymentRequest = await prisma.$transaction(async (tx) => {
    await tx.paymentRequest.updateMany({
      where: {
        userId: user.id,
        status: 'PENDING',
        receiptFileId: null,
      },
      data: {
        status: 'REJECTED',
        reviewNote: 'Yangi tarif tanlangani sababli bekor qilindi',
        reviewedAt: new Date(),
      },
    });

    return tx.paymentRequest.create({
      data: {
        userId: user.id,
        planId: plan.id,
        amountUzs: plan.priceUzs,
        status: 'PENDING',
      },
      select: {
        id: true,
        amountUzs: true,
        status: true,
        createdAt: true,
        plan: {
          select: {
            id: true,
            code: true,
            nameUz: true,
            durationDays: true,
          },
        },
      },
    });
  });

  const formattedPrice = plan.priceUzs.toLocaleString('ru-RU');
  const messageText =
    `💳 Siz *${plan.nameUz}* (*${formattedPrice} so‘m*) tarifini tanladingiz.\n\n` +
    `Quyidagi karta raqamiga to‘lov qiling va chek rasmini (skrinshotini) shu chatga yuboring:\n\n` +
    `Karta: \`${env.PAYMENT_CARD_NUMBER}\`\n` +
    `Egasi: *${env.PAYMENT_CARD_HOLDER}*\n` +
    `Summa: *${formattedPrice} so‘m*`;

  await bot.api
    .sendMessage(user.telegramId.toString(), messageText, {
      parse_mode: 'Markdown',
    })
    .catch((err) => {
      console.error('Failed to send payment instructions via Telegram bot:', err);
    });

  return {
    paymentRequest,
    card: {
      number: env.PAYMENT_CARD_NUMBER,
      holder: env.PAYMENT_CARD_HOLDER,
    },
  };
}

export async function getUserPaymentHistory(userId: string) {
  return prisma.paymentRequest.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      amountUzs: true,
      status: true,
      receiptFileId: true,
      reviewNote: true,
      reviewedAt: true,
      createdAt: true,
      plan: {
        select: {
          id: true,
          code: true,
          nameUz: true,
          durationDays: true,
        },
      },
    },
  });
}
