import type { User } from '@prisma/client';
import { z } from 'zod';
import { BadRequestError, NotFoundError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';

const importQuestionItemSchema = z.object({
  subjectSlug: z.string().trim().min(1),
  topicTitle: z.string().trim().min(1),
  questionText: z.string().trim().min(3),
  optionA: z.string().trim().min(1),
  optionB: z.string().trim().min(1),
  optionC: z.string().trim().min(1),
  optionD: z.string().trim().min(1),
  correctOption: z.enum(['A', 'B', 'C', 'D']),
  explanation: z.string().trim().optional(),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).default('MEDIUM'),
  isProOnly: z.boolean().optional(),
  dtmYear: z.number().int().min(1990).max(2100).optional(),
});

export const bulkImportQuestionsSchema = z.object({
  questions: z
    .array(importQuestionItemSchema)
    .min(1, 'Kamida 1 ta savol yuborilishi kerak')
    .max(500, 'Bir so‘rovda ko‘pi bilan 500 ta savol import qilish mumkin'),
});

export type BulkImportQuestionsInput = z.infer<typeof bulkImportQuestionsSchema>;

function slugifyTopicTitle(title: string): string {
  const normalized = title
    .toLowerCase()
    .replace(/o['‘’`]/g, 'o')
    .replace(/g['‘’`]/g, 'g')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return normalized.length > 0 ? normalized : `topic-${Date.now()}`;
}

export async function listActiveSubjects() {
  return prisma.subject.findMany({
    where: { isActive: true },
    orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }],
    select: {
      id: true,
      slug: true,
      nameUz: true,
      nameRu: true,
      description: true,
      icon: true,
      category: true,
      sortOrder: true,
    },
  });
}

export async function listSubjectTopics(subjectId: string, user: User) {
  const subject = await prisma.subject.findFirst({
    where: { id: subjectId, isActive: true },
    select: {
      id: true,
      slug: true,
      nameUz: true,
      category: true,
    },
  });

  if (!subject) {
    throw new NotFoundError('Fan topilmadi');
  }

  const topics = await prisma.topic.findMany({
    where: { subjectId, isActive: true },
    orderBy: { sortOrder: 'asc' },
    select: {
      id: true,
      slug: true,
      titleUz: true,
      titleRu: true,
      summary: true,
      isProOnly: true,
      sortOrder: true,
      _count: {
        select: {
          questions: {
            where: { isActive: true },
          },
        },
      },
    },
  });

  const isProUser = user.subscriptionTier === 'PRO';

  return {
    subject,
    topics: topics.map((topic) => ({
      id: topic.id,
      slug: topic.slug,
      titleUz: topic.titleUz,
      titleRu: topic.titleRu,
      summary: topic.summary,
      isProOnly: topic.isProOnly,
      locked: topic.isProOnly && !isProUser,
      sortOrder: topic.sortOrder,
      questionsCount: topic._count.questions,
    })),
  };
}

export async function bulkImportQuestions(input: BulkImportQuestionsInput) {
  const uniqueSlugs = [...new Set(input.questions.map((q) => q.subjectSlug))];

  return prisma.$transaction(async (tx) => {
    const subjects = await tx.subject.findMany({
      where: { slug: { in: uniqueSlugs } },
      select: { id: true, slug: true },
    });

    const subjectMap = new Map(subjects.map((s) => [s.slug, s.id]));
    const missingSlugs = uniqueSlugs.filter((slug) => !subjectMap.has(slug));
    if (missingSlugs.length > 0) {
      throw new BadRequestError(
        `Quyidagi fan sluglari bazada topilmadi: ${missingSlugs.join(', ')}`
      );
    }

    const topicCache = new Map<string, { id: string; isProOnly: boolean }>();
    let createdTopicsCount = 0;

    const questionRows: Array<{
      subjectId: string;
      topicId: string;
      text: string;
      optionA: string;
      optionB: string;
      optionC: string;
      optionD: string;
      correctOption: 'A' | 'B' | 'C' | 'D';
      explanation: string | null;
      difficulty: 'EASY' | 'MEDIUM' | 'HARD';
      dtmYear: number | null;
      isProOnly: boolean;
      isActive: boolean;
    }> = [];

    for (const item of input.questions) {
      const subjectId = subjectMap.get(item.subjectSlug)!;
      const topicSlug = slugifyTopicTitle(item.topicTitle);
      const cacheKey = `${subjectId}:${topicSlug}`;

      let topicInfo = topicCache.get(cacheKey);
      if (!topicInfo) {
        const existingTopic = await tx.topic.findUnique({
          where: {
            subjectId_slug: { subjectId, slug: topicSlug },
          },
          select: { id: true, isProOnly: true },
        });

        if (existingTopic) {
          topicInfo = existingTopic;
        } else {
          const createdTopic = await tx.topic.create({
            data: {
              subjectId,
              slug: topicSlug,
              titleUz: item.topicTitle,
              isProOnly: item.isProOnly ?? false,
              isActive: true,
            },
            select: { id: true, isProOnly: true },
          });
          topicInfo = createdTopic;
          createdTopicsCount++;
        }

        topicCache.set(cacheKey, topicInfo);
      }

      questionRows.push({
        subjectId,
        topicId: topicInfo.id,
        text: item.questionText,
        optionA: item.optionA,
        optionB: item.optionB,
        optionC: item.optionC,
        optionD: item.optionD,
        correctOption: item.correctOption,
        explanation: item.explanation ?? null,
        difficulty: item.difficulty,
        dtmYear: item.dtmYear ?? null,
        isProOnly: item.isProOnly ?? topicInfo.isProOnly,
        isActive: true,
      });
    }

    const created = await tx.question.createMany({
      data: questionRows,
    });

    return {
      importedCount: created.count,
      createdTopicsCount,
    };
  });
}
