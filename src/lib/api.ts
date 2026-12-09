import type {
  AuthResponse,
  AvailabilitySchedule,
  CodeExecutionResult,
  CodeSnapshot,
  ConnectionRequestRecord,
  ConversationSummary,
  DashboardResponse,
  MentorDirectoryItem,
  MentorshipRecord,
  NotificationItem,
  PartnerUser,
  Session,
  SessionMessage,
  SupportedLanguageInfo,
  User,
  UserLookupResponse,
  UserRole,
} from "./types";

export type { AuthResponse, User };

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export const SOCKET_URL = (
  process.env.NEXT_PUBLIC_SOCKET_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:5000"
)
  .trim()
  .replace(/\/+$/, "");

if (
  typeof window !== "undefined" &&
  /\.vercel\.app$/i.test(new URL(SOCKET_URL, window.location.origin).hostname)
) {
  console.error(
    "[MentorHub Socket Config Error] NEXT_PUBLIC_SOCKET_URL resolved to a Vercel serverless origin (" +
      SOCKET_URL +
      "). Set NEXT_PUBLIC_SOCKET_URL to your Render backend URL."
  );
}

export const AUTH_EXPIRED_EVENT = "mentorhub-auth-expired";

function getRequestBaseUrl(): string {
  // Use same-origin Next.js API proxy in the browser so HTTP-only cookies are 100% first-party on mobile (iOS Safari / Android Chrome)
  if (typeof window !== "undefined") {
    return "";
  }
  return API_URL.replace(/\/+$/, "");
}

interface ApiErrorResponse {
  message?: string;
  success?: boolean;
}

export class ApiError extends Error {
  status: number;
  isEndpointMissing: boolean;
  isNetworkError: boolean;

