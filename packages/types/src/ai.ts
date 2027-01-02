/** AI module contracts (W3) — shared by api (producer) and web/mobile (consumers). */

export const CoachAccessMode = {
  PREMIUM: "PREMIUM",
  COIN: "COIN",
  NONE: "NONE",
} as const;
export type CoachAccessMode =
  (typeof CoachAccessMode)[keyof typeof CoachAccessMode];

/** GET /v1/coach/access — whether the user may send a coach chat message. */
export interface CoachAccessDto {
  canChat: boolean;
  mode: CoachAccessMode;
  /** Machine reason when chat is unavailable (including rate-limited PREMIUM mode). */
  reason?: string;
  /** Coin cost per message (COIN path only; never shown on the chat page itself §4 #3). */
  chatCost?: number;
  /** Remaining free-coin messages today (COIN path only). */
  freeCoinMessagesRemainingToday?: number;
  /** Remaining messages in the rolling-24h premium limit (PREMIUM only; a message count, never coins §4 #3). */
  dailyMessagesRemaining?: number;
  /** Remaining generations in the rolling-30-day Premium chat limit. */
  monthlyMessagesRemaining?: number;
  /** First time both chat windows permit generation, or null when disabled by configuration. */
  retryAt?: string | null;
}

export const CoachConversationOriginType = {
  COMMUNITY_THREAD: "COMMUNITY_THREAD",
} as const;
export type CoachConversationOriginType =
  (typeof CoachConversationOriginType)[keyof typeof CoachConversationOriginType];

/** Structural provenance only; community content and identities are deliberately excluded. */
export interface CoachConversationOriginDto {
  type: CoachConversationOriginType;
  refId: string;
  meta: {
    intent: import("./forum.js").ForumCoachIntent;
    tagSlug: string;
  };
}

/** GET /v1/coach/conversations item — one chat thread. */
export interface CoachConversationDto {
  id: string;
  /** Derived from the first user message (no LLM). */
  title: string;
  lastMessageAt: string;
  messageCount: number;
  origin: CoachConversationOriginDto | null;
}

/** Additive conversation envelope returned by the paginated message endpoint. */
export interface CoachConversationMessagesDto {
  items: CoachMessageDto[];
  page: number;
  pageSize: number;
  total: number;
  origin: CoachConversationOriginDto | null;
  /** Null means there is no origin or its community source is no longer accessible. */
  communitySource: import("./forum.js").ForumCoachBridgeView | null;
}

export const CoachPersonalizationMode = {
  GROUNDED: "GROUNDED",
  NEEDS_INPUT: "NEEDS_INPUT",
} as const;
export type CoachPersonalizationMode =
  (typeof CoachPersonalizationMode)[keyof typeof CoachPersonalizationMode];

export const CoachPersonalizationSignal = {
  RECENT_SESSIONS: "RECENT_SESSIONS",
  TODAY_PLAN: "TODAY_PLAN",
  MOOD: "MOOD",
} as const;
export type CoachPersonalizationSignal =
  (typeof CoachPersonalizationSignal)[keyof typeof CoachPersonalizationSignal];

export const CoachIntent = {
  CHECK_IN: "CHECK_IN",
  PLAN: "PLAN",
  FOCUS: "FOCUS",
  PROCRASTINATION: "PROCRASTINATION",
  ANXIETY: "ANXIETY",
  PERFORMANCE: "PERFORMANCE",
  GOAL: "GOAL",
  PROGRESS: "PROGRESS",
  GENERAL: "GENERAL",
} as const;
export type CoachIntent = (typeof CoachIntent)[keyof typeof CoachIntent];

export const CoachTone = {
  GENTLE: "GENTLE",
  WARM: "WARM",
  DIRECT: "DIRECT",
  CELEBRATORY: "CELEBRATORY",
} as const;
export type CoachTone = (typeof CoachTone)[keyof typeof CoachTone];

export const CoachTurnMode = {
  ANSWER: "ANSWER",
  CLARIFY: "CLARIFY",
  CALIBRATE: "CALIBRATE",
  SAFETY: "SAFETY",
} as const;
export type CoachTurnMode =
  (typeof CoachTurnMode)[keyof typeof CoachTurnMode];

