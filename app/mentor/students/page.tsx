"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  Clock,
  GraduationCap,
  Mail,
  MessageSquare,
  PlusCircle,
  Users,
  Video,
  X,
} from "lucide-react";
import { DashboardLayout } from "../../../src/components/layout/DashboardLayout";
import { useAuth } from "../../../src/components/providers/AuthContext";
import { useToast } from "../../../src/components/providers/ToastContext";
import { Button } from "../../../src/components/ui/Button";
import { EmptyState } from "../../../src/components/ui/EmptyState";
import { LoadingSkeleton } from "../../../src/components/ui/LoadingSkeleton";
import { SearchBar } from "../../../src/components/ui/SearchBar";
import { UserAvatar } from "../../../src/components/ui/UserAvatar";
import { connectionsApi, sessionsApi } from "../../../src/lib/api";
import type {
  ConnectionRequestRecord,
  MentorshipRecord,
  Session,
} from "../../../src/lib/types";

export default function MentorStudentsPage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [activeMentorships, setActiveMentorships] = useState<MentorshipRecord[]>([]);
  const [pendingRequests, setPendingRequests] = useState<ConnectionRequestRecord[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [processingId, setProcessingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [connRes, mySessions] = await Promise.all([
        connectionsApi.getMy(),
        sessionsApi.getMySessions(),
      ]);
      setActiveMentorships(connRes.activeStudents ?? []);
      setPendingRequests(
        (connRes.incomingRequests ?? []).filter((r) => r.status === "PENDING")
      );
      setSessions(mySessions);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load students and mentorship requests."
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;

    Promise.all([connectionsApi.getMy(), sessionsApi.getMySessions()])
      .then(([connRes, mySessions]) => {
        if (!active) return;
        setActiveMentorships(connRes.activeStudents ?? []);
        setPendingRequests(
          (connRes.incomingRequests ?? []).filter((r) => r.status === "PENDING")
        );
        setSessions(mySessions);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load students and mentorship requests."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  const handleDecision = async (
    mentorshipId: string,
    decision: "accept" | "reject"
  ) => {
    setProcessingId(mentorshipId);
    try {
      const res =
        decision === "accept"
          ? await connectionsApi.accept(mentorshipId)
          : await connectionsApi.reject(mentorshipId);

      showToast({
        title: decision === "accept" ? "Student accepted" : "Request declined",
        description:
          res.message ||
          (decision === "accept"
            ? "1-on-1 mentorship is now active."
            : "The mentorship request has been declined."),
        variant: decision === "accept" ? "success" : "info",
      });
      await Promise.all([loadData(), refreshUser()]);
    } catch (err) {
      showToast({
        title: "Action failed",
        description:
          err instanceof Error
            ? err.message
            : "Could not update mentorship request.",
        variant: "error",
      });
    } finally {
      setProcessingId(null);
    }
  };

  const sessionStatsByStudent = useMemo(() => {
    const map = new Map<string, { total: number; active: number; completed: number }>();
    for (const s of sessions) {
      if (!s.studentId) continue;
      const current = map.get(s.studentId) || { total: 0, active: 0, completed: 0 };
      current.total += 1;
      if (s.status === "ACTIVE") current.active += 1;
      if (s.status === "COMPLETED") current.completed += 1;
      map.set(s.studentId, current);
    }
    return map;
  }, [sessions]);

  const filteredActive = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activeMentorships;
    return activeMentorships.filter((m) => {
      const name = m.student.profile?.fullName?.toLowerCase() || "";
      const email = m.student.email.toLowerCase();
      const goals = m.student.profile?.learningGoals?.toLowerCase() || "";
      const skills = (m.student.profile?.skills || []).join(" ").toLowerCase();
      return (
        name.includes(q) ||
        email.includes(q) ||
        goals.includes(q) ||
        skills.includes(q)
      );
    });
  }, [activeMentorships, search]);

  return (
    <DashboardLayout
      title="My Students"
      subtitle="Review 1-on-1 mentorship requests and manage each assigned student individually."
      allowedRoles={["MENTOR"]}
      redirectUnauthenticatedTo="/mentor-login"
    >
      <div className="space-y-6">
        {error && (
          <div role="alert" className="alert-error rounded-xl px-4 py-3 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            <LoadingSkeleton className="h-40" />
            <LoadingSkeleton className="h-64" />
          </div>
        ) : (
          <>
            {/* Pending Mentorship Requests */}
            {pendingRequests.length > 0 && (
              <section className="saas-panel border-warning/35 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
                      <Clock size={18} className="text-warning" />
                      Pending Mentorship Requests
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Accepting starts a dedicated 1-on-1 mentorship with that student.
                    </p>
                  </div>
                  <span className="badge-warning rounded-full px-3 py-1 text-xs font-semibold">
                    {pendingRequests.length} pending
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  {pendingRequests.map((req) => {
                    const studentName =
                      req.student.profile?.fullName || req.student.email;
                    const busy = processingId === req.id;

                    return (
                      <div
                        key={req.id}
                        className="saas-panel-subtle flex flex-col justify-between gap-4 p-4 lg:flex-row lg:items-center"
                      >
                        <div className="flex min-w-0 items-start gap-3.5">
                          <UserAvatar
                            name={studentName}
                            avatarUrl={req.student.profile?.avatarUrl}
                            size="lg"
                          />
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-bold text-foreground">
                                {studentName}
                              </h3>
                              {req.student.publicId && (
                                <span className="badge-primary rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold">
                                  {req.student.publicId}
                                </span>
                              )}
                              <span className="text-xs text-muted-foreground">
                                {req.student.email}
                              </span>
                            </div>
                            {req.student.profile?.education && (
                              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <GraduationCap size={13} className="text-primary" />
                                {req.student.profile.education}
                              </p>
                            )}
                            {req.note && (
                              <p className="rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground">
                                &ldquo;{req.note}&rdquo;
                              </p>
                            )}
                            {req.student.profile?.learningGoals && (
                              <p className="line-clamp-2 text-xs text-muted-foreground">
                                Goals: {req.student.profile.learningGoals}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleDecision(req.id, "reject")}
                            disabled={Boolean(processingId)}
                            loading={busy}
                          >
                            <X size={15} />
                            Reject
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleDecision(req.id, "accept")}
                            disabled={Boolean(processingId)}
                            loading={busy}
                          >
                            <Check size={15} />
                            Accept 1-on-1
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Assigned Students Directory */}
            <section className="space-y-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-bold text-foreground">
                    Assigned Students ({activeMentorships.length})
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Every student has their own private sessions, chat history, and goals.
                  </p>
                </div>
                {activeMentorships.length > 0 && (
                  <SearchBar
                    value={search}
                    onChange={setSearch}
                    placeholder="Search your students..."
                    className="w-full sm:w-72"
                  />
                )}
              </div>

              {activeMentorships.length === 0 ? (
                <EmptyState
                  icon={<Users size={24} />}
                  title="No assigned students yet"
                  description="When a student sends you a mentorship request and you accept it, their profile and 1-on-1 workspace will appear here."
                />
              ) : filteredActive.length === 0 ? (
                <EmptyState
                  icon={<Users size={24} />}
                  title="No matching students"
                  description="No assigned student matched your search."
                  actionNode={
                    <Button variant="secondary" size="sm" onClick={() => setSearch("")}>
                      Clear search
                    </Button>
                  }
                />
              ) : (
                <div className="grid gap-5 md:grid-cols-2">
                  {filteredActive.map((item) => {
                    const student = item.student;
                    const studentName = student.profile?.fullName || student.email;
                    const counts = sessionStatsByStudent.get(student.id) || {
                      total: item._count?.sessions || 0,
                      active: 0,
                      completed: 0,
                    };

                    return (
                      <div
                        key={item.id}
                        className="saas-panel flex flex-col justify-between gap-5 p-5 sm:p-6"
                      >
                        <div className="space-y-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3.5">
                              <UserAvatar
                                name={studentName}
                                avatarUrl={student.profile?.avatarUrl}
                                size="lg"
                                online
                              />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <h3 className="truncate text-lg font-bold text-foreground">
                                    {studentName}
                                  </h3>
                                  {student.publicId && (
                                    <span className="badge-primary rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold">
                                      {student.publicId}
                                    </span>
                                  )}
                                </div>
                                <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                                  <Mail size={12} /> {student.email}
                                </p>
                              </div>
                            </div>
                            <span className="badge-success shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                              Active 1-on-1
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-2.5 text-center">
                            <div className="saas-panel-subtle px-2.5 py-2">
                              <p className="text-[11px] text-muted-foreground">Total</p>
                              <p className="mt-0.5 text-sm font-bold text-foreground">
                                {counts.total}
                              </p>
                            </div>
                            <div className="saas-panel-subtle px-2.5 py-2">
                              <p className="text-[11px] text-muted-foreground">Active</p>
                              <p className="mt-0.5 text-sm font-bold text-success">
                                {counts.active}
                              </p>
                            </div>
                            <div className="saas-panel-subtle px-2.5 py-2">
                              <p className="text-[11px] text-muted-foreground">Completed</p>
                              <p className="mt-0.5 text-sm font-bold text-foreground">
                                {counts.completed}
                              </p>
                            </div>
                          </div>

                          {student.profile?.learningGoals && (
                            <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">
                              <span className="font-semibold text-foreground">Goals: </span>
                              {student.profile.learningGoals}
                            </p>
                          )}

                          {student.profile?.skills && student.profile.skills.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {student.profile.skills.slice(0, 5).map((skill) => (
                                <span
                                  key={skill}
                                  className="rounded-lg border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-medium text-foreground"
                                >
                                  {skill}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                          <Link
                            href={`/mentor/students/${student.id}`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 text-xs font-semibold text-foreground hover:border-primary/50"
                          >
                            <Video size={14} /> Details
                          </Link>
                          <Link
                            href={`/messages?partnerId=${student.id}`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 text-xs font-semibold text-foreground hover:border-primary/50"
                          >
                            <MessageSquare size={14} /> Message
                          </Link>
                          <Link
                            href={`/sessions/create?studentId=${student.id}`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-white hover:bg-primary-hover"
                          >
                            <PlusCircle size={14} /> Create session
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
