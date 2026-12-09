"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bell,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  MessageSquare,
  Sparkles,
  UserCheck,
  Video,
} from "lucide-react";
import { useNotifications } from "../providers/NotificationContext";

function categoryIcon(type: string) {
  switch (type) {
    case "session_created":
      return <Video size={15} className="text-primary" />;
    case "session_joined":
    case "session_active":
    case "mentorship_accepted":
      return <UserCheck size={15} className="text-[var(--success-text)]" />;
    case "session_reminder":
    case "mentorship_request":
      return <CalendarClock size={15} className="text-[var(--warning-text)]" />;
    case "session_completed":
      return <CheckCircle2 size={15} className="text-[var(--accent)]" />;
    case "message":
      return <MessageSquare size={15} className="text-primary" />;
    default:
      return <Sparkles size={15} className="text-primary" />;
  }
}

export function NotificationDropdown() {
  const { notifications, unreadCount, markAsRead, markAllAsRead } =
    useNotifications();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground transition hover:border-primary/60 hover:text-foreground"
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="saas-panel fixed right-4 top-[4.25rem] z-40 w-[calc(100vw-2rem)] max-w-sm overflow-hidden shadow-2xl sm:absolute sm:right-0 sm:top-auto sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-foreground">
                Notifications
              </p>
              <p className="text-[11px] text-muted-foreground">
                {unreadCount} unread
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  markAllAsRead();
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10"
              >
                <CheckCheck size={14} />
                Mark all read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-xs font-semibold text-foreground">
                No notifications yet
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Mentorship requests, session updates, and messages appear here.
              </p>
            </div>
          ) : (
            <div className="max-h-80 divide-y divide-border overflow-y-auto">
              {notifications.slice(0, 6).map((item) => (
                <Link
                  key={item.id}
                  href={item.href || "/notifications"}
                  onClick={() => {
                    if (!item.isRead) markAsRead(item.id);
                    setOpen(false);
                  }}
                  className={`flex items-start gap-3 px-4 py-3 transition hover:bg-primary/5 ${
                    !item.isRead ? "bg-primary/[0.06]" : ""
                  }`}
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-[var(--card-subtle)]">
                    {categoryIcon(item.type)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-foreground">
                        {item.title}
                      </p>
                      {!item.isRead && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                      )}
                    </div>
                    <p className="mt-0.5 line-clamp-2 break-words text-xs text-muted-foreground">
                      {item.message}
                    </p>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {new Date(item.createdAt).toLocaleString()}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}

          <div className="border-t border-border px-4 py-2.5 text-center">
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-primary hover:underline"
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
