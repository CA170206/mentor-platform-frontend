"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  Send,
  Users,
  Video,
  Wifi,
  X,
} from "lucide-react";
import { useRequireAuth } from "../../../../src/components/providers/AuthContext";
import { useNotifications } from "../../../../src/components/providers/NotificationContext";
import { useToast } from "../../../../src/components/providers/ToastContext";
import { CollaborativeCodeEditor } from "../../../../src/components/room/CollaborativeCodeEditor";
import { ExecutionConsole } from "../../../../src/components/room/ExecutionConsole";
import {
  MeetVideoStage,
  type MeetParticipantCardItem,
} from "../../../../src/components/room/MeetVideoStage";
import { RoomSidebar } from "../../../../src/components/room/RoomSidebar";
import { ConfirmDialog } from "../../../../src/components/ui/ConfirmDialog";
import { EmptyState } from "../../../../src/components/ui/EmptyState";
import { DashboardSkeleton } from "../../../../src/components/ui/LoadingSkeleton";
import { UserAvatar } from "../../../../src/components/ui/UserAvatar";
import { useSessionRoomRealtime } from "../../../../src/hooks/useSessionRoomRealtime";
import { executionApi, sessionsApi } from "../../../../src/lib/api";
import {
  FALLBACK_LANGUAGES,
  isMatchingAnyDefaultTemplate,
} from "../../../../src/lib/languages";
import type {
  CodeExecutionResult,
  CodeSnapshot,
  ExecutionStatusState,
  Session,
  SessionMessage,
  SupportedLanguageInfo,
} from "../../../../src/lib/types";