  constructor(
    message: string,
    status: number,
    options?: { isNetworkError?: boolean }
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.isEndpointMissing = status === 404 || status === 405 || status === 501;
    this.isNetworkError = Boolean(options?.isNetworkError);
  }
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${getRequestBaseUrl()}${endpoint}`, {
      ...options,
      credentials: "include",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
  } catch (err) {
    throw new ApiError(
      err instanceof Error
        ? `Unable to reach backend (${err.message}).`
        : "Unable to connect to the backend server.",
      0,
      { isNetworkError: true }
    );
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (
      response.status === 401 &&
      typeof window !== "undefined" &&
      !endpoint.startsWith("/api/auth/login") &&
      !endpoint.startsWith("/api/auth/register")
    ) {
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
    const errorData = data as ApiErrorResponse;
    throw new ApiError(
      errorData.message || `Request failed with status ${response.status}.`,
      response.status
    );
  }

  return data as T;
}

export const authApi = {
  getStatus: () =>
    apiRequest<{
      success: boolean;
      mentorAvailable: boolean;
      studentAvailable: boolean;
      mentorCount?: number;
      studentCount?: number;
    }>("/api/auth/status"),

  login: (payload: { email: string; password: string }) =>
    apiRequest<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    role?: UserRole;
  }) =>
    apiRequest<AuthResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  logout: () =>
    apiRequest<{ success: boolean; message: string }>("/api/auth/logout", {
      method: "POST",
    }),

  getMe: () => apiRequest<{ success: boolean; user: User }>("/api/auth/me"),

  getSocketToken: () =>
    apiRequest<{ success: boolean; socketToken: string }>(
      "/api/auth/socket-token"
    ),
};

export interface ProfileUpdatePayload {
  fullName?: string;
  bio?: string | null;
  avatarUrl?: string | null;
  skills?: string[];
  headline?: string | null;
  education?: string | null;
  interests?: string[];
  learningGoals?: string | null;
  experienceYears?: number | null;
  expertise?: string[];
  availabilityStatus?: string;
  availabilitySchedule?: AvailabilitySchedule | null;
  sessionDurationMinutes?: number;
}

export const profileApi = {
  getMe: () =>
    apiRequest<{ success: boolean; user: User }>("/api/profile/me"),

  updateMe: (payload: ProfileUpdatePayload) =>
    apiRequest<{ success: boolean; message: string; user: User }>(
      "/api/profile/me",
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      }
    ),

  getPartner: () =>
    apiRequest<{
      success: boolean;
      partner: PartnerUser | null;
      partners?: PartnerUser[];
      message?: string;
    }>("/api/profile/partner"),
};

export const mentorsApi = {
  list: (params?: {
    search?: string;
    skill?: string;
    expertise?: string;
    availability?: string;
    sort?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.skill) qs.set("skill", params.skill);
    if (params?.expertise) qs.set("expertise", params.expertise);
    if (params?.availability) qs.set("availability", params.availability);
    if (params?.sort) qs.set("sort", params.sort);
    const queryStr = qs.toString();
    return apiRequest<{ success: boolean; mentors: MentorDirectoryItem[] }>(
      `/api/mentors${queryStr ? `?${queryStr}` : ""}`
    );
  },

  getById: (id: string) =>
    apiRequest<{ success: boolean; mentor: MentorDirectoryItem }>(
      `/api/mentors/${encodeURIComponent(id)}`
    ),
};

export const mentorshipsApi = {
  request: (payload: { mentorId: string; note?: string }) =>
    apiRequest<{
      success: boolean;
      message: string;
      mentorship: MentorshipRecord;
    }>("/api/mentorships/request", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getMy: () =>
    apiRequest<{
      success: boolean;
      activeMentorship?: MentorshipRecord | null;
      requests?: MentorshipRecord[];
      activeStudents?: MentorshipRecord[];
      pendingRequests?: MentorshipRecord[];
      pastMentorships?: MentorshipRecord[];
    }>("/api/mentorships/my"),

  accept: (id: string) =>
    apiRequest<{
      success: boolean;
      message: string;
      mentorship: MentorshipRecord;
    }>(`/api/mentorships/${encodeURIComponent(id)}/accept`, {
      method: "PATCH",
    }),

  reject: (id: string) =>
    apiRequest<{
      success: boolean;
      message: string;
      mentorship: MentorshipRecord;
    }>(`/api/mentorships/${encodeURIComponent(id)}/reject`, {
      method: "PATCH",
    }),

  getStudentDetail: (studentId: string) =>
    apiRequest<{
      success: boolean;
      mentorship: MentorshipRecord;
      student: PartnerUser;
      sessions: Session[];
    }>(`/api/mentorships/students/${encodeURIComponent(studentId)}`),
};

export const sessionsApi = {
  getMySessions: async (studentId?: string): Promise<Session[]> => {
    const qs = studentId ? `?studentId=${encodeURIComponent(studentId)}` : "";
    const res = await apiRequest<{ success: boolean; sessions: Session[] }>(
      `/api/sessions/my${qs}`
    );
    return res.sessions || [];
  },

  getById: async (sessionId: string): Promise<Session> => {
    const res = await apiRequest<{ success: boolean; session: Session }>(
      `/api/sessions/${encodeURIComponent(sessionId)}`
    );
    return res.session;
  },

  createSession: async (payload: {
    title: string;
    studentId: string;
    topic?: string;
    scheduledAt?: string;
  }): Promise<Session> => {
    const res = await apiRequest<{
      success: boolean;
      message: string;
      session: Session;
    }>("/api/sessions", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return res.session;
  },

  joinSession: async (payload: { joinCode: string }): Promise<Session> => {
    const res = await apiRequest<{
      success: boolean;
      message: string;
      session: Session;
    }>("/api/sessions/join", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return res.session;
  },

  endSession: async (sessionId: string): Promise<Session> => {
    const res = await apiRequest<{
      success: boolean;
      message: string;
      session: Session;
    }>(`/api/sessions/${encodeURIComponent(sessionId)}/end`, {
      method: "PATCH",
    });
    return res.session;
  },

  getSessionMessages: async (sessionId: string): Promise<SessionMessage[]> => {
    const res = await apiRequest<{
      success: boolean;
      messages: SessionMessage[];
    }>(`/api/sessions/${encodeURIComponent(sessionId)}/messages`);
    return res.messages || [];
  },

  sendSessionMessage: async (
    sessionId: string,
    content: string
  ): Promise<SessionMessage> => {
    const res = await apiRequest<{
      success: boolean;
      message: SessionMessage;
    }>(`/api/sessions/${encodeURIComponent(sessionId)}/messages`, {
      method: "POST",
      body: JSON.stringify({ content }),
    });
    return res.message;
  },

  createSnapshot: async (
    sessionId: string,
    payload: { code: string; language: string; label?: string }
  ): Promise<CodeSnapshot> => {
    const res = await apiRequest<{
      success: boolean;
      snapshot: CodeSnapshot;
    }>(`/api/sessions/${encodeURIComponent(sessionId)}/snapshots`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return res.snapshot;
  },

  executeCode: async (
    sessionId: string,
    payload: { language: string; code: string; stdin?: string }
  ): Promise<CodeExecutionResult> => {
    const res = await apiRequest<{
      success: boolean;
      execution: CodeExecutionResult;
    }>(`/api/sessions/${encodeURIComponent(sessionId)}/execute`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return res.execution;
  },

  getIceServers: async (sessionId: string) =>
    apiRequest<{
      success: boolean;
      iceServers: RTCIceServer[];
      turnConfigured: boolean;
      turnProvider?: string;
      iceTransportPolicy?: RTCIceTransportPolicy;
    }>(`/api/sessions/${encodeURIComponent(sessionId)}/ice-servers`),
};

export const executionApi = {
  getLanguages: () =>
    apiRequest<{
      success: boolean;
      providerReachable: boolean;
      provider: string;
      languages: SupportedLanguageInfo[];
    }>("/api/execution/languages"),
};

export const messagesApi = {
  getConversations: () =>
    apiRequest<{
      success: boolean;
      conversations: ConversationSummary[];
    }>("/api/messages/conversations"),

  getDirectMessages: (partnerId?: string) => {
    const qs = partnerId ? `?partnerId=${encodeURIComponent(partnerId)}` : "";
    return apiRequest<{
      success: boolean;
      partner: PartnerUser | null;
      messages: SessionMessage[];
    }>(`/api/messages${qs}`);
  },

  sendDirectMessage: (payload: { receiverId: string; content: string }) =>
    apiRequest<{ success: boolean; message: SessionMessage }>("/api/messages", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export const notificationsApi = {
  getAll: () =>
    apiRequest<{
      success: boolean;
      notifications: NotificationItem[];
      unreadCount: number;
    }>("/api/notifications"),

  markRead: (id: string) =>
    apiRequest<{ success: boolean; notification: NotificationItem }>(
      `/api/notifications/${encodeURIComponent(id)}/read`,
      { method: "PATCH" }
    ),

  markAllRead: () =>
    apiRequest<{ success: boolean; message: string }>(
      "/api/notifications/read-all",
      { method: "PATCH" }
    ),
};

export const dashboardApi = {
  getDashboard: () => apiRequest<DashboardResponse>("/api/dashboard"),
};

export const usersApi = {
  lookupByPublicId: (publicId: string) =>
    apiRequest<UserLookupResponse>(
      `/api/users/lookup/${encodeURIComponent(publicId.trim().toUpperCase())}`
    ),
};

export const connectionsApi = {
  request: (payload: { publicId?: string; targetUserId?: string; note?: string }) =>
    apiRequest<{
      success: boolean;
      alreadyPendingFromOtherParty?: boolean;
      message: string;
      connectionRequest: ConnectionRequestRecord;
    }>("/api/connections/request", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getMy: () =>
    apiRequest<{
      success: boolean;
      incomingRequests: ConnectionRequestRecord[];
      outgoingRequests: ConnectionRequestRecord[];
      activeRelationship: MentorshipRecord | null;
      activeStudents: MentorshipRecord[];
    }>("/api/connections/my"),

  getReceived: (status?: string) => {
    const qs = status ? `?status=${encodeURIComponent(status)}` : "";
    return apiRequest<{
      success: boolean;
      requests: ConnectionRequestRecord[];
    }>(`/api/connections/received${qs}`);
  },

  getSent: (status?: string) => {
    const qs = status ? `?status=${encodeURIComponent(status)}` : "";
    return apiRequest<{
      success: boolean;
      requests: ConnectionRequestRecord[];
    }>(`/api/connections/sent${qs}`);
  },

  accept: (id: string) =>
    apiRequest<{
      success: boolean;
      message: string;
      connectionRequest: ConnectionRequestRecord;
      mentorship: MentorshipRecord;
    }>(`/api/connections/${encodeURIComponent(id)}/accept`, {
      method: "PATCH",
    }),

  reject: (id: string) =>
    apiRequest<{
      success: boolean;
      message: string;
      connectionRequest: ConnectionRequestRecord;
    }>(`/api/connections/${encodeURIComponent(id)}/reject`, {
      method: "PATCH",
    }),

  cancel: (id: string) =>
    apiRequest<{
      success: boolean;
      message: string;
      connectionRequest: ConnectionRequestRecord;
    }>(`/api/connections/${encodeURIComponent(id)}/cancel`, {
      method: "PATCH",
    }),
};
