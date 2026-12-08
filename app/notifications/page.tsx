"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Bell,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  MessageSquare,
  Sparkles,
  UserCheck,
  UserPlus,
  Video,
} from "lucide-react";
import { DashboardLayout } from "../../src/components/layout/DashboardLayout";
import { useNotifications } from "../../src/components/providers/NotificationContext";
import { Button } from "../../src/components/ui/Button";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { LoadingSkeleton } from "../../src/components/ui/LoadingSkeleton";

type NotifFilter =
  | "ALL"
  | "UNREAD"
  | "MENTORSHIPS"
  | "SESSIONS"
  | "MESSAGES"
  | "PROFILE";

function renderIcon(type: string) {
  switch (type) {
    case "connection_request":
    case "mentorship_request":
      return <UserPlus size={17} className="text-primary" />;
    case "connection_accepted":
    case "mentorship_accepted":
      return <CheckCircle2 size={17} className="text-success" />;
    case "connection_rejected":
    case "mentorship_rejected":
      return <UserPlus size={17} className="text-warning" />;
    case "session_created":
      return <Video size={17} className="text-primary" />;
    case "session_joined":
    case "session_active":
      return <UserCheck size={17} className="text-success" />;
    case "session_reminder":
      return <CalendarClock size={17} className="text-warning" />;
    case "session_completed":
      return <CheckCircle2 size={17} className="text-success" />;
    case "message":
      return <MessageSquare size={17} className="text-primary" />;
    default:
      return <Sparkles size={17} className="text-primary" />;
  }
}

export default function NotificationsPage() {
  const { notifications, unreadCount, loading, markAsRead, markAllAsRead } =
    useNotifications();
  const [filter, setFilter] = useState<NotifFilter>("ALL");

  const filtered = useMemo(() => {
    return notifications.filter((item) => {
      if (filter === "UNREAD") return !item.isRead;
      if (filter === "MENTORSHIPS")
        return (
          item.type.startsWith("connection_") ||
          item.type.startsWith("mentorship_")
        );
      if (filter === "SESSIONS") return item.type.startsWith("session_");
      if (filter === "MESSAGES") return item.type === "message";
      if (filter === "PROFILE") return item.type === "profile";
      return true;
    });
  }, [notifications, filter]);

  return (
    <DashboardLayout
      title="Notifications"
      subtitle="Real-time database notifications for mentorship requests, sessions, and messages."
      allowedRoles={["STUDENT", "MENTOR"]}
    >
      <div className="space-y-6">
        <div className="saas-panel flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { label: "All", value: "ALL" },
                { label: `Unread (${unreadCount})`, value: "UNREAD" },
                { label: "Connections", value: "MENTORSHIPS" },
                { label: "Sessions", value: "SESSIONS" },
                { label: "Messages", value: "MESSAGES" },
                { label: "Profile", value: "PROFILE" },
              ] as Array<{ label: string; value: NotifFilter }>
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setFilter(tab.value)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  filter === tab.value
                    ? "bg-primary text-white"
                    : "bg-surface-elevated text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <Button
            size="sm"
            variant="secondary"
            leftIcon={<CheckCheck size={14} />}
            disabled={unreadCount === 0}
            onClick={() => {
              markAllAsRead();
            }}
          >
            Mark all as read
          </Button>
        </div>

        {loading && notifications.length === 0 ? (
          <LoadingSkeleton className="h-56" />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Bell size={24} />}
            title="No notifications yet"
            description="When mentorship requests arrive or sessions are created, joined, or completed, notifications will appear here."
            actionLabel={filter !== "ALL" ? "Show all notifications" : undefined}
            onAction={filter !== "ALL" ? () => setFilter("ALL") : undefined}
          />
        ) : (
          <div className="saas-panel divide-y divide-border overflow-hidden">
            {filtered.map((item) => (
              <div
                key={item.id}
                className={`flex flex-col justify-between gap-3 p-5 transition sm:flex-row sm:items-center ${
                  !item.isRead ? "bg-primary/6" : ""
                }`}
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-elevated">
                    {renderIcon(item.type)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-foreground">
                        {item.title}
                      </p>
                      {!item.isRead && (
                        <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-white">
                          New
                        </span>
                      )}
                    </div>
                    <p className="mt-1 break-words text-sm text-muted-foreground">
                      {item.message}
                    </p>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {new Date(item.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {item.href && (
                    <Link
                      href={item.href}
                      onClick={() => {
                        if (!item.isRead) markAsRead(item.id);
                      }}
                      className="rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary/60"
                    >
                      Open
                    </Link>
                  )}
                  {!item.isRead && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        markAsRead(item.id);
                      }}
                    >
                      Mark read
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