function formatDuration(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0
    ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}`
    : `${pad(mins)}:${pad(secs)}`;
}

function LiveMentorshipRoomContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading: authLoading, authorized } = useRequireAuth();
  const { showToast } = useToast();
  const { refreshNotifications } = useNotifications();

  const [session, setSession] = useState<Session | null>(null);
  const [roomLoading, setRoomLoading] = useState(true);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // 20-language catalog + editor state
  const [languages, setLanguages] =
    useState<SupportedLanguageInfo[]>(FALLBACK_LANGUAGES);
  const [providerReachable, setProviderReachable] = useState(true);
  const [language, setLanguage] = useState<string>("python");
  const [code, setCode] = useState<string>(FALLBACK_LANGUAGES[0].defaultCode);
  const [snapshots, setSnapshots] = useState<CodeSnapshot[]>([]);
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedJoinCode, setCopiedJoinCode] = useState(false);

  // Sandboxed execution state
  const [stdin, setStdin] = useState("");
  const [executionState, setExecutionState] =
    useState<ExecutionStatusState>("Idle");
  const [executionResult, setExecutionResult] =
    useState<CodeExecutionResult | null>(null);
  const [executionError, setExecutionError] = useState<string | null>(null);

  // Collapsible right drawer (Chat / Participants)
  const [rightPanelOpen, setRightPanelOpen] = useState(false);
  const [rightTab, setRightTab] = useState<"chat" | "participants">("chat");
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [chatInput, setChatInput] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);
  const [chatMessages, setChatMessages] = useState<SessionMessage[]>([]);

  const [endConfirmOpen, setEndConfirmOpen] = useState(false);
  const [endingSession, setEndingSession] = useState(false);

  const codeSyncTimerRef = useRef<number | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const rightPanelOpenRef = useRef(rightPanelOpen);
  const rightTabRef = useRef(rightTab);
  const sessionId = params?.id;

  useEffect(() => {
    rightPanelOpenRef.current = rightPanelOpen;
    rightTabRef.current = rightTab;
  }, [rightPanelOpen, rightTab]);

  const handleRemoteCodeUpdate = useCallback(
    (payload: {
      code: string;
      language: string;
      version: number;
      fromName?: string;
    }) => {
      setCode(payload.code);
      if (payload.language) setLanguage(payload.language);
    },
    []
  );

  const handleRemoteLanguageUpdate = useCallback(
    (payload: { language: string; code?: string }) => {
      setLanguage(payload.language);
      if (typeof payload.code === "string") {
        setCode(payload.code);
      }
    },
    []
  );

  const handleRemoteChatMessage = useCallback(
    (msg: SessionMessage) => {
      setChatMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        if (
          msg.senderId !== user?.id &&
          (!rightPanelOpenRef.current || rightTabRef.current !== "chat")
        ) {
          setUnreadChatCount((c) => c + 1);
        }
        return [...prev, msg];
      });
    },
    [user?.id]
  );

  useEffect(() => {
    if (rightPanelOpen && rightTab === "chat") {
      chatEndRef.current?.scrollIntoView({ block: "end" });
    }
  }, [rightPanelOpen, rightTab, chatMessages.length]);

  const handleRemoteSnapshot = useCallback((snap: CodeSnapshot) => {
    setSnapshots((prev) =>
      prev.some((s) => s.id === snap.id) ? prev : [snap, ...prev]
    );
  }, []);

  const handleSessionEndedEvent = useCallback(
    (endedSession: Session) => {
      setSession(endedSession);
      if (endedSession.startedAt) {
        const endRef = endedSession.endedAt
          ? new Date(endedSession.endedAt).getTime()
          : Date.now();
        setElapsedSeconds(
          Math.max(
            0,
            Math.floor((endRef - new Date(endedSession.startedAt).getTime()) / 1000)
          )
        );
      }
      showToast({
        title: "Session completed",
        description: "This mentorship session has concluded. Video call closed.",
        variant: "info",
      });
    },
    [showToast]
  );

  const handleSessionUpdatedEvent = useCallback((updated: Session) => {
    setSession(updated);
  }, []);

  const realtime = useSessionRoomRealtime({
    sessionId,
    userId: user?.id,
    userRole: user?.role,
    sessionStatus: session?.status,
    onRemoteCodeUpdate: handleRemoteCodeUpdate,
    onRemoteLanguageUpdate: handleRemoteLanguageUpdate,
    onRemoteChatMessage: handleRemoteChatMessage,
    onRemoteSnapshot: handleRemoteSnapshot,
    onSessionEnded: handleSessionEndedEvent,
    onSessionUpdated: handleSessionUpdatedEvent,
  });

  // Load initial session details + available execution languages
  useEffect(() => {
    if (!user || !sessionId) return;
    let active = true;

    Promise.all([
      sessionsApi.getById(sessionId),
      executionApi.getLanguages().catch(() => null),
    ])
      .then(([data, langRes]) => {
        if (!active) return;
        setSession(data);
        setChatMessages(data.messages || []);
        setSnapshots(data.codeSnapshots || []);

        if (langRes?.languages && langRes.languages.length > 0) {
          setLanguages(langRes.languages);
          setProviderReachable(langRes.providerReachable);
        }

        if (data.codeSnapshots && data.codeSnapshots.length > 0) {
          setCode(data.codeSnapshots[0].code);
          setLanguage(data.codeSnapshots[0].language);
        }

        if (data.startedAt) {
          const endRef = data.endedAt
            ? new Date(data.endedAt).getTime()
            : Date.now();
          setElapsedSeconds(
            Math.max(
              0,
              Math.floor((endRef - new Date(data.startedAt).getTime()) / 1000)
            )
          );
        }

        if (data.status === "COMPLETED") {
          realtime.stopAllMediaAndConnections();
        }
        setRoomError(null);
      })
      .catch((err) => {
        if (!active) return;
        setRoomError(
          err instanceof Error
            ? err.message
            : "Unable to load mentorship room."
        );
      })
      .finally(() => {
        if (active) setRoomLoading(false);
      });

    const poll = window.setInterval(() => {
      sessionsApi
        .getById(sessionId)
        .then((data) => {
          if (!active) return;
          setSession(data);
          setChatMessages(data.messages || []);
          setSnapshots(data.codeSnapshots || []);
          if (data.status === "COMPLETED") {
            if (data.startedAt) {
              const endRef = data.endedAt
                ? new Date(data.endedAt).getTime()
                : Date.now();
              setElapsedSeconds(
                Math.max(
                  0,
                  Math.floor((endRef - new Date(data.startedAt).getTime()) / 1000)
                )
              );
            }
            realtime.stopAllMediaAndConnections();
          }
        })
        .catch(() => {});
    }, 8000);

    return () => {
      active = false;
      window.clearInterval(poll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, sessionId]);

  // Live elapsed timer when ACTIVE
  useEffect(() => {
    if (!session || session.status !== "ACTIVE") return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session]);

  const presenceById = useMemo(() => {
    return new Map(realtime.participants.map((p) => [p.userId, p]));
  }, [realtime.participants]);

  const participantCards = useMemo<MeetParticipantCardItem[]>(() => {
    const list: MeetParticipantCardItem[] = [];

    if (session?.mentor) {
      const mId = session.mentor.id;
      const isLocal = user?.id === mId;
      const pState = presenceById.get(mId);
      list.push({
        id: mId,
        name:
          session.mentor.profile?.fullName ||
          session.mentor.publicId ||
          session.mentor.email ||
          "Mentor",
        role: "MENTOR",
        isLocal,
        isOnline: isLocal ? realtime.socketConnected : Boolean(pState),
        micEnabled: isLocal
          ? realtime.micEnabled
          : Boolean(pState?.micEnabled),
        camEnabled: isLocal
          ? realtime.camEnabled
          : Boolean(pState?.camEnabled),
        screenSharing: isLocal
          ? realtime.screenSharing
          : Boolean(pState?.screenSharing),
        videoStream: isLocal
          ? realtime.localVideoStream
          : realtime.remoteVideoStream,
        audioStream: isLocal ? null : realtime.remoteAudioStream,
      });
    }

    if (session?.student) {
      const sId = session.student.id;
      const isLocal = user?.id === sId;
      const pState = presenceById.get(sId);
      list.push({
        id: sId,
        name:
          session.student.profile?.fullName ||
          session.student.publicId ||
          session.student.email ||
          "Student",
        role: "STUDENT",
        isLocal,
        isOnline: isLocal ? realtime.socketConnected : Boolean(pState),
        micEnabled: isLocal
          ? realtime.micEnabled
          : Boolean(pState?.micEnabled),
        camEnabled: isLocal
          ? realtime.camEnabled
          : Boolean(pState?.camEnabled),
        screenSharing: isLocal
          ? realtime.screenSharing
          : Boolean(pState?.screenSharing),
        videoStream: isLocal
          ? realtime.localVideoStream
          : realtime.remoteVideoStream,
        audioStream: isLocal ? null : realtime.remoteAudioStream,
      });
    }

    return list;
  }, [session, user?.id, presenceById, realtime]);

  if (authLoading || !authorized || !user || roomLoading) {
    return (
      <div className="min-h-screen bg-background p-6">
        <DashboardSkeleton />
      </div>
    );
  }

  if (roomError || !session) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="mx-auto max-w-xl pt-12">
          <EmptyState
            icon={<Video size={24} />}
            title="Unable to open mentorship room"
            description={roomError || "Session not found or unauthorized."}
            actionNode={
              <Link
                href="/sessions"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                <ArrowLeft size={16} /> Back to My Sessions
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const mentorName =
    session.mentor?.profile?.fullName ||
    session.mentor?.publicId ||
    session.mentor?.email ||
    "Mentor";
  const studentName =
    session.student?.profile?.fullName ||
    session.student?.publicId ||
    session.student?.email ||
    "Waiting for student to join";
  const isCompleted = session.status === "COMPLETED";

  const handleToggleDrawerTab = (tab: "chat" | "participants") => {
    if (rightPanelOpen && rightTab === tab) {
      setRightPanelOpen(false);
    } else {
      setRightTab(tab);
      setRightPanelOpen(true);
      if (tab === "chat") {
        setUnreadChatCount(0);
      }
    }
  };

  const handleEditorCodeChange = (nextCode: string) => {
    setCode(nextCode);
    if (codeSyncTimerRef.current) {
      window.clearTimeout(codeSyncTimerRef.current);
    }
    codeSyncTimerRef.current = window.setTimeout(() => {
      realtime.sendCodeChange(nextCode, language);
    }, 120);
  };

  const handleLanguageSelect = (nextLangKey: string) => {
    const targetLang = languages.find((l) => l.key === nextLangKey);
    const shouldReplaceWithTemplate = isMatchingAnyDefaultTemplate(
      code,
      languages
    );
    const nextCode =
      shouldReplaceWithTemplate && targetLang ? targetLang.defaultCode : code;

    setLanguage(nextLangKey);
    if (nextCode !== code) {
      setCode(nextCode);
    }
    realtime.sendLanguageChange(
      nextLangKey,
      nextCode !== code ? nextCode : undefined
    );
  };

  const handleResetTemplate = () => {
    const activeLang = languages.find((l) => l.key === language);
    if (!activeLang) return;
    setCode(activeLang.defaultCode);
    realtime.sendCodeChange(activeLang.defaultCode, language);
    showToast({
      title: `Reset to ${activeLang.name} template`,
      variant: "info",
    });
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
      showToast({
        title: "Code copied",
        description: "Editor contents copied to clipboard.",
        variant: "success",
      });
    } catch {
      showToast({
        title: "Copy failed",
        description: "Clipboard permission was denied.",
        variant: "error",
      });
    }
  };

  const handleCopyJoinCode = async () => {
    try {
      await navigator.clipboard.writeText(session.joinCode);
      setCopiedJoinCode(true);
      window.setTimeout(() => setCopiedJoinCode(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handleRunCode = async () => {
    if (!code.trim()) {
      showToast({
        title: "Editor is empty",
        description: "Write some code before running.",
        variant: "error",
      });
      return;
    }

    setExecutionError(null);
    setExecutionState("Submitting");

    const processingTimer = window.setTimeout(() => {
      setExecutionState((prev) =>
        prev === "Submitting" ? "Processing" : prev
      );
    }, 450);

    try {
      const execResult = await sessionsApi.executeCode(session.id, {
        language,
        code,
        stdin,
      });
      setExecutionResult(execResult);
      setExecutionState(execResult.status);
    } catch (err) {
      setExecutionState("Failed");
      setExecutionError(
        err instanceof Error ? err.message : "Code execution request failed."
      );
    } finally {
      window.clearTimeout(processingTimer);
    }
  };

  const handleSaveSnapshot = async () => {
    if (!code.trim()) {
      showToast({
        title: "Cannot save empty snapshot",
        variant: "error",
      });
      return;
    }

    setSavingSnapshot(true);
    try {
      const snap = await sessionsApi.createSnapshot(session.id, {
        code,
        language,
        label: `Snapshot #${snapshots.length + 1} (${language})`,
      });
      setSnapshots((prev) =>
        prev.some((s) => s.id === snap.id) ? prev : [snap, ...prev]
      );
      showToast({
        title: "Snapshot saved to PostgreSQL",
        description: snap.label || snap.language,
        variant: "success",
      });
    } catch (err) {
      showToast({
        title: "Snapshot failed",
        description:
          err instanceof Error ? err.message : "Could not save snapshot.",
        variant: "error",
      });
    } finally {
      setSavingSnapshot(false);
    }
  };

  const handleRestoreSnapshot = (snap: CodeSnapshot) => {
    setCode(snap.code);
    setLanguage(snap.language);
    if (!isCompleted) {
      realtime.sendLanguageChange(snap.language, snap.code);
    }
    showToast({
      title: "Snapshot restored",
      description: snap.label || snap.language,
      variant: "info",
    });
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;

    setSendingMsg(true);
    try {
      const msg = await sessionsApi.sendSessionMessage(session.id, text);
      setChatMessages((prev) =>
        prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
      );
      setChatInput("");
      await refreshNotifications();
    } catch (err) {
      showToast({
        title: "Failed to send message",
        description: err instanceof Error ? err.message : "Request failed.",
        variant: "error",
      });
    } finally {
      setSendingMsg(false);
    }
  };

  const handleLeaveRoom = () => {
    realtime.stopAllMediaAndConnections();
    router.push(user.role === "MENTOR" ? "/mentor/dashboard" : "/dashboard");
  };

  const handleEndSession = async () => {
    setEndingSession(true);
    try {
      const updated = await sessionsApi.endSession(session.id);
      setSession(updated);
      if (updated.startedAt) {
        const endRef = updated.endedAt
          ? new Date(updated.endedAt).getTime()
          : Date.now();
        setElapsedSeconds(
          Math.max(
            0,
            Math.floor((endRef - new Date(updated.startedAt).getTime()) / 1000)
          )
        );
      }
      realtime.stopAllMediaAndConnections();
      await refreshNotifications();
      showToast({
        title: "Session ended",
        description: "Session marked COMPLETED and live call concluded.",
        variant: "success",
      });
      setEndConfirmOpen(false);
    } catch (err) {
      showToast({
        title: "Could not end session",
        description:
          err instanceof Error ? err.message : "Failed to end session.",
        variant: "error",
      });
      setEndConfirmOpen(false);
    } finally {
      setEndingSession(false);
    }
  };

  // Shared right communication panel node (used both docked and inside Fullscreen Video Mode)
  const renderCommPanel = (darkOverlay = false) => (
    <div
      className={`flex h-full min-h-0 flex-col ${
        darkOverlay
          ? "w-full rounded-2xl border border-slate-700 bg-slate-900/95 text-slate-100 lg:w-80"
          : "w-full max-w-sm border-l border-border bg-surface text-foreground shadow-2xl lg:w-80 lg:max-w-none lg:shadow-none"
      }`}
    >
      <div
        className={`flex items-center justify-between gap-2 border-b p-2 ${
          darkOverlay ? "border-slate-800" : "border-border"
        }`}
      >
        <div className="grid flex-1 grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => {
              setRightTab("chat");
              setUnreadChatCount(0);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold transition ${
              rightTab === "chat"
                ? "bg-primary/15 text-primary"
                : darkOverlay
                ? "text-slate-400 hover:text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <MessageSquare size={14} /> Chat ({chatMessages.length})
          </button>
          <button
            type="button"
            onClick={() => setRightTab("participants")}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold transition ${
              rightTab === "participants"
                ? "bg-primary/15 text-primary"
                : darkOverlay
                ? "text-slate-400 hover:text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Users size={14} /> People ({participantCards.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setRightPanelOpen(false)}
          aria-label="Close side panel"
          title="Close panel"
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${
            darkOverlay
              ? "text-slate-400 hover:bg-slate-800 hover:text-white"
              : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
          }`}
        >
          <X size={15} />
        </button>
      </div>

      {rightTab === "chat" ? (
        <div className="flex min-h-0 flex-1 flex-col justify-between">
          <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
            {chatMessages.length === 0 ? (
              <p
                className={`py-8 text-center text-xs ${
                  darkOverlay ? "text-slate-400" : "text-muted-foreground"
                }`}
              >
                No room messages yet. Start the conversation below.
              </p>
            ) : (
              chatMessages.map((msg) => {
                const isOwn = msg.senderId === user.id;
                const senderName =
                  msg.sender?.profile?.fullName ||
                  msg.sender?.email ||
                  "Participant";
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      isOwn ? "items-end" : "items-start"
                    }`}
                  >
                    <span
                      className={`mb-1 text-[10px] ${
                        darkOverlay ? "text-slate-400" : "text-muted-foreground"
                      }`}
                    >
                      {senderName} ·{" "}
                      {new Date(msg.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <div
                      className={`max-w-[90%] break-words rounded-2xl px-3 py-2 text-xs leading-5 ${
                        isOwn
                          ? "bg-primary text-white"
                          : darkOverlay
                          ? "border border-slate-700 bg-slate-800 text-slate-100"
                          : "border border-border bg-surface-elevated text-foreground"
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={handleSendMessage}
            className={`border-t p-3 ${
              darkOverlay ? "border-slate-800" : "border-border"
            }`}
          >
            <div className="flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                disabled={sendingMsg}
                placeholder="Send a room message..."
                className="input-field !min-h-[36px] !py-1.5 text-xs"
              />
              <button
                type="submit"
                disabled={sendingMsg}
                aria-label="Send message"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-white transition hover:bg-primary-hover disabled:opacity-50"
              >
                <Send size={15} />
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="space-y-2.5 overflow-y-auto p-3.5">
          {participantCards.map((p) => (
            <div
              key={p.id}
              className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                darkOverlay
                  ? "border-slate-700 bg-slate-800/80"
                  : "border-border bg-surface-elevated"
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <UserAvatar name={p.name} size="sm" online={p.isOnline} />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold">
                    {p.name} {p.isLocal ? "(You)" : ""}
                  </p>
                  <p className="text-[10px] uppercase text-primary">
                    {p.role} ·{" "}
                    {!p.isOnline
                      ? "Offline"
                      : realtime.peerConnectionStatus === "connected"
                      ? "Connected"
                      : realtime.peerConnectionStatus === "connecting"
                      ? "Connecting"
                      : realtime.peerConnectionStatus === "reconnecting"
                      ? "Reconnecting"
                      : realtime.peerConnectionStatus === "failed"
                      ? "Retry needed"
                      : p.isLocal
                      ? "Ready"
                      : "Online"}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
                {p.micEnabled ? (
                  <Mic size={14} className="text-success" />
                ) : (
                  <MicOff size={14} />
                )}
                {p.camEnabled ? (
                  <Camera size={14} className="text-success" />
                ) : (
                  <CameraOff size={14} />
                )}
                {p.screenSharing && (
                  <MonitorUp size={14} className="text-primary" />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen min-w-0 flex-col bg-background text-foreground">
      {/* Compact Header Bar */}
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface px-4 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/sessions"
            onClick={() => realtime.stopAllMediaAndConnections()}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-elevated text-muted-foreground transition hover:text-foreground"
            title="Back to sessions"
          >
            <ArrowLeft size={16} />
          </Link>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-sm font-bold text-foreground sm:text-base">
                {session.title || "Mentorship Room"}
              </h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  session.status === "ACTIVE"
                    ? "badge-success"
                    : session.status === "PENDING"
                    ? "badge-warning"
                    : "badge-neutral"
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {session.status}
              </span>
              {!isCompleted && (
                <span
                  className={`hidden items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold sm:inline-flex ${
                    realtime.socketConnected ? "badge-success" : "badge-warning"
                  }`}
                >
                  <Wifi size={10} />
                  {realtime.socketConnected ? "Signaling Live" : "Reconnecting"}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1 font-mono">
                <Clock size={11} />
                {formatDuration(elapsedSeconds)}
              </span>
              <button
                type="button"
                onClick={handleCopyJoinCode}
                className="inline-flex items-center gap-1 font-mono text-primary hover:opacity-80"
              >
                {copiedJoinCode ? <Check size={11} /> : <Copy size={11} />}
                {session.joinCode}
              </button>
            </div>
          </div>
        </div>

        {/* Quick Header Drawer Toggles */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleToggleDrawerTab("participants")}
            className={`inline-flex h-8 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition ${
              rightPanelOpen && rightTab === "participants"
                ? "badge-primary"
                : "border-border bg-surface-elevated text-foreground hover:border-primary/50"
            }`}
          >
            <Users size={14} />
            <span className="hidden sm:inline">People</span>
            <span>({participantCards.length})</span>
          </button>

          <button
            type="button"
            onClick={() => handleToggleDrawerTab("chat")}
            className={`relative inline-flex h-8 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition ${
              rightPanelOpen && rightTab === "chat"
                ? "badge-primary"
                : "border-border bg-surface-elevated text-foreground hover:border-primary/50"
            }`}
          >
            <MessageSquare size={14} />
            <span className="hidden sm:inline">Chat</span>
            <span>({chatMessages.length})</span>
            {unreadChatCount > 0 && !(rightPanelOpen && rightTab === "chat") && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-bold text-slate-950">
                {unreadChatCount > 9 ? "9+" : unreadChatCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Active-Room Media & Signaling Banners (omitted once concluded) */}
      {!isCompleted &&
        (realtime.mediaError ||
          realtime.signalingError ||
          ((realtime.peerConnectionStatus === "failed" ||
            realtime.peerConnectionStatus === "reconnecting") &&
            !realtime.turnConfigured)) && (
          <div className="space-y-1 border-b border-border bg-surface px-4 py-2 text-xs sm:px-5">
            {realtime.mediaError && (
              <div className="alert-error flex items-center justify-between gap-3 px-3 py-2">
                <span className="flex items-center gap-2">
                  <AlertTriangle size={14} className="shrink-0" />
                  {realtime.mediaError}
                </span>
                <button
                  type="button"
                  onClick={realtime.clearMediaError}
                  className="font-semibold underline"
                >
                  Dismiss
                </button>
              </div>
            )}
            {realtime.signalingError && (
              <div className="alert-warning flex items-center gap-2 px-3 py-2">
                <AlertTriangle size={14} className="shrink-0" />
                <span>{realtime.signalingError}</span>
              </div>
            )}
            {(realtime.peerConnectionStatus === "failed" ||
              realtime.peerConnectionStatus === "reconnecting") &&
              !realtime.turnConfigured && (
                <div className="alert-warning flex items-center justify-between gap-2 px-3 py-2">
                  <span className="flex items-center gap-2">
                    <AlertTriangle size={14} className="shrink-0" />
                    Direct peer video/audio/screen connection failed across networks because no TURN relay server is configured on the backend. Retry or configure TURN environment variables on Render.
                  </span>
                  <button
                    type="button"
                    onClick={() => void realtime.reconnectPeer()}
                    className="shrink-0 font-semibold underline"
                  >
                    Retry
                  </button>
                </div>
              )}
          </div>
        )}

      {/* Main Responsive Workspace */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Compact Collapsible Left Sidebar */}
        <RoomSidebar
          session={session}
          elapsedText={formatDuration(elapsedSeconds)}
          mentorName={mentorName}
          studentName={studentName}
          turnConfigured={realtime.turnConfigured}
          socketConnected={realtime.socketConnected}
          snapshots={snapshots}
          savingSnapshot={savingSnapshot}
          copiedJoinCode={copiedJoinCode}
          onCopyJoinCode={handleCopyJoinCode}
          onSaveSnapshot={handleSaveSnapshot}
          onRestoreSnapshot={handleRestoreSnapshot}
        />

        {/* Center Main Stage: Concluded Summary OR Live Google Meet Video Area + Coding Workspace */}
        <main className="flex min-w-0 flex-1 flex-col gap-4 p-3 sm:p-4">
          {isCompleted ? (
            <section
              data-testid="session-concluded-panel"
              className="saas-panel overflow-hidden p-5 sm:p-6"
            >
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
                    <CheckCircle2 size={22} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-foreground sm:text-lg">
                        Session Concluded
                      </h2>
                      <span className="badge-success inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        COMPLETED
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                      This mentorship session has been completed. Live video calling and collaborative editing are now closed.
                    </p>
                  </div>
                </div>

                <Link
                  href="/sessions"
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3.5 text-xs font-semibold text-foreground transition hover:border-primary/50 hover:text-primary"
                >
                  <ArrowLeft size={14} />
                  Back to Sessions
                </Link>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-border pt-4 sm:grid-cols-4">
                <div className="rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Status
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-foreground">
                    Completed
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Duration
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-foreground">
                    {formatDuration(elapsedSeconds)}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Mentor
                  </p>
                  <p className="mt-0.5 truncate text-sm font-semibold text-foreground">
                    {mentorName}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Student
                  </p>
                  <p className="mt-0.5 truncate text-sm font-semibold text-foreground">
                    {studentName}
                  </p>
                </div>
              </div>
            </section>
          ) : (
            <MeetVideoStage
              participantCards={participantCards}
              socketConnected={realtime.socketConnected}
              peerConnectionStatus={realtime.peerConnectionStatus}
              micEnabled={realtime.micEnabled}
              camEnabled={realtime.camEnabled}
              screenSharing={realtime.screenSharing}
              localScreenStream={realtime.localScreenStream}
              remoteVideoStream={realtime.remoteVideoStream}
              turnConfigured={realtime.turnConfigured}
              isCompleted={isCompleted}
              isMentor={user.role === "MENTOR"}
              chatOpen={rightPanelOpen && rightTab === "chat"}
              participantsOpen={rightPanelOpen && rightTab === "participants"}
              chatCount={chatMessages.length}
              unreadChatCount={unreadChatCount}
              participantsCount={participantCards.length}
              availableCameras={realtime.availableCameras}
              selectedCameraId={realtime.selectedCameraId}
              fullscreenSideDrawer={
                rightPanelOpen ? renderCommPanel(true) : undefined
              }
              onToggleMic={() => void realtime.toggleMic()}
              onToggleCamera={(deviceId) => void realtime.toggleCamera(deviceId)}
              onToggleScreenShare={() => void realtime.startScreenShare()}
              onStopScreenShare={() => void realtime.stopScreenShare()}
              onReconnectPeer={() => void realtime.reconnectPeer()}
              onToggleChat={() => handleToggleDrawerTab("chat")}
              onToggleParticipants={() => handleToggleDrawerTab("participants")}
              onLeave={handleLeaveRoom}
              onEndSession={() => setEndConfirmOpen(true)}
              onPlaybackDiagnostics={realtime.reportPlaybackDiagnostics}
            />
          )}

          {/* Coding & Execution Workspace */}
          <section className="saas-panel overflow-hidden">
            <CollaborativeCodeEditor
              code={code}
              language={language}
              languages={languages}
              providerReachable={providerReachable}
              syncStatus={realtime.syncStatus}
              collabVersion={realtime.collabVersion}
              copiedCode={copiedCode}
              savingSnapshot={savingSnapshot}
              executing={
                executionState === "Submitting" ||
                executionState === "Processing"
              }
              readOnly={isCompleted}
              onCodeChange={handleEditorCodeChange}
              onLanguageChange={handleLanguageSelect}
              onResetTemplate={handleResetTemplate}
              onCopyCode={handleCopyCode}
              onSaveSnapshot={handleSaveSnapshot}
              onRunCode={() => void handleRunCode()}
            />

            <ExecutionConsole
              stdin={stdin}
              onStdinChange={setStdin}
              onClearStdin={() => setStdin("")}
              executionState={executionState}
              result={executionResult}
              executionError={executionError}
            />
          </section>
        </main>

        {/* Collapsible Right Drawer / Panel (Chat & Participants) */}
        {rightPanelOpen && (
          <div
            data-testid="room-comm-drawer"
            className="fixed inset-0 z-50 flex justify-end bg-black/55 lg:static lg:inset-auto lg:z-auto lg:block lg:h-[calc(100vh-57px)] lg:sticky lg:top-[57px] lg:w-80 lg:shrink-0 lg:bg-transparent"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setRightPanelOpen(false);
              }
            }}
          >
            {renderCommPanel(false)}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={endConfirmOpen}
        onClose={() => setEndConfirmOpen(false)}
        onConfirm={handleEndSession}
        loading={endingSession}
        danger
        title="End this mentorship session?"
        description="This marks the session as COMPLETED in PostgreSQL and closes active WebRTC media connections."
        confirmLabel="End session"
      />
    </div>
  );
}

export default function LiveMentorshipRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6">
          <DashboardSkeleton />
        </div>
      }
    >
      <LiveMentorshipRoomContent />
    </Suspense>
  );
}
