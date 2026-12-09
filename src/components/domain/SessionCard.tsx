"use client";

import Link from "next/link";
import {
  Calendar,
  Check,
  Clock,
  Copy,
  Eye,
  LogIn,
  StopCircle,
  Video,
} from "lucide-react";
import { useState } from "react";
import type { Session, SessionStatus, UserRole } from "../../lib/types";
import { Button } from "../ui/Button";
import { UserAvatar } from "../ui/UserAvatar";

interface SessionCardProps {
  session: Session;
  viewerRole: UserRole;
  onViewDetails?: (session: Session) => void;
  onEndSession?: (session: Session) => void;
  onJoinSession?: (session: Session) => void;
  ending?: boolean;
}

const statusStyles: Record<SessionStatus, string> = {
  ACTIVE: "badge-success",
  PENDING: "badge-warning",
  COMPLETED: "badge-neutral",
};

export function formatSessionDuration(session: Session): string | null {
  if (!session.startedAt || !session.endedAt) return null;
  const diffMs = Math.max(
    0,
    new Date(session.endedAt).getTime() - new Date(session.startedAt).getTime()
  );
  const totalMinutes = Math.round(diffMs / 60000);
  if (totalMinutes < 1) {
    const secs = Math.max(1, Math.round(diffMs / 1000));
    return `${secs}s`;
  }
  return `${totalMinutes}m`;
}

export function SessionCard({
  session,
  viewerRole,
  onViewDetails,
  onEndSession,
  onJoinSession,
  ending = false,
}: SessionCardProps) {
  const [copied, setCopied] = useState(false);

  const counterpart =
    viewerRole === "MENTOR" ? session.student : session.mentor;
  const counterpartName =
    counterpart?.profile?.fullName ||
    counterpart?.email ||
    (viewerRole === "MENTOR" ? "Assigned Student" : "Assigned Mentor");

  const durationLabel = formatSessionDuration(session);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(session.joinCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="saas-panel flex flex-col justify-between gap-4 p-5 transition hover:border-primary/45">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                statusStyles[session.status]
              }`}
            >
              {session.status === "ACTIVE" && (
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              )}
              {session.status}
            </span>
            {viewerRole === "MENTOR" && session.status === "ACTIVE" && (
              <span className="badge-success rounded-full px-2 py-0.5 text-[10px] font-medium">
                Student joined
              </span>
            )}
          </div>

          <h3 className="mt-2.5 break-words text-base font-bold text-foreground">
            {session.title || "1-on-1 Mentorship Session"}
          </h3>

          {session.topic && (
            <p className="mt-1 line-clamp-2 break-words text-xs text-muted-foreground">
              {session.topic}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleCopyCode}
          title="Copy join code"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-[var(--card-subtle)] px-2.5 py-1.5 font-mono text-xs font-semibold text-primary transition hover:border-primary/60"
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {session.joinCode}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3.5 text-xs text-muted-foreground">
        <div className="flex min-w-0 items-center gap-2.5">
          <UserAvatar
            name={counterpartName}
            avatarUrl={counterpart?.profile?.avatarUrl}
            size="sm"
          />
          <div className="min-w-0">
            <p className="truncate font-medium text-foreground">
              {counterpartName}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {viewerRole === "MENTOR" ? "Assigned Student" : "Assigned Mentor"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <Calendar size={13} />
            {session.scheduledFor
              ? new Date(session.scheduledFor).toLocaleString([], {
                  dateStyle: "medium",
                  timeStyle: "short",
                })
              : new Date(session.createdAt).toLocaleDateString()}
          </span>
          {durationLabel && (
            <span className="inline-flex items-center gap-1">
              <Clock size={13} />
              {durationLabel}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {session.status === "ACTIVE" && (
          <Link
            href={`/sessions/${session.id}/room`}
            className="inline-flex min-h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary-hover"
          >
            <Video size={14} />
            Enter live room
          </Link>
        )}

        {viewerRole === "MENTOR" && session.status === "PENDING" && (
          <Link
            href={`/sessions/${session.id}/room`}
            className="inline-flex min-h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary-hover"
          >
            <Video size={14} />
            Open room
          </Link>
        )}

        {viewerRole === "STUDENT" &&
          session.status === "PENDING" &&
          onJoinSession && (
            <Button
              size="sm"
              className="flex-1"
              leftIcon={<LogIn size={13} />}
              onClick={() => onJoinSession(session)}
            >
              Join with code
            </Button>
          )}

        {viewerRole === "MENTOR" &&
          session.status !== "COMPLETED" &&
          onEndSession && (
            <Button
              size="sm"
              variant="danger"
              leftIcon={<StopCircle size={13} />}
              loading={ending}
              onClick={() => onEndSession(session)}
            >
              End
            </Button>
          )}

        {onViewDetails && (
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Eye size={13} />}
            onClick={() => onViewDetails(session)}
          >
            Details
          </Button>
        )}
      </div>
    </div>
  );
}
