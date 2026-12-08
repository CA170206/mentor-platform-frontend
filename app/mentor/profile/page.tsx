"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, ExternalLink, Plus, Save, Users, X } from "lucide-react";
import { PublicIdBadge } from "../../../src/components/domain/PublicIdBadge";
import { DashboardLayout } from "../../../src/components/layout/DashboardLayout";
import { useAuth } from "../../../src/components/providers/AuthContext";
import { useNotifications } from "../../../src/components/providers/NotificationContext";
import { useToast } from "../../../src/components/providers/ToastContext";
import { Button } from "../../../src/components/ui/Button";
import {
  FormInput,
  FormSelect,
  FormTextarea,
} from "../../../src/components/ui/FormInput";
import { UserAvatar } from "../../../src/components/ui/UserAvatar";
import { connectionsApi, profileApi } from "../../../src/lib/api";
import type { MentorshipRecord, User } from "../../../src/lib/types";

function MentorProfileForm({
  user,
  onUserUpdated,
}: {
  user: User;
  onUserUpdated: (next: User) => void;
}) {
  const { showToast } = useToast();
  const { refreshNotifications } = useNotifications();

  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState(user.profile?.fullName || "");
  const [headline, setHeadline] = useState(user.profile?.headline || "");
  const [bio, setBio] = useState(user.profile?.bio || "");
  const [experienceYears, setExperienceYears] = useState(
    user.profile?.experienceYears !== null &&
      user.profile?.experienceYears !== undefined
      ? String(user.profile.experienceYears)
      : ""
  );
  const [sessionDuration, setSessionDuration] = useState(
    String(user.profile?.sessionDurationMinutes || 45)
  );
  const [availabilityStatus, setAvailabilityStatus] = useState(
    user.profile?.availabilityStatus || "Available"
  );
  const [avatarUrl, setAvatarUrl] = useState(user.profile?.avatarUrl || "");
  const [skills, setSkills] = useState<string[]>(user.profile?.skills || []);
  const [expertiseText, setExpertiseText] = useState(
    (user.profile?.expertise || []).join(", ")
  );
  const [newSkill, setNewSkill] = useState("");

  const addSkill = () => {
    const trimmed = newSkill.trim();
    if (!trimmed || skills.includes(trimmed)) return;
    setSkills((prev) => [...prev, trimmed]);
    setNewSkill("");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      showToast({
        title: "Invalid name",
        description: "Full name must be at least 2 characters.",
        variant: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const expertise = expertiseText
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean);

      const res = await profileApi.updateMe({
        fullName: fullName.trim(),
        headline: headline.trim() || null,
        bio: bio.trim() || null,
        avatarUrl: avatarUrl.trim() || null,
        experienceYears: experienceYears ? Number(experienceYears) : null,
        sessionDurationMinutes: Number(sessionDuration),
        availabilityStatus,
        skills,
        expertise,
      });

      onUserUpdated(res.user);
      await refreshNotifications();
      showToast({
        title: "Mentor profile saved",
        description: "Your mentor profile was updated in PostgreSQL.",
        variant: "success",
      });
    } catch (err) {
      showToast({
        title: "Save failed",
        description:
          err instanceof Error ? err.message : "Could not save mentor profile.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="saas-panel space-y-6 p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div className="flex items-center gap-4">
          <UserAvatar
            name={fullName || "Mentor"}
            avatarUrl={avatarUrl || null}
            size="xl"
            online={availabilityStatus === "Available"}
          />
          <div>
            <span className="badge-primary inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
              <Award size={12} /> Verified Mentor Account
            </span>
            <h2 className="mt-1.5 text-xl font-bold text-foreground">
              {fullName || "Mentor"}
            </h2>
            <p className="text-xs text-muted-foreground">{user.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <PublicIdBadge publicId={user.publicId} role="MENTOR" compact />
          <Link
            href={`/mentors/${user.id}`}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3.5 text-xs font-semibold text-foreground hover:border-primary/60"
          >
            View public profile <ExternalLink size={13} />
          </Link>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <FormInput
          id="m-name"
          label="Full name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
        />
        <FormInput
          id="m-headline"
          label="Professional headline"
          value={headline}
          onChange={(e) => setHeadline(e.target.value)}
          placeholder="e.g., Staff Backend Engineer"
        />
        <FormInput
          id="m-exp"
          label="Years of experience"
          type="number"
          min={0}
          max={60}
          value={experienceYears}
          onChange={(e) => setExperienceYears(e.target.value)}
          placeholder="e.g., 8"
        />
        <FormSelect
          id="m-avail"
          label="Availability status"
          value={availabilityStatus}
          onChange={(e) => setAvailabilityStatus(e.target.value)}
          options={[
            { label: "Available for sessions", value: "Available" },
            { label: "Limited slots", value: "Limited" },
            { label: "Busy / Paused", value: "Busy" },
          ]}
        />
        <FormSelect
          id="m-dur"
          label="Default session duration"
          value={sessionDuration}
          onChange={(e) => setSessionDuration(e.target.value)}
          options={[
            { label: "30 minutes", value: "30" },
            { label: "45 minutes", value: "45" },
            { label: "60 minutes", value: "60" },
          ]}
        />
        <FormInput
          id="m-avatar"
          label="Avatar URL (optional)"
          value={avatarUrl}
          onChange={(e) => setAvatarUrl(e.target.value)}
          placeholder="https://..."
        />
      </div>

      <FormTextarea
        id="m-bio"
        label="Biography"
        value={bio}
        onChange={(e) => setBio(e.target.value)}
        placeholder="Describe your background and mentorship focus..."
        rows={4}
      />

      <div>
        <label className="block text-sm font-medium">
          Areas of expertise (comma-separated)
        </label>
        <input
          type="text"
          value={expertiseText}
          onChange={(e) => setExpertiseText(e.target.value)}
          placeholder="e.g., System Design, PostgreSQL, TypeScript"
          className="input-field mt-1.5 text-sm"
        />
      </div>

      <div>
        <label className="block text-sm font-medium">Technical skills</label>
        <div className="mt-2 flex flex-wrap gap-2">
          {skills.map((skill) => (
            <span
              key={skill}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-3 py-1 text-xs font-medium text-foreground"
            >
              {skill}
              <button
                type="button"
                onClick={() =>
                  setSkills((prev) => prev.filter((s) => s !== skill))
                }
                className="text-muted-foreground hover:text-error"
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
        <div className="mt-2.5 flex gap-2">
          <input
            type="text"
            value={newSkill}
            onChange={(e) => setNewSkill(e.target.value)}
            placeholder="Add technical skill..."
            className="input-field !py-2 text-sm"
          />
          <Button
            variant="secondary"
            leftIcon={<Plus size={14} />}
            onClick={addSkill}
          >
            Add
          </Button>
        </div>
      </div>

      <div className="flex justify-end border-t border-border pt-5">
        <Button type="submit" loading={saving} leftIcon={<Save size={15} />}>
          Save mentor profile
        </Button>
      </div>
    </form>
  );
}

export default function MentorProfileEditPage() {
  const { user, setUser } = useAuth();
  const [activeStudents, setActiveStudents] = useState<MentorshipRecord[]>([]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    connectionsApi
      .getMy()
      .then((res) => {
        if (active) setActiveStudents(res.activeStudents || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  return (
    <DashboardLayout
      title="Mentor Profile"
      subtitle="Manage your real mentor profile and permanent MentorHub ID."
      allowedRoles={["MENTOR"]}
      redirectUnauthenticatedTo="/mentor-login"
    >
      {user && (
        <div className="space-y-6">
          <MentorProfileForm key={user.id} user={user} onUserUpdated={setUser} />

          <section className="saas-panel p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
                  <Users size={18} className="text-primary" />
                  Assigned 1-on-1 Students ({activeStudents.length})
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Fixed mentorship assignments established after mutual ID acceptance.
                </p>
              </div>
              <Link
                href="/mentor/dashboard#connections"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Connect with more students →
              </Link>
            </div>

            {activeStudents.length === 0 ? (
              <p className="mt-4 text-xs text-muted-foreground">
                No students assigned yet. Share your {user.publicId} ID or search a Student ID from your dashboard.
              </p>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {activeStudents.map((rel) => (
                  <Link
                    key={rel.id}
                    href={`/mentor/students/${rel.student.id}`}
                    className="saas-panel-subtle flex items-center gap-3 p-3.5 transition hover:border-primary/50"
                  >
                    <UserAvatar
                      name={rel.student.profile?.fullName || rel.student.email}
                      avatarUrl={rel.student.profile?.avatarUrl}
                      size="sm"
                      online
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-foreground">
                        {rel.student.profile?.fullName || rel.student.email}
                      </p>
                      {rel.student.publicId && (
                        <p className="font-mono text-[11px] font-semibold text-primary">
                          {rel.student.publicId}
                        </p>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}
