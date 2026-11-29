import type { QuestionOption, User } from '@prisma/client';
import { z } from 'zod';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  TooManyRequestsError,
} from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';

export const startTestSchema = z.object({
  mode: z.enum(['DAILY_SPRINT', 'TOPIC_PRACTICE', 'MISTAKE_REVIEW']),
  subjectId: z.string().min(1).optional(),
  topicId: z.string().min(1).optional(),
  questionCount: z.number().int().min(1).max(30).default(10),
});

export type StartTestInput = z.infer<typeof startTestSchema>;

export const submitTestSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        selectedOption: z.enum(['A', 'B', 'C', 'D']).nullable(),
        timeSpentSeconds: z.number().int().min(0).max(3600).optional(),
      })
    )
    .min(1, 'Kamida 1 ta javob yuborilishi kerak'),
  durationSeconds: z.number().int().min(0).max(14400).optional(),
});

export type SubmitTestInput = z.infer<typeof submitTestSchema>;

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = temp;
  }
  return copy;
}

function getUtcDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function computeNextStreak(lastActiveDate: Date | null, currentStreak: number, now: Date): number {
  if (!lastActiveDate) return 1;

  const todayStr = getUtcDateString(now);
  const lastStr = getUtcDateString(lastActiveDate);

  if (todayStr === lastStr) {
    return currentStreak > 0 ? currentStreak : 1;
  }

  const yesterday = new Date(now);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  if (lastStr === getUtcDateString(yesterday)) {
    return currentStreak + 1;
  }

  return 1;
}

export async function startTestSession(user: User, input: StartTestInput) {
  const isPro = user.subscriptionTier === 'PRO';
  let resolvedSubjectId: string | null = input.subjectId ?? null;
  let resolvedTopicId: string | null = input.topicId ?? null;

  let candidateQuestions: Array<{
    id: string;
    subjectId: string;
    topicId: string | null;
    text: string;
    imageUrl: string | null;
    optionA: string;
    optionB: string;
    optionC: string;
    optionD: string;
    difficulty: string;
    dtmYear: number | null;
  }> = [];

  if (input.mode === 'DAILY_SPRINT') {
    if (!isPro) {
      const startOfUtcDay = new Date();
      startOfUtcDay.setUTCHours(0, 0, 0, 0);

      const todaySprintsCount = await prisma.testSession.count({
        where: {
          userId: user.id,
          mode: 'DAILY_SPRINT',
          startedAt: { gte: startOfUtcDay },
        },
      });

      if (todaySprintsCount >= 1) {
        throw new TooManyRequestsError(
          'Bepul tarifda kuniga 1 ta Kunlik Sprint yechish mumkin. Cheksiz mashqlar uchun PRO obunaga o‘ting.'
        );
      }
    }

    const questions = await prisma.question.findMany({
      where: {
        isActive: true,
        ...(isPro ? {} : { isProOnly: false }),
        ...(resolvedSubjectId ? { subjectId: resolvedSubjectId } : {}),
      },
      select: {
        id: true,
        subjectId: true,
        topicId: true,
        text: true,
        imageUrl: true,
        optionA: true,
        optionB: true,
        optionC: true,
        optionD: true,
        difficulty: true,
        dtmYear: true,
      },
      take: 100,
    });

    candidateQuestions = shuffleArray(questions).slice(0, input.questionCount);
  } else if (input.mode === 'TOPIC_PRACTICE') {
    if (!input.topicId) {
      throw new BadRequestError('Mavzu testi uchun topicId kiritilishi shart');
    }

    const topic = await prisma.topic.findFirst({
      where: { id: input.topicId, isActive: true },
      select: { id: true, subjectId: true, isProOnly: true },
    });

    if (!topic) {
      throw new NotFoundError('Mavzu topilmadi');
    }

    if (topic.isProOnly && !isPro) {
      throw new ForbiddenError('Ushbu mavzu faqat PRO obunachilar uchun ochiq');
    }

    resolvedSubjectId = topic.subjectId;
    resolvedTopicId = topic.id;

    const questions = await prisma.question.findMany({
      where: {
        topicId: topic.id,
        isActive: true,
        ...(isPro ? {} : { isProOnly: false }),
      },
      select: {
        id: true,
        subjectId: true,
        topicId: true,
        text: true,
        imageUrl: true,
        optionA: true,
        optionB: true,
        optionC: true,
        optionD: true,
        difficulty: true,
        dtmYear: true,
      },
      take: 100,
    });

    candidateQuestions = shuffleArray(questions).slice(0, input.questionCount);
  } else if (input.mode === 'MISTAKE_REVIEW') {
    if (!isPro) {
      throw new ForbiddenError('Xatolar bankini takrorlash faqat PRO obunachilar uchun mavjud');
    }

    const mistakes = await prisma.mistakeBank.findMany({
      where: {
        userId: user.id,
        isResolved: false,
        question: {
          isActive: true,
          ...(resolvedSubjectId ? { subjectId: resolvedSubjectId } : {}),
        },
      },
      orderBy: { lastWrongAt: 'desc' },
      take: input.questionCount,
      select: {
        question: {
          select: {
            id: true,
            subjectId: true,
            topicId: true,
            text: true,
            imageUrl: true,
            optionA: true,
            optionB: true,
            optionC: true,
            optionD: true,
            difficulty: true,
            dtmYear: true,
          },
        },
      },
    });

    candidateQuestions = mistakes.map((m) => m.question);
  }

  if (candidateQuestions.length === 0) {
    throw new BadRequestError('Tanlangan mezonlar bo‘yicha faol savollar topilmadi');
  }

  const session = await prisma.$transaction(async (tx) => {
    const createdSession = await tx.testSession.create({
      data: {
        userId: user.id,
        subjectId: resolvedSubjectId,
        topicId: resolvedTopicId,
        mode: input.mode,
        status: 'IN_PROGRESS',
        totalQuestions: candidateQuestions.length,
        timeLimitSeconds: candidateQuestions.length * 60,
      },
      select: {
        id: true,
        mode: true,
        status: true,
        totalQuestions: true,
        timeLimitSeconds: true,
        startedAt: true,
      },
    });

    await tx.testAttempt.createMany({
      data: candidateQuestions.map((q) => ({
        sessionId: createdSession.id,
        questionId: q.id,
        selectedOption: null,
        isCorrect: false,
      })),
    });

    return createdSession;
  });

  return {
    session,
    questions: candidateQuestions,
  };
}

