export type UserRole = 'USER' | 'ADMIN';
export type SubscriptionTier = 'FREE' | 'PRO';
export type SubjectCategory = 'MANDATORY' | 'MAJOR';
export type QuestionOption = 'A' | 'B' | 'C' | 'D';
export type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD';
export type TestMode = 'DAILY_SPRINT' | 'TOPIC_PRACTICE' | 'MISTAKE_REVIEW';
export type PaymentStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface UserProfile {
  id: string;
  telegramId: string;
  username: string | null;
  firstName: string;
  lastName: string | null;
  languageCode: string;
  role: UserRole;
  subscriptionTier: SubscriptionTier;
  proExpiresAt: string | null;
  isOnboarded: boolean;
  targetUniversity: string | null;
  targetFaculty: string | null;
  targetScore: number | null;
  firstMajorSubjectId: string | null;
  secondMajorSubjectId: string | null;
  currentStreak: number;
  longestStreak: number;
  totalXp: number;
  dailyAiCount: number;
}

export interface OnboardingPayload {
  firstMajorSubjectId: string;
  secondMajorSubjectId: string;
  targetUniversity: string;
  targetFaculty?: string;
  targetScore: number;
}

export interface RecentSessionItem {
  id: string;
  mode: TestMode;
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  score: number;
  xpEarned: number;
  completedAt: string | null;
  subject: {
    id: string;
    nameUz: string;
    icon: string | null;
  } | null;
}

export interface UserStats {
  currentStreak: number;
  longestStreak: number;
  totalXp: number;
  subscriptionTier: SubscriptionTier;
  proExpiresAt: string | null;
  completedSessionsCount: number;
  totalAnswered: number;
  totalCorrect: number;
  accuracyPercent: number;
  unresolvedMistakesCount: number;
  recentSessions: RecentSessionItem[];
}

export interface SubjectItem {
  id: string;
  slug: string;
  nameUz: string;
  nameRu: string | null;
  description: string | null;
  icon: string | null;
  category: SubjectCategory;
  sortOrder: number;
}

export interface TopicItem {
  id: string;
  slug: string;
  titleUz: string;
  titleRu: string | null;
  summary: string | null;
  isProOnly: boolean;
  locked: boolean;
  sortOrder: number;
  questionsCount: number;
}

export interface SubjectTopicsResponse {
  subject: {
    id: string;
    slug: string;
    nameUz: string;
    category: SubjectCategory;
  };
  topics: TopicItem[];
}

export interface TestQuestion {
  id: string;
  subjectId: string;
  topicId: string | null;
  text: string;
  imageUrl: string | null;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  difficulty: DifficultyLevel;
  dtmYear: number | null;
}

export interface StartTestPayload {
  mode: TestMode;
  subjectId?: string;
  topicId?: string;
  questionCount?: number;
}

export interface StartTestResponse {
  session: {
    id: string;
    mode: TestMode;
    status: string;
    totalQuestions: number;
    timeLimitSeconds: number | null;
    startedAt: string;
  };
  questions: TestQuestion[];
}

export interface SubmitAnswerInput {
  questionId: string;
  selectedOption: QuestionOption | null;
  timeSpentSeconds?: number;
}

export interface SubmitTestPayload {
  answers: SubmitAnswerInput[];
  durationSeconds?: number;
}

export interface TestResultItem {
  questionId: string;
  selectedOption: QuestionOption | null;
  correctOption: QuestionOption;
  isCorrect: boolean;
  explanation: string | null;
}

export interface SubmitTestResponse {
  session: {
    id: string;
    mode: TestMode;
    totalQuestions: number;
    correctCount: number;
    wrongCount: number;
    score: number;
    xpEarned: number;
    durationSeconds: number | null;
    completedAt: string | null;
  };
  userProgress: {
    currentStreak: number;
    longestStreak: number;
    totalXp: number;
  };
  results: TestResultItem[];
}

export interface MistakeItem {
  id: string;
  wrongCount: number;
  lastWrongAt: string;
  question: {
    id: string;
    text: string;
    imageUrl: string | null;
    optionA: string;
    optionB: string;
    optionC: string;
    optionD: string;
    correctOption: QuestionOption;
    explanation: string | null;
    difficulty: DifficultyLevel;
    subject: {
      id: string;
      nameUz: string;
      icon: string | null;
    };
    topic: {
      id: string;
      titleUz: string;
    } | null;
  };
}

