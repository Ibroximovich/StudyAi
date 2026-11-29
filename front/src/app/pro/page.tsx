'use client';

import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { useApp } from '@/components/providers/AppProvider';
import { Button } from '@/components/ui/Button';
import { useTelegramBackButton } from '@/hooks/useTelegramBackButton';
import { api, ApiError } from '@/lib/api';
import { openTelegramBotChat, triggerHaptic } from '@/lib/telegram';
import type {
  PaymentHistoryItem,
  SelectPlanResponse,
  SubscriptionPlan,
} from '@/types/api';

const STATUS_LABELS: Record<PaymentHistoryItem['status'], { text: string; cls: string }> = {
  PENDING: {
    text: 'Kutilmoqda',
    cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  },
  APPROVED: {
    text: 'Tasdiqlangan',
    cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
  },
  REJECTED: {
    text: 'Rad etilgan',
    cls: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
  },
};

export default function ProPlansPage() {
  const { user } = useApp();
  useTelegramBackButton('/');

  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [history, setHistory] = useState<PaymentHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const [selectedResult, setSelectedResult] = useState<SelectPlanResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([api.payments.getPlans(), api.payments.getMyHistory()])
      .then(([plansData, historyData]) => {
        if (!mounted) return;
        setPlans(plansData);
        setHistory(historyData);
      })
      .catch((err) => {
        if (mounted) {
          setError(
            err instanceof ApiError ? err.message : 'Tariflarni yuklab bo‘lmadi.'
          );
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const handleSelectPlan = async (planId: string) => {
    setError(null);
    setSelectingId(planId);
    try {
      const res = await api.payments.selectPlan(planId);
      triggerHaptic('success');
      setSelectedResult(res);
      const updatedHistory = await api.payments.getMyHistory();
      setHistory(updatedHistory);
    } catch (err) {
      triggerHaptic('error');
      setError(
        err instanceof ApiError ? err.message : 'Tarifni tanlashda xatolik yuz berdi.'
      );
    } finally {
      setSelectingId(null);
    }
  };

  const handleCopyCard = async (cardNumber: string) => {
    try {
      await navigator.clipboard.writeText(cardNumber.replace(/\s+/g, ''));
      triggerHaptic('success');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const isPro = user?.subscriptionTier === 'PRO';

  return (
    <div className="space-y-5 px-4 py-4 pb-12">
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
            👑 StudyAI PRO
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isPro && user?.proExpiresAt
              ? `PRO obunangiz ${user.proExpiresAt.slice(0, 10)} gacha faol`
              : 'Imtihonga to‘liq quvvat bilan tayyorlaning'}
          </p>
        </div>
      </div>

      {/* Comparison Table */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-heading text-sm font-bold text-slate-900 dark:text-white">
          Bepul vs PRO imkoniyatlar
        </h2>
        <div className="mt-3 divide-y divide-slate-100 text-xs dark:divide-slate-800">
          <div className="grid grid-cols-3 py-2 font-semibold text-slate-500 dark:text-slate-400">
            <span>Imkoniyat</span>
            <span className="text-center">Bepul</span>
            <span className="text-center text-[#3B5BFD] dark:text-[#00D2FF]">PRO</span>
          </div>
          {[
            { label: 'AI tushuntirish', free: '3 ta/kun', pro: 'Cheksiz' },
            { label: 'PRO mavzular', free: 'Yopiq', pro: 'Barchasi ochiq' },
            { label: 'Xatolar banki', free: 'Yopiq', pro: 'To‘liq ochiq' },
            { label: 'Kunlik Sprint', free: '1 ta/kun', pro: 'Cheksiz' },
          ].map((row) => (
            <div key={row.label} className="grid grid-cols-3 items-center py-2.5">
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {row.label}
              </span>
              <span className="text-center text-slate-500 dark:text-slate-400">
                {row.free}
              </span>
              <span className="text-center font-bold text-emerald-600 dark:text-emerald-400">
                {row.pro}
              </span>
            </div>
          ))}
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Selected Payment Instructions */}
      {selectedResult && (
        <section className="rounded-3xl border-2 border-[#3B5BFD] bg-blue-50/60 p-5 shadow-md dark:bg-blue-950/30">
          <div className="flex items-center gap-2 text-sm font-bold text-[#3B5BFD] dark:text-[#00D2FF]">
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>To‘lov ma‘lumotlari tayyor!</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            <span className="font-bold">
              {selectedResult.paymentRequest.plan.nameUz}
            </span>{' '}
            uchun{' '}
            <span className="tabular-nums font-bold">
              {selectedResult.paymentRequest.amountUzs.toLocaleString('ru-RU')} so‘m
            </span>{' '}
            ni quyidagi kartaga o‘tkazing va chek rasmini Telegram botga yuboring:
          </p>

          <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-white p-3.5 shadow-sm dark:bg-slate-900">
            <div className="min-w-0">
              <p className="tabular-nums font-heading text-sm font-bold text-slate-900 dark:text-white">
                {selectedResult.card.number}
              </p>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {selectedResult.card.holder}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCopyCard(selectedResult.card.number)}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-xs font-semibold text-slate-800 transition active:scale-[0.96] dark:bg-slate-800 dark:text-slate-200"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Nusxalandi</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Nusxalash</span>
                </>
              )}
            </button>
          </div>

          <Button
            fullWidth
            className="mt-4"
            onClick={openTelegramBotChat}
          >
            <ExternalLink className="h-4 w-4 shrink-0" />
            <span>Botga chek yuborish</span>
          </Button>
        </section>
      )}

      {/* Plans List */}
      <section className="space-y-3">
        <h2 className="font-heading text-base font-bold text-slate-900 dark:text-white">
          Tarifni tanlang
        </h2>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-32 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800/70"
              />
            ))}
          </div>
        ) : (
          plans.map((plan) => {
            const isPopular = plan.code === 'PRO_3_MONTHS';
            return (
              <div
                key={plan.id}
                className={`relative rounded-3xl border p-4 shadow-sm transition ${
                  isPopular
                    ? 'border-[#3B5BFD] bg-white ring-2 ring-[#3B5BFD]/15 dark:bg-slate-900'
                    : 'border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                {isPopular && (
                  <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-[#3B5BFD] px-2.5 py-0.5 text-[10px] font-bold text-white">
                    <Crown className="h-3 w-3" />
                    Eng ko‘p tanlangan
                  </span>
                )}

                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-heading text-base font-bold text-slate-900 dark:text-white">
                    {plan.nameUz}
                  </h3>
                  <span className="tabular-nums font-heading text-lg font-extrabold text-[#3B5BFD] dark:text-[#00D2FF]">
                    {plan.priceUzs.toLocaleString('ru-RU')} so‘m
                  </span>
                </div>

                {plan.description && (
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {plan.description}
                  </p>
                )}

                <Button
                  variant={isPopular ? 'primary' : 'outline'}
                  fullWidth
                  className="mt-4"
                  isLoading={selectingId === plan.id}
                  onClick={() => handleSelectPlan(plan.id)}
                >
                  Tarifni tanlash ({plan.durationDays} kun)
                </Button>
              </div>
            );
          })
        )}
      </section>

      {/* Payment History */}
      {history.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="font-heading text-sm font-bold text-slate-900 dark:text-white">
            To‘lovlar tarixi
          </h2>
          {history.map((item) => {
            const st = STATUS_LABELS[item.status];
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <p className="font-heading font-bold text-slate-900 dark:text-white">
                    {item.plan.nameUz}
                  </p>
                  <p className="mt-0.5 tabular-nums text-slate-500 dark:text-slate-400">
                    {item.amountUzs.toLocaleString('ru-RU')} so‘m •{' '}
                    {item.createdAt.slice(0, 10)}
                  </p>
                </div>
                <span className={`shrink-0 rounded-lg px-2.5 py-1 font-semibold ${st.cls}`}>
                  {st.text}
                </span>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
