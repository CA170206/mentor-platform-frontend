export type UserRole = "STUDENT" | "MENTOR";

export type SessionStatus = "PENDING" | "ACTIVE" | "COMPLETED";

export type MentorshipStatus = "PENDING" | "ACTIVE" | "REJECTED" | "ENDED";

export type ConnectionRequestStatus =
  | "PENDING"
  | "ACCEPTED"
  | "REJECTED"
  | "CANCELLED";

export interface AvailabilitySlot {
  id: string;
  day: string;
  startTime: string;
  endTime: string;
  enabled: boolean;
}

export interface AvailabilitySchedule {
  timezone: string;
  bufferMinutes: number;
  acceptingRequests: boolean;
  slots: AvailabilitySlot[];
}

export interface Profile {
  id: string;
  userId?: string;
  fullName: string;
  bio: string | null;
  avatarUrl: string | null;
  skills: string[];
  headline?: string | null;
  education?: string | null;
  interests?: string[];
  learningGoals?: string | null;
  experienceYears?: number | null;
  expertise?: string[];
  availabilityStatus?: "Available" | "Limited" | "Busy" | string;
  availabilitySchedule?: AvailabilitySchedule | null;
  sessionDurationMinutes?: number;
  updatedAt?: string;
}

export interface PartnerUser {
  id: string;
  publicId?: string;
  email: string;
  role: UserRole;
  createdAt?: string;
  profile: Profile | null;
  completedSessionsCount?: number;
}

export interface MentorDirectoryItem extends PartnerUser {
  activeStudentsCount?: number;
  relationshipStatus?: "NONE" | MentorshipStatus;
  relationshipId?: string | null;
}

export interface MentorshipRecord {
  id: string;
  mentorId: string;
  studentId: string;
  status: MentorshipStatus;
  note?: string | null;
  mentor: PartnerUser;
  student: PartnerUser;
  _count?: {
    sessions: number;
  };
  respondedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  publicId?: string;
  email: string;
  role: UserRole;
  createdAt?: string;
  profile: Profile | null;
  assignedPartner?: PartnerUser | null;
  activeMentorship?: MentorshipRecord | null;
  activeStudentsCount?: number;
  pendingRequestsCount?: number;
}

export interface ConnectionRequestRecord {
  id: string;
  mentorId: string;
  studentId: string;
  requestedById: string;
  direction?: "INCOMING" | "OUTGOING";
  status: ConnectionRequestStatus;
  note?: string | null;
  mentor: PartnerUser;
  student: PartnerUser;
  requestedBy: PartnerUser;
  respondedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LookupUserPreview {
  id: string;
  publicId: string;
  role: UserRole;
  email?: string;
  createdAt?: string;
  profile: Profile | null;
}

export interface UserLookupResponse {
  success: boolean;
  user: LookupUserPreview;
  connectionState: {
    isConnected: boolean;
    studentAlreadyHasMentor: boolean;
    studentAssignedToAnotherMentor: boolean;
    pendingRequest: (ConnectionRequestRecord & { direction: "INCOMING" | "OUTGOING" }) | null;
    latestRequest: ConnectionRequestRecord | null;
  };
}

export interface AuthResponse {
  success: boolean;
  message: string;
  user: User;
}

export interface SessionParticipant {
  id: string;
  publicId?: string;
  email?: string;
  role?: UserRole;
  profile?: Profile | null;
}

export interface CodeSnapshot {
  id: string;
  code: string;
  language: string;
  label?: string | null;
  sessionId: string;
  authorId?: string | null;
  author?: SessionParticipant | null;
  createdAt: string;
}

export interface SessionMessage {
  id: string;
  content: string;
  sessionId: string | null;
  mentorshipId?: string | null;
  senderId: string;
  receiverId?: string | null;
  sender?: SessionParticipant;
  createdAt: string;
}

export interface ConversationSummary {
  mentorshipId: string;
  partner: PartnerUser;
  lastMessage: SessionMessage | null;
}

export interface Session {
  id: string;
  title: string | null;
  topic?: string | null;
  joinCode: string;
  status: SessionStatus;
  scheduledFor?: string | null;
  mentorId: string;
  studentId: string | null;
  mentorshipId?: string | null;
  mentor?: SessionParticipant | null;
  student?: SessionParticipant | null;
  messages?: SessionMessage[];
  codeSnapshots?: CodeSnapshot[];
  _count?: {
    messages: number;
    codeSnapshots: number;
  };
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  actorId?: string | null;
  type: string;
  title: string;
  message: string;
  href?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface DashboardStats {
  totalSessions: number;
  pendingSessions: number;
  activeSessions: number;
  completedSessions: number;
  upcomingSessions: number;
  totalMentorshipMinutes: number;
  totalMentorshipHours: number;
  unreadNotifications: number;
  assignedStudentsCount: number;
  pendingMentorshipRequestsCount: number;
}

export interface DashboardResponse {
  success: boolean;
  stats: DashboardStats;
  assignedPartner: PartnerUser | null;
  assignedStudents: PartnerUser[];
  sessions: Session[];
  latestNotifications: NotificationItem[];
}

export interface SupportedLanguageInfo {
  key: string;
  name: string;
  extension: string;
  monacoLanguage: string;
  defaultCode: string;
  available: boolean;
  providerLanguageId: number | null;
  providerLanguageName: string | null;
}

export type ExecutionStatusState =
  | "Idle"
  | "Submitting"
  | "Processing"
  | "Accepted"
  | "Compilation Error"
  | "Runtime Error"
  | "Time Limit Exceeded"
  | "Failed";

export interface CodeExecutionResult {
  status: ExecutionStatusState;
  providerStatus: string;
  language: string;
  languageName: string;
  stdout: string;
  stderr: string;
  compileOutput: string;
  message: string | null;
  time: string | null;
  memory: string | null;
  exitCode: number | null;
}

export interface RoomParticipantPresence {
  userId: string;
  publicId?: string;
  fullName: string;
  role: UserRole;
  micEnabled: boolean;
  camEnabled: boolean;
  screenSharing: boolean;
}
