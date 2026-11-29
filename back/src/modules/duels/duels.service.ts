import crypto from 'node:crypto';
import type { QuestionOption, User } from '@prisma/client';
import { z } from 'zod';
import { bot } from '../../bot/index.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';

export const createDuelSchema = z.object({
  subjectSlug: z.string().trim().min(1, 'subjectSlug kiritilishi shart'),
});

export const submitDuelSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        selectedOption: z.enum(['A', 'B', 'C', 'D']).nullable(),
      })
    )
    .min(1, 'Kamida 1 ta javob yuborilishi shart'),
  timeSec: z.number().int().min(0).max(7200),
});

function generateDuelCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += alphabet[bytes[i]! % alphabet.length];
  }
  return code;
}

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

export async function createDuel(user: User, subjectSlug: string) {
  let subjectTitle = '5 fan aralash (DTM)';
  let subjectIdFilter: string | undefined;

  if (subjectSlug !== 'mix') {
    const subject = await prisma.subject.findFirst({
      where: { slug: subjectSlug, isActive: true },
      select: { id: true, nameUz: true },
    });

    if (!subject) {
      throw new NotFoundError('Tanlangan fan topilmadi');
    }

    subjectTitle = subject.nameUz;
    subjectIdFilter = subject.id;
  }

  const candidateQuestions = await prisma.question.findMany({
    where: {
      isActive: true,
      ...(subjectIdFilter ? { subjectId: subjectIdFilter } : {}),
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
    take: 150,
  });

  const selected = shuffleArray(candidateQuestions).slice(0, 10);
  if (selected.length === 0) {
    throw new BadRequestError('Tanlangan fan bo‘yicha faol savollar topilmadi');
  }

  let code = generateDuelCode();
  for (let attempt = 0; attempt < 5; attempt++) {
    const exists = await prisma.duel.findUnique({
      where: { code },
      select: { id: true },
    });
    if (!exists) break;
    code = generateDuelCode();
  }

  const duel = await prisma.duel.create({
    data: {
      code,
      subjectSlug,
      subjectTitle,
      questionIds: selected.map((q) => q.id),
      creatorId: user.id,
      status: 'WAITING',
    },
    select: {
      id: true,
      code: true,
      subjectSlug: true,
      subjectTitle: true,
      status: true,
      createdAt: true,
    },
  });

  return {
    duel,
    questions: selected,
    shareUrl: `https://t.me/studyai_dtm_bot?startapp=duel_${duel.code}`,
  };
}

export async function getDuelByCode(user: User, rawCode: string) {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    throw new BadRequestError('Duel kodi ko‘rsatilmagan');
  }

  let duel = await prisma.duel.findUnique({
    where: { code },
    include: {
      creator: {
        select: { id: true, firstName: true, lastName: true, username: true },
      },
      opponent: {
        select: { id: true, firstName: true, lastName: true, username: true },
      },
    },
  });

  if (!duel) {
    throw new NotFoundError('Bellashuv topilmadi');
  }

  if (duel.creatorId !== user.id && duel.opponentId === null) {
    await prisma.duel.updateMany({
      where: { id: duel.id, opponentId: null },
      data: {
        opponentId: user.id,
        status: duel.status === 'WAITING' ? 'IN_PROGRESS' : duel.status,
      },
    });

    const refreshed = await prisma.duel.findUnique({
      where: { id: duel.id },
      include: {
        creator: {
          select: { id: true, firstName: true, lastName: true, username: true },
        },
        opponent: {
          select: { id: true, firstName: true, lastName: true, username: true },
        },
      },
    });
    if (refreshed) {
      duel = refreshed;
    }
  }

  if (duel.creatorId !== user.id && duel.opponentId !== user.id) {
    throw new ForbiddenError('Bu bellashuvda allaqachon 2 ta ishtirokchi qatnashmoqda');
  }

  const isCreator = duel.creatorId === user.id;
  const hasUserCompleted = isCreator
    ? duel.creatorCompleted
    : duel.opponentCompleted;
  const showAnswers = hasUserCompleted || duel.status === 'COMPLETED';

  const dbQuestions = await prisma.question.findMany({
    where: { id: { in: duel.questionIds } },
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
      correctOption: showAnswers,
      explanation: showAnswers,
    },
  });

  const qMap = new Map(dbQuestions.map((q) => [q.id, q]));
  const orderedQuestions = duel.questionIds
    .map((id) => qMap.get(id))
    .filter((q): q is NonNullable<typeof q> => q !== undefined);

  return {
    duel: {
      id: duel.id,
      code: duel.code,
      subjectSlug: duel.subjectSlug,
      subjectTitle: duel.subjectTitle,
      totalQuestions: duel.questionIds.length,
      status: duel.status,
      winnerId: duel.winnerId,
      createdAt: duel.createdAt,
      isCreator,
      creator: duel.creator,
      creatorScore: duel.creatorScore,
      creatorTimeSec: duel.creatorTimeSec,
      creatorCompleted: duel.creatorCompleted,
      opponent: duel.opponent,
      opponentScore: duel.opponentScore,
      opponentTimeSec: duel.opponentTimeSec,
      opponentCompleted: duel.opponentCompleted,
    },
    questions: orderedQuestions,
    shareUrl: `https://t.me/studyai_dtm_bot?startapp=duel_${duel.code}`,
  };
}

