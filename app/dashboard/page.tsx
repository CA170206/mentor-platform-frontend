"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  Clock,
  Compass,
  LogIn,
  MessageSquare,
  Sparkles,
  User as UserIcon,
  Video,
} from "lucide-react";
import { ConnectionHub } from "../../src/components/domain/ConnectionHub";
import { PublicIdBadge } from "../../src/components/domain/PublicIdBadge";
import { SessionCard } from "../../src/components/domain/SessionCard";
import { DashboardLayout } from "../../src/components/layout/DashboardLayout";
import { useAuth } from "../../src/components/providers/AuthContext";
import { useNotifications } from "../../src/components/providers/NotificationContext";
import { useToast } from "../../src/components/providers/ToastContext";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { LoadingSkeleton } from "../../src/components/ui/LoadingSkeleton";
import { StatCard } from "../../src/components/ui/StatCard";
import { UserAvatar } from "../../src/components/ui/UserAvatar";
import { dashboardApi, mentorshipsApi, sessionsApi } from "../../src/lib/api";
import type {
  DashboardResponse,
  MentorshipRecord,
  Session,
} from "../../src/lib/types";

export default function StudentDashboardPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { refreshNotifications } = useNotifications();

  const [data, setData] = useState<DashboardResponse | null>(null);
  const [pendingRequests, setPendingRequests] = useState<MentorshipRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const [dashRes, mentorshipRes] = await Promise.all([
        dashboardApi.getDashboard(),
        mentorshipsApi.getMy(),
      ]);
      setData(dashRes);
      setPendingRequests(
        (mentorshipRes.requests ?? []).filter((r) => r.status === "PENDING")
      );
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.all([dashboardApi.getDashboard(), mentorshipsApi.getMy()])
      .then(([dashRes, mentorshipRes]) => {
        if (!active) return;
        setData(dashRes);
        setPendingRequests(
          (mentorshipRes.requests ?? []).filter((r) => r.status === "PENDING")
        );
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load dashboard."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleJoinPending = async (session: Session) => {
    try {
      const joined = await sessionsApi.joinSession({
        joinCode: session.joinCode,
      });
      await Promise.all([loadDashboard(), refreshNotifications()]);
      showToast({
        title: "Session joined!",
        description: `Entered room ${joined.joinCode}`,
        variant: "success",
      });
      router.push(`/sessions/${joined.id}/room`);
    } catch (err) {
      showToast({
        title: "Unable to join session",
        description: err instanceof Error ? err.message : "Join failed.",
        variant: "error",
      });
    }
  };

  const fullName = user?.profile?.fullName || "Student";
  const profile = user?.profile;
  const completionChecks = [
    Boolean(profile?.fullName),
    Boolean(profile?.bio),
    Boolean(profile?.education),
    Boolean(profile?.learningGoals),
    Boolean(profile?.skills && profile.skills.length > 0),
    Boolean(profile?.interests && profile.interests.length > 0),
  ];
  const completionPercent = Math.round(
    (completionChecks.filter(Boolean).length / completionChecks.length) * 100
  );

  const stats = data?.stats;
  const sessions = data?.sessions || [];
  const upcomingSessions = sessions.filter(
    (s) => s.status === "ACTIVE" || s.status === "PENDING"
  );
  const mentor = data?.assignedPartner || null;
  const latestNotifications = data?.latestNotifications || [];

  return (
    <DashboardLayout
      title="Student Overview"
      subtitle="Real-time 1-on-1 mentorship progress, sessions, and notifications."
      allowedRoles={["STUDENT"]}
    >
      <div className="space-y-6">
        {/* Welcome Banner */}
        <section className="saas-panel relative overflow-hidden p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-primary/15 blur-3xl" />

          <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <span className="badge-success inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold">
                <Sparkles size={13} />
                {mentor ? "Active 1-on-1 Mentorship" : "1-on-1 Learning Workspace"}
              </span>

              <h2 className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Welcome back, {fullName}!
              </h2>

              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {mentor
                  ? "Join live mentorship sessions with your assigned mentor, track completed hours, and collaborate in real time."
                  : "Browse verified mentors and send a 1-on-1 mentorship request to unlock private sessions and messaging."}
              </p>

              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/sessions/join"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-hover"
                >
                  <LogIn size={16} />
                  Join with code
                </Link>
                <Link
                  href="/mentors"
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface-elevated px-4 text-sm font-semibold text-foreground transition hover:border-primary/50"
                >
                  <Compass size={16} />
                  {mentor ? "Browse Mentors" : "Find a Mentor"}
                </Link>
                <Link
                  href="/messages"
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface-elevated px-4 text-sm font-semibold text-foreground transition hover:border-primary/50"
                >
                  <MessageSquare size={16} />
                  Messages
                </Link>
              </div>
            </div>

            <div className="w-full shrink-0 space-y-3 lg:w-72">
              <PublicIdBadge publicId={user?.publicId} role="STUDENT" compact />

              <div className="saas-panel-subtle p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">
                    Profile completion
                  </span>
                  <span className="font-bold text-primary">
                    {completionPercent}%
                  </span>
                </div>
                <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-border">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] transition-all"
                    style={{ width: `${completionPercent}%` }}
                  />
                </div>
                <p className="mt-2.5 text-xs text-muted-foreground">
                  {completionPercent < 100
                    ? "Complete your profile with education, skills, and learning goals."
                    : "Your learning profile is 100% complete!"}
                </p>
                <Link
                  href="/profile"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:opacity-80"
                >
                  {completionPercent < 100 ? "Complete your profile" : "View profile"}{" "}
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {error && (
          <div role="alert" className="alert-error rounded-xl px-4 py-3 text-sm">
            {error}
          </div>
        )}

        {/* Real Stats Row */}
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
              title="Total Sessions"
              value={stats?.totalSessions ?? 0}
              subtitle="All recorded sessions"
              icon={<Video size={20} />}
              accent="violet"
            />
            <StatCard
              title="Upcoming"
              value={stats?.upcomingSessions ?? 0}
              subtitle="Pending & active"
              icon={<CalendarClock size={20} />}
              accent="blue"
            />
            <StatCard
              title="Active Now"
              value={stats?.activeSessions ?? 0}
              subtitle="Live rooms open"
              icon={<Sparkles size={20} />}
              accent="emerald"
            />
            <StatCard
              title="Completed"
              value={stats?.completedSessions ?? 0}
              subtitle="Finished sessions"
              icon={<CheckCircle2 size={20} />}
              accent="emerald"
            />
            <StatCard
              title="Mentorship Time"
              value={`${stats?.totalMentorshipMinutes ?? 0}m`}
              subtitle={`${stats?.totalMentorshipHours ?? 0} hrs total`}
              icon={<Clock size={20} />}
              accent="amber"
            />
          </section>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left: Upcoming Sessions + Assigned Mentor */}
          <div className="min-w-0 space-y-6 lg:col-span-2">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-foreground">
                    Upcoming &amp; Active Sessions
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Sessions created by your mentor appear here automatically.
                  </p>
                </div>
                <Link
                  href="/sessions"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:opacity-80"
                >
                  All sessions <ArrowRight size={13} />
                </Link>
              </div>

              {loading ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <LoadingSkeleton className="h-44" />
                  <LoadingSkeleton className="h-44" />
                </div>
              ) : upcomingSessions.length > 0 ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {upcomingSessions.slice(0, 4).map((session) => (
                    <SessionCard
                      key={session.id}
                      session={session}
                      viewerRole="STUDENT"
                      onJoinSession={handleJoinPending}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={<CalendarClock size={22} />}
                  title="No upcoming sessions"
                  description={
                    mentor
                      ? "When your mentor creates a session, it will appear here with its join code."
                      : "Pair with a mentor first so they can schedule 1-on-1 sessions with you."
                  }
                  actionNode={
                    <Link
                      href={mentor ? "/sessions/join" : "/mentors"}
                      className="inline-flex h-9 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover"
                    >
                      {mentor ? <LogIn size={14} /> : <Compass size={14} />}
                      {mentor ? "Join with code" : "Find a mentor"}
                    </Link>
                  }
                />
              )}
            </div>

            {/* Assigned Mentor / Requests */}
            <div className="saas-panel p-5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-bold text-foreground">
                  Your 1-on-1 Mentor
                </h3>
                {mentor ? (
                  <Link
                    href={`/mentors/${mentor.id}`}
                    className="text-xs font-semibold text-primary hover:opacity-80"
                  >
                    View profile
                  </Link>
                ) : (
                  <Link
                    href="/mentors"
                    className="text-xs font-semibold text-primary hover:opacity-80"
                  >
                    Browse directory
                  </Link>
                )}
              </div>

              {loading ? (
                <LoadingSkeleton className="h-24" />
              ) : mentor ? (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <UserAvatar
                      name={mentor.profile?.fullName || mentor.email}
                      avatarUrl={mentor.profile?.avatarUrl}
                      size="lg"
                      online={mentor.profile?.availabilityStatus === "Available"}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-base font-bold text-foreground">
                          {mentor.profile?.fullName || mentor.email}
                        </p>
                        {mentor.publicId && (
                          <span className="badge-primary rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold">
                            {mentor.publicId}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {mentor.profile?.headline || mentor.email}
                      </p>
                      {mentor.profile?.skills && mentor.profile.skills.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {mentor.profile.skills.slice(0, 5).map((s) => (
                            <span
                              key={s}
                              className="rounded-md border border-border bg-surface-elevated px-2 py-0.5 text-[11px] text-foreground"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <Link
                    href={`/messages?partnerId=${mentor.id}`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover"
                  >
                    <MessageSquare size={14} /> Message
                  </Link>
                </div>
              ) : pendingRequests.length > 0 ? (
                <div className="space-y-3">
                  <div className="alert-info rounded-xl px-3.5 py-2.5 text-xs">
                    You have {pendingRequests.length} pending 1-on-1 request
                    {pendingRequests.length === 1 ? "" : "s"} awaiting mentor approval.
                  </div>
                  <div className="space-y-2">
                    {pendingRequests.map((req) => (
                      <Link
                        key={req.id}
                        href={`/mentors/${req.mentor.id}`}
                        className="saas-panel-subtle flex items-center justify-between gap-3 p-3 transition hover:border-primary/40"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <UserAvatar
                            name={req.mentor.profile?.fullName || req.mentor.email}
                            avatarUrl={req.mentor.profile?.avatarUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-foreground">
                              {req.mentor.profile?.fullName || req.mentor.email}
                            </p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {req.mentor.profile?.headline || "Requested mentor"}
                            </p>
                          </div>
                        </div>
                        <span className="badge-warning shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
                          Pending
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    <UserIcon size={18} className="shrink-0 text-primary" />
                    <span>
                      You are not paired with a mentor yet. Explore available mentors and send a 1-on-1 request.
                    </span>
                  </div>
                  <Link
                    href="/mentors"
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover"
                  >
                    <Compass size={14} /> Find Mentor
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Latest Notifications + Recent Session Activity */}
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
                Recent Session Activity
              </h3>
              {loading ? (
                <LoadingSkeleton className="h-36" />
              ) : sessions.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No session activity yet.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {sessions.slice(0, 4).map((s) => (
                    <div
                      key={s.id}
                      className="border-l-2 border-primary/45 pl-3"
                    >
                      <p className="text-xs font-semibold text-foreground">
                        {s.title || "Mentorship Session"} ({s.status})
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
        <ConnectionHub mode="STUDENT" onConnectionChanged={loadDashboard} />
      </div>
    </DashboardLayout>
  );
}
