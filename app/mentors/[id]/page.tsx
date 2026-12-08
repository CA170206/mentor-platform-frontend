"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Award,
  CalendarClock,
  CheckCircle2,
  Clock,
  Mail,
  MessageSquare,
  UserPlus,
  Users,
  Video,
} from "lucide-react";
import { DashboardLayout } from "../../../src/components/layout/DashboardLayout";
import { useAuth } from "../../../src/components/providers/AuthContext";
import { useToast } from "../../../src/components/providers/ToastContext";
import { Button } from "../../../src/components/ui/Button";
import { EmptyState } from "../../../src/components/ui/EmptyState";
import { FormTextarea } from "../../../src/components/ui/FormInput";
import { DashboardSkeleton, LoadingSkeleton } from "../../../src/components/ui/LoadingSkeleton";
import { Modal } from "../../../src/components/ui/Modal";
import { UserAvatar } from "../../../src/components/ui/UserAvatar";
import { connectionsApi, mentorsApi } from "../../../src/lib/api";
import type { MentorDirectoryItem } from "../../../src/lib/types";

const availabilityBadge: Record<string, string> = {
  Available: "badge-success",
  Limited: "badge-warning",
  Busy: "badge-neutral",
};

function MentorDetailContent() {
  const params = useParams<{ id: string }>();
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [mentor, setMentor] = useState<MentorDirectoryItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showRequestModal, setShowRequestModal] = useState(false);
  const [requestNote, setRequestNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const mentorId = params?.id;

  const loadMentor = useCallback(async () => {
    if (!user || !mentorId) return;
    try {
      const res = await mentorsApi.getById(mentorId);
      setMentor(res.mentor);
      setError(null);
    } catch (err) {
      setMentor(null);
      setError(
        err instanceof Error ? err.message : "Unable to load mentor profile."
      );
    } finally {
      setLoading(false);
    }
  }, [user, mentorId]);

  useEffect(() => {
    if (!user || !mentorId) return;
    let active = true;

    mentorsApi
      .getById(mentorId)
      .then((res) => {
        if (!active) return;
        setMentor(res.mentor);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setMentor(null);
        setError(
          err instanceof Error ? err.message : "Unable to load mentor profile."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, mentorId]);

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mentor) return;
    setSubmitting(true);
    try {
      const res = await connectionsApi.request({
        publicId: mentor.publicId,
        targetUserId: mentor.publicId ? undefined : mentor.id,
        note: requestNote.trim() || undefined,
      });
      showToast({
        title: res.alreadyPendingFromOtherParty
          ? "Incoming request already pending"
          : "Connection request sent",
        description:
          res.message || "Your 1-on-1 request has been delivered.",
        variant: res.alreadyPendingFromOtherParty ? "info" : "success",
      });
      setShowRequestModal(false);
      setRequestNote("");
      await Promise.all([loadMentor(), refreshUser()]);
    } catch (err) {
      showToast({
        title: "Request failed",
        description: err instanceof Error ? err.message : "Unable to send request.",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const profile = mentor?.profile;
  const fullName = profile?.fullName || mentor?.email || "Mentor";
  const availability = profile?.availabilityStatus || "Available";
  const scheduleSlots =
    profile?.availabilitySchedule?.slots?.filter((s) => s.enabled) || [];
  const relStatus = mentor?.relationshipStatus || "NONE";
  const isStudent = user?.role === "STUDENT";
  const hasActiveMentor = Boolean(user?.activeMentorship);

  return (
    <DashboardLayout
      title={mentor ? fullName : "Mentor Profile"}
      subtitle="Verified MentorHub mentor profile and weekly availability."
      allowedRoles={["STUDENT", "MENTOR"]}
    >
      {loading ? (
        <LoadingSkeleton className="h-80" />
      ) : error ? (
        <div className="space-y-4">
          <div role="alert" className="alert-error rounded-xl px-4 py-3 text-sm">
            {error}
          </div>
          <Link
            href="/mentors"
            className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft size={16} /> Back to Mentor Directory
          </Link>
        </div>
      ) : !mentor ? (
        <EmptyState
          icon={<Award size={24} />}
          title="Mentor profile not found"
          description="This mentor account could not be found."
          actionNode={
            <Link
              href="/mentors"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              <ArrowLeft size={16} /> Back to Mentors
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          <Link
            href="/mentors"
            className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft size={16} /> Back to Mentor Directory
          </Link>

          <section className="saas-panel p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <UserAvatar
                  name={fullName}
                  avatarUrl={profile?.avatarUrl}
                  size="xl"
                  online={availability === "Available"}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-2xl font-bold text-foreground">{fullName}</h2>
                    {mentor.publicId && (
                      <span className="badge-primary rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold">
                        {mentor.publicId}
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        availabilityBadge[availability] || availabilityBadge.Available
                      }`}
                    >
                      {availability}
                    </span>
                    {relStatus === "ACTIVE" && (
                      <span className="badge-primary rounded-full px-2.5 py-0.5 text-xs font-semibold">
                        Your Active Mentor
                      </span>
                    )}
                    {relStatus === "PENDING" && (
                      <span className="badge-warning rounded-full px-2.5 py-0.5 text-xs font-semibold">
                        Request Pending
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {profile?.headline || "1-on-1 Software Engineering Mentor"}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <Mail size={13} className="text-primary" />
                      {mentor.email}
                    </span>
                    {typeof profile?.experienceYears === "number" && (
                      <span className="inline-flex items-center gap-1.5">
                        <Award size={14} className="text-primary" />
                        {profile.experienceYears} years experience
                      </span>
                    )}
                    {typeof mentor.activeStudentsCount === "number" && (
                      <span className="inline-flex items-center gap-1.5">
                        <Users size={14} className="text-primary" />
                        {mentor.activeStudentsCount} active{" "}
                        {mentor.activeStudentsCount === 1 ? "student" : "students"}
                      </span>
                    )}
                    {typeof mentor.completedSessionsCount === "number" && (
                      <span className="inline-flex items-center gap-1.5">
                        <Video size={14} className="text-primary" />
                        {mentor.completedSessionsCount} completed sessions
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                {isStudent && relStatus === "ACTIVE" && (
                  <>
                    <Link
                      href={`/messages?partnerId=${mentor.id}`}
                      className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface-elevated px-4 text-sm font-semibold text-foreground transition hover:border-primary/50"
                    >
                      <MessageSquare size={16} />
                      Message mentor
                    </Link>
                    <Link
                      href="/sessions"
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white transition hover:bg-primary-hover"
                    >
                      <Video size={16} />
                      View sessions
                    </Link>
                  </>
                )}

                {isStudent && relStatus === "PENDING" && (
                  <span className="badge-warning inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold">
                    <Clock size={16} />
                    Awaiting Mentor Approval
                  </span>
                )}

                {isStudent &&
                  relStatus !== "ACTIVE" &&
                  relStatus !== "PENDING" &&
                  !hasActiveMentor && (
                    <Button
                      variant="primary"
                      size="md"
                      onClick={() => setShowRequestModal(true)}
                    >
                      <UserPlus size={16} />
                      Request 1-on-1 Mentorship
                    </Button>
                  )}

                {isStudent &&
                  relStatus !== "ACTIVE" &&
                  relStatus !== "PENDING" &&
                  hasActiveMentor && (
                    <span className="badge-neutral inline-flex h-10 items-center rounded-xl px-4 text-xs font-medium">
                      Already paired with an active mentor
                    </span>
                  )}

                {!isStudent && mentor.id === user?.id && (
                  <Link
                    href="/mentor/profile"
                    className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface-elevated px-4 text-sm font-semibold text-foreground hover:border-primary/50"
                  >
                    Edit my profile
                  </Link>
                )}
              </div>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="min-w-0 space-y-6 lg:col-span-2">
              <div className="saas-panel p-6">
                <h3 className="text-base font-bold text-foreground">Biography</h3>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">
                  {profile?.bio || "No biography added yet."}
                </p>

                <h4 className="mt-6 text-sm font-bold text-foreground">
                  Areas of Expertise
                </h4>
                {profile?.expertise && profile.expertise.length > 0 ? (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {profile.expertise.map((area) => (
                      <span
                        key={area}
                        className="badge-primary rounded-xl px-3 py-1 text-xs font-semibold"
                      >
                        {area}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">
                    No areas of expertise listed yet.
                  </p>
                )}

                <h4 className="mt-6 text-sm font-bold text-foreground">
                  Technical Skills
                </h4>
                {profile?.skills && profile.skills.length > 0 ? (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {profile.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">
                    No technical skills listed yet.
                  </p>
                )}
              </div>
            </div>

            <div className="min-w-0 space-y-6">
              <div className="saas-panel min-w-0 p-6">
                <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
                  <CalendarClock size={17} className="text-primary" />
                  Availability &amp; Session Info
                </h3>

                <div className="mt-4 space-y-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <Clock size={15} className="text-primary" />
                      Session length
                    </span>
                    <span className="font-semibold text-foreground">
                      {profile?.sessionDurationMinutes || 45} minutes
                    </span>
                  </div>
                </div>

                <div className="mt-4 border-t border-border pt-4">
                  <p className="text-xs font-semibold text-muted-foreground">
                    Weekly availability
                  </p>
                  {scheduleSlots.length === 0 ? (
                    <p className="mt-2 text-xs text-muted-foreground">
                      No availability slots configured yet.
                    </p>
                  ) : (
                    <div className="mt-2.5 space-y-2">
                      {scheduleSlots.map((slot) => (
                        <div
                          key={slot.id}
                          className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs"
                        >
                          <span className="font-semibold text-foreground">{slot.day}</span>
                          <span className="text-muted-foreground">
                            {slot.startTime} – {slot.endTime}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={showRequestModal}
        onClose={() => {
          if (!submitting) setShowRequestModal(false);
        }}
        title="Request 1-on-1 Mentorship"
        subtitle={`Send a request to ${fullName} with your goals for 1-on-1 mentorship.`}
      >
        <form onSubmit={handleRequestSubmit} className="space-y-4">
          <FormTextarea
            label="Note to mentor (optional)"
            value={requestNote}
            onChange={(e) => setRequestNote(e.target.value)}
            placeholder="Share your background and what you'd like to achieve together..."
            rows={4}
            maxLength={500}
          />
          <div className="flex justify-end gap-2.5">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowRequestModal(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={submitting}>
              <CheckCircle2 size={15} />
              Send Request
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}

export default function MentorDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6">
          <DashboardSkeleton />
        </div>
      }
    >
      <MentorDetailContent />
    </Suspense>
  );
}
