'use client';

import {
  BookOpen,
  ChevronRight,
  Crown,
  Flame,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { useApp } from '@/components/providers/AppProvider';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { Button } from '@/components/ui/Button';
import { api, ApiError } from '@/lib/api';
import { triggerHaptic } from '@/lib/telegram';
import type { SubjectItem, UserStats } from '@/types/api';

export function DashboardView() {
  const { user } = useApp();
  const router = useRouter();

  const [stats, setStats] = useState<UserStats | null>(null);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [startingSprint, setStartingSprint] = useState(false);
  const [sprintError, setSprintError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([api.users.getStats(), api.subjects.list()])
      .then(([statsData, subjectsData]) => {
        if (!mounted) return;
        setStats(statsData);
        setSubjects(subjectsData);
      })
      .catch(() => {
        // Silent fallback to user object stats if transient error
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const handleStartDailySprint = async () => {
    setSprintError(null);
    setStartingSprint(true);
    try {
      const started = await api.tests.start({
        mode: 'DAILY_SPRINT',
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
      setSprintError(
        err instanceof ApiError
          ? err.message
          : 'Kunlik sprintni boshlashda xatolik yuz berdi.'
      );
    } finally {
      setStartingSprint(false);
    }
  };

  const isPro = user?.subscriptionTier === 'PRO';
  const mandatorySubjects = subjects.filter((s) => s.category === 'MANDATORY');
  const majorSubjects = subjects.filter((s) => s.category === 'MAJOR');

  const targetScore = user?.targetScore ?? 189;
  const accuracy = stats?.accuracyPercent ?? 0;

  return (
    <div className="space-y-5 px-4 py-4 pb-10">
      {/* Header */}
      <header className="flex items-center justify-between gap-2">
        <BrandLogo size="sm" />

        <div className="flex items-center gap-2">
          {user?.role === 'ADMIN' && (
            <Link
              href="/admin"
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-sm transition active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ShieldCheck className="h-4 w-4 text-[#3B5BFD]" />
              <span className="whitespace-nowrap">Admin</span>
            </Link>
          )}

          <Link
            href="/pro"
            className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition active:scale-[0.98] ${
              isPro
                ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-sm'
                : 'bg-[#3B5BFD]/10 text-[#3B5BFD] dark:bg-[#3B5BFD]/20 dark:text-[#00D2FF]'
            }`}
          >
            <Crown className="h-3.5 w-3.5 shrink-0" />
            <span className="whitespace-nowrap">
              {isPro ? 'PRO' : 'PRO olish'}
            </span>
          </Link>
        </div>
      </header>

      {/* Greeting & Target */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-xl font-bold text-slate-900 dark:text-white">
            Salom, {user?.firstName}! 👋
          </h1>
          <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            {user?.targetUniversity
              ? `🎯 Maqsad: ${user.targetUniversity} (${targetScore.toFixed(1)} ball)`
              : 'DTM tayyorgarligini davom ettiring'}
          </p>
        </div>
      </div>

      {/* Stats Card */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-orange-50/80 p-3 dark:bg-orange-950/30">
            <div className="flex items-center gap-1 text-xs font-medium text-orange-600 dark:text-orange-400">
              <Flame className="h-3.5 w-3.5 shrink-0" />
              <span>Streak</span>
            </div>
            <p className="mt-1 tabular-nums font-heading text-lg font-bold text-slate-900 dark:text-white">
              {stats?.currentStreak ?? user?.currentStreak ?? 0} kun
            </p>
          </div>

          <div className="rounded-2xl bg-blue-50/80 p-3 dark:bg-blue-950/30">
            <div className="flex items-center gap-1 text-xs font-medium text-[#3B5BFD] dark:text-[#00D2FF]">
              <Star className="h-3.5 w-3.5 shrink-0" />
              <span>XP</span>
            </div>
            <p className="mt-1 tabular-nums font-heading text-lg font-bold text-slate-900 dark:text-white">
              {stats?.totalXp ?? user?.totalXp ?? 0}
            </p>
          </div>

          <div className="rounded-2xl bg-emerald-50/80 p-3 dark:bg-emerald-950/30">
            <div className="flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <Target className="h-3.5 w-3.5 shrink-0" />
              <span>Aniqlik</span>
            </div>
            <p className="mt-1 tabular-nums font-heading text-lg font-bold text-slate-900 dark:text-white">
              {loading ? '...' : `${accuracy}%`}
            </p>
          </div>
        </div>

        {/* Target score progress */}
        <div className="mt-3.5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Maqsad ball: {targetScore.toFixed(1)}</span>
            <span className="tabular-nums">
              {stats?.completedSessionsCount ?? 0} ta test yakunlangan
            </span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#3B5BFD] to-[#00D2FF] transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(8, accuracy))}%` }}
            />
          </div>
        </div>
      </section>

      {/* Primary CTA: Daily Sprint */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#3B5BFD] via-[#2B4EFF] to-[#00D2FF] p-5 text-white shadow-lg shadow-[#3B5BFD]/25">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm">
              <Sparkles className="h-3 w-3" />
              Tavsiya etiladi
            </span>
            <h2 className="mt-2 font-heading text-lg font-bold">
              ⚡ Kunlik 10 daqiqalik Sprint
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-blue-100">
              Har kuni 10 ta saralangan DTM savoli bilan bilimingizni mustahkamlang va streak yig‘ing.
            </p>
          </div>
        </div>

        {sprintError && (
          <div className="mt-3 rounded-2xl bg-white/15 px-3.5 py-2.5 text-xs font-medium text-white backdrop-blur-sm">
            {sprintError}
          </div>
        )}

        <div className="mt-4">
          <Button
            onClick={handleStartDailySprint}
            isLoading={startingSprint}
            fullWidth
            className="!bg-white !bg-none !text-[#3B5BFD] shadow-md hover:!bg-slate-50"
          >
            <Zap className="h-4 w-4 shrink-0" />
            <span className="whitespace-nowrap">Sprintni Boshlash</span>
          </Button>
        </div>
      </section>

      {/* Quick Sections: Mistakes & PRO */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link
          href="/mistakes"
          className="flex min-h-[72px] items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition active:scale-[0.98] dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-lg dark:bg-rose-950/40">
              📕
            </div>
            <div>
              <h3 className="font-heading text-sm font-bold text-slate-900 dark:text-white">
                Xatolar banki
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {stats?.unresolvedMistakesCount ?? 0} ta hal qilinmagan
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
        </Link>

        <Link
          href="/pro"
          className="flex min-h-[72px] items-center justify-between rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50 to-orange-50/70 p-4 shadow-sm transition active:scale-[0.98] dark:border-amber-900/40 dark:from-amber-950/30 dark:to-orange-950/20"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-lg">
              👑
            </div>
            <div>
              <h3 className="font-heading text-sm font-bold text-slate-900 dark:text-white">
                PRO Obuna
              </h3>
              <p className="text-xs text-amber-700 dark:text-amber-300">
                {isPro ? 'Faol holatda' : 'Cheksiz AI & Mavzular'}
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        </Link>
      </section>

      {/* DTM Subjects */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 font-heading text-base font-bold text-slate-900 dark:text-white">
            <BookOpen className="h-4 w-4 text-[#3B5BFD]" />
            DTM Fanlari
          </h2>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {subjects.length} ta fan
          </span>
        </div>

        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800/70"
              />
            ))}
          </div>
        ) : (
          <div className="space-y-2.5">
            {mandatorySubjects.map((sub) => (
              <Link
                key={sub.id}
                href={`/subjects/${sub.id}`}
                className="flex min-h-[64px] items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm transition active:scale-[0.98] dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xl dark:bg-slate-800">
                    {sub.icon ?? '📘'}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-heading text-sm font-bold text-slate-900 dark:text-white">
                        {sub.nameUz}
                      </span>
                      <span className="shrink-0 rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#3B5BFD] dark:bg-blue-950/60 dark:text-[#00D2FF]">
                        Majburiy
                      </span>
                    </div>
                    {sub.description && (
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {sub.description}
                      </p>
                    )}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </Link>
            ))}

            {majorSubjects.map((sub) => {
              const isUserMajor =
                sub.id === user?.firstMajorSubjectId ||
                sub.id === user?.secondMajorSubjectId;
              return (
                <Link
                  key={sub.id}
                  href={`/subjects/${sub.id}`}
                  className="flex min-h-[64px] items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm transition active:scale-[0.98] dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xl dark:bg-slate-800">
                      {sub.icon ?? '📚'}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-heading text-sm font-bold text-slate-900 dark:text-white">
                          {sub.nameUz}
                        </span>
                        {isUserMajor && (
                          <span className="shrink-0 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                            Asosiy
                          </span>
                        )}
                      </div>
                      {sub.description && (
                        <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                          {sub.description}
                        </p>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
