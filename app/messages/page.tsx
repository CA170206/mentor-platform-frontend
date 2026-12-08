"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Compass, MessageSquare, Send, Users } from "lucide-react";
import { DashboardLayout } from "../../src/components/layout/DashboardLayout";
import { useAuth } from "../../src/components/providers/AuthContext";
import { useNotifications } from "../../src/components/providers/NotificationContext";
import { useToast } from "../../src/components/providers/ToastContext";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { DashboardSkeleton, LoadingSkeleton } from "../../src/components/ui/LoadingSkeleton";
import { UserAvatar } from "../../src/components/ui/UserAvatar";
import { messagesApi } from "../../src/lib/api";
import type {
  ConversationSummary,
  PartnerUser,
  SessionMessage,
} from "../../src/lib/types";

function MessagesContent() {
  const searchParams = useSearchParams();
  const initialPartnerId = searchParams?.get("partnerId") || "";

  const { user } = useAuth();
  const { showToast } = useToast();
  const { refreshNotifications } = useNotifications();

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>(initialPartnerId);
  const [partner, setPartner] = useState<PartnerUser | null>(null);
  const [messages, setMessages] = useState<SessionMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [threadLoading, setThreadLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [mobileThreadOpen, setMobileThreadOpen] = useState(Boolean(initialPartnerId));

  const loadThread = useCallback(
    async (targetPartnerId: string, showSpinner = false) => {
      if (showSpinner) setThreadLoading(true);
      try {
        const res = await messagesApi.getDirectMessages(
          targetPartnerId || undefined
        );
        setPartner(res.partner);
        setMessages(res.messages || []);
        setError(null);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load conversation."
        );
      } finally {
        if (showSpinner) setThreadLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!user) return;
    let active = true;

    messagesApi
      .getConversations()
      .then(async (res) => {
        if (!active) return;
        const list = res.conversations || [];
        setConversations(list);

        if (list.length === 0) {
          setPartner(null);
          setMessages([]);
          setSelectedPartnerId("");
          return;
        }

        const matched =
          initialPartnerId &&
          list.find((c) => c.partner.id === initialPartnerId);
        const chosenId = matched ? matched.partner.id : list[0].partner.id;
        setSelectedPartnerId(chosenId);

        const thread = await messagesApi.getDirectMessages(chosenId);
        if (!active) return;
        setPartner(thread.partner);
        setMessages(thread.messages || []);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load messages."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, initialPartnerId]);

  useEffect(() => {
    if (!user || !selectedPartnerId) return;
    let active = true;

    const poll = window.setInterval(() => {
      Promise.all([
        messagesApi.getConversations(),
        messagesApi.getDirectMessages(selectedPartnerId),
      ])
        .then(([convRes, msgRes]) => {
          if (!active) return;
          setConversations(convRes.conversations || []);
          setPartner(msgRes.partner);
          setMessages(msgRes.messages || []);
        })
        .catch(() => {});
    }, 4000);

    return () => {
      active = false;
      window.clearInterval(poll);
    };
  }, [user, selectedPartnerId]);

  const handleSelectConversation = async (partnerId: string) => {
    setSelectedPartnerId(partnerId);
    setMobileThreadOpen(true);
    await loadThread(partnerId, true);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !partner) return;

    setSending(true);
    try {
      const res = await messagesApi.sendDirectMessage({
        receiverId: partner.id,
        content: text,
      });
      setMessages((prev) => [...prev, res.message]);
      setConversations((prev) =>
        prev.map((c) =>
          c.partner.id === partner.id ? { ...c, lastMessage: res.message } : c
        )
      );
      setDraft("");
      await refreshNotifications();
    } catch (err) {
      showToast({
        title: "Message failed",
        description:
          err instanceof Error ? err.message : "Could not send message.",
        variant: "error",
      });
    } finally {
      setSending(false);
    }
  };

  const partnerName = partner?.profile?.fullName || partner?.email || "Partner";
  const isMentor = user?.role === "MENTOR";

  return (
    <DashboardLayout
      title="Messages"
      subtitle={
        isMentor
          ? "Private 1-on-1 message threads with each assigned student."
          : "Private 1-on-1 conversation with your assigned mentor."
      }
      allowedRoles={["STUDENT", "MENTOR"]}
    >
      <div className="space-y-4">
        {error && (
          <div role="alert" className="alert-error rounded-xl px-4 py-3 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <LoadingSkeleton className="h-[520px]" />
        ) : conversations.length === 0 || !partner ? (
          <EmptyState
            icon={<MessageSquare size={24} />}
            title="No active 1-on-1 conversations yet"
            description={
              isMentor
                ? "Direct messaging unlocks for each student as soon as you accept their mentorship request."
                : "Request a 1-on-1 mentor in the directory; once accepted, your private chat will appear here."
            }
            actionNode={
              <Link
                href={isMentor ? "/mentor/students" : "/mentors"}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                {isMentor ? <Users size={16} /> : <Compass size={16} />}
                {isMentor ? "View Mentorship Requests" : "Find a Mentor"}
              </Link>
            }
          />
        ) : (
          <div className="saas-panel grid min-h-[560px] overflow-hidden md:grid-cols-12">
            {/* Conversation List Sidebar */}
            <aside
              className={`flex min-w-0 flex-col border-b border-border md:col-span-4 md:border-b-0 md:border-r ${
                mobileThreadOpen ? "hidden md:flex" : "flex"
              }`}
            >
              <div className="border-b border-border px-4 py-3.5">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {isMentor
                    ? `1-on-1 Student Threads (${conversations.length})`
                    : "Active 1-on-1 Mentor"}
                </p>
              </div>

              <div className="divide-y divide-border overflow-y-auto">
                {conversations.map((conv) => {
                  const name =
                    conv.partner.profile?.fullName || conv.partner.email;
                  const isActive = conv.partner.id === partner.id;

                  return (
                    <button
                      key={conv.mentorshipId}
                      type="button"
                      onClick={() => void handleSelectConversation(conv.partner.id)}
                      className={`flex w-full items-start gap-3 p-4 text-left transition ${
                        isActive
                          ? "bg-primary/10"
                          : "hover:bg-surface-elevated"
                      }`}
                    >
                      <UserAvatar
                        name={name}
                        avatarUrl={conv.partner.profile?.avatarUrl}
                        size="md"
                        online
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {name}
                          </p>
                        </div>
                        <p className="truncate text-[11px] font-medium text-primary">
                          {conv.partner.role} · {conv.partner.email}
                        </p>
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          {conv.lastMessage?.content || "No messages yet — say hello!"}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Chat Window */}
            <section
              className={`flex min-w-0 flex-col md:col-span-8 ${
                mobileThreadOpen ? "flex" : "hidden md:flex"
              }`}
            >
              <div className="flex items-center gap-3 border-b border-border px-4 py-3.5 sm:px-6">
                <button
                  type="button"
                  onClick={() => setMobileThreadOpen(false)}
                  aria-label="Back to conversations"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-elevated text-muted-foreground hover:text-foreground md:hidden"
                >
                  <ArrowLeft size={16} />
                </button>
                <UserAvatar
                  name={partnerName}
                  avatarUrl={partner.profile?.avatarUrl}
                  size="md"
                  online
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-foreground">
                    {partnerName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {partner.profile?.headline ||
                      partner.profile?.education ||
                      partner.role}
                  </p>
                </div>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
                {threadLoading ? (
                  <LoadingSkeleton className="h-64" />
                ) : messages.length === 0 ? (
                  <EmptyState
                    icon={<MessageSquare size={22} />}
                    title="No messages yet"
                    description={`Send the first 1-on-1 message to ${partnerName}.`}
                  />
                ) : (
                  messages.map((msg) => {
                    const isOwn = msg.senderId === user?.id;
                    const senderName =
                      msg.sender?.profile?.fullName ||
                      msg.sender?.email ||
                      (isOwn ? "You" : partnerName);
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          isOwn ? "items-end" : "items-start"
                        }`}
                      >
                        <div
                          className={`max-w-[85%] break-words rounded-2xl px-4 py-2.5 text-sm leading-6 ${
                            isOwn
                              ? "bg-primary text-white"
                              : "border border-border bg-surface-elevated text-foreground"
                          }`}
                        >
                          {msg.content}
                        </div>
                        <span className="mt-1 px-1 text-[10px] text-muted-foreground">
                          {senderName} ·{" "}
                          {new Date(msg.createdAt).toLocaleString([], {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={handleSend}
                className="border-t border-border p-3.5 sm:p-4"
              >
                <div className="flex items-center gap-2.5">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    disabled={sending}
                    placeholder={`Message ${partnerName}...`}
                    className="input-field !py-2.5 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    aria-label="Send message"
                    className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white transition hover:bg-primary-hover disabled:opacity-50"
                  >
                    <Send size={15} />
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6">
          <DashboardSkeleton />
        </div>
      }
    >
      <MessagesContent />
    </Suspense>
  );
}
