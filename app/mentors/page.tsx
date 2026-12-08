"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, Compass, Sparkles, UserCheck } from "lucide-react";
import { DashboardLayout } from "../../src/components/layout/DashboardLayout";
import { useAuth } from "../../src/components/providers/AuthContext";
import { useToast } from "../../src/components/providers/ToastContext";
import { MentorCard } from "../../src/components/domain/MentorCard";
import { Button } from "../../src/components/ui/Button";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { FilterDropdown } from "../../src/components/ui/FilterDropdown";
import { FormTextarea } from "../../src/components/ui/FormInput";
import { LoadingSkeleton } from "../../src/components/ui/LoadingSkeleton";
import { Modal } from "../../src/components/ui/Modal";
import { SearchBar } from "../../src/components/ui/SearchBar";
import { connectionsApi, mentorsApi, mentorshipsApi } from "../../src/lib/api";
import type { MentorDirectoryItem, MentorshipRecord } from "../../src/lib/types";

export default function MentorsPage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [mentors, setMentors] = useState<MentorDirectoryItem[]>([]);
  const [myRequests, setMyRequests] = useState<MentorshipRecord[]>([]);
  const [activeMentorship, setActiveMentorship] = useState<MentorshipRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("experience");

  const [requestTarget, setRequestTarget] = useState<MentorDirectoryItem | null>(null);
  const [requestNote, setRequestNote] = useState("");
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const isStudent = user?.role === "STUDENT";

  const loadDirectory = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [directoryRes, mentorshipsRes] = await Promise.all([
        mentorsApi.list({
          search: search.trim() || undefined,
          availability: availabilityFilter !== "ALL" ? availabilityFilter : undefined,
          sort: sortBy,
        }),
        user.role === "STUDENT" ? mentorshipsApi.getMy() : Promise.resolve(null),
      ]);

      setMentors(directoryRes.mentors);
      if (mentorshipsRes) {
        setActiveMentorship(mentorshipsRes.activeMentorship ?? null);
        setMyRequests(mentorshipsRes.requests ?? []);
      }
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load mentor directory."
      );
    } finally {
      setLoading(false);
    }
  }, [user, search, availabilityFilter, sortBy]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadDirectory();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [loadDirectory]);

  const pendingRequests = useMemo(
    () => myRequests.filter((r) => r.status === "PENDING"),
    [myRequests]
  );

  const handleOpenRequestModal = (mentor: MentorDirectoryItem) => {
    setRequestTarget(mentor);
    setRequestNote("");
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestTarget) return;

    setSubmittingId(requestTarget.id);
    try {
      const res = await connectionsApi.request({
        publicId: requestTarget.publicId,
        targetUserId: requestTarget.publicId ? undefined : requestTarget.id,
        note: requestNote.trim() || undefined,
      });
      showToast({
        title: res.alreadyPendingFromOtherParty
          ? "Incoming request already pending"
          : "Connection request sent",
        description:
          res.message || "Your 1-on-1 request has been sent to the mentor.",
        variant: res.alreadyPendingFromOtherParty ? "info" : "success",
      });
      setRequestTarget(null);
      setRequestNote("");
      await Promise.all([loadDirectory(), refreshUser()]);
    } catch (err) {
      showToast({
        title: "Could not send request",
        description: err instanceof Error ? err.message : "Request failed.",
        variant: "error",
      });
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <DashboardLayout
      title={isStudent ? "Find a Mentor" : "Mentor Directory"}
      subtitle={
        isStudent
          ? "Browse mentors and request a dedicated 1-on-1 mentorship relationship."
          : "Explore active mentors registered on MentorHub."
      }
      allowedRoles={["STUDENT", "MENTOR"]}
    >
      <div className="space-y-6">
        {isStudent && activeMentorship && (
          <div className="saas-panel flex flex-col justify-between gap-4 border-primary/30 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
                <UserCheck size={20} />
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">
                  Active 1-on-1 Mentor:{" "}
                  {activeMentorship.mentor.profile?.fullName ||
                    activeMentorship.mentor.email}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Each student pairs with one active mentor at a time so your sessions, chat, and goals stay focused.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/mentors/${activeMentorship.mentor.id}`}
                className="inline-flex h-10 items-center rounded-xl border border-border px-3.5 text-xs font-semibold text-foreground hover:border-primary/50"
              >
                View mentor
              </Link>
              <Link
                href={`/messages?partnerId=${activeMentorship.mentor.id}`}
                className="inline-flex h-10 items-center rounded-xl bg-primary px-3.5 text-xs font-semibold text-white hover:bg-primary-hover"
              >
                Open chat
              </Link>
            </div>
          </div>
        )}

        {isStudent && !activeMentorship && pendingRequests.length > 0 && (
          <div className="alert-info flex flex-col justify-between gap-3 rounded-2xl px-4 py-3.5 text-sm sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5">
              <Clock size={16} className="shrink-0" />
              <span>
                You have {pendingRequests.length} pending mentorship{" "}
                {pendingRequests.length === 1 ? "request" : "requests"} awaiting mentor approval.
              </span>
            </div>
            <Link
              href="/dashboard"
              className="text-xs font-semibold underline underline-offset-4"
            >
              View on dashboard
            </Link>
          </div>
        )}

        {/* Search and Filters */}
        <div className="saas-panel p-4">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_190px]">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search by mentor name, skill, or expertise..."
            />
            <FilterDropdown
              label="Status"
              value={availabilityFilter}
              onChange={setAvailabilityFilter}
              options={[
                { label: "All availability", value: "ALL" },
                { label: "Available", value: "Available" },
                { label: "Limited", value: "Limited" },
                { label: "Busy", value: "Busy" },
              ]}
            />
            <FilterDropdown
              label="Sort"
              value={sortBy}
              onChange={setSortBy}
              options={[
                { label: "Most experienced", value: "experience" },
                { label: "Most sessions", value: "sessions" },
                { label: "Newest mentors", value: "newest" },
              ]}
            />
          </div>
        </div>

        {error && (
          <div role="alert" className="alert-error rounded-xl px-4 py-3 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            <LoadingSkeleton className="h-72" />
            <LoadingSkeleton className="h-72" />
            <LoadingSkeleton className="h-72" />
          </div>
        ) : mentors.length === 0 ? (
          <EmptyState
            icon={<Compass size={24} />}
            title={
              search || availabilityFilter !== "ALL"
                ? "No mentors match those filters"
                : "No mentors available yet"
            }
            description={
              search || availabilityFilter !== "ALL"
                ? "Try clearing your search terms or switching the availability filter."
                : "Registered mentors will appear here as soon as they create their profiles."
            }
            actionNode={
              search || availabilityFilter !== "ALL" ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    setAvailabilityFilter("ALL");
                  }}
                >
                  Reset filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {mentors.map((mentor) => (
              <MentorCard
                key={mentor.id}
                mentor={mentor}
                viewerRole={user?.role || "STUDENT"}
                hasActiveMentor={Boolean(activeMentorship)}
                onRequestMentorship={handleOpenRequestModal}
                requesting={submittingId === mentor.id}
              />
            ))}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(requestTarget)}
        onClose={() => {
          if (!submittingId) setRequestTarget(null);
        }}
        title="Request 1-on-1 Mentorship"
        subtitle={
          requestTarget
            ? `Introduce yourself to ${
                requestTarget.profile?.fullName || requestTarget.email
              } and share what you want to work on together.`
            : undefined
        }
      >
        <form onSubmit={handleSubmitRequest} className="space-y-4">
          <div className="saas-panel-subtle flex items-center gap-3 p-3.5 text-xs text-muted-foreground">
            <Sparkles size={16} className="shrink-0 text-primary" />
            <span>
              Once this mentor accepts your request, you will be paired 1-on-1 for private sessions and messaging.
            </span>
          </div>

          <FormTextarea
            label="Note to mentor (optional)"
            value={requestNote}
            onChange={(e) => setRequestNote(e.target.value)}
            placeholder="Hi! I am preparing for system design and React interviews and would love structured 1-on-1 guidance..."
            rows={4}
            maxLength={500}
          />

          <div className="flex flex-wrap justify-end gap-2.5 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setRequestTarget(null)}
              disabled={Boolean(submittingId)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={Boolean(submittingId)}
            >
              <CheckCircle2 size={15} />
              Send Request
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
