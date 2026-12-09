"use client";

import Link from "next/link";
import {
  Award,
  CheckCircle2,
  Clock,
  MessageSquare,
  UserPlus,
  Users,
  Video,
} from "lucide-react";
import type { MentorDirectoryItem } from "../../lib/types";
import { Button } from "../ui/Button";
import { UserAvatar } from "../ui/UserAvatar";

interface MentorCardProps {
  mentor: MentorDirectoryItem;
  viewerRole?: "STUDENT" | "MENTOR";
  hasActiveMentor?: boolean;
  onRequestMentorship?: (mentor: MentorDirectoryItem) => void;
  requesting?: boolean;
}

const availabilityBadge: Record<string, string> = {
  Available: "badge-success",
  Limited: "badge-warning",
  Busy: "badge-neutral",
};

export function MentorCard({
  mentor,
  viewerRole = "STUDENT",
  hasActiveMentor = false,
  onRequestMentorship,
  requesting = false,
}: MentorCardProps) {
  const profile = mentor.profile;
  const fullName = profile?.fullName || mentor.email;
  const availability = profile?.availabilityStatus || "Available";
  const skills = profile?.skills || [];
  const expertise = profile?.expertise || [];
  const duration = profile?.sessionDurationMinutes || 45;
  const relStatus = mentor.relationshipStatus || "NONE";

  return (
    <div className="saas-panel flex h-full flex-col justify-between p-5 transition duration-200 hover:border-primary/45">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <UserAvatar
              name={fullName}
              avatarUrl={profile?.avatarUrl}
              size="lg"
              online={availability === "Available"}
            />
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-foreground sm:text-lg">
                {fullName}
              </h3>
              {mentor.publicId && (
                <p className="mt-0.5 font-mono text-[11px] font-semibold text-primary">
                  {mentor.publicId}
                </p>
              )}
              <p className="line-clamp-2 text-xs text-muted-foreground">
                {profile?.headline || mentor.email}
              </p>
            </div>
          </div>

          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              availabilityBadge[availability] || availabilityBadge.Available
            }`}
          >
            {availability}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
          {typeof profile?.experienceYears === "number" && (
            <span className="inline-flex items-center gap-1">
              <Award size={13} className="text-primary" />
              {profile.experienceYears} yrs exp
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Clock size={13} className="text-primary" />
            {duration}m sessions
          </span>
          {typeof mentor.activeStudentsCount === "number" && (
            <span className="inline-flex items-center gap-1">
              <Users size={13} className="text-primary" />
              {mentor.activeStudentsCount} active{" "}
              {mentor.activeStudentsCount === 1 ? "student" : "students"}
            </span>
          )}
          {typeof mentor.completedSessionsCount === "number" && (
            <span className="inline-flex items-center gap-1">
              <Video size={13} className="text-primary" />
              {mentor.completedSessionsCount} completed
            </span>
          )}
        </div>

        <p className="mt-3 line-clamp-3 text-sm leading-6 text-muted-foreground">
          {profile?.bio || "No mentor biography has been added yet."}
        </p>

        {expertise.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {expertise.slice(0, 4).map((area) => (
              <span
                key={area}
                className="badge-info rounded-lg px-2.5 py-1 text-[11px] font-medium"
              >
                {area}
              </span>
            ))}
          </div>
        )}

        {skills.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {skills.slice(0, 5).map((skill) => (
              <span
                key={skill}
                className="rounded-lg border border-border bg-[var(--card-subtle)] px-2.5 py-1 text-[11px] font-medium text-foreground"
              >
                {skill}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-5 space-y-2.5 border-t border-border pt-4">
        {viewerRole === "STUDENT" && relStatus === "ACTIVE" && (
          <div className="badge-success flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold">
            <CheckCircle2 size={14} /> Your assigned mentor
          </div>
        )}
        {viewerRole === "STUDENT" && relStatus === "PENDING" && (
          <div className="badge-warning flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold">
            <Clock size={14} /> Mentorship request pending
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Link
            href={`/mentors/${mentor.id}`}
            className="inline-flex min-h-9 flex-1 items-center justify-center rounded-xl border border-border px-3 py-2 text-xs font-semibold text-foreground transition hover:border-primary/60 hover:bg-primary/10"
          >
            View profile
          </Link>

          {viewerRole === "STUDENT" && relStatus === "ACTIVE" ? (
            <Link
              href={`/messages?partnerId=${encodeURIComponent(mentor.id)}`}
              className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary-hover"
            >
              <MessageSquare size={14} /> Message
            </Link>
          ) : (
            viewerRole === "STUDENT" &&
            onRequestMentorship && (
              <Button
                size="sm"
                className="flex-1"
                leftIcon={<UserPlus size={14} />}
                loading={requesting}
                disabled={relStatus === "PENDING" || hasActiveMentor}
                onClick={() => onRequestMentorship(mentor)}
              >
                {relStatus === "PENDING"
                  ? "Requested"
                  : hasActiveMentor
                  ? "Assigned"
                  : "Request mentorship"}
              </Button>
            )
          )}
        </div>
      </div>
    </div>
  );
}
