"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  GraduationCap,
  Mail,
  MessageSquare,
  PlusCircle,
  Target,
  Video,
} from "lucide-react";
import { SessionCard } from "../../../../src/components/domain/SessionCard";
import { DashboardLayout } from "../../../../src/components/layout/DashboardLayout";
import { useAuth } from "../../../../src/components/providers/AuthContext";
import { useToast } from "../../../../src/components/providers/ToastContext";
import { EmptyState } from "../../../../src/components/ui/EmptyState";
import { DashboardSkeleton, LoadingSkeleton } from "../../../../src/components/ui/LoadingSkeleton";
import { UserAvatar } from "../../../../src/components/ui/UserAvatar";
import { mentorshipsApi, sessionsApi } from "../../../../src/lib/api";
import type { MentorshipRecord, PartnerUser, Session } from "../../../../src/lib/types";

function StudentDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [mentorship, setMentorship] = useState<MentorshipRecord | null>(null);
  const [student, setStudent] = useState<PartnerUser | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [endingId, setEndingId] = useState<string | null>(null);

  const studentId = params?.id;

  const loadDetail = useCallback(async () => {
    if (!user || !studentId) return;
    try {
      const res = await mentorshipsApi.getStudentDetail(studentId);
      setMentorship(res.mentorship);
      setStudent(res.student);
      setSessions(res.sessions);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load student profile."
      );
    } finally {
      setLoading(false);
    }
  }, [user, studentId]);

  useEffect(() => {
    if (!user || !studentId) return;
    let active = true;

    mentorshipsApi
      .getStudentDetail(studentId)
      .then((res) => {
        if (!active) return;
        setMentorship(res.mentorship);
        setStudent(res.student);
        setSessions(res.sessions);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Unable to load student profile."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, studentId]);

  const handleEndSession = async (session: Session) => {
    setEndingId(session.id);
    try {
      await sessionsApi.endSession(session.id);
      showToast({
        title: "Session ended",
        description: "1-on-1 session marked completed.",
        variant: "success",
      });
      await loadDetail();
    } catch (err) {
      showToast({
        title: "Unable to end session",
        description: err instanceof Error ? err.message : "Request failed.",
        variant: "error",
      });
    } finally {
      setEndingId(null);
    }
  };

  const fullName = student?.profile?.fullName || student?.email || "Student";
  const completedCount = sessions.filter((s) => s.status === "COMPLETED").length;
  const activeCount = sessions.filter((s) => s.status === "ACTIVE").length;

  return (
    <DashboardLayout
      title={student ? fullName : "Student Workspace"}
      subtitle="Dedicated 1-on-1 profile, learning goals, and session history."
      allowedRoles={["MENTOR"]}
      redirectUnauthenticatedTo="/mentor-login"
    >
      {loading ? (
        <LoadingSkeleton className="h-80" />
      ) : error ? (
        <div className="space-y-4">
          <div role="alert" className="alert-error rounded-xl px-4 py-3 text-sm">
            {error}
          </div>
          <Link
            href="/mentor/students"
            className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft size={16} /> Back to My Students
          </Link>
        </div>
      ) : !student || !mentorship ? (
        <EmptyState
          icon={<GraduationCap size={24} />}
          title="Student not found"
          description="You can only view details for your assigned 1-on-1 students."
          actionNode={
            <Link
              href="/mentor/students"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              <ArrowLeft size={16} /> Back to My Students
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          <Link
            href="/mentor/students"
            className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft size={16} /> Back to My Students
          </Link>

          <section className="saas-panel space-y-6 p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <UserAvatar
                  name={fullName}
                  avatarUrl={student.profile?.avatarUrl}
                  size="xl"
                  online
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge-success inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                      Assigned 1-on-1 Student
                    </span>
                    {student.publicId && (
                      <span className="badge-primary rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold">
                        {student.publicId}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1.5 text-2xl font-bold text-foreground">
                    {fullName}
                  </h2>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Mail size={13} /> {student.email}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <Link
                  href={`/messages?partnerId=${student.id}`}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-4 text-xs font-semibold text-foreground hover:border-primary/60"
                >
                  <MessageSquare size={14} /> Message student
                </Link>
                <Link
                  href={`/sessions/create?studentId=${student.id}`}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover"
                >
                  <PlusCircle size={14} /> Create session
                </Link>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="saas-panel-subtle p-4">
                <p className="text-xs text-muted-foreground">Education</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <GraduationCap size={15} className="text-primary" />
                  {student.profile?.education || "Not provided yet"}
                </p>
              </div>
              <div className="saas-panel-subtle p-4">
                <p className="text-xs text-muted-foreground">Completed Sessions</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <Video size={15} className="text-primary" />
                  {completedCount}
                </p>
              </div>
              <div className="saas-panel-subtle p-4">
                <p className="text-xs text-muted-foreground">Active Sessions</p>
                <p className="mt-1 text-sm font-semibold text-success">
                  {activeCount}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-foreground">Biography</h3>
                <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                  {student.profile?.bio || "No student biography added yet."}
                </p>
              </div>

              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                  <Target size={15} className="text-primary" />
                  Learning Goals
                </h3>
                <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                  {student.profile?.learningGoals ||
                    "No learning goals specified yet."}
                </p>
              </div>

              <div>
                <h3 className="text-sm font-bold text-foreground">Skills</h3>
                {student.profile?.skills && student.profile.skills.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {student.profile.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-lg border border-border bg-surface-elevated px-3 py-1 text-xs font-medium text-foreground"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">
                    No skills listed yet.
                  </p>
                )}
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="text-lg font-bold text-foreground">
              1-on-1 Sessions with {fullName}
            </h3>
            {sessions.length === 0 ? (
              <EmptyState
                icon={<Video size={24} />}
                title="No sessions created yet"
                description="Create a private 1-on-1 session to work together in a shared live room."
                actionNode={
                  <Link
                    href={`/sessions/create?studentId=${student.id}`}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover"
                  >
                    <PlusCircle size={14} /> Create first session
                  </Link>
                }
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {sessions.map((session) => (
                  <SessionCard
                    key={session.id}
                    session={session}
                    viewerRole="MENTOR"
                    onJoinSession={(target) =>
                      router.push(`/sessions/${target.id}/room`)
                    }
                    onEndSession={handleEndSession}
                    ending={endingId === session.id}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}

export default function MentorStudentDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6">
          <DashboardSkeleton />
        </div>
      }
    >
      <StudentDetailContent />
    </Suspense>
  );
}
