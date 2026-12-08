"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { History, LogIn, PlusCircle, RefreshCw, Video } from "lucide-react";
import {
  SessionCard,
  formatSessionDuration,
} from "../../src/components/domain/SessionCard";
import { DashboardLayout } from "../../src/components/layout/DashboardLayout";
import { useAuth } from "../../src/components/providers/AuthContext";
import { useNotifications } from "../../src/components/providers/NotificationContext";
import { useToast } from "../../src/components/providers/ToastContext";
import { Button } from "../../src/components/ui/Button";
import { ConfirmDialog } from "../../src/components/ui/ConfirmDialog";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { FilterDropdown } from "../../src/components/ui/FilterDropdown";
import { LoadingSkeleton } from "../../src/components/ui/LoadingSkeleton";
import { Modal } from "../../src/components/ui/Modal";
import { SearchBar } from "../../src/components/ui/SearchBar";
import { mentorshipsApi, sessionsApi } from "../../src/lib/api";
import type { MentorshipRecord, Session, SessionStatus } from "../../src/lib/types";
import { useSessionsData } from "../../src/lib/useSessionsData";

type TabFilter = "ALL" | SessionStatus;

export default function SessionsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { refreshNotifications } = useNotifications();
  const { sessions, setSessions, loading, error, refresh } = useSessionsData(
    Boolean(user)
  );

  const [tab, setTab] = useState<TabFilter>("ALL");
  const [query, setQuery] = useState("");
  const [studentFilter, setStudentFilter] = useState("ALL");
  const [assignedStudents, setAssignedStudents] = useState<MentorshipRecord[]>([]);
  const [detailSession, setDetailSession] = useState<Session | null>(null);
  const [endTarget, setEndTarget] = useState<Session | null>(null);
  const [endingId, setEndingId] = useState<string | null>(null);

  const isMentor = user?.role === "MENTOR";

  useEffect(() => {
    if (!user || user.role !== "MENTOR") return;
    let active = true;
    mentorshipsApi
      .getMy()
      .then((res) => {
        if (!active) return;
        setAssignedStudents(res.activeStudents ?? []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  const studentOptions = useMemo(
    () => [
      { label: "All students", value: "ALL" },
      ...assignedStudents.map((m) => ({
        label: m.student.profile?.fullName || m.student.email,
        value: m.student.id,
      })),
    ],
    [assignedStudents]
  );

  const filteredSessions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessions.filter((s) => {
      const matchesTab = tab === "ALL" || s.status === tab;
      const matchesStudent =
        !isMentor || studentFilter === "ALL" || s.studentId === studentFilter;
      const matchesQuery =
        !q ||
        (s.title || "").toLowerCase().includes(q) ||
        s.joinCode.toLowerCase().includes(q) ||
        (s.mentor?.profile?.fullName || "").toLowerCase().includes(q) ||
        (s.student?.profile?.fullName || "").toLowerCase().includes(q);
      return matchesTab && matchesStudent && matchesQuery;
    });
  }, [sessions, tab, query, isMentor, studentFilter]);

  const counts = useMemo(
    () => ({
      ALL: sessions.length,
      ACTIVE: sessions.filter((s) => s.status === "ACTIVE").length,
      PENDING: sessions.filter((s) => s.status === "PENDING").length,
      COMPLETED: sessions.filter((s) => s.status === "COMPLETED").length,
    }),
    [sessions]
  );

  const handleJoinSession = async (session: Session) => {
    try {
      const joined = await sessionsApi.joinSession({
        joinCode: session.joinCode,
      });
      setSessions((prev) =>
        prev.map((s) => (s.id === joined.id ? joined : s))
      );
      await refreshNotifications();
      showToast({
        title: "Joined session",
        description: `Session ${joined.joinCode} is now ACTIVE.`,
        variant: "success",
      });
      router.push(`/sessions/${joined.id}/room`);
    } catch (err) {
      showToast({
        title: "Unable to join session",
        description: err instanceof Error ? err.message : "Join request failed.",
        variant: "error",
      });
    }
  };

  const handleConfirmEndSession = async () => {
    if (!endTarget) return;
    setEndingId(endTarget.id);

    try {
      const updated = await sessionsApi.endSession(endTarget.id);
      setSessions((prev) =>
        prev.map((s) => (s.id === updated.id ? updated : s))
      );
      await refreshNotifications();
      showToast({
        title: "Session completed",
        description: "The mentorship session has been ended.",
        variant: "success",
      });
      setEndTarget(null);
    } catch (err) {
      showToast({
        title: "Could not end session",
        description:
          err instanceof Error ? err.message : "Failed to end session.",
        variant: "error",
      });
      setEndTarget(null);
    } finally {
      setEndingId(null);
    }
  };

  return (
    <DashboardLayout
      title="My Sessions"
      subtitle={
        isMentor
          ? "Create 1-on-1 sessions, filter by student, and manage live mentorship rooms."
          : "View your private 1-on-1 sessions, join active rooms with your code, and track progress."
      }
      allowedRoles={["STUDENT", "MENTOR"]}
    >
      <div className="space-y-6">
        {error && (
          <div role="alert" className="alert-error rounded-xl px-4 py-3 text-sm">
            {error}
          </div>
        )}

        <div className="saas-panel flex flex-col justify-between gap-4 p-4 xl:flex-row xl:items-center">
          <div className="flex flex-wrap gap-1.5">
            {(["ALL", "ACTIVE", "PENDING", "COMPLETED"] as TabFilter[]).map(
              (item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setTab(item)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    tab === item
                      ? "bg-primary text-white"
                      : "bg-surface-elevated text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {item === "ALL"
                    ? "All"
                    : item === "ACTIVE"
                    ? "Active"
                    : item === "PENDING"
                    ? "Pending"
                    : "Completed"}{" "}
                  ({counts[item]})
                </button>
              )
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <SearchBar
              value={query}
              onChange={setQuery}
              placeholder="Search title, code, participant..."
              className="w-full sm:w-56"
            />
            {isMentor && assignedStudents.length > 0 && (
              <FilterDropdown
                label="Student"
                value={studentFilter}
                onChange={setStudentFilter}
                options={studentOptions}
                className="w-full sm:w-48"
              />
            )}
            <Button
              variant="secondary"
              size="md"
              leftIcon={<RefreshCw size={14} />}
              onClick={refresh}
            >
              Refresh
            </Button>
            {isMentor ? (
              <Link
                href="/sessions/create"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover"
              >
                <PlusCircle size={15} /> Create session
              </Link>
            ) : (
              <Link
                href="/sessions/join"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover"
              >
                <LogIn size={15} /> Join by code
              </Link>
            )}
            <Link
              href="/sessions/history"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3.5 text-xs font-semibold text-foreground hover:border-primary/50"
            >
              <History size={15} /> History
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2">
            <LoadingSkeleton className="h-52" />
            <LoadingSkeleton className="h-52" />
          </div>
        ) : filteredSessions.length === 0 ? (
          <EmptyState
            icon={<Video size={24} />}
            title="No sessions found"
            description={
              query || studentFilter !== "ALL"
                ? "No sessions matched your current filter."
                : isMentor
                ? "You haven't created any mentorship sessions yet."
                : "No mentorship sessions are available yet. When your mentor creates one, it will appear here."
            }
            actionNode={
              isMentor ? (
                <Link
                  href="/sessions/create"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
                >
                  <PlusCircle size={16} /> Create a session
                </Link>
              ) : (
                <Link
                  href="/sessions/join"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
                >
                  <LogIn size={16} /> Join with code
                </Link>
              )
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredSessions.map((session) => (
              <SessionCard
                key={session.id}
                session={session}
                viewerRole={user?.role || "STUDENT"}
                onViewDetails={setDetailSession}
                onJoinSession={handleJoinSession}
                onEndSession={setEndTarget}
                ending={endingId === session.id}
              />
            ))}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(detailSession)}
        onClose={() => setDetailSession(null)}
        title={detailSession?.title || "Session Details"}
        subtitle={
          detailSession ? `Join Code: ${detailSession.joinCode}` : undefined
        }
        footer={
          detailSession && (
            <>
              <Button variant="ghost" onClick={() => setDetailSession(null)}>
                Close
              </Button>
              {detailSession.status === "ACTIVE" && (
                <Link
                  href={`/sessions/${detailSession.id}/room`}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
                >
                  <Video size={15} /> Enter live room
                </Link>
              )}
            </>
          )
        }
      >
        {detailSession && (
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4 border-b border-border pb-2.5">
              <dt className="text-muted-foreground">Status</dt>
              <dd className="font-semibold text-foreground">{detailSession.status}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-border pb-2.5">
              <dt className="text-muted-foreground">Join Code</dt>
              <dd className="font-mono font-bold text-primary">
                {detailSession.joinCode}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-border pb-2.5">
              <dt className="text-muted-foreground">Mentor</dt>
              <dd className="font-semibold text-foreground">
                {detailSession.mentor?.profile?.fullName ||
                  detailSession.mentor?.email ||
                  detailSession.mentorId}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-border pb-2.5">
              <dt className="text-muted-foreground">Student</dt>
              <dd className="font-semibold text-foreground">
                {detailSession.student?.profile?.fullName ||
                  detailSession.student?.email ||
                  "Waiting for student to join"}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-border pb-2.5">
              <dt className="text-muted-foreground">Created</dt>
              <dd className="text-foreground">
                {new Date(detailSession.createdAt).toLocaleString()}
              </dd>
            </div>
            {detailSession.startedAt && (
              <div className="flex justify-between gap-4 border-b border-border pb-2.5">
                <dt className="text-muted-foreground">Started</dt>
                <dd className="text-foreground">
                  {new Date(detailSession.startedAt).toLocaleString()}
                </dd>
              </div>
            )}
            {detailSession.endedAt && (
              <div className="flex justify-between gap-4 border-b border-border pb-2.5">
                <dt className="text-muted-foreground">Ended</dt>
                <dd className="text-foreground">
                  {new Date(detailSession.endedAt).toLocaleString()}
                </dd>
              </div>
            )}
            {formatSessionDuration(detailSession) && (
              <div className="flex justify-between gap-4 border-b border-border pb-2.5">
                <dt className="text-muted-foreground">Duration</dt>
                <dd className="font-semibold text-foreground">
                  {formatSessionDuration(detailSession)}
                </dd>
              </div>
            )}
            {detailSession.topic && (
              <div>
                <dt className="text-muted-foreground">Topic</dt>
                <dd className="mt-1 text-foreground">{detailSession.topic}</dd>
              </div>
            )}
          </dl>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(endTarget)}
        onClose={() => setEndTarget(null)}
        onConfirm={handleConfirmEndSession}
        loading={Boolean(endingId)}
        danger
        title="End mentorship session?"
        description={`This will mark "${
          endTarget?.title || endTarget?.joinCode
        }" as COMPLETED in PostgreSQL.`}
        confirmLabel="End session"
      />
    </DashboardLayout>
  );
}
