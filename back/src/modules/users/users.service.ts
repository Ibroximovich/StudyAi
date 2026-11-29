import type { User } from '@prisma/client';
import { z } from 'zod';
import { BadRequestError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';

export const onboardingSchema = z.object({
  firstMajorSubjectId: z.string().min(1, '1-asosiy fan tanlanishi shart'),
  secondMajorSubjectId: z.string().min(1, '2-asosiy fan tanlanishi shart'),
  targetUniversity: z
    .string()
    .trim()
    .min(2, 'Maqsad OTM nomi kamida 2 ta belgidan iborat bo‘lishi kerak')
    .max(120),
  targetFaculty: z.string().trim().min(2).max(120).optional(),
  targetScore: z
    .number()
    .min(56.7, 'DTM minimal maqsad bali 56.7 dan kam bo‘lmasligi kerak')
    .max(189, 'DTM maksimal bali 189.0 dan oshmasligi kerak'),
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;

export function serializeUser(user: User) {
  return {
    id: user.id,
    telegramId: user.telegramId.toString(),
    username: user.username,
    firstName: user.firstName,
    lastName: user.lastName,
    languageCode: user.languageCode,
    role: user.role,
    subscriptionTier: user.subscriptionTier,
    proExpiresAt: user.proExpiresAt,
    isOnboarded: user.isOnboarded,
    targetUniversity: user.targetUniversity,
    targetFaculty: user.targetFaculty,
    targetScore: user.targetScore,
    firstMajorSubjectId: user.firstMajorSubjectId,
    secondMajorSubjectId: user.secondMajorSubjectId,
    currentStreak: user.currentStreak,
    longestStreak: user.longestStreak,
    totalXp: user.totalXp,
    dailyAiCount: user.dailyAiCount,
  };
}

export async function completeUserOnboarding(
  userId: string,
  input: OnboardingInput
) {
  if (input.firstMajorSubjectId === input.secondMajorSubjectId) {
    throw new BadRequestError('1- va 2-asosiy fanlar bir xil bo‘lishi mumkin emas');
  }

  const subjects = await prisma.subject.findMany({
    where: {
      id: { in: [input.firstMajorSubjectId, input.secondMajorSubjectId] },
      isActive: true,
    },
    select: { id: true },
  });

  if (subjects.length !== 2) {
    throw new BadRequestError('Tanlangan asosiy fanlardan biri topilmadi yoki faol emas');
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      firstMajorSubjectId: input.firstMajorSubjectId,
      secondMajorSubjectId: input.secondMajorSubjectId,
      targetUniversity: input.targetUniversity,
      targetFaculty: input.targetFaculty ?? null,
      targetScore: input.targetScore,
      isOnboarded: true,
    },
  });

  return serializeUser(updated);
}

export async function getUserStats(user: User) {
  const [aggregate, unresolvedMistakesCount, recentSessions] = await Promise.all([
    prisma.testSession.aggregate({
      where: {
        userId: user.id,
        status: 'COMPLETED',
      },
      _count: { id: true },
      _sum: {
        correctCount: true,
        wrongCount: true,
      },
    }),
    prisma.mistakeBank.count({
      where: {
        userId: user.id,
        isResolved: false,
      },
    }),
    prisma.testSession.findMany({
      where: {
        userId: user.id,
        status: 'COMPLETED',
      },
      orderBy: { completedAt: 'desc' },
      take: 5,
      select: {
        id: true,
        mode: true,
        totalQuestions: true,
        correctCount: true,
        wrongCount: true,
        score: true,
        xpEarned: true,
        completedAt: true,
        subject: {
          select: {
            id: true,
            nameUz: true,
            icon: true,
          },
        },
      },
    }),
  ]);

  const totalCorrect = aggregate._sum.correctCount ?? 0;
  const totalWrong = aggregate._sum.wrongCount ?? 0;
  const totalAnswered = totalCorrect + totalWrong;
  const accuracyPercent =
    totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 1000) / 10 : 0;

  return {
    currentStreak: user.currentStreak,
    longestStreak: user.longestStreak,
    totalXp: user.totalXp,
    subscriptionTier: user.subscriptionTier,
    proExpiresAt: user.proExpiresAt,
    completedSessionsCount: aggregate._count.id,
    totalAnswered,
    totalCorrect,
    accuracyPercent,
    unresolvedMistakesCount,
    recentSessions,
  };
}
