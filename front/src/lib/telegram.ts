export interface TelegramWebApp {
  initData: string;
  initDataUnsafe?: {
    start_param?: string;
    user?: {
      id: number;
      first_name: string;
      last_name?: string;
      username?: string;
      language_code?: string;
    };
  };
  colorScheme?: 'light' | 'dark';
  themeParams?: {
    bg_color?: string;
    text_color?: string;
    hint_color?: string;
    link_color?: string;
    button_color?: string;
    button_text_color?: string;
    secondary_bg_color?: string;
  };
  ready: () => void;
  expand: () => void;
  close: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  openTelegramLink?: (url: string) => void;
  BackButton?: {
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
  };
  HapticFeedback?: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
    selectionChanged: () => void;
  };
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function getTelegramWebApp(): TelegramWebApp | null {
  if (typeof window === 'undefined') return null;
  return window.Telegram?.WebApp ?? null;
}

export function getTelegramInitData(): string {
  const tg = getTelegramWebApp();
  if (tg?.initData && tg.initData.trim().length > 0) {
    return tg.initData;
  }
  return '';
}

export function triggerHaptic(
  type: 'light' | 'medium' | 'success' | 'error' | 'selection'
): void {
  const tg = getTelegramWebApp();
  if (!tg?.HapticFeedback) return;

  if (type === 'selection') {
    tg.HapticFeedback.selectionChanged();
  } else if (type === 'success' || type === 'error') {
    tg.HapticFeedback.notificationOccurred(type);
  } else {
    tg.HapticFeedback.impactOccurred(type);
  }
}

export function openTelegramBotChat(): void {
  const tg = getTelegramWebApp();
  const botUsername = process.env.NEXT_PUBLIC_BOT_USERNAME || 'StudyAIBot';
  const url = `https://t.me/${botUsername}`;

  if (tg?.openTelegramLink) {
    tg.openTelegramLink(url);
    tg.close();
  } else if (tg?.close) {
    tg.close();
  } else if (typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

export function shareDuelViaTelegram(shareUrl: string, subjectTitle: string): void {
  const text = `⚔️ Meni StudyAI da "${subjectTitle}" bo‘yicha 10 ta DTM savolida yengib ko‘r! G‘olibga +50 XP 🏆`;
  const telegramShareUrl = `https://t.me/share/url?url=${encodeURIComponent(
    shareUrl
  )}&text=${encodeURIComponent(text)}`;

  const tg = getTelegramWebApp();
  if (tg?.openTelegramLink) {
    tg.openTelegramLink(telegramShareUrl);
  } else if (typeof window !== 'undefined') {
    window.open(telegramShareUrl, '_blank', 'noopener,noreferrer');
  }
}
