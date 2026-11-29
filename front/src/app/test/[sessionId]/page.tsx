'use client';

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Crown,
  Sparkles,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useTelegramBackButton } from '@/hooks/useTelegramBackButton';
import { api, ApiError } from '@/lib/api';
import { triggerHaptic } from '@/lib/telegram';
import type {
  AiExplainResponse,
  AiQuota,
  QuestionOption,
  StartTestResponse,
  SubmitTestResponse,
} from '@/types/api';

const OPTIONS: QuestionOption[] = ['A', 'B', 'C', 'D'];

function formatSeconds(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function TestSessionPage() {
  const params = useParams<{ sessionId: string }>();
  const router = useRouter();
  const sessionId = params.sessionId;

  useTelegramBackButton('/');

  const [sessionData, setSessionData] = useState<StartTestResponse | null>(null);
  const [missingSession, setMissingSession] = useState(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, QuestionOption>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<SubmitTestResponse | null>(null);

  const [quota, setQuota] = useState<AiQuota | null>(null);
  const [aiExplanations, setAiExplanations] = useState<Record<string, AiExplainResponse>>({});
  const [aiLoadingId, setAiLoadingId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<{ questionId: string; message: string; isLimit: boolean } | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    const raw = sessionStorage.getItem(`studyai_session_${sessionId}`);
    if (!raw) {
      setMissingSession(true);
      return;
    }
    try {
      const parsed = JSON.parse(raw) as StartTestResponse;
      setSessionData(parsed);
    } catch {
      setMissingSession(true);
    }
  }, [sessionId]);

  useEffect(() => {
    if (!sessionData || result) return;
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [sessionData, result]);

  useEffect(() => {
    if (!result) return;
    api.ai
      .getQuota()
      .then((q) => setQuota(q))
      .catch(() => {});
  }, [result]);

  const currentQuestion = sessionData?.questions[currentIndex];
  const totalQuestions = sessionData?.questions.length ?? 0;

  const answeredCount = useMemo(
    () => Object.keys(answers).length,
    [answers]
  );

  const handleSelectOption = (questionId: string, option: QuestionOption) => {
    triggerHaptic('selection');
    setAnswers((prev) => ({
      ...prev,
      [questionId]: option,
    }));
  };

  const handleSubmitTest = async () => {
    if (!sessionData || !sessionId) return;
    setSubmitError(null);
    setSubmitting(true);

    try {
      const payload = {
        answers: sessionData.questions.map((q) => ({
          questionId: q.id,
          selectedOption: answers[q.id] ?? null,
        })),
        durationSeconds: elapsedSeconds,
      };
      const submitted = await api.tests.submit(sessionId, payload);
      triggerHaptic('success');
      setResult(submitted);
      sessionStorage.removeItem(`studyai_session_${sessionId}`);
    } catch (err) {
      triggerHaptic('error');
      setSubmitError(
        err instanceof ApiError
          ? err.message
          : 'Testni yakunlashda xatolik yuz berdi.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAskAi = async (questionId: string, selectedOption: QuestionOption | null) => {
    setAiError(null);
    setAiLoadingId(questionId);
    try {
      const res = await api.ai.explain({
        questionId,
        selectedOption: selectedOption ?? undefined,
      });
      triggerHaptic('success');
      setAiExplanations((prev) => ({ ...prev, [questionId]: res }));
      setQuota(res.quota);
    } catch (err) {
      triggerHaptic('error');
      if (err instanceof ApiError) {
        setAiError({
          questionId,
          message: err.message,
          isLimit: err.status === 429,
        });
      } else {
        setAiError({
          questionId,
          message: 'AI tushuntirishni olishda xatolik yuz berdi.',
          isLimit: false,
        });
      }
    } finally {
      setAiLoadingId(null);
    }
  };

  if (missingSession) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
        <div className="w-full rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h1 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
            Test sessiyasi topilmadi
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Bosh sahifadan yangi test sessiyasini boshlashingiz mumkin.
          </p>
          <Button onClick={() => router.push('/')} fullWidth className="mt-5">
            Bosh sahifaga qaytish
          </Button>
        </div>
      </div>
    );
  }

  if (!sessionData) {
    return (
      <div className="px-4 py-6">
        <div className="h-64 animate-pulse rounded-3xl bg-slate-200/70 dark:bg-slate-800/70" />
      </div>
    );
  }

  // RESULT VIEW
  if (result) {
    const questionMap = new Map(sessionData.questions.map((q) => [q.id, q]));

    return (
      <div className="space-y-5 px-4 py-4 pb-12">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Bosh sahifa</span>
          </Link>

          {quota && (
            <span className="inline-flex items-center gap-1 rounded-xl bg-[#3B5BFD]/10 px-3 py-1.5 text-xs font-semibold text-[#3B5BFD] dark:bg-[#3B5BFD]/20 dark:text-[#00D2FF] tabular-nums">
              <Sparkles className="h-3.5 w-3.5" />
              {quota.isPro
                ? 'PRO Cheksiz AI'
                : `AI limit: ${quota.remainingToday ?? 0}/${quota.dailyLimit ?? 3}`}
            </span>
          )}
        </div>

        {/* Summary Card */}
        <section className="rounded-3xl bg-gradient-to-br from-[#3B5BFD] to-[#00D2FF] p-5 text-white shadow-lg">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-100">
            Test Yakunlandi
          </p>
          <div className="mt-2 flex items-baseline justify-between">
            <h1 className="tabular-nums font-heading text-4xl font-extrabold">
              {result.session.score}%
            </h1>
            <span className="tabular-nums rounded-full bg-white/20 px-3 py-1 text-xs font-bold backdrop-blur-sm">
              +{result.session.xpEarned} XP
            </span>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-white/15 p-3 text-center backdrop-blur-sm">
            <div>
              <p className="text-[11px] text-blue-100">To‘g‘ri</p>
              <p className="tabular-nums font-heading text-lg font-bold">
                {result.session.correctCount}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-blue-100">Xato</p>
              <p className="tabular-nums font-heading text-lg font-bold">
                {result.session.wrongCount}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-blue-100">Streak</p>
              <p className="tabular-nums font-heading text-lg font-bold">
                🔥 {result.userProgress.currentStreak}
              </p>
            </div>
          </div>
        </section>

        {/* Detailed Question Analysis */}
        <section className="space-y-3">
          <h2 className="font-heading text-base font-bold text-slate-900 dark:text-white">
            Savollar tahlili
          </h2>

          {result.results.map((item, idx) => {
            const q = questionMap.get(item.questionId);
            if (!q) return null;
            const aiData = aiExplanations[item.questionId];
            const isThisAiError = aiError?.questionId === item.questionId;

            return (
              <div
                key={item.questionId}
                className="rounded-3xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="tabular-nums rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    Savol #{idx + 1}
                  </span>
                  {item.isCorrect ? (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      To‘g‘ri
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                      <XCircle className="h-3.5 w-3.5" />
                      Xato
                    </span>
                  )}
                </div>

                <p className="mt-3 text-sm font-medium leading-relaxed text-slate-900 dark:text-white">
                  {q.text}
                </p>

                <div className="mt-3 space-y-1.5">
                  {OPTIONS.map((opt) => {
                    const optText = q[`option${opt}`];
                    const isCorrectOpt = opt === item.correctOption;
                    const isSelectedWrong =
                      opt === item.selectedOption && !item.isCorrect;

                    return (
                      <div
                        key={opt}
                        className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                          isCorrectOpt
                            ? 'border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200'
                            : isSelectedWrong
                              ? 'border-rose-400 bg-rose-50 text-rose-900 dark:border-rose-700 dark:bg-rose-950/40 dark:text-rose-200'
                              : 'border-slate-100 bg-slate-50/70 text-slate-600 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400'
                        }`}
                      >
                        <span className="font-bold">{opt})</span> {optText}
                      </div>
                    );
                  })}
                </div>

                {item.explanation && (
                  <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      Izoh:
                    </span>{' '}
                    {item.explanation}
                  </p>
                )}

                {aiData ? (
                  <div className="mt-3 rounded-2xl border border-[#3B5BFD]/25 bg-gradient-to-br from-[#3B5BFD]/5 to-[#00D2FF]/10 p-3.5 dark:border-[#3B5BFD]/40 dark:from-[#3B5BFD]/15 dark:to-[#00D2FF]/10">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3B5BFD] dark:text-[#00D2FF]">
                        <Sparkles className="h-3.5 w-3.5" />
                        AI Repetitor tahlili
                      </span>
                      {aiData.cached && (
                        <span className="text-[10px] font-medium text-slate-400">
                          Tezkor kesh
                        </span>
                      )}
                    </div>
                    <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                      {aiData.explanation}
                    </p>
                  </div>
                ) : (
                  <div className="mt-3">
                    {isThisAiError && (
                      <div className="mb-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
                        <p>{aiError.message}</p>
                        {aiError.isLimit && (
                          <Button
                            variant="gold"
                            fullWidth
                            className="mt-2"
                            onClick={() => router.push('/pro')}
                          >
                            <Crown className="h-4 w-4 shrink-0" />
                            <span>PRO obunaga o‘tish</span>
                          </Button>
                        )}
                      </div>
                    )}

                    <Button
                      variant="outline"
                      fullWidth
                      isLoading={aiLoadingId === item.questionId}
                      onClick={() =>
                        handleAskAi(item.questionId, item.selectedOption)
                      }
                    >
                      <Sparkles className="h-4 w-4 shrink-0 text-[#3B5BFD]" />
                      <span className="whitespace-nowrap">
                        {item.isCorrect
                          ? '✨ AI bilan mustahkamlash'
                          : '✨ Nega xato? AI tushuntirsin'}
                      </span>
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      </div>
    );
  }

  // ACTIVE TEST VIEW
  const progressPercent =
    totalQuestions > 0 ? ((currentIndex + 1) / totalQuestions) * 100 : 0;

  return (
    <div className="flex min-h-screen flex-col justify-between px-4 py-4 pb-8">
      <div>
        {/* Top Timer & Progress */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-800 shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-900 dark:text-slate-100 dark:ring-slate-800 tabular-nums">
            <Clock className="h-3.5 w-3.5 text-[#3B5BFD]" />
            <span>{formatSeconds(elapsedSeconds)}</span>
          </div>

          <span className="tabular-nums font-heading text-sm font-bold text-slate-700 dark:text-slate-200">
            {currentIndex + 1} / {totalQuestions}
          </span>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#3B5BFD] to-[#00D2FF] transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Question Card */}
        {currentQuestion && (
          <div className="mt-5 rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[17px] font-medium leading-relaxed text-slate-900 dark:text-white">
              {currentQuestion.text}
            </p>

            {currentQuestion.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={currentQuestion.imageUrl}
                alt="Savol rasmi"
                className="mt-4 max-h-56 w-full rounded-2xl object-contain bg-slate-50 p-2 dark:bg-slate-800"
              />
            )}

            <div className="mt-5 space-y-2.5">
              {OPTIONS.map((opt) => {
                const isSelected = answers[currentQuestion.id] === opt;
                const optionText = currentQuestion[`option${opt}`];

                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSelectOption(currentQuestion.id, opt)}
                    className={`flex min-h-[54px] w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition-all active:scale-[0.98] ${
                      isSelected
                        ? 'border-[#3B5BFD] bg-[#3B5BFD]/10 text-slate-950 ring-2 ring-[#3B5BFD]/20 dark:bg-[#3B5BFD]/20 dark:text-white'
                        : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200'
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-heading text-xs font-bold ${
                        isSelected
                          ? 'bg-[#3B5BFD] text-white'
                          : 'bg-white text-slate-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'
                      }`}
                    >
                      {opt}
                    </span>
                    <span className="text-sm font-medium leading-snug">
                      {optionText}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {submitError && (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
            {submitError}
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="mt-6 space-y-2.5 pt-2">
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="outline"
            disabled={currentIndex === 0}
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span>Oldingi</span>
          </Button>

          {currentIndex < totalQuestions - 1 ? (
            <Button
              onClick={() =>
                setCurrentIndex((i) => Math.min(totalQuestions - 1, i + 1))
              }
            >
              <span>Keyingi</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Button>
          ) : (
            <Button
              variant="primary"
              isLoading={submitting}
              onClick={handleSubmitTest}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Yakunlash</span>
            </Button>
          )}
        </div>

        {currentIndex < totalQuestions - 1 && (
          <Button
            variant="secondary"
            fullWidth
            isLoading={submitting}
            onClick={handleSubmitTest}
          >
            Testni yakunlash ({answeredCount}/{totalQuestions})
          </Button>
        )}
      </div>
    </div>
  );
}
