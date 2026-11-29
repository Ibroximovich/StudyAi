import type {
  AiExplainPayload,
  AiExplainResponse,
  AiQuota,
  BulkImportQuestionItem,
  BulkImportResponse,
  CreateDuelResponse,
  DuelHistoryItem,
  GetDuelResponse,
  MistakeItem,
  OnboardingPayload,
  PaymentHistoryItem,
  SelectPlanResponse,
  StartTestPayload,
  StartTestResponse,
  SubjectItem,
  SubjectTopicsResponse,
  SubmitDuelPayload,
  SubmitDuelResponse,
  SubmitTestPayload,
  SubmitTestResponse,
  SubscriptionPlan,
  UserProfile,
  UserStats,
} from '@/types/api';
import { getTelegramInitData } from './telegram';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '') ||
  'http://localhost:3001/api/v1';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const initData = getTelegramInitData();

  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (initData) {
    headers.set('x-telegram-init-data', initData);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Server bilan aloqa o‘rnatilmadi. Internet aloqangizni tekshiring.'
    );
  }

  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = (await response.json()) as ApiEnvelope<T>;
  } catch {
    payload = null;
  }

  if (!response.ok || !payload?.success) {
    const code =
      payload?.error?.code ??
      (response.status === 429 ? 'TOO_MANY_REQUESTS' : 'API_ERROR');
    const message =
      payload?.error?.message ??
      (response.status === 401
        ? 'Telegram sessiyasi tasdiqlanmadi. Ilovani Telegram orqali qayta oching.'
        : 'So‘rovni bajarishda xatolik yuz berdi.');

    throw new ApiError(response.status, code, message, payload?.error?.details);
  }

  return payload.data as T;
}

export const api = {
  users: {
    getMe: () => apiFetch<UserProfile>('/users/me'),
    onboarding: (body: OnboardingPayload) =>
      apiFetch<UserProfile>('/users/onboarding', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    getStats: () => apiFetch<UserStats>('/users/stats'),
  },
  subjects: {
    list: () => apiFetch<SubjectItem[]>('/subjects'),
    getTopics: (subjectId: string) =>
      apiFetch<SubjectTopicsResponse>(`/subjects/${subjectId}/topics`),
    adminImportQuestions: (questions: BulkImportQuestionItem[]) =>
      apiFetch<BulkImportResponse>('/subjects/admin/import-questions', {
        method: 'POST',
        body: JSON.stringify({ questions }),
      }),
  },
  tests: {
    start: (body: StartTestPayload) =>
      apiFetch<StartTestResponse>('/tests/start', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    submit: (sessionId: string, body: SubmitTestPayload) =>
      apiFetch<SubmitTestResponse>(`/tests/${sessionId}/submit`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    getMistakes: (subjectId?: string) =>
      apiFetch<MistakeItem[]>(
        subjectId
          ? `/tests/mistakes?subjectId=${encodeURIComponent(subjectId)}`
          : '/tests/mistakes'
      ),
  },
  ai: {
    getQuota: () => apiFetch<AiQuota>('/ai/quota'),
    explain: (body: AiExplainPayload) =>
      apiFetch<AiExplainResponse>('/ai/explain', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
  },
  payments: {
    getPlans: () => apiFetch<SubscriptionPlan[]>('/payments/plans'),
    selectPlan: (planId: string) =>
      apiFetch<SelectPlanResponse>('/payments/select-plan', {
        method: 'POST',
        body: JSON.stringify({ planId }),
      }),
    getMyHistory: () => apiFetch<PaymentHistoryItem[]>('/payments/my'),
  },
  duels: {
    create: (subjectSlug: string) =>
      apiFetch<CreateDuelResponse>('/duels', {
        method: 'POST',
        body: JSON.stringify({ subjectSlug }),
      }),
    getByCode: (code: string) =>
      apiFetch<GetDuelResponse>(`/duels/${encodeURIComponent(code)}`),
    submit: (code: string, body: SubmitDuelPayload) =>
      apiFetch<SubmitDuelResponse>(`/duels/${encodeURIComponent(code)}/submit`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    getMy: () => apiFetch<DuelHistoryItem[]>('/duels/my'),
  },
};
