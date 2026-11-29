import { GoogleGenerativeAI } from '@google/generative-ai';
import type { QuestionOption, User } from '@prisma/client';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { AppError, NotFoundError, TooManyRequestsError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const FALLBACK_GEMINI_MODEL = 'gemini-2.5-flash-lite';

const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);

function isRetryableGeminiError(error: unknown): boolean {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const status = (error as { status?: unknown }).status;
    if (status === 503 || status === 429) {
      return true;
    }
  }

  if (error instanceof Error) {
    const msg = error.message;
    return (
      msg.includes('503') ||
      msg.includes('429') ||
      msg.includes('Service Unavailable') ||
      msg.includes('Too Many Requests')
    );
  }

  return false;
}

async function callGeminiModel(modelName: string, prompt: string) {
  const model = genAI.getGenerativeModel({ model: modelName });
  const result = await model.generateContent(prompt);
  const response = result.response;
  const text = response.text().trim();

  if (!text) {
    throw new Error(`Empty response from Gemini model ${modelName}`);
  }

  return {
    text,
    modelName,
    promptTokens: response.usageMetadata?.promptTokenCount ?? null,
    responseTokens: response.usageMetadata?.candidatesTokenCount ?? null,
  };
}

async function generateWithFallback(prompt: string) {
  try {
    return await callGeminiModel(env.GEMINI_MODEL, prompt);
  } catch (primaryError) {
    if (
      env.GEMINI_MODEL !== FALLBACK_GEMINI_MODEL &&
      isRetryableGeminiError(primaryError)
    ) {
      console.warn(
        `Primary Gemini model (${env.GEMINI_MODEL}) returned 503/429. Retrying with ${FALLBACK_GEMINI_MODEL} in 1s...`
      );
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return callGeminiModel(FALLBACK_GEMINI_MODEL, prompt);
    }
    throw primaryError;
  }
}

export const explainQuestionSchema = z.object({
  questionId: z.string().min(1, 'questionId kiritilishi shart'),
  selectedOption: z.enum(['A', 'B', 'C', 'D']).optional(),
});

export type ExplainQuestionInput = z.infer<typeof explainQuestionSchema>;

export interface AiQuotaStatus {
  subscriptionTier: User['subscriptionTier'];
  isPro: boolean;
  dailyLimit: number | null;
  usedToday: number;
  remainingToday: number | null;
  resetAt: Date | null;
  needsReset: boolean;
}

export function computeAiQuotaStatus(user: User, now = new Date()): AiQuotaStatus {
  const isPro = user.subscriptionTier === 'PRO';
  if (isPro) {
    return {
      subscriptionTier: user.subscriptionTier,
      isPro: true,
      dailyLimit: null,
      usedToday: user.dailyAiCount,
      remainingToday: null,
      resetAt: null,
      needsReset: false,
    };
  }

  const needsReset =
    user.dailyAiResetAt === null ||
    now.getTime() - user.dailyAiResetAt.getTime() >= TWENTY_FOUR_HOURS_MS;

  const usedToday = needsReset ? 0 : user.dailyAiCount;
  const dailyLimit = env.FREE_DAILY_AI_LIMIT;
  const remainingToday = Math.max(0, dailyLimit - usedToday);
  const resetAt = needsReset
    ? now
    : new Date(user.dailyAiResetAt!.getTime() + TWENTY_FOUR_HOURS_MS);

  return {
    subscriptionTier: user.subscriptionTier,
    isPro: false,
    dailyLimit,
    usedToday,
    remainingToday,
    resetAt,
    needsReset,
  };
}

function buildDtmPrompt(params: {
  subjectName: string;
  topicTitle: string | null;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: QuestionOption;
  selectedOption?: QuestionOption;
}): string {
  const selectedText = params.selectedOption
    ? `Abituriyent tanlagan variant: ${params.selectedOption}`
    : 'Abituriyent variant tanlamagan.';

  return [
    'Sen O‘zbekiston DTM (Bilim va malakalarni baholash agentligi) imtihonlariga tayyorlovchi tajribali AI repetitorsan.',
    'Faqat o‘zbek tilida, aniq, sodda va abituriyent tushunadigan uslubda javob ber.',
    'Javobing 3–5 ta qisqa va mazmunli jumladan iborat bo‘lsin. Ortiqcha kirish so‘zlarisiz to‘g‘ridan-to‘g‘ri tahlil yoz.',
    '',
    `Fan: ${params.subjectName}`,
    params.topicTitle ? `Mavzu: ${params.topicTitle}` : '',
    `Savol: ${params.questionText}`,
    `A) ${params.optionA}`,
    `B) ${params.optionB}`,
    `C) ${params.optionC}`,
    `D) ${params.optionD}`,
    `To‘g‘ri javob: ${params.correctOption}`,
    selectedText,
    '',
    params.selectedOption && params.selectedOption !== params.correctOption
      ? `1) Nega ${params.selectedOption} varianti xato ekanini qisqa tushuntir. 2) Nega ${params.correctOption} varianti to‘g‘ri ekanini qoida yoki formula bilan asoslab ber.`
      : `Nega ${params.correctOption} varianti to‘g‘ri ekanini qoida yoki formula bilan qisqa asoslab ber.`,
  ]
    .filter(Boolean)
    .join('\n');
}

