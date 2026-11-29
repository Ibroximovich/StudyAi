import React from 'react';
import { BrandLogo } from './BrandLogo';

export function SplashSkeleton() {
  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col justify-between px-4 py-8">
      <div className="flex flex-col items-center justify-center pt-10">
        <BrandLogo size="lg" />
        <p className="mt-4 font-heading text-sm font-medium text-slate-500 dark:text-slate-400">
          StudyAI yuklanmoqda...
        </p>
      </div>

      <div className="space-y-4">
        <div className="h-28 w-full animate-pulse rounded-3xl bg-slate-200/80 dark:bg-slate-800/80" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-24 animate-pulse rounded-2xl bg-slate-200/80 dark:bg-slate-800/80" />
          <div className="h-24 animate-pulse rounded-2xl bg-slate-200/80 dark:bg-slate-800/80" />
        </div>
        <div className="h-20 w-full animate-pulse rounded-2xl bg-slate-200/80 dark:bg-slate-800/80" />
      </div>

      <div className="h-8" />
    </div>
  );
}