export async function submitDuel(
  user: User,
  rawCode: string,
  input: z.infer<typeof submitDuelSchema>
) {
  const code = rawCode.trim().toUpperCase();
  const answerMap = new Map(input.answers.map((a) => [a.questionId, a.selectedOption]));

  const txResult = await prisma.$transaction(async (tx) => {
    const duel = await tx.duel.findUnique({
      where: { code },
      include: {
        creator: {
          select: { id: true, telegramId: true, firstName: true },
        },
        opponent: {
          select: { id: true, telegramId: true, firstName: true },
        },
      },
    });

    if (!duel) {
      throw new NotFoundError('Bellashuv topilmadi');
    }

    let opponentId = duel.opponentId;
    if (duel.creatorId !== user.id && opponentId === null) {
      opponentId = user.id;
    }

    if (duel.creatorId !== user.id && opponentId !== user.id) {
      throw new ForbiddenError('Siz bu bellashuv ishtirokchisi emassiz');
    }

    const isCreator = duel.creatorId === user.id;
    if ((isCreator && duel.creatorCompleted) || (!isCreator && duel.opponentCompleted)) {
      throw new ConflictError('Siz ushbu bellashuv natijasini allaqachon yuborgansiz');
    }

    const questions = await tx.question.findMany({
      where: { id: { in: duel.questionIds } },
      select: {
        id: true,
        correctOption: true,
        explanation: true,
      },
    });

    let score = 0;
    const questionResults: Array<{
      questionId: string;
      selectedOption: QuestionOption | null;
      correctOption: QuestionOption;
      isCorrect: boolean;
      explanation: string | null;
    }> = [];

    const qMap = new Map(questions.map((q) => [q.id, q]));
    for (const qId of duel.questionIds) {
      const q = qMap.get(qId);
      if (!q) continue;
      const selected = answerMap.get(qId) ?? null;
      const isCorrect = selected !== null && selected === q.correctOption;
      if (isCorrect) score++;
      questionResults.push({
        questionId: qId,
        selectedOption: selected,
        correctOption: q.correctOption,
        isCorrect,
        explanation: q.explanation,
      });
    }

    const creatorCompleted = isCreator ? true : duel.creatorCompleted;
    const opponentCompleted = !isCreator ? true : duel.opponentCompleted;
    const creatorScore = isCreator ? score : duel.creatorScore;
    const creatorTimeSec = isCreator ? input.timeSec : duel.creatorTimeSec;
    const opponentScore = !isCreator ? score : duel.opponentScore;
    const opponentTimeSec = !isCreator ? input.timeSec : duel.opponentTimeSec;

    const bothCompleted = creatorCompleted && opponentCompleted;
    let status = 'IN_PROGRESS';
    let winnerId: string | null = null;
    let xpAwardedToCurrentUser = 0;

    if (bothCompleted && opponentId) {
      status = 'COMPLETED';
      const cScore = creatorScore ?? 0;
      const oScore = opponentScore ?? 0;
      const cTime = creatorTimeSec ?? 999999;
      const oTime = opponentTimeSec ?? 999999;

      if (cScore > oScore) {
        winnerId = duel.creatorId;
      } else if (oScore > cScore) {
        winnerId = opponentId;
      } else if (cTime < oTime) {
        winnerId = duel.creatorId;
      } else if (oTime < cTime) {
        winnerId = opponentId;
      } else {
        winnerId = null; // Draw
      }

      if (winnerId === null) {
        await tx.user.update({
          where: { id: duel.creatorId },
          data: { totalXp: { increment: 30 } },
        });
        await tx.user.update({
          where: { id: opponentId },
          data: { totalXp: { increment: 30 } },
        });
        xpAwardedToCurrentUser = 30;
      } else {
        const loserId = winnerId === duel.creatorId ? opponentId : duel.creatorId;
        await tx.user.update({
          where: { id: winnerId },
          data: { totalXp: { increment: 50 } },
        });
        await tx.user.update({
          where: { id: loserId },
          data: { totalXp: { increment: 15 } },
        });
        xpAwardedToCurrentUser = winnerId === user.id ? 50 : 15;
      }
    }

    const updatedDuel = await tx.duel.update({
      where: { id: duel.id },
      data: {
        opponentId,
        creatorScore,
        creatorTimeSec,
        creatorCompleted,
        opponentScore,
        opponentTimeSec,
        opponentCompleted,
        status,
        winnerId,
      },
      include: {
        creator: {
          select: { id: true, telegramId: true, firstName: true, lastName: true, username: true },
        },
        opponent: {
          select: { id: true, telegramId: true, firstName: true, lastName: true, username: true },
        },
      },
    });

    return {
      updatedDuel,
      isCreator,
      score,
      xpAwardedToCurrentUser,
      questionResults,
      bothCompleted,
    };
  });

  if (txResult.bothCompleted && txResult.updatedDuel.opponent) {
    try {
      const d = txResult.updatedDuel;
      const otherParty = txResult.isCreator ? d.opponent! : d.creator;
      const myScore = txResult.isCreator ? d.creatorScore : d.opponentScore;
      const theirScore = txResult.isCreator ? d.opponentScore : d.creatorScore;

      let outcomeLine = '🤝 Bellashuv durang bilan tugadi! (+30 XP)';
      if (d.winnerId === otherParty.id) {
        outcomeLine = '🏆 Tabriklaymiz, siz g‘olib bo‘ldingiz! (+50 XP)';
      } else if (d.winnerId !== null) {
        outcomeLine = '💪 Bu safar raqib g‘olib bo‘ldi (+15 XP). Yana bellashing!';
      }

      await bot.api.sendMessage(
        otherParty.telegramId.toString(),
        `⚔️ *DTM Bellashuv yakunlandi!* (${d.subjectTitle})\n\n` +
          `Sizning natijangiz: *${theirScore ?? 0}/${d.questionIds.length}*\n` +
          `Raqib natijasi: *${myScore ?? 0}/${d.questionIds.length}*\n\n` +
          `${outcomeLine}`,
        { parse_mode: 'Markdown' }
      );
    } catch (notifyError) {
      console.error('Failed to notify duel opponent:', notifyError);
    }
  }

  return {
    duel: {
      id: txResult.updatedDuel.id,
      code: txResult.updatedDuel.code,
      subjectTitle: txResult.updatedDuel.subjectTitle,
      totalQuestions: txResult.updatedDuel.questionIds.length,
      status: txResult.updatedDuel.status,
      winnerId: txResult.updatedDuel.winnerId,
      creatorScore: txResult.updatedDuel.creatorScore,
      creatorTimeSec: txResult.updatedDuel.creatorTimeSec,
      creatorCompleted: txResult.updatedDuel.creatorCompleted,
      opponentScore: txResult.updatedDuel.opponentScore,
      opponentTimeSec: txResult.updatedDuel.opponentTimeSec,
      opponentCompleted: txResult.updatedDuel.opponentCompleted,
    },
    yourScore: txResult.score,
    xpAwarded: txResult.xpAwardedToCurrentUser,
    results: txResult.questionResults,
  };
}

export async function getMyDuels(userId: string) {
  return prisma.duel.findMany({
    where: {
      OR: [{ creatorId: userId }, { opponentId: userId }],
    },
    orderBy: { createdAt: 'desc' },
    take: 10,
    select: {
      id: true,
      code: true,
      subjectSlug: true,
      subjectTitle: true,
      status: true,
      winnerId: true,
      creatorId: true,
      creatorScore: true,
      creatorTimeSec: true,
      creatorCompleted: true,
      opponentId: true,
      opponentScore: true,
      opponentTimeSec: true,
      opponentCompleted: true,
      createdAt: true,
      creator: {
        select: { id: true, firstName: true, username: true },
      },
      opponent: {
        select: { id: true, firstName: true, username: true },
      },
    },
  });
}
