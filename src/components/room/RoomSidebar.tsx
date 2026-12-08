"use client";

import { useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  History,
  Info,
  Save,
} from "lucide-react";
import type { CodeSnapshot, Session } from "../../lib/types";
import { Button } from "../ui/Button";

interface RoomSidebarProps {
  session: Session;
  elapsedText: string;
  mentorName: string;
  studentName: string;
  turnConfigured: boolean;
  socketConnected: boolean;
  snapshots: CodeSnapshot[];
  savingSnapshot: boolean;
  copiedJoinCode: boolean;
  onCopyJoinCode: () => void;
  onSaveSnapshot: () => void;
  onRestoreSnapshot: (snap: CodeSnapshot) => void;
}

export function RoomSidebar({
  session,
  elapsedText,
  mentorName,
  studentName,
  turnConfigured,
  socketConnected,
  snapshots,
  savingSnapshot,
  copiedJoinCode,
  onCopyJoinCode,
  onSaveSnapshot,
  onRestoreSnapshot,
}: RoomSidebarProps) {
  const storageKey = `mentorhub_room_sidebar_collapsed_${session.id}`;

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.sessionStorage.getItem(storageKey) === "1";
    } catch {
      return false;
    }
  });
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [snapshotsOpen, setSnapshotsOpen] = useState(false);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.sessionStorage.setItem(storageKey, next ? "1" : "0");
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  };

  if (collapsed) {
    return (
      <aside className="flex shrink-0 items-center justify-between border-b border-border bg-surface px-3 py-2 lg:w-12 lg:flex-col lg:justify-start lg:gap-3 lg:border-b-0 lg:border-r lg:px-1.5 lg:py-3">
        <button
          type="button"
          onClick={toggleCollapsed}
          title="Expand session sidebar"
          aria-label="Expand session sidebar"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface-elevated text-foreground transition hover:border-primary/50"
        >
          <ChevronRight size={16} className="hidden lg:block" />
          <ChevronDown size={16} className="lg:hidden" />
        </button>

        <div className="flex items-center gap-2 lg:flex-col">
          <span
            className="font-mono text-[11px] font-semibold text-primary lg:hidden"
            title="Session timer"
          >
            {elapsedText}
          </span>
          <button
            type="button"
            onClick={onCopyJoinCode}
            title={`Copy join code (${session.joinCode})`}
            aria-label="Copy join code"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2 font-mono text-[11px] text-primary hover:border-primary/50 lg:w-8 lg:justify-center lg:px-0"
          >
            {copiedJoinCode ? <Check size={13} /> : <Copy size={13} />}
            <span className="lg:hidden">{session.joinCode}</span>
          </button>
          <button
            type="button"
            onClick={toggleCollapsed}
            title={`Saved Snapshots (${snapshots.length})`}
            aria-label={`Saved Snapshots (${snapshots.length})`}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2 text-[11px] text-muted-foreground hover:text-foreground lg:w-8 lg:justify-center lg:px-0"
          >
            <History size={13} />
            <span className="lg:hidden">{snapshots.length}</span>
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside className="flex w-full shrink-0 flex-col gap-3 border-b border-border bg-surface p-3 lg:w-64 xl:w-72 lg:border-b-0 lg:border-r">
      {/* Compact Header Strip */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          Session Info
        </span>
        <button
          type="button"
          onClick={toggleCollapsed}
          title="Collapse sidebar"
          aria-label="Collapse sidebar"
          className="inline-flex h-7 items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2 text-[11px] font-medium text-muted-foreground transition hover:text-foreground"
        >
          <ChevronLeft size={13} className="hidden lg:inline" />
          <ChevronUp size={13} className="lg:hidden" />
          <span>Hide</span>
        </button>
      </div>

      {/* Always Visible Compact Core Card */}
      <div className="saas-panel-subtle space-y-2.5 p-3">
        <div className="flex items-start justify-between gap-2">
          <h2 className="line-clamp-2 text-sm font-bold leading-snug text-foreground">
            {session.title || "Mentorship Session"}
          </h2>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              session.status === "ACTIVE"
                ? "badge-success"
                : session.status === "PENDING"
                ? "badge-warning"
                : "badge-neutral"
            }`}
          >
            {session.status}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-xs">
          <span className="inline-flex items-center gap-1 font-mono font-semibold text-foreground">
            <Clock size={12} className="text-primary" />
            {elapsedText}
          </span>

          <button
            type="button"
            onClick={onCopyJoinCode}
            title="Copy session join code"
            className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[11px] font-semibold text-primary transition hover:border-primary/60"
          >
            {copiedJoinCode ? <Check size={11} /> : <Copy size={11} />}
            <span>{session.joinCode}</span>
          </button>
        </div>
      </div>

      {/* Expandable Secondary Details Accordion */}
      <div className="saas-panel-subtle overflow-hidden">
        <button
          type="button"
          onClick={() => setDetailsOpen((v) => !v)}
          aria-expanded={detailsOpen}
          className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-semibold text-foreground transition hover:bg-surface-elevated"
        >
          <span className="inline-flex items-center gap-1.5">
            <Info size={13} className="text-primary" />
            More details
          </span>
          {detailsOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {detailsOpen && (
          <div className="space-y-2 border-t border-border px-3 py-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Mentor</span>
              <span className="truncate font-semibold text-foreground">
                {mentorName}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Student</span>
              <span className="truncate font-semibold text-foreground">
                {studentName}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Date</span>
              <span className="truncate text-foreground">
                {new Date(session.createdAt).toLocaleDateString()}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">NAT / Signaling</span>
              <span className="text-[11px] text-foreground">
                {turnConfigured ? "STUN + TURN" : "STUN Only"} ·{" "}
                {socketConnected ? "Live" : "Offline"}
              </span>
            </div>
            {session.topic && (
              <div className="border-t border-border pt-1.5">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Description
                </p>
                <p className="mt-0.5 break-words text-[11px] text-foreground">
                  {session.topic}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Compact Collapsible Saved Snapshots Accordion */}
      <div className="saas-panel-subtle overflow-hidden">
        <div className="flex items-center justify-between gap-1 px-3 py-2">
          <button
            type="button"
            onClick={() => setSnapshotsOpen((v) => !v)}
            aria-expanded={snapshotsOpen}
            className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs font-semibold text-foreground hover:text-primary"
          >
            <History size={13} className="shrink-0 text-primary" />
            <span className="truncate">
              Saved Snapshots ({snapshots.length})
            </span>
            {snapshotsOpen ? (
              <ChevronUp size={13} className="shrink-0" />
            ) : (
              <ChevronDown size={13} className="shrink-0" />
            )}
          </button>

          <Button
            size="sm"
            variant="ghost"
            loading={savingSnapshot}
            onClick={onSaveSnapshot}
            title="Save current code snapshot"
            className="!h-7 !px-2 !text-[11px]"
            leftIcon={<Save size={12} />}
          >
            Save
          </Button>
        </div>

        {snapshotsOpen && (
          <div className="max-h-52 space-y-1.5 overflow-y-auto border-t border-border p-2.5">
            {snapshots.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">
                No snapshots saved yet. Click Save to store current code.
              </p>
            ) : (
              snapshots.map((snap) => (
                <button
                  key={snap.id}
                  type="button"
                  onClick={() => onRestoreSnapshot(snap)}
                  className="w-full rounded-lg border border-border bg-card p-2 text-left transition hover:border-primary/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] font-semibold text-foreground">
                      {snap.label || "Snapshot"}
                    </span>
                    <span className="badge-primary shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px]">
                      {snap.language}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                    {snap.author?.profile?.fullName ||
                      snap.author?.email ||
                      "Participant"}{" "}
                    ·{" "}
                    {new Date(snap.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
