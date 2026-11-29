'use client';

import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { DashboardView } from '@/components/dashboard/DashboardView';
import { OnboardingView } from '@/components/onboarding/OnboardingView';
import { useApp } from '@/components/providers/AppProvider';
import { SplashSkeleton } from '@/components/ui/SplashSkeleton';
import { getTelegramWebApp } from '@/lib/telegram';

function extractDuelCodeFromStartParam(): string | null {
  if (typeof window === 'undefined') return null;

  const tgStartParam = getTelegramWebApp()?.initDataUnsafe?.start_param;
  const queryStartParam = new URLSearchParams(window.location.search).get('startapp');
  const rawParam = tgStartParam || queryStartParam || '';

  if (rawParam.startsWith('duel_')) {
    const code = rawParam.slice(5).trim().toUpperCase();
    return code.length > 0 ? code : null;
  }

  return null;
}

export default function HomePage() {
  const { user } = useApp();
  const router = useRouter();
  const [redirectingDuel, setRedirectingDuel] = useState(false);

  useEffect(() => {
    const duelCode = extractDuelCodeFromStartParam();
    if (duelCode) {
      setRedirectingDuel(true);
      router.replace(`/duel/${duelCode}`);
    }
  }, [router]);

  if (redirectingDuel) {
    return <SplashSkeleton />;
  }

  if (!user?.isOnboarded) {
    return <OnboardingView />;
  }

  return <DashboardView />;
}
