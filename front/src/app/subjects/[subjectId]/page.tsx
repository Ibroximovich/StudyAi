'use client';

import { ArrowLeft, Crown, Lock, Play, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useTelegramBackButton } from '@/hooks/useTelegramBackButton';
import { api, ApiError } from '@/lib/api';
import { triggerHaptic } from '@/lib/telegram';
import type { SubjectTopicsResponse, TopicItem } from '@/types/api';

export default function SubjectTopicsPage() {
  const params = useParams<{ subjectId: string }>();
  const router = useRouter();
  const subjectId = params.subjectId;

  useTelegramBackButton('/');

  const [data, setData] = useState<SubjectTopicsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [startingTopicId, setStartingTopicId] = useState<string | null>(null);
  const [proModalTopic, setProModalTopic] = useState<TopicItem | null>(null);

  useEffect(() => {
    if (!subjectId) return;
    let mounted = true;
    setLoading(true);
    api.subjects
      .getTopics(subjectId)
      .then((res) => {
        if (mounted) setData(res);
      })
      .catch((err) => {
        if (mounted) {
          setError(
            err instanceof ApiError ? err.message : 'Mavzularni yuklab bo‘lmadi.'
          );
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [subjectId]);

  const handleStartTopic = async (topic: TopicItem) => {
    if (topic.locked) {
      triggerHaptic('selection');
      setProModalTopic(topic);
      return;
    }

    setError(null);
    setStartingTopicId(topic.id);
    try {
      const started = await api.tests.start({
        mode: 'TOPIC_PRACTICE',
        topicId: topic.id,
        questionCount: 10,
      });
      triggerHaptic('success');
      sessionStorage.setItem(
        `studyai_session_${started.session.id}`,
        JSON.stringify(started)
      );
      router.push(`/test/${started.session.id}`);
    } catch (err) {
      triggerHaptic('error');
      setError(
        err instanceof ApiError ? err.message : 'Testni boshlab bo‘lmadi.'
      );
    } finally {
      setStartingTopicId(null);
    }
  };

  return (
    <div className="px-4 py-4 pb-10">
      {/* Top Bar */}
      <div className="flex items-center gap-3">
        <Link
          href="/"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm transition active:scale-[0.96] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          aria-label="Orqaga"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate font-heading text-lg font-bold text-slate-900 dark:text-white">
            {data?.subject.nameUz ?? 'Mavzular'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Mavzuni tanlab test yechishni boshlang
          </p>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-5 space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800/70"
            />
          ))}
        </div>
      ) : data && data.topics.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            Bu fan bo‘yicha hozircha mavzular qo‘shilmagan.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {data?.topics.map((topic, index) => (
            <div
              key={topic.id}
              className={`rounded-2xl border p-4 shadow-sm transition ${
                topic.locked
                  ? 'border-amber-200/70 bg-amber-50/40 dark:border-amber-900/40 dark:bg-slate-900/80'
                  : 'border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="tabular-nums rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      #{index + 1}
                    </span>
                    {topic.isProOnly && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-400/20 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                        <Crown className="h-3 w-3" />
                        PRO
                      </span>
                    )}
                    <span className="tabular-nums text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {topic.questionsCount} ta savol
                    </span>
                  </div>

                  <h2 className="mt-2 font-heading text-base font-bold text-slate-900 dark:text-white">
                    {topic.titleUz}
                  </h2>
                  {topic.summary && (
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {topic.summary}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4">
                {topic.locked ? (
                  <Button
                    variant="gold"
                    fullWidth
                    onClick={() => handleStartTopic(topic)}
                  >
                    <Lock className="h-4 w-4 shrink-0" />
                    <span className="whitespace-nowrap">PRO bilan ochish</span>
                  </Button>
                ) : (
                  <Button
                    fullWidth
                    isLoading={startingTopicId === topic.id}
                    disabled={topic.questionsCount === 0}
                    onClick={() => handleStartTopic(topic)}
                  >
                    <Play className="h-4 w-4 shrink-0" />
                    <span className="whitespace-nowrap">
                      {topic.questionsCount === 0 ? 'Savollar yo‘q' : 'Boshlash'}
                    </span>
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* PRO Lock Modal */}
      {proModalTopic && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-4 backdrop-blur-sm sm:items-center">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
              <Crown className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-center font-heading text-lg font-bold text-slate-900 dark:text-white">
              PRO Mavzu
            </h3>
            <p className="mt-2 text-center text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-white">
                {proModalTopic.titleUz}
              </span>{' '}
              mavzusi PRO obunachilar uchun ochiq. PRO tarifga o‘tib barcha mavzular, xatolar banki va cheksiz AI repetitordan foydalaning!
            </p>
            <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Button
                variant="secondary"
                onClick={() => setProModalTopic(null)}
              >
                Keyinroq
              </Button>
              <Button
                variant="gold"
                onClick={() => router.push('/pro')}
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">PRO ga o‘tish</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
