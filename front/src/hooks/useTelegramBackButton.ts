'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { getTelegramWebApp } from '@/lib/telegram';

export function useTelegramBackButton(fallbackHref = '/') {
  const router = useRouter();

  useEffect(() => {
    const tg = getTelegramWebApp();
    const backBtn = tg?.BackButton;
    if (!backBtn) return;

    const handleBack = () => {
      router.push(fallbackHref);
    };

    backBtn.show();
    backBtn.onClick(handleBack);

    return () => {
      backBtn.offClick(handleBack);
      backBtn.hide();
    };
  }, [fallbackHref, router]);
}