export interface AiQuota {
  subscriptionTier: SubscriptionTier;
  isPro: boolean;
  dailyLimit: number | null;
  usedToday: number;
  remainingToday: number | null;
  resetAt: string | null;
}

export interface AiExplainPayload {
  questionId: string;
  selectedOption?: QuestionOption;
}

export interface AiExplainResponse {
  questionId: string;
  selectedOption: QuestionOption | null;
  correctOption: QuestionOption;
  explanation: string;
  cached: boolean;
  model: string;
  quota: AiQuota;
}

export interface SubscriptionPlan {
  id: string;
  code: string;
  nameUz: string;
  description: string | null;
  priceUzs: number;
  durationDays: number;
}

export interface SelectPlanResponse {
  paymentRequest: {
    id: string;
    amountUzs: number;
    status: PaymentStatus;
    createdAt: string;
    plan: {
      id: string;
      code: string;
      nameUz: string;
      durationDays: number;
    };
  };
  card: {
    number: string;
    holder: string;
  };
}

export interface PaymentHistoryItem {
  id: string;
  amountUzs: number;
  status: PaymentStatus;
  receiptFileId: string | null;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  plan: {
    id: string;
    code: string;
    nameUz: string;
    durationDays: number;
  };
}

export interface BulkImportQuestionItem {
  subjectSlug: string;
  topicTitle: string;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: QuestionOption;
  explanation?: string;
  difficulty?: DifficultyLevel;
  isProOnly?: boolean;
  dtmYear?: number;
}

export interface BulkImportResponse {
  importedCount: number;
  createdTopicsCount: number;
}

export type DuelStatus = 'WAITING' | 'IN_PROGRESS' | 'COMPLETED';

export interface DuelParticipant {
  id: string;
  firstName: string;
  lastName?: string | null;
  username: string | null;
}

export interface DuelQuestion extends TestQuestion {
  correctOption?: QuestionOption;
  explanation?: string | null;
}

export interface CreateDuelResponse {
  duel: {
    id: string;
    code: string;
    subjectSlug: string;
    subjectTitle: string;
    status: DuelStatus;
    createdAt: string;
  };
  questions: TestQuestion[];
  shareUrl: string;
}

export interface GetDuelResponse {
  duel: {
    id: string;
    code: string;
    subjectSlug: string;
    subjectTitle: string;
    totalQuestions: number;
    status: DuelStatus;
    winnerId: string | null;
    createdAt: string;
    isCreator: boolean;
    creator: DuelParticipant;
    creatorScore: number | null;
    creatorTimeSec: number | null;
    creatorCompleted: boolean;
    opponent: DuelParticipant | null;
    opponentScore: number | null;
    opponentTimeSec: number | null;
    opponentCompleted: boolean;
  };
  questions: DuelQuestion[];
  shareUrl: string;
}

export interface SubmitDuelPayload {
  answers: Array<{
    questionId: string;
    selectedOption: QuestionOption | null;
  }>;
  timeSec: number;
}

export interface SubmitDuelResponse {
  duel: {
    id: string;
    code: string;
    subjectTitle: string;
    totalQuestions: number;
    status: DuelStatus;
    winnerId: string | null;
    creatorScore: number | null;
    creatorTimeSec: number | null;
    creatorCompleted: boolean;
    opponentScore: number | null;
    opponentTimeSec: number | null;
    opponentCompleted: boolean;
  };
  yourScore: number;
  xpAwarded: number;
  results: TestResultItem[];
}

export interface DuelHistoryItem {
  id: string;
  code: string;
  subjectSlug: string;
  subjectTitle: string;
  status: DuelStatus;
  winnerId: string | null;
  creatorId: string;
  creatorScore: number | null;
  creatorTimeSec: number | null;
  creatorCompleted: boolean;
  opponentId: string | null;
  opponentScore: number | null;
  opponentTimeSec: number | null;
  opponentCompleted: boolean;
  createdAt: string;
  creator: DuelParticipant;
  opponent: DuelParticipant | null;
}
