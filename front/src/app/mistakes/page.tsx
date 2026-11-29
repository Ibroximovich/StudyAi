'use client';

import { ArrowLeft, BookX, Crown, Play, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { useApp } from '@/components/providers/AppProvider';
import { Button } from '@/components/ui/Button';
import { useTelegramBackButton } from '@/hooks/useTelegramBackButton';
import { api, ApiError } from '@/lib/api';
import { triggerHaptic } from '@/lib/telegram';
import type { MistakeItem } from '@/types/api';

export default function MistakesPage() {
  const { user } = useApp();
  const router = useRouter();

  useTelegramBackButton('/');

  const isPro = user?.subscriptionTier === 'PRO';
  const [mistakes, setMistakes] = useState<MistakeItem[]>([]);
  const [loading, setLoading] = useState(isPro);
  const [error, setError] = useState<string | null>(null);
  const [startingReview, setStartingReview] = useState(false);

  useEffect(() => {
    if (!isPro) return;
    let mounted = true;
    api.tests
      .getMistakes()
      .then((data) => {
        if (mounted) setMistakes(data);
      })
      .catch((err) => {
        if (mounted) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Xatolar bankini yuklab bo‘lmadi.'
          );
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [isPro]);

  const handleStartReview = async () => {
    setError(null);
    setStartingReview(true);
    try {
      const started = await api.tests.start({
        mode: 'MISTAKE_REVIEW',
        questionCount: Math.min(20, Math.max(1, mistakes.length)),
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
        err instanceof ApiError
          ? err.message
          : 'Xatolar testini boshlab bo‘lmadi.'
      );
    } finally {
      setStartingReview(false);
    }
  };

  return (
    <div className="px-4 py-4 pb-10">
      <div className="flex items-center gap-3">
        <Link
          href="/"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          aria-label="Orqaga"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
            📕 Xatolar banki
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Xato qilgan savollaringizni qayta ishlab mustahkamlang
          </p>
        </div>
      </div>

      {!isPro ? (
        <div className="mt-8 rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50/70 p-6 text-center shadow-sm dark:border-amber-900/40 dark:from-amber-950/30 dark:to-slate-900">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-600 dark:text-amber-400">
            <Crown className="h-7 w-7" />
          </div>
          <h2 className="mt-4 font-heading text-lg font-bold text-slate-900 dark:text-white">
            Xatolar banki — PRO imkoniyat
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            PRO obuna bilan barcha xato qilgan savollaringiz avtomatik saqlanadi va ularni alohida test qilib qayta yechishingiz mumkin.
          </p>
          <Button
            variant="gold"
            fullWidth
            className="mt-5"
            onClick={() => router.push('/pro')}
          >
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>PRO obunaga o‘tish</span>
          </Button>
        </div>
      ) : (
        <>
          {error && (
            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </div>
          )}

          {loading ? (
            <div className="mt-5 space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-28 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800/70"
                />
              ))}
            </div>
          ) : mistakes.length === 0 ? (
            <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                <BookX className="h-6 w-6" />
              </div>
              <h2 className="mt-3 font-heading text-base font-bold text-slate-900 dark:text-white">
                Xatolar banki bo‘sh!
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Sizda hozircha hal qilinmagan xato savollar yo‘q.
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              <Button
                fullWidth
                isLoading={startingReview}
                onClick={handleStartReview}
              >
                <Play className="h-4 w-4 shrink-0" />
                <span>Xatolar ustida test boshlash ({mistakes.length})</span>
              </Button>

              <div className="space-y-3">
                {mistakes.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {item.question.subject.icon ?? '📘'}{' '}
                        {item.question.subject.nameUz}
                      </span>
                      <span className="tabular-nums rounded-lg bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
                        {item.wrongCount} marta xato
                      </span>
                    </div>

                    <p className="mt-2.5 text-sm font-medium leading-relaxed text-slate-900 dark:text-white">
                      {item.question.text}
                    </p>

                    <div className="mt-2.5 rounded-xl bg-emerald-50/80 px-3 py-2 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                      To‘g‘ri javob: {item.question.correctOption}){' '}
                      {item.question[`option${item.question.correctOption}`]}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
