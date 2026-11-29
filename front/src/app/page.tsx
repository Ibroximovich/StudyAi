'use client';

import React from 'react';
import { DashboardView } from '@/components/dashboard/DashboardView';
import { OnboardingView } from '@/components/onboarding/OnboardingView';
import { useApp } from '@/components/providers/AppProvider';

export default function HomePage() {
  const { user } = useApp();

  if (!user?.isOnboarded) {
    return <OnboardingView />;
  }

  return <DashboardView />;
}