export const CoachEvidenceType = {
  TODAY_FOCUS: "TODAY_FOCUS",
  TODAY_PLAN: "TODAY_PLAN",
  RECENT_RHYTHM: "RECENT_RHYTHM",
  LONG_TERM_RHYTHM: "LONG_TERM_RHYTHM",
  STREAK: "STREAK",
  MOOD: "MOOD",
  MOCK_PERFORMANCE: "MOCK_PERFORMANCE",
  GOAL: "GOAL",
  ACTION_OUTCOME: "ACTION_OUTCOME",
  /** Lowest normalized mock averages (the analysis focus ranking). */
  WEAK_SUBJECTS: "WEAK_SUBJECTS",
  /** Mistake-notebook topics that keep repeating, plus cards due for review. */
  NOTEBOOK_TOPICS: "NOTEBOOK_TOPICS",
  /** Last completed week's study minutes by subject. */
  SUBJECT_BALANCE: "SUBJECT_BALANCE",
  /** Last completed week's planned vs completed tasks. */
  PLAN_FOLLOW_THROUGH: "PLAN_FOLLOW_THROUGH",
  /** Coarse exam proximity from the verified calendar; never a date or day count (§4 #1). */
  EXAM_PHASE: "EXAM_PHASE",
} as const;
export type CoachEvidenceType =
  (typeof CoachEvidenceType)[keyof typeof CoachEvidenceType];

/** Backend-localized evidence shown by the transparent “Neye göre?” surface. */
export interface CoachUsedEvidenceDto {
  type: CoachEvidenceType;
  summary: string;
  observedAt: string;
}

/** PII-minimal snapshot that was available while one coach reply was generated. */
export interface CoachPersonalizationDto {
  mode: CoachPersonalizationMode;
  examType: string | null;
  moodLevel: number | null;
  recentSessions: {
    count7d: number;
    focusMinutes7d: number;
    subjects: string[];
  } | null;
  todayPlan: { total: number; done: number } | null;
  /** Signals actually surfaced in the visible reply, not merely available to the model. */
  usedSignals?: CoachPersonalizationSignal[];
  /** Additive Mentor V2 trace; absent on legacy replies. */
  strategyVersion?: string;
  intent?: CoachIntent;
  tone?: CoachTone;
  usedEvidence?: CoachUsedEvidenceDto[];
}

export const CoachActionType = {
  CREATE_PLAN_TASK: "CREATE_PLAN_TASK",
  OPEN_PLAN_ADAPTATION: "OPEN_PLAN_ADAPTATION",
  START_PLAN_SESSION: "START_PLAN_SESSION",
  NAVIGATE: "NAVIGATE",
} as const;
export type CoachActionType =
  (typeof CoachActionType)[keyof typeof CoachActionType];

export const CoachActionStatus = {
  PROPOSED: "PROPOSED",
  ACCEPTED: "ACCEPTED",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
} as const;
export type CoachActionStatus =
  (typeof CoachActionStatus)[keyof typeof CoachActionStatus];

export type CoachActionDto =
  | {
      type: typeof CoachActionType.CREATE_PLAN_TASK;
      label: string;
      payload: { title: string; subject: string | null; taskDate?: string };
    }
  | {
      type: typeof CoachActionType.OPEN_PLAN_ADAPTATION;
      label: string;
      payload: {
        source: "PLAN" | "MOOD" | "SESSION";
        sessionId?: string;
      };
    }
  | {
      type: typeof CoachActionType.START_PLAN_SESSION;
      label: string;
      payload: { planTaskId: string };
    }
  | {
      type: typeof CoachActionType.NAVIGATE;
      label: string;
      payload: { destination: "ANALYSIS" | "MOOD" | "GOAL" };
    };

export interface CoachActionResultDto {
  action: CoachActionDto;
  status: CoachActionStatus;
  resultRefId: string | null;
  /** Actual accepted session, including idempotent retries. */
  session?: import("./coaching.js").StudySessionDto;
}

/** POST /v1/coach/chat response (no coin fields in the chat zone §4 #3). */
export interface CoachChatReplyDto {
  reply: string;
  model: string;
  /** Thread this exchange belongs to — new when the request omitted `conversationId`. */
  conversationId: string;
  /** Persisted COACH row identity; enables feedback/action without re-fetching history. */
  coachMessageId?: string;
  sources: { title: string; slug: string; url: string }[];
  /** Authoritative exam-date card; critical facts are never repeated in reply text. */
  officialCountdown?: import("./coaching.js").CountdownDto;
  /** Optional coach-suggested plan task — FE renders a "Plana ekle" card (user confirms; AI never writes). */
  suggestedTask?: { title: string; subject: string | null };
  /** Ephemeral follow-up question chips (max 3) — never persisted; only on the live reply. */
  followUps?: string[];
  /** Context snapshot available to the coach for this reply; persisted for transparent reloads. */
  personalization?: CoachPersonalizationDto;
  action?: CoachActionDto;
  actionStatus?: CoachActionStatus;
}

