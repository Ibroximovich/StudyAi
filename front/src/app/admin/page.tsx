'use client';

import { ArrowLeft, CheckCircle2, FileUp, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { useApp } from '@/components/providers/AppProvider';
import { Button } from '@/components/ui/Button';
import { useTelegramBackButton } from '@/hooks/useTelegramBackButton';
import { api, ApiError } from '@/lib/api';
import { triggerHaptic } from '@/lib/telegram';
import type { BulkImportQuestionItem, BulkImportResponse } from '@/types/api';

const SAMPLE_JSON = `[
  {
    "subjectSlug": "matematika",
    "topicTitle": "Kvadrat tenglamalar",
    "questionText": "x² - 5x + 6 = 0 tenglamaning ildizlari yig‘indisini toping.",
    "optionA": "5",
    "optionB": "-5",
    "optionC": "6",
    "optionD": "-6",
    "correctOption": "A",
    "explanation": "Viyet teoremasiga ko‘ra x₁ + x₂ = 5.",
    "difficulty": "EASY"
  }
]`;

export default function AdminImportPage() {
  const { user } = useApp();
  const router = useRouter();
  useTelegramBackButton('/');

  const [jsonText, setJsonText] = useState(SAMPLE_JSON);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BulkImportResponse | null>(null);

  useEffect(() => {
    if (user && user.role !== 'ADMIN') {
      router.replace('/');
    }
  }, [user, router]);

  if (!user || user.role !== 'ADMIN') {
    return null;
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setJsonText(text);
      setError(null);
    } catch {
      setError('Faylni o‘qib bo‘lmadi.');
    }
  };

  const handleImport = async () => {
    setError(null);
    setResult(null);

    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      setError('JSON formati noto‘g‘ri. Sintaksisni tekshiring.');
      return;
    }

    const questionsArray = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' &&
          parsed !== null &&
          'questions' in parsed &&
          Array.isArray((parsed as { questions: unknown }).questions)
        ? (parsed as { questions: unknown[] }).questions
        : null;

    if (!questionsArray || questionsArray.length === 0) {
      setError('Savollar massivi bo‘sh yoki noto‘g‘ri tuzilgan.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.subjects.adminImportQuestions(
        questionsArray as BulkImportQuestionItem[]
      );
      triggerHaptic('success');
      setResult(res);
    } catch (err) {
      triggerHaptic('error');
      setError(
        err instanceof ApiError ? err.message : 'Import qilishda xatolik yuz berdi.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 px-4 py-4 pb-10">
      <div className="flex items-center gap-3">
        <Link
          href="/"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          aria-label="Orqaga"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="flex items-center gap-1.5 font-heading text-lg font-bold text-slate-900 dark:text-white">
            <ShieldCheck className="h-5 w-5 text-[#3B5BFD]" />
            Admin Test Import
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            JSON massiv orqali ommaviy savollar yuklash
          </p>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-2xl border border-dashed border-[#3B5BFD]/50 bg-[#3B5BFD]/5 px-4 py-2.5 text-xs font-semibold text-[#3B5BFD] transition hover:bg-[#3B5BFD]/10 dark:text-[#00D2FF]">
          <FileUp className="h-4 w-4 shrink-0" />
          <span>.json fayl yuklash</span>
          <input
            type="file"
            accept=".json,application/json"
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>

        <textarea
          value={jsonText}
          onChange={(e) => setJsonText(e.target.value)}
          rows={12}
          spellCheck={false}
          className="mt-3 w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-900 outline-none focus:border-[#3B5BFD] focus:ring-2 focus:ring-[#3B5BFD]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        />

        {error && (
          <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
            {error}
          </div>
        )}

        {result && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/50 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              {result.importedCount} ta savol va {result.createdTopicsCount} ta yangi mavzu muvaffaqiyatli qo‘shildi!
            </span>
          </div>
        )}

        <Button
          fullWidth
          className="mt-4"
          isLoading={submitting}
          onClick={handleImport}
        >
          Savollarni Bazaga Yuklash
        </Button>
      </div>
    </div>
  );
}
