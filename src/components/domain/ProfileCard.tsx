"use client";

import Link from "next/link";
import { Edit3, Mail } from "lucide-react";
import type { User } from "../../lib/types";
import { UserAvatar } from "../ui/UserAvatar";

interface ProfileCardProps {
  user: User;
  completionPercent?: number;
  editHref?: string;
}

export function ProfileCard({
  user,
  completionPercent,
  editHref,
}: ProfileCardProps) {
  const fullName = user.profile?.fullName || "MentorHub User";
  const skills = user.profile?.skills || [];

  return (
    <div className="saas-panel p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <UserAvatar
            name={fullName}
            avatarUrl={user.profile?.avatarUrl}
            size="xl"
            online
          />
          <div className="min-w-0">
            <span className="badge-info inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide">
              {user.role}
            </span>
            <h2 className="mt-1.5 truncate text-xl font-bold text-foreground">
              {fullName}
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
              <Mail size={13} className="shrink-0" />
              <span className="truncate">{user.email}</span>
            </p>
          </div>
        </div>

        {editHref && (
          <Link
            href={editHref}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-border px-3.5 py-2 text-xs font-semibold text-foreground transition hover:border-primary/60 hover:bg-primary/10"
          >
            <Edit3 size={14} />
            Edit profile
          </Link>
        )}
      </div>

      {user.profile?.bio && (
        <p className="mt-4 break-words text-sm leading-6 text-muted-foreground">
          {user.profile.bio}
        </p>
      )}

      {skills.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {skills.map((skill) => (
            <span
              key={skill}
              className="rounded-lg border border-border bg-[var(--card-subtle)] px-2.5 py-1 text-xs font-medium text-foreground"
            >
              {skill}
            </span>
          ))}
        </div>
      )}

      {typeof completionPercent === "number" && (
        <div className="mt-5 border-t border-border pt-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-muted-foreground">
              Profile completion
            </span>
            <span className="font-bold text-primary">{completionPercent}%</span>
          </div>
          <div
            className="mt-2 h-2 overflow-hidden rounded-full"
            style={{ backgroundColor: "var(--progress-track)" }}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] transition-all"
              style={{ width: `${completionPercent}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