/**
 * POST /v1/coach/chat/stream SSE event payloads: text `delta`s while generating, exactly one
 * terminal `done` (full reply + sources) or `error` (localized ApiError shape).
 */
export type CoachChatStreamEvent =
  | { delta: string }
  | { done: CoachChatReplyDto }
  | { error: { code: string; message: string } };

/** coach_messages.role — who authored a persisted chat message. */
export const CoachMessageRole = {
  USER: "USER",
  COACH: "COACH",
} as const;
export type CoachMessageRole =
  (typeof CoachMessageRole)[keyof typeof CoachMessageRole];

/** GET /v1/coach/messages item — one persisted chat message (single rolling conversation). */
export interface CoachMessageDto {
  id: string;
  role: CoachMessageRole;
  content: string;
  /** RAG source chips on COACH rows; empty on USER rows. */
  sources: { title: string; slug: string; url: string }[];
  /** User rating on a COACH row: 1 = 👍, -1 = 👎, null = none. */
  feedback: number | null;
  /** Persisted coach plan-task suggestion on a COACH row (survives reload). */
  suggestedTask?: { title: string; subject: string | null };
  createdAt: string;
  /** Persisted authoritative exam-date card for deterministic replies. */
  officialCountdown?: import("./coaching.js").CountdownDto;
  /** Context snapshot available when this COACH row was generated. */
  personalization?: CoachPersonalizationDto;
  action?: CoachActionDto;
  actionStatus?: CoachActionStatus;
}

export const CoachCalibrationStatus = {
  NOT_STARTED: "NOT_STARTED",
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  SKIPPED: "SKIPPED",
} as const;
export type CoachCalibrationStatus =
  (typeof CoachCalibrationStatus)[keyof typeof CoachCalibrationStatus];

export const CoachMemoryConsent = {
  PENDING: "PENDING",
  GRANTED: "GRANTED",
  DECLINED: "DECLINED",
} as const;
export type CoachMemoryConsent =
  (typeof CoachMemoryConsent)[keyof typeof CoachMemoryConsent];

export const CoachSupportPreference = {
  EMOTIONAL: "EMOTIONAL",
  BALANCED: "BALANCED",
  ACTION: "ACTION",
} as const;
export type CoachSupportPreference =
  (typeof CoachSupportPreference)[keyof typeof CoachSupportPreference];

export const CoachDirectnessPreference = {
  GENTLE: "GENTLE",
  BALANCED: "BALANCED",
  DIRECT: "DIRECT",
} as const;
export type CoachDirectnessPreference =
  (typeof CoachDirectnessPreference)[keyof typeof CoachDirectnessPreference];

export interface CoachProfileDto {
  calibrationStatus: CoachCalibrationStatus;
  memoryConsent: CoachMemoryConsent;
  supportPreference: CoachSupportPreference | null;
  directnessPreference: CoachDirectnessPreference | null;
  updatedAt: string;
}

export const CoachMemoryFactKey = {
  STUDY_TIME: "STUDY_TIME",
  RESPONSE_PREFERENCE: "RESPONSE_PREFERENCE",
  CHALLENGE_CATEGORY: "CHALLENGE_CATEGORY",
  PRIORITY_SUBJECT: "PRIORITY_SUBJECT",
} as const;
export type CoachMemoryFactKey =
  (typeof CoachMemoryFactKey)[keyof typeof CoachMemoryFactKey];

export const CoachMemoryFactSource = {
  CHAT: "CHAT",
  USER_EDIT: "USER_EDIT",
} as const;
export type CoachMemoryFactSource =
  (typeof CoachMemoryFactSource)[keyof typeof CoachMemoryFactSource];

