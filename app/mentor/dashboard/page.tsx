"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  Clock,
  MessageSquare,
  PlusCircle,
  Sparkles,
  User as UserIcon,
  Users,
  Video,
} from "lucide-react";
import { ConnectionHub } from "../../../src/components/domain/ConnectionHub";
import { PublicIdBadge } from "../../../src/components/domain/PublicIdBadge";
import { SessionCard } from "../../../src/components/domain/SessionCard";
import { DashboardLayout } from "../../../src/components/layout/DashboardLayout";
import { useAuth } from "../../../src/components/providers/AuthContext";
import { useNotifications } from "../../../src/components/providers/NotificationContext";
import { useToast } from "../../../src/components/providers/ToastContext";
import { ConfirmDialog } from "../../../src/components/ui/ConfirmDialog";
import { EmptyState } from "../../../src/components/ui/EmptyState";
import { LoadingSkeleton } from "../../../src/components/ui/LoadingSkeleton";
import { StatCard } from "../../../src/components/ui/StatCard";
import { UserAvatar } from "../../../src/components/ui/UserAvatar";
import { dashboardApi, sessionsApi } from "../../../src/lib/api";
import type { DashboardResponse, Session } from "../../../src/lib/types";

export default function MentorDashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { refreshNotifications } = useNotifications();

  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [endTarget, setEndTarget] = useState<Session | null>(null);
  const [endingId, setEndingId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await dashboardApi.getDashboard();
      setData(res);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load mentor dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    dashboardApi
      .getDashboard()
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load mentor dashboard."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleConfirmEndSession = async () => {
    if (!endTarget) return;
    setEndingId(endTarget.id);
    try {
      await sessionsApi.endSession(endTarget.id);
      await Promise.all([loadDashboard(), refreshNotifications()]);
      showToast({
        title: "Session completed",
        description: "The mentorship session has been ended.",
        variant: "success",
      });
    } catch (err) {
      showToast({
        title: "Unable to end session",
        description: err instanceof Error ? err.message : "Request failed.",
        variant: "error",
      });
    } finally {
      setEndingId(null);
      setEndTarget(null);
    }
  };

  const fullName = user?.profile?.fullName || "Mentor";
  const stats = data?.stats;
  const sessions = data?.sessions || [];
  const upcomingSessions = sessions.filter(
    (s) => s.status === "ACTIVE" || s.status === "PENDING"
  );
  const assignedStudents = data?.assignedStudents || [];
  const latestNotifications = data?.latestNotifications || [];
  const pendingRequestsCount = stats?.pendingMentorshipRequestsCount ?? 0;

  return (
    <DashboardLayout
      title="Mentor Overview"
      subtitle="Manage 1-on-1 students, mentorship requests, and live coding sessions."
      allowedRoles={["MENTOR"]}
      redirectUnauthenticatedTo="/mentor-login"
    >
      <div className="space-y-6">
        {/* Mentor Welcome Banner */}
        <section className="saas-panel relative overflow-hidden p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-primary/15 blur-3xl" />

          <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <span className="badge-primary inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold">
                <Sparkles size={13} />
                1-on-1 Mentor Command Center
              </span>

              <h2 className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Welcome back, {fullName}!
              </h2>

              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Accept incoming student requests, create private 1-on-1 sessions, and guide each student with dedicated messaging and code rooms.
              </p>

              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/sessions/create"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-hover"
                >
                  <PlusCircle size={16} />
                  Create session
                </Link>
                <Link
                  href="/mentor/students"
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface-elevated px-4 text-sm font-semibold text-foreground transition hover:border-primary/50"
                >
                  <Users size={16} />
                  My Students
                  {pendingRequestsCount > 0 && (
                    <span className="badge-warning rounded-full px-2 py-0.5 text-[10px] font-bold">
                      {pendingRequestsCount}
                    </span>
                  )}
                </Link>
                <Link
                  href="/mentor/availability"
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface-elevated px-4 text-sm font-semibold text-foreground transition hover:border-primary/50"
                >
                  <CalendarClock size={16} />
                  Availability
                </Link>
              </div>
            </div>

            <div className="w-full shrink-0 space-y-3 lg:w-72">
              <PublicIdBadge publicId={user?.publicId} role="MENTOR" compact />

              <div className="saas-panel-subtle p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">
                    1-on-1 Roster
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      assignedStudents.length > 0
                        ? "badge-success"
                        : "badge-neutral"
                    }`}
                  >
                    {assignedStudents.length} active
                  </span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {pendingRequestsCount > 0
                    ? `${pendingRequestsCount} connection ${
                        pendingRequestsCount === 1 ? "request awaits" : "requests await"
                      } your response.`
                    : assignedStudents.length > 0
                    ? `Mentoring ${assignedStudents.length} assigned ${
                        assignedStudents.length === 1 ? "student" : "students"
                      } 1-on-1.`
                    : "Use Connect with Student below to add students."}
                </p>
                <a
                  href="#connections"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:opacity-80"
                >
                  {pendingRequestsCount > 0
                    ? "Review connection requests"
                    : "Connect with students"}{" "}
                  <ArrowRight size={13} />
                </a>
              </div>
            </div>
          </div>
        </section>

        {pendingRequestsCount > 0 && (
          <div className="alert-warning flex flex-col justify-between gap-3 rounded-2xl px-4 py-3.5 text-sm sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5">
              <Clock size={16} className="shrink-0" />
              <span>
                You have{" "}
                <strong>{pendingRequestsCount}</strong> pending 1-on-1 mentorship{" "}
                {pendingRequestsCount === 1 ? "request" : "requests"} waiting for review.
              </span>
            </div>
            <Link
              href="/mentor/students"
              className="inline-flex items-center gap-1 text-xs font-bold underline underline-offset-4"
            >
              Accept or decline <ArrowRight size={13} />
            </Link>
          </div>
        )}

        {error && (
          <div role="alert" className="alert-error rounded-xl px-4 py-3 text-sm">
            {error}
          </div>
        )}

        {/* Real Mentor Stats */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <LoadingSkeleton className="h-28" />
            <LoadingSkeleton className="h-28" />
            <LoadingSkeleton className="h-28" />
            <LoadingSkeleton className="h-28" />
            <LoadingSkeleton className="h-28" />
          </div>
        ) : (
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard
              title="Active Students"
              value={stats?.assignedStudentsCount ?? assignedStudents.length}
              subtitle="Paired 1-on-1"
              icon={<Users size={20} />}
              accent="violet"
            />
            <StatCard
              title="Pending"
              value={stats?.pendingSessions ?? 0}
              subtitle="Awaiting student join"
              icon={<Clock size={20} />}
              accent="amber"
            />
            <StatCard
              title="Active Now"
              value={stats?.activeSessions ?? 0}
              subtitle="Live sessions open"
              icon={<Sparkles size={20} />}
              accent="emerald"
            />
            <StatCard
              title="Completed"
              value={stats?.completedSessions ?? 0}
              subtitle="Finished sessions"
              icon={<CheckCircle2 size={20} />}
              accent="blue"
            />
            <StatCard
              title="Mentorship Hours"
              value={`${stats?.totalMentorshipHours ?? 0}h`}
              subtitle={`${stats?.totalMentorshipMinutes ?? 0} min total`}
              icon={<CalendarClock size={20} />}
              accent="violet"
            />
          </section>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Sessions Queue + Assigned Students */}
          <div className="min-w-0 space-y-6 lg:col-span-2">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-foreground">
                    Session Queue &amp; Live Rooms
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Copy join codes, enter live rooms, or end active 1-on-1 sessions.
                  </p>
                </div>
                <Link
                  href="/sessions"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:opacity-80"
                >
                  Manage all <ArrowRight size={13} />
                </Link>
              </div>

              {loading ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <LoadingSkeleton className="h-44" />
                  <LoadingSkeleton className="h-44" />
                </div>
              ) : upcomingSessions.length === 0 ? (
                <EmptyState
                  icon={<Video size={22} />}
                  title="No active or pending sessions"
                  description="Create a new 1-on-1 session for one of your assigned students."
                  actionNode={
                    <Link
                      href="/sessions/create"
                      className="inline-flex h-9 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover"
                    >
                      <PlusCircle size={14} /> Create session
                    </Link>
                  }
                />
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {upcomingSessions.slice(0, 4).map((session) => (
                    <SessionCard
                      key={session.id}
                      session={session}
                      viewerRole="MENTOR"
                      onEndSession={setEndTarget}
                      ending={endingId === session.id}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Assigned Students List */}
            <div className="saas-panel p-5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-bold text-foreground">
                  Assigned Students ({assignedStudents.length})
                </h3>
                <Link
                  href="/mentor/students"
                  className="text-xs font-semibold text-primary hover:opacity-80"
                >
                  Manage students
                </Link>
              </div>

              {loading ? (
                <LoadingSkeleton className="h-24" />
              ) : assignedStudents.length === 0 ? (
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <UserIcon size={18} className="shrink-0 text-primary" />
                  <span>
                    No students paired yet. Incoming mentorship requests will appear in My Students.
                  </span>
                </div>
              ) : (
                <div className="space-y-3">
                  {assignedStudents.slice(0, 4).map((student) => (
                    <div
                      key={student.id}
                      className="saas-panel-subtle flex flex-wrap items-center justify-between gap-3 p-3.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <UserAvatar
                          name={student.profile?.fullName || student.email}
                          avatarUrl={student.profile?.avatarUrl}
                          size="md"
                          online
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/mentor/students/${student.id}`}
                              className="truncate text-sm font-bold text-foreground hover:text-primary"
                            >
                              {student.profile?.fullName || student.email}
                            </Link>
                            {student.publicId && (
                              <span className="badge-primary rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold">
                                {student.publicId}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs text-muted-foreground">
                            {student.profile?.education || student.email}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Link
                          href={`/messages?partnerId=${student.id}`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground hover:border-primary/60"
                        >
                          <MessageSquare size={13} /> Message
                        </Link>
                        <Link
                          href={`/sessions/create?studentId=${student.id}`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-hover"
                        >
                          <PlusCircle size={13} /> New session
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Latest Notifications + Recent Activity */}
          <div className="min-w-0 space-y-6">
            <div className="saas-panel p-5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
                  <Bell size={16} className="text-primary" />
                  Latest Notifications
                </h3>
                <Link
                  href="/notifications"
                  className="text-xs font-semibold text-primary hover:opacity-80"
                >
                  View all
                </Link>
              </div>

              {loading ? (
                <LoadingSkeleton className="h-36" />
              ) : latestNotifications.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No notifications yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {latestNotifications.slice(0, 4).map((n) => (
                    <Link
                      key={n.id}
                      href={n.href || "/notifications"}
                      className={`block rounded-xl border border-border p-3 transition hover:border-primary/40 ${
                        !n.isRead ? "bg-primary/8" : "bg-surface-elevated"
                      }`}
                    >
                      <p className="text-xs font-semibold text-foreground">{n.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">
                        {n.message}
                      </p>
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        {new Date(n.createdAt).toLocaleString()}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="saas-panel p-5">
              <h3 className="mb-4 text-base font-bold text-foreground">
                Recent Activity
              </h3>
              {loading ? (
                <LoadingSkeleton className="h-36" />
              ) : sessions.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No recent session activity yet.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {sessions.slice(0, 4).map((s) => (
                    <div
                      key={s.id}
                      className="border-l-2 border-primary/45 pl-3"
                    >
                      <p className="text-xs font-semibold text-foreground">
                        {s.title || "Mentorship Session"} · {s.status}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-primary">
                        Code: {s.joinCode}
                      </p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {new Date(s.updatedAt).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mutual ID-Based Connection Hub */}
        <ConnectionHub mode="MENTOR" onConnectionChanged={loadDashboard} />
      </div>

      <ConfirmDialog
        open={Boolean(endTarget)}
        onClose={() => setEndTarget(null)}
        onConfirm={handleConfirmEndSession}
        loading={Boolean(endingId)}
        danger
        title="End mentorship session?"
        description={`This will mark "${
          endTarget?.title || endTarget?.joinCode
        }" as COMPLETED and notify your student.`}
        confirmLabel="End session"
      />
    </DashboardLayout>
  );
}