export async function getAiQuota(user: User) {
  const status = computeAiQuotaStatus(user);
  return {
    subscriptionTier: status.subscriptionTier,
    isPro: status.isPro,
    dailyLimit: status.dailyLimit,
    usedToday: status.usedToday,
    remainingToday: status.remainingToday,
    resetAt: status.resetAt,
  };
}

export async function explainQuestionWithAi(
  user: User,
  input: ExplainQuestionInput
) {
  const now = new Date();
  const quota = computeAiQuotaStatus(user, now);

  if (!quota.isPro && (quota.remainingToday ?? 0) <= 0) {
    throw new TooManyRequestsError(
      'Kunlik bepul AI tushuntirish limiti tugadi. Cheksiz AI repetitor uchun PRO obunaga o‘ting.'
    );
  }

  const question = await prisma.question.findFirst({
    where: { id: input.questionId, isActive: true },
    select: {
      id: true,
      text: true,
      optionA: true,
      optionB: true,
      optionC: true,
      optionD: true,
      correctOption: true,
      subject: { select: { nameUz: true } },
      topic: { select: { titleUz: true } },
    },
  });

  if (!question) {
    throw new NotFoundError('Savol topilmadi');
  }

  const selectedOption = input.selectedOption ?? null;

  const cachedLog = await prisma.aiExplanationLog.findFirst({
    where: {
      questionId: question.id,
      selectedOption,
    },
    orderBy: { createdAt: 'desc' },
    select: {
      explanation: true,
      model: true,
    },
  });

  let explanationText: string;
  let modelName: string;
  let promptTokens: number | null = null;
  let responseTokens: number | null = null;
  let cached = false;

  if (cachedLog) {
    explanationText = cachedLog.explanation;
    modelName = cachedLog.model;
    cached = true;
  } else {
    const prompt = buildDtmPrompt({
      subjectName: question.subject.nameUz,
      topicTitle: question.topic?.titleUz ?? null,
      questionText: question.text,
      optionA: question.optionA,
      optionB: question.optionB,
      optionC: question.optionC,
      optionD: question.optionD,
      correctOption: question.correctOption,
      selectedOption: input.selectedOption,
    });

    try {
      const generated = await generateWithFallback(prompt);
      explanationText = generated.text;
      modelName = generated.modelName;
      promptTokens = generated.promptTokens;
      responseTokens = generated.responseTokens;
    } catch (error) {
      console.error('Gemini API error:', error);
      throw new AppError(
        502,
        'AI_SERVICE_ERROR',
        'AI tushuntirish xizmatida vaqtinchalik xatolik yuz berdi. Birozdan so‘ng qayta urinib ko‘ring.'
      );
    }
  }

  const updatedUser = await prisma.$transaction(async (tx) => {
    await tx.aiExplanationLog.create({
      data: {
        userId: user.id,
        questionId: question.id,
        selectedOption,
        promptTokens,
        responseTokens,
        explanation: explanationText,
        model: modelName,
      },
    });

    if (!quota.isPro) {
      return tx.user.update({
        where: { id: user.id },
        data: {
          dailyAiCount: quota.needsReset ? 1 : { increment: 1 },
          ...(quota.needsReset ? { dailyAiResetAt: now } : {}),
        },
      });
    }

    return user;
  });

  const updatedQuota = computeAiQuotaStatus(updatedUser, now);

  return {
    questionId: question.id,
    selectedOption,
    correctOption: question.correctOption,
    explanation: explanationText,
    cached,
    model: modelName,
    quota: {
      subscriptionTier: updatedQuota.subscriptionTier,
      isPro: updatedQuota.isPro,
      dailyLimit: updatedQuota.dailyLimit,
      usedToday: updatedQuota.usedToday,
      remainingToday: updatedQuota.remainingToday,
      resetAt: updatedQuota.resetAt,
    },
  };
}
