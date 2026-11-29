'use client';

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Crown,
  Handshake,
  RefreshCw,
  Send,
  Sparkles,
  Swords,
  Trophy,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '@/components/providers/AppProvider';
import { Button } from '@/components/ui/Button';
import { useTelegramBackButton } from '@/hooks/useTelegramBackButton';
import { api, ApiError } from '@/lib/api';
import { shareDuelViaTelegram, triggerHaptic } from '@/lib/telegram';
import type {
  AiExplainResponse,
  GetDuelResponse,
  QuestionOption,
  TestResultItem,
} from '@/types/api';

const OPTIONS: QuestionOption[] = ['A', 'B', 'C', 'D'];

function formatDuration(seconds: number | null | undefined): string {
  const s = seconds ?? 0;
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  if (mins === 0) return `${rem}s`;
  return `${mins}m ${rem}s`;
}

function formatStopwatch(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function DuelArenaPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { user, refreshUser } = useApp();
  const code = (params.code ?? '').toUpperCase();

  useTelegramBackButton('/');

  const [data, setData] = useState<GetDuelResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, QuestionOption>>({});
  const [elapsedSec, setElapsedSec] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const [submittedResults, setSubmittedResults] = useState<TestResultItem[] | null>(
    null
  );
  const [aiExplanations, setAiExplanations] = useState<
    Record<string, AiExplainResponse>
  >({});
  const [aiLoadingId, setAiLoadingId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<{
    questionId: string;
    message: string;
    isLimit: boolean;
  } | null>(null);

  const loadDuel = useCallback(
    async (isRefresh = false) => {
      if (!code) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const res = await api.duels.getByCode(code);
        setData(res);
      } catch (err) {
        setError(
          err instanceof ApiError ? err.message : 'Bellashuvni yuklab bo‘lmadi.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [code]
  );

  useEffect(() => {
    void loadDuel(false);
  }, [loadDuel]);

  const duel = data?.duel;
  const hasUserCompleted = duel
    ? duel.isCreator
      ? duel.creatorCompleted
      : duel.opponentCompleted
    : false;

  useEffect(() => {
    if (!duel || hasUserCompleted || duel.status === 'COMPLETED') return;
    const timer = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [duel, hasUserCompleted]);

  const handleSelectOption = (questionId: string, opt: QuestionOption) => {
    triggerHaptic('selection');
    setAnswers((prev) => ({ ...prev, [questionId]: opt }));
  };

  const handleSubmit = async () => {
    if (!data) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.duels.submit(data.duel.code, {
        answers: data.questions.map((q) => ({
          questionId: q.id,
          selectedOption: answers[q.id] ?? null,
        })),
        timeSec: elapsedSec,
      });
      triggerHaptic('success');
      setSubmittedResults(res.results);
      await loadDuel(true);
      await refreshUser();
    } catch (err) {
      triggerHaptic('error');
      setError(
        err instanceof ApiError ? err.message : 'Natijani yuborishda xatolik yuz berdi.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAskAi = async (
    questionId: string,
    selectedOption?: QuestionOption
  ) => {
    setAiError(null);
    setAiLoadingId(questionId);
    try {
      const res = await api.ai.explain({ questionId, selectedOption });
      triggerHaptic('success');
      setAiExplanations((prev) => ({ ...prev, [questionId]: res }));
    } catch (err) {
      triggerHaptic('error');
      setAiError({
        questionId,
        message:
          err instanceof ApiError
            ? err.message
            : 'AI tushuntirishni olib bo‘lmadi.',
        isLimit: err instanceof ApiError && err.status === 429,
      });
    } finally {
      setAiLoadingId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 px-4 py-6">
        <div className="h-16 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />
        <div className="h-64 animate-pulse rounded-3xl bg-slate-200/70 dark:bg-slate-800/70" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
        <div className="w-full rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h1 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
            Bellashuv topilmadi
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {error}
          </p>
          <Button onClick={() => router.push('/')} fullWidth className="mt-5">
            Bosh sahifaga qaytish
          </Button>
        </div>
      </div>
    );
  }

  if (!data || !duel) return null;

  const opponentLabel = duel.isCreator
    ? duel.opponent
      ? duel.opponent.firstName
      : 'Raqib kutilmoqda...'
    : duel.creator.firstName;

  // STATE 3: BOTH COMPLETED -> VERSUS SCREEN
  if (duel.status === 'COMPLETED') {
    const isWinner = duel.winnerId === user?.id;
    const isDraw = duel.winnerId === null;

    const myScore = duel.isCreator ? duel.creatorScore : duel.opponentScore;
    const myTime = duel.isCreator ? duel.creatorTimeSec : duel.opponentTimeSec;
    const theirScore = duel.isCreator ? duel.opponentScore : duel.creatorScore;
    const theirTime = duel.isCreator ? duel.opponentTimeSec : duel.creatorTimeSec;

    const resultMap = new Map(
      (submittedResults ?? []).map((r) => [r.questionId, r])
    );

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
          <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {duel.subjectTitle}
          </span>
        </div>

        {/* Winner Banner */}
        <section
          className={`rounded-3xl p-5 text-center text-white shadow-lg ${
            isWinner
              ? 'bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500'
              : isDraw
                ? 'bg-gradient-to-br from-[#3B5BFD] to-[#00D2FF]'
                : 'bg-gradient-to-br from-slate-700 to-slate-900'
          }`}
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
            {isWinner ? (
              <Trophy className="h-7 w-7" />
            ) : isDraw ? (
              <Handshake className="h-7 w-7" />
            ) : (
              <Swords className="h-7 w-7" />
            )}
          </div>
          <h1 className="mt-3 font-heading text-xl font-extrabold">
            {isWinner
              ? '🏆 Siz g‘olib bo‘ldingiz! +50 XP'
              : isDraw
                ? '🤝 Durang! +30 XP'
                : '💪 Bu safar raqib g‘olib bo‘ldi! +15 XP'}
          </h1>

          {/* Side-by-side Versus Table */}
          <div className="mt-5 grid grid-cols-3 items-center gap-2 rounded-2xl bg-white/15 p-3.5 backdrop-blur-sm">
            <div>
              <p className="truncate text-xs font-semibold text-white/80">
                Siz ({user?.firstName})
              </p>
              <p className="mt-1 tabular-nums font-heading text-2xl font-extrabold">
                {myScore ?? 0}/{duel.totalQuestions}
              </p>
              <p className="tabular-nums text-[11px] text-white/80">
                ⏱ {formatDuration(myTime)}
              </p>
            </div>

            <div className="font-heading text-sm font-extrabold tracking-widest text-white/90">
              VS
            </div>

            <div>
              <p className="truncate text-xs font-semibold text-white/80">
                {opponentLabel}
              </p>
              <p className="mt-1 tabular-nums font-heading text-2xl font-extrabold">
                {theirScore ?? 0}/{duel.totalQuestions}
              </p>
              <p className="tabular-nums text-[11px] text-white/80">
                ⏱ {formatDuration(theirTime)}
              </p>
            </div>
          </div>
        </section>

        {/* Questions Review + AI Explain */}
        <section className="space-y-3">
          <h2 className="font-heading text-base font-bold text-slate-900 dark:text-white">
            Barcha 10 ta savol tahlili
          </h2>

          {data.questions.map((q, idx) => {
            const localSelected =
              resultMap.get(q.id)?.selectedOption ?? answers[q.id] ?? null;
            const correctOpt = q.correctOption;
            const isCorrect =
              localSelected !== null && correctOpt !== undefined
                ? localSelected === correctOpt
                : null;
            const aiData = aiExplanations[q.id];
            const isThisAiError = aiError?.questionId === q.id;

            return (
              <div
                key={q.id}
                className="rounded-3xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="tabular-nums rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    Savol #{idx + 1}
                  </span>
                  {isCorrect === true && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      To‘g‘ri
                    </span>
                  )}
                  {isCorrect === false && (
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
                    const isCorrectOpt = opt === correctOpt;
                    const isSelectedWrong =
                      opt === localSelected && opt !== correctOpt;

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
                        <span className="font-bold">{opt})</span> {q[`option${opt}`]}
                      </div>
                    );
                  })}
                </div>

                {q.explanation && (
                  <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      Izoh:
                    </span>{' '}
                    {q.explanation}
                  </p>
                )}

                {aiData ? (
                  <div className="mt-3 rounded-2xl border border-[#3B5BFD]/25 bg-gradient-to-br from-[#3B5BFD]/5 to-[#00D2FF]/10 p-3.5 dark:border-[#3B5BFD]/40">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3B5BFD] dark:text-[#00D2FF]">
                      <Sparkles className="h-3.5 w-3.5" />
                      AI Repetitor tahlili
                    </span>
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
                      isLoading={aiLoadingId === q.id}
                      onClick={() =>
                        handleAskAi(q.id, localSelected ?? undefined)
                      }
                    >
                      <Sparkles className="h-4 w-4 shrink-0 text-[#3B5BFD]" />
                      <span className="whitespace-nowrap">
                        Xato qilingan savolni AI tushuntirsin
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

  // STATE 2: CURRENT USER COMPLETED, WAITING FOR OPPONENT
  if (hasUserCompleted) {
    const myScore = duel.isCreator ? duel.creatorScore : duel.opponentScore;
    const myTime = duel.isCreator ? duel.creatorTimeSec : duel.opponentTimeSec;

    return (
      <div className="flex min-h-[80vh] flex-col items-center justify-center px-4 py-6 text-center">
        <div className="w-full rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#3B5BFD]/10 text-[#3B5BFD] dark:bg-[#3B5BFD]/20 dark:text-[#00D2FF]">
            <Clock className="h-7 w-7" />
          </div>

          <h1 className="mt-4 font-heading text-xl font-bold text-slate-900 dark:text-white">
            Raqib kutilmoqda...
          </h1>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {duel.subjectTitle} • Kod: <span className="font-bold">{duel.code}</span>
          </p>

          <div className="mt-5 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/70">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Sizning natijangiz
            </p>
            <p className="mt-1 tabular-nums font-heading text-2xl font-extrabold text-slate-900 dark:text-white">
              {myScore ?? 0}/{duel.totalQuestions} • {myTime ?? 0} soniya
            </p>
          </div>

          <div className="mt-5 space-y-2.5">
            <Button
              fullWidth
              onClick={() => shareDuelViaTelegram(data.shareUrl, duel.subjectTitle)}
            >
              <Send className="h-4 w-4 shrink-0" />
              <span>Do‘stga eslatish / Havolani qayta yuborish</span>
            </Button>

            <Button
              variant="outline"
              fullWidth
              isLoading={refreshing}
              onClick={() => loadDuel(true)}
            >
              <RefreshCw className="h-4 w-4 shrink-0" />
              <span>Holatni yangilash</span>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // STATE 1: ACTIVE DUEL TEST
  const totalQuestions = data.questions.length;
  const currentQuestion = data.questions[currentIndex];
  const progressPercent =
    totalQuestions > 0 ? ((currentIndex + 1) / totalQuestions) * 100 : 0;

  return (
    <div className="flex min-h-screen flex-col justify-between px-4 py-4 pb-8">
      <div>
        {/* Opponent & Stopwatch Bar */}
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#3B5BFD] to-[#00D2FF] text-xs font-bold text-white">
              ⚔️
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                {opponentLabel}
              </p>
              <p className="truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">
                {duel.subjectTitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="tabular-nums rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-100">
              ⏱ {formatStopwatch(elapsedSec)}
            </span>
            <span className="tabular-nums font-heading text-xs font-bold text-[#3B5BFD] dark:text-[#00D2FF]">
              {currentIndex + 1}/{totalQuestions}
            </span>
          </div>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#3B5BFD] to-[#00D2FF] transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {currentQuestion && (
          <div className="mt-5 rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[17px] font-medium leading-relaxed text-slate-900 dark:text-white">
              {currentQuestion.text}
            </p>

            <div className="mt-5 space-y-2.5">
              {OPTIONS.map((opt) => {
                const isSelected = answers[currentQuestion.id] === opt;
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
                      {currentQuestion[`option${opt}`]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
            {error}
          </div>
        )}
      </div>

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
              onClick={handleSubmit}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Natijani yuborish</span>
            </Button>
          )}
        </div>

        {currentIndex < totalQuestions - 1 && (
          <Button
            variant="secondary"
            fullWidth
            isLoading={submitting}
            onClick={handleSubmit}
          >
            Natijani yuborish ({Object.keys(answers).length}/{totalQuestions})
          </Button>
        )}
      </div>
    </div>
  );
}
