'use client';

import { AlertTriangle, RefreshCw } from 'lucide-react';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { Button } from '@/components/ui/Button';
import { SplashSkeleton } from '@/components/ui/SplashSkeleton';
import { api, ApiError } from '@/lib/api';
import { getTelegramWebApp } from '@/lib/telegram';
import type { UserProfile } from '@/types/api';

interface AppContextValue {
  user: UserProfile | null;
  isLoading: boolean;
  error: string | null;
  refreshUser: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<UserProfile | null>>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadUser = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const me = await api.users.getMe();
      setUser(me);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Foydalanuvchi ma‘lumotlarini yuklashda xatolik yuz berdi.');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const tg = getTelegramWebApp();
    if (tg) {
      tg.ready();
      tg.expand();

      const isDark = tg.colorScheme === 'dark';
      document.documentElement.classList.toggle('dark', isDark);
      tg.setHeaderColor?.(isDark ? '#0b1120' : '#f8fafc');
      tg.setBackgroundColor?.(isDark ? '#0b1120' : '#f8fafc');
    } else if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      document.documentElement.classList.add('dark');
    }

    void loadUser();
  }, [loadUser]);

  if (isLoading) {
    return <SplashSkeleton />;
  }

  if (error || !user) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-5 text-center">
        <BrandLogo size="lg" />
        <div className="mt-6 w-full rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-heading text-lg font-bold text-slate-900 dark:text-white">
            Ulanishda xatolik
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {error ?? 'Ilovani Telegram bot orqali qayta ochib ko‘ring.'}
          </p>
          <Button
            onClick={() => void loadUser()}
            fullWidth
            className="mt-5"
          >
            <RefreshCw className="h-4 w-4 shrink-0" />
            Qayta urinish
          </Button>
        </div>
      </div>
    );
  }

  return (
    <AppContext.Provider
      value={{
        user,
        isLoading,
        error,
        refreshUser: loadUser,
        setUser,
      }}
    >
      <div className="mx-auto min-h-screen max-w-lg pb-[env(safe-area-inset-bottom)]">
        {children}
      </div>
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
