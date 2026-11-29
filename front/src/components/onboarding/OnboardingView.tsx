'use client';

import { GraduationCap, Sparkles, Target } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useApp } from '@/components/providers/AppProvider';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { Button } from '@/components/ui/Button';
import { api, ApiError } from '@/lib/api';
import { triggerHaptic } from '@/lib/telegram';
import type { SubjectItem } from '@/types/api';

export function OnboardingView() {
  const { user, setUser } = useApp();
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loadingSubjects, setLoadingSubjects] = useState(true);

  const [firstMajorSubjectId, setFirstMajorSubjectId] = useState('');
  const [secondMajorSubjectId, setSecondMajorSubjectId] = useState('');
  const [targetUniversity, setTargetUniversity] = useState('');
  const [targetFaculty, setTargetFaculty] = useState('');
  const [targetScore, setTargetScore] = useState(165);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    api.subjects
      .list()
      .then((list) => {
        if (!mounted) return;
        const majors = list.filter((s) => s.category === 'MAJOR');
        setSubjects(majors.length >= 2 ? majors : list);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err instanceof ApiError ? err.message : 'Fanlarni yuklab bo‘lmadi.');
      })
      .finally(() => {
        if (mounted) setLoadingSubjects(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!firstMajorSubjectId || !secondMajorSubjectId) {
      setError('Iltimos, 1- va 2-asosiy fanlarni tanlang.');
      return;
    }
    if (firstMajorSubjectId === secondMajorSubjectId) {
      setError('1- va 2-asosiy fanlar bir xil bo‘lishi mumkin emas.');
      return;
    }
    if (targetUniversity.trim().length < 2) {
      setError('Maqsad OTM nomini kiriting.');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await api.users.onboarding({
        firstMajorSubjectId,
        secondMajorSubjectId,
        targetUniversity: targetUniversity.trim(),
        targetFaculty: targetFaculty.trim() || undefined,
        targetScore,
      });
      triggerHaptic('success');
      setUser(updated);
    } catch (err) {
      triggerHaptic('error');
      setError(
        err instanceof ApiError
          ? err.message
          : 'Ma‘lumotlarni saqlashda xatolik yuz berdi.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="px-4 py-6 pb-10">
      <div className="flex flex-col items-center text-center">
        <BrandLogo size="lg" />
        <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#3B5BFD]/10 px-3 py-1 text-xs font-semibold text-[#3B5BFD] dark:bg-[#3B5BFD]/20 dark:text-[#00D2FF]">
          <Sparkles className="h-3.5 w-3.5" />
          Shaxsiy DTM rejangizni tuzamiz
        </div>
        <h1 className="mt-3 font-heading text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Xush kelibsiz, {user?.firstName}!
        </h1>
        <p className="mt-1.5 max-w-sm text-sm text-slate-600 dark:text-slate-400">
          Asosiy fanlaringiz va maqsadli OTM ni tanlang — AI repetitor mashqlarni shunga moslab beradi.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-6 space-y-5 rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div>
          <label className="mb-1.5 block font-heading text-sm font-semibold text-slate-800 dark:text-slate-200">
            1-asosiy fan (3.1 ball)
          </label>
          <select
            value={firstMajorSubjectId}
            onChange={(e) => {
              const nextVal = e.target.value;
              setFirstMajorSubjectId(nextVal);
              if (nextVal === secondMajorSubjectId) {
                setSecondMajorSubjectId('');
              }
            }}
            disabled={loadingSubjects}
            className="min-h-[48px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-900 outline-none transition focus:border-[#3B5BFD] focus:ring-2 focus:ring-[#3B5BFD]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="">Fanni tanlang...</option>
            {subjects.map((sub) => (
              <option
                key={sub.id}
                value={sub.id}
                disabled={sub.id === secondMajorSubjectId}
              >
                {sub.icon ? `${sub.icon} ` : ''}
                {sub.nameUz}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block font-heading text-sm font-semibold text-slate-800 dark:text-slate-200">
            2-asosiy fan (2.1 ball)
          </label>
          <select
            value={secondMajorSubjectId}
            onChange={(e) => setSecondMajorSubjectId(e.target.value)}
            disabled={loadingSubjects}
            className="min-h-[48px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-900 outline-none transition focus:border-[#3B5BFD] focus:ring-2 focus:ring-[#3B5BFD]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="">Fanni tanlang...</option>
            {subjects.map((sub) => (
              <option
                key={sub.id}
                value={sub.id}
                disabled={sub.id === firstMajorSubjectId}
              >
                {sub.icon ? `${sub.icon} ` : ''}
                {sub.nameUz}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 font-heading text-sm font-semibold text-slate-800 dark:text-slate-200">
            <GraduationCap className="h-4 w-4 text-[#3B5BFD]" />
            Maqsad OTM
          </label>
          <input
            type="text"
            value={targetUniversity}
            onChange={(e) => setTargetUniversity(e.target.value)}
            placeholder="Masalan: TATU, TDTU, O‘zMU, ToshMI..."
            maxLength={120}
            className="min-h-[48px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#3B5BFD] focus:ring-2 focus:ring-[#3B5BFD]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div>
          <label className="mb-1.5 block font-heading text-sm font-semibold text-slate-800 dark:text-slate-200">
            Yo‘nalish (ixtiyoriy)
          </label>
          <input
            type="text"
            value={targetFaculty}
            onChange={(e) => setTargetFaculty(e.target.value)}
            placeholder="Masalan: Dasturiy injiniring"
            maxLength={120}
            className="min-h-[48px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#3B5BFD] focus:ring-2 focus:ring-[#3B5BFD]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-heading text-sm font-semibold text-slate-800 dark:text-slate-200">
              <Target className="h-4 w-4 text-[#3B5BFD]" />
              Maqsad ball
            </span>
            <span className="tabular-nums font-heading text-lg font-bold text-[#3B5BFD] dark:text-[#00D2FF]">
              {targetScore.toFixed(1)} / 189.0
            </span>
          </div>
          <input
            type="range"
            min={56.7}
            max={189}
            step={0.5}
            value={targetScore}
            onChange={(e) => setTargetScore(Number(e.target.value))}
            className="mt-3 h-2 w-full cursor-pointer accent-[#3B5BFD]"
          />
          <div className="mt-1 flex justify-between text-[11px] font-medium text-slate-400 tabular-nums">
            <span>56.7 (Kontrakt)</span>
            <span>189.0 (Maksimal)</span>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
            {error}
          </div>
        )}

        <Button type="submit" fullWidth isLoading={submitting}>
          Boshlash va Rejani Saqlash
        </Button>
      </form>
    </div>
  );
}