export interface CoachMemoryFactDto {
  id: string;
  key: CoachMemoryFactKey;
  /** Structured normalized value; never a stored quote or free-form confession. */
  value: string;
  source: CoachMemoryFactSource;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** GET /v1/coach/memory — legacy saved summary; automatic generation is disabled. */
export interface CoachMemoryDto {
  summary: string;
  updatedAt: string;
}

/** One time-window's aggregate AI usage (admin cost dashboard). Cost is micro-USD. */
export interface AiCostWindowDto {
  costMicros: number;
  calls: number;
  promptTokens: number;
  completionTokens: number;
}

/** GET /v1/admin/metrics/coach-feedback — coach reply satisfaction (Dilim 6 signal → admin report). */
export interface AdminCoachFeedbackDto {
  /** 👍 count on coach replies (all-time). */
  up: number;
  /** 👎 count on coach replies (all-time). */
  down: number;
  /** Total rated coach replies (up + down). */
  rated: number;
  /** up / (up + down); null when nothing has been rated yet. */
  satisfactionRate: number | null;
  /** Most recent 👎 replies with the question that prompted each (admin-only free text). */
  downrated: {
    id: string;
    userId: string;
    question: string | null;
    reply: string;
    createdAt: string;
  }[];
  breakdowns: Record<
    "strategyVersion" | "intent" | "tone" | "actionStatus",
    {
      value: string;
      up: number;
      down: number;
      rated: number;
      satisfactionRate: number | null;
    }[]
  >;
  generatedAt: string;
}

/** GET /v1/admin/metrics/ai — LLM cost visibility (§7). All windows are rolling from now. */
export interface AdminAiCostDto {
  /** Rolling windows: last 24h / 7d / 30d. */
  windows: { d1: AiCostWindowDto; d7: AiCostWindowDto; d30: AiCostWindowDto };
  /** Per-model breakdown over the last 30d, highest cost first. */
  byModel: (AiCostWindowDto & { model: string })[];
  /** Per-feature breakdown over the last 30d (chat/vision/...), highest cost first. */
  byFeature: (AiCostWindowDto & { feature: string })[];
  /** Top spenders over the last 30d (admin-only PII). */
  topSpenders: {
    userId: string;
    email: string;
    displayName: string;
    costMicros: number;
    calls: number;
  }[];
  /** Monthly budget guard status (calendar-month; capMicros 0 = no cap). */
  budget: { capMicros: number; spentMicros: number; exceeded: boolean };
  generatedAt: string;
}

/**
 * POST /v1/coach/mood-reflection response — premium AI-adaptive reflection on today's mood
 * (§4 #5 premium-only; warm/short coaching, never official info §4 #1).
 */
export interface MoodReflectionDto {
  reflection: string;
  model: string;
}

/**
 * POST /v1/coach/session-reflection response — premium AI reflection on a finalized study session
 * after micro check-in (§4 #5 premium-only; warm/short, never official info §4 #1).
 * `model` is "cache" on a hit.
 */
export interface SessionReflectionDto {
  reflection: string;
  model: string;
  /** Plan-task suggestion extracted from the reflection (user confirms via /plan?add=1). */
  suggestedTask?: { title: string; subject: string | null };
}

/**
 * POST /v1/coach/plan-draft response — a clamped 7-day plan PREVIEW (§4 #5 premium-only).
 * Never persisted; the user confirms in the FE and tasks are written via POST /v1/plan-tasks/bulk.
 */
export interface CoachPlanDraftDto {
  days: { date: string; tasks: { title: string; subject: string | null }[] }[];
  model: string;
}

/**
 * POST /v1/coach/daily-greeting response — premium proactive daily greeting on the /coach hub
 * (§4 #5 premium-only; cached per user+day, `model` is "cache" on a hit).
 */
export interface DailyGreetingDto {
  greeting: string;
  model: string;
}

/**
 * POST /v1/coach/vision-note response — premium AI motivation note grounded on the user's vision
 * board (goal + city + "why") + PII-free context (§4 #5 premium-only; never official info §4 #1).
 */
export interface VisionNoteDto {
  note: string;
  model: string;
}

/**
 * POST /v1/coach/ghost-narration response — premium AI narration of the user's progress vs their
 * own past (§4 #5 premium-only; warm/short, never official info §4 #1). `model` is "cache" on a hit.
 */
export interface GhostNarrationDto {
  narration: string;
  model: string;
}

/** GET /v1/coach/photo-access — premium photo categorize gate. */
export interface PhotoAccessDto {
  canCategorize: boolean;
  reason?: string;
  monthlyLimit?: number;
  remainingThisMonth?: number;
}

/** POST /v1/mock-exams/photo-upload-url response. */
export interface PhotoUploadUrlDto {
  uploadUrl: string;
  key: string;
  expiresAt: string;
  maxBytes: number;
}

/** POST /v1/mock-exams/{id}/categorize-photo response — classification only (§4 #2). */
export interface CategorizePhotoResultDto {
  subjectRefs: { slug: string; name: string }[];
  topicRefs: {
    slug: string;
    name: string;
    subjectSlug: string;
    subjectName: string;
  }[];
}

/** Premium weekly coach narration plus deterministic plan-task prefill. */
export interface WeeklyReviewNarrationDto {
  narration: string;
  model: string;
  suggestedTask: { subjectRef: string | null; title: string };
}