export async function submitTestSession(
  user: User,
  sessionId: string,
  input: SubmitTestInput
) {
  const answerMap = new Map(
    input.answers.map((a) => [a.questionId, a])
  );

  return prisma.$transaction(async (tx) => {
    const session = await tx.testSession.findFirst({
      where: {
        id: sessionId,
        userId: user.id,
      },
      include: {
        attempts: {
          include: {
            question: {
              select: {
                id: true,
                correctOption: true,
                explanation: true,
              },
            },
          },
        },
      },
    });

    if (!session) {
      throw new NotFoundError('Test sessiyasi topilmadi');
    }

    if (session.status !== 'IN_PROGRESS') {
      throw new ConflictError('Bu test sessiyasi allaqachon yakunlangan');
    }

    const now = new Date();
    let correctCount = 0;
    let wrongCount = 0;

    const results: Array<{
      questionId: string;
      selectedOption: QuestionOption | null;
      correctOption: QuestionOption;
      isCorrect: boolean;
      explanation: string | null;
    }> = [];

    for (const attempt of session.attempts) {
      const submitted = answerMap.get(attempt.questionId);
      const selectedOption: QuestionOption | null = submitted?.selectedOption ?? null;
      const isCorrect =
        selectedOption !== null && selectedOption === attempt.question.correctOption;

      if (isCorrect) {
        correctCount++;
      } else {
        wrongCount++;
      }

      await tx.testAttempt.update({
        where: { id: attempt.id },
        data: {
          selectedOption,
          isCorrect,
          timeSpentSeconds: submitted?.timeSpentSeconds ?? null,
          answeredAt: now,
        },
      });

      if (selectedOption !== null && !isCorrect) {
        await tx.mistakeBank.upsert({
          where: {
            userId_questionId: {
              userId: user.id,
              questionId: attempt.questionId,
            },
          },
          create: {
            userId: user.id,
            questionId: attempt.questionId,
            wrongCount: 1,
            isResolved: false,
            lastWrongAt: now,
            resolvedAt: null,
          },
          update: {
            wrongCount: { increment: 1 },
            isResolved: false,
            lastWrongAt: now,
            resolvedAt: null,
          },
        });
      } else if (isCorrect) {
        await tx.mistakeBank.updateMany({
          where: {
            userId: user.id,
            questionId: attempt.questionId,
            isResolved: false,
          },
          data: {
            isResolved: true,
            resolvedAt: now,
          },
        });
      }

      results.push({
        questionId: attempt.questionId,
        selectedOption,
        correctOption: attempt.question.correctOption,
        isCorrect,
        explanation: attempt.question.explanation,
      });
    }

    const total = session.totalQuestions > 0 ? session.totalQuestions : 1;
    const score = Math.round((correctCount / total) * 1000) / 10;
    const perfectBonus = correctCount === session.totalQuestions ? 20 : 0;
    const xpEarned = correctCount * 10 + perfectBonus;

    const newStreak = computeNextStreak(user.lastActiveDate, user.currentStreak, now);
    const newLongestStreak = Math.max(user.longestStreak, newStreak);

    const updatedUser = await tx.user.update({
      where: { id: user.id },
      data: {
        currentStreak: newStreak,
        longestStreak: newLongestStreak,
        lastActiveDate: now,
        totalXp: { increment: xpEarned },
      },
      select: {
        currentStreak: true,
        longestStreak: true,
        totalXp: true,
      },
    });

    const completedSession = await tx.testSession.update({
      where: { id: session.id },
      data: {
        status: 'COMPLETED',
        correctCount,
        wrongCount,
        score,
        xpEarned,
        durationSeconds: input.durationSeconds ?? null,
        completedAt: now,
      },
      select: {
        id: true,
        mode: true,
        totalQuestions: true,
        correctCount: true,
        wrongCount: true,
        score: true,
        xpEarned: true,
        durationSeconds: true,
        completedAt: true,
      },
    });

    return {
      session: completedSession,
      userProgress: updatedUser,
      results,
    };
  });
}

export async function getUserMistakes(user: User, subjectId?: string) {
  if (user.subscriptionTier !== 'PRO') {
    throw new ForbiddenError('Xatolar banki faqat PRO obunachilar uchun ochiq');
  }

  return prisma.mistakeBank.findMany({
    where: {
      userId: user.id,
      isResolved: false,
      question: {
        isActive: true,
        ...(subjectId ? { subjectId } : {}),
      },
    },
    orderBy: { lastWrongAt: 'desc' },
    select: {
      id: true,
      wrongCount: true,
      lastWrongAt: true,
      question: {
        select: {
          id: true,
          text: true,
          imageUrl: true,
          optionA: true,
          optionB: true,
          optionC: true,
          optionD: true,
          correctOption: true,
          explanation: true,
          difficulty: true,
          subject: {
            select: {
              id: true,
              nameUz: true,
              icon: true,
            },
          },
          topic: {
            select: {
              id: true,
              titleUz: true,
            },
          },
        },
      },
    },
  });
}
