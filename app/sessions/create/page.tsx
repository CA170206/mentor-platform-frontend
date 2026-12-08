"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, Copy, PlusCircle, Users, Video } from "lucide-react";
import { DashboardLayout } from "../../../src/components/layout/DashboardLayout";
import { useAuth } from "../../../src/components/providers/AuthContext";
import { useNotifications } from "../../../src/components/providers/NotificationContext";
import { useToast } from "../../../src/components/providers/ToastContext";
import { Button } from "../../../src/components/ui/Button";
import { EmptyState } from "../../../src/components/ui/EmptyState";
import { FormInput, FormSelect, FormTextarea } from "../../../src/components/ui/FormInput";
import { DashboardSkeleton, LoadingSkeleton } from "../../../src/components/ui/LoadingSkeleton";
import { mentorshipsApi, sessionsApi } from "../../../src/lib/api";
import type { MentorshipRecord, Session } from "../../../src/lib/types";

function CreateSessionContent() {
  const searchParams = useSearchParams();
  const preselectedStudentId = searchParams?.get("studentId") || "";
  const { user } = useAuth();
  const { showToast } = useToast();
  const { refreshNotifications } = useNotifications();

  const [students, setStudents] = useState<MentorshipRecord[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(true);
  const [studentId, setStudentId] = useState("");
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [createdSession, setCreatedSession] = useState<Session | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;

    mentorshipsApi
      .getMy()
      .then((res) => {
        if (!active) return;
        const activeList = res.activeStudents ?? [];
        setStudents(activeList);

        if (activeList.length > 0) {
          const match = activeList.find(
            (m) => m.student.id === preselectedStudentId
          );
          setStudentId(match ? match.student.id : activeList[0].student.id);
        } else {
          setStudentId("");
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load your assigned students."
        );
      })
      .finally(() => {
        if (active) setStudentsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, preselectedStudentId]);

  const studentOptions = useMemo(
    () =>
      students.map((m) => ({
        value: m.student.id,
        label: `${m.student.profile?.fullName || m.student.email} (${
          m.student.publicId || m.student.email
        })`,
      })),
    [students]
  );

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!studentId) {
      setError("Please select which assigned student this 1-on-1 session belongs to.");
      return;
    }

    if (title.trim().length < 3) {
      setError("Please enter a session title (at least 3 characters).");
      return;
    }

    setLoading(true);
    try {
      const session = await sessionsApi.createSession({
        title: title.trim(),
        studentId,
        topic: topic.trim() || undefined,
        scheduledAt: scheduledAt || undefined,
      });

      setCreatedSession(session);
      await refreshNotifications();
      showToast({
        title: "Session created!",
        description: `Private join code ${session.joinCode} assigned to your 1-on-1 student.`,
        variant: "success",
      });
      setTitle("");
      setTopic("");
      setScheduledAt("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create session."
      );
    } finally {
      setLoading(false);
    }
  }

  const copyCode = async () => {
    if (!createdSession) return;
    try {
      await navigator.clipboard.writeText(createdSession.joinCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <DashboardLayout
      title="Create 1-on-1 Session"
      subtitle="Select an assigned student and generate a private room join code."
      allowedRoles={["MENTOR"]}
      redirectUnauthenticatedTo="/mentor-login"
    >
      <div className="mx-auto max-w-2xl space-y-6">
        {studentsLoading ? (
          <LoadingSkeleton className="h-80" />
        ) : students.length === 0 ? (
          <EmptyState
            icon={<Users size={24} />}
            title="No active assigned students yet"
            description="Every MentorHub session is strictly 1-on-1 between you and an accepted student. Review pending mentorship requests in My Students first."
            actionNode={
              <Link
                href="/mentor/students"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                <Users size={16} /> Go to My Students
              </Link>
            }
          />
        ) : (
          <div className="saas-panel p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                <PlusCircle size={24} />
              </div>
              <div>
                <h2 className="text-xl font-bold text-foreground">
                  New 1-on-1 Mentorship Session
                </h2>
                <p className="text-xs text-muted-foreground">
                  Creates a private PENDING session and notifies only the selected student.
                </p>
              </div>
            </div>

            {error && (
              <div role="alert" className="alert-error mt-5 p-3.5 text-sm">
                {error}
              </div>
            )}

            {createdSession && (
              <div className="alert-success mt-5 p-4">
                <p className="text-sm font-bold">Session Created Successfully</p>
                <p className="mt-1 text-xs opacity-90">
                  Share this private code with{" "}
                  <strong>
                    {createdSession.student?.profile?.fullName ||
                      createdSession.student?.email ||
                      "your student"}
                  </strong>
                  :
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="rounded-lg border border-border bg-card px-4 py-2 font-mono text-lg font-bold tracking-widest text-foreground">
                    {createdSession.joinCode}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={copied ? <Check size={14} /> : <Copy size={14} />}
                      onClick={copyCode}
                    >
                      {copied ? "Copied" : "Copy code"}
                    </Button>
                    <Link
                      href={`/sessions/${createdSession.id}/room`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-white hover:bg-primary-hover"
                    >
                      <Video size={14} /> Open room
                    </Link>
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={handleCreate} className="mt-6 space-y-4">
              <FormSelect
                id="create-student"
                label="Assigned 1-on-1 Student"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                options={studentOptions}
                hint="Only this student can view, join, and collaborate in this session."
                required
              />

              <FormInput
                id="create-title"
                label="Session title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., PostgreSQL Indexing & Query Review"
                required
              />

              <FormTextarea
                id="create-topic"
                label="Topic / agenda (optional)"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Outline what you'll cover during the session..."
                rows={3}
              />

              <FormInput
                id="create-time"
                label="Scheduled date & time (optional)"
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
              />

              <Button
                type="submit"
                loading={loading}
                fullWidth
                leftIcon={<PlusCircle size={16} />}
              >
                Create session &amp; generate code
              </Button>
            </form>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export default function CreateSessionPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6">
          <DashboardSkeleton />
        </div>
      }
    >
      <CreateSessionContent />
    </Suspense>
  );
}
