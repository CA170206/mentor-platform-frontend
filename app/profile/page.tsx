"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Edit3,
  GraduationCap,
  Mail,
  MessageSquare,
  Plus,
  Save,
  Target,
  UserCheck,
  X,
} from "lucide-react";
import { PublicIdBadge } from "../../src/components/domain/PublicIdBadge";
import { DashboardLayout } from "../../src/components/layout/DashboardLayout";
import { useAuth } from "../../src/components/providers/AuthContext";
import { useToast } from "../../src/components/providers/ToastContext";
import { useNotifications } from "../../src/components/providers/NotificationContext";
import { UserAvatar } from "../../src/components/ui/UserAvatar";
import { Button } from "../../src/components/ui/Button";
import { FormInput, FormTextarea } from "../../src/components/ui/FormInput";
import { profileApi } from "../../src/lib/api";

export default function StudentProfilePage() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();
  const { refreshNotifications } = useNotifications();

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [education, setEducation] = useState("");
  const [bio, setBio] = useState("");
  const [learningGoals, setLearningGoals] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [interests, setInterests] = useState<string[]>([]);
  const [newSkill, setNewSkill] = useState("");
  const [newInterest, setNewInterest] = useState("");

  const profile = user?.profile;
  const displayName = editing
    ? fullName
    : profile?.fullName || user?.email || "Student";
  const displayAvatar = editing ? avatarUrl : profile?.avatarUrl || "";
  const displayEducation = editing ? education : profile?.education || "";
  const displayBio = editing ? bio : profile?.bio || "";
  const displayGoals = editing
    ? learningGoals
    : profile?.learningGoals || "";
  const displaySkills = editing ? skills : profile?.skills || [];
  const displayInterests = editing ? interests : profile?.interests || [];

  const toggleEdit = () => {
    if (!editing && user) {
      setFullName(user.profile?.fullName || "");
      setAvatarUrl(user.profile?.avatarUrl || "");
      setEducation(user.profile?.education || "");
      setBio(user.profile?.bio || "");
      setLearningGoals(user.profile?.learningGoals || "");
      setSkills(user.profile?.skills || []);
      setInterests(user.profile?.interests || []);
    }
    setEditing((v) => !v);
  };

  const handleAddSkill = () => {
    const trimmed = newSkill.trim();
    if (!trimmed || skills.includes(trimmed)) return;
    setSkills((prev) => [...prev, trimmed]);
    setNewSkill("");
  };

  const handleAddInterest = () => {
    const trimmed = newInterest.trim();
    if (!trimmed || interests.includes(trimmed)) return;
    setInterests((prev) => [...prev, trimmed]);
    setNewInterest("");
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
      const res = await profileApi.updateMe({
        fullName: fullName.trim(),
        avatarUrl: avatarUrl.trim() || null,
        education: education.trim() || null,
        bio: bio.trim() || null,
        learningGoals: learningGoals.trim() || null,
        skills,
        interests,
      });

      setUser(res.user);
      setEditing(false);
      await refreshNotifications();
      showToast({
        title: "Profile saved",
        description: "Your student profile has been updated in PostgreSQL.",
        variant: "success",
      });
    } catch (err) {
      showToast({
        title: "Save failed",
        description:
          err instanceof Error ? err.message : "Could not update profile.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title="My Profile"
      subtitle="Your real student profile stored in PostgreSQL."
      allowedRoles={["STUDENT"]}
    >
      <div className="space-y-6">
        <section className="saas-panel p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-center gap-4">
              <UserAvatar
                name={displayName}
                avatarUrl={displayAvatar || null}
                size="xl"
                online
              />
              <div className="min-w-0">
                <span className="badge-primary inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase">
                  Student
                </span>
                <h2 className="mt-1.5 truncate text-2xl font-bold text-foreground">
                  {displayName}
                </h2>
                <p className="mt-0.5 flex items-center gap-1.5 break-all text-xs text-muted-foreground">
                  <Mail size={13} className="shrink-0" /> {user?.email}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <PublicIdBadge publicId={user?.publicId} role="STUDENT" compact />
              <Button
                variant={editing ? "outline" : "primary"}
                leftIcon={<Edit3 size={15} />}
                onClick={toggleEdit}
              >
                {editing ? "Cancel editing" : "Edit profile"}
              </Button>
            </div>
          </div>
        </section>

        {editing ? (
          <form onSubmit={handleSave} className="saas-panel space-y-5 p-6">
            <h3 className="text-base font-bold">Edit Student Profile</h3>

            <div className="grid gap-4 md:grid-cols-2">
              <FormInput
                id="stu-name"
                label="Full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
              <FormInput
                id="stu-email"
                label="Email address"
                value={user?.email || ""}
                disabled
                hint="Managed by your MentorHub account."
              />
              <FormInput
                id="stu-edu"
                label="Education"
                value={education}
                onChange={(e) => setEducation(e.target.value)}
                placeholder="University, degree, or program"
              />
              <FormInput
                id="stu-avatar"
                label="Profile picture URL (optional)"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>

            <FormTextarea
              id="stu-bio"
              label="Biography"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell your mentor about your background..."
              rows={3}
            />

            <FormTextarea
              id="stu-goals"
              label="Learning goals"
              value={learningGoals}
              onChange={(e) => setLearningGoals(e.target.value)}
              placeholder="What do you want to achieve through mentorship?"
              rows={3}
            />

            <div>
              <label className="block text-sm font-medium">Skills</label>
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
                      aria-label={`Remove ${skill}`}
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
                  placeholder="Add a skill (e.g., TypeScript)"
                  className="input-field !py-2 text-sm"
                />
                <Button
                  variant="secondary"
                  leftIcon={<Plus size={14} />}
                  onClick={handleAddSkill}
                >
                  Add
                </Button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium">
                Technical interests
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                {interests.map((interest) => (
                  <span
                    key={interest}
                    className="badge-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium"
                  >
                    {interest}
                    <button
                      type="button"
                      onClick={() =>
                        setInterests((prev) =>
                          prev.filter((item) => item !== interest)
                        )
                      }
                      aria-label={`Remove ${interest}`}
                      className="hover:text-error"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
              <div className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  value={newInterest}
                  onChange={(e) => setNewInterest(e.target.value)}
                  placeholder="Add an interest (e.g., System Design)"
                  className="input-field !py-2 text-sm"
                />
                <Button
                  variant="secondary"
                  leftIcon={<Plus size={14} />}
                  onClick={handleAddInterest}
                >
                  Add
                </Button>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button variant="ghost" onClick={toggleEdit}>
                Cancel
              </Button>
              <Button type="submit" loading={saving} leftIcon={<Save size={15} />}>
                Save profile
              </Button>
            </div>
          </form>
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="min-w-0 space-y-6 lg:col-span-2">
              <div className="saas-panel p-6">
                <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
                  <BookOpen size={17} className="text-primary" />
                  About Me
                </h3>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">
                  {displayBio || "No biography added yet. Click Edit profile to add one."}
                </p>

                <h4 className="mt-6 flex items-center gap-2 text-sm font-bold text-foreground">
                  <Target size={16} className="text-primary" />
                  Learning Goals
                </h4>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {displayGoals || "No learning goals added yet."}
                </p>
              </div>

              <div className="saas-panel p-6">
                <h3 className="text-base font-bold text-foreground">
                  Technical Skills
                </h3>
                {displaySkills.length === 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    No skills added yet.
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {displaySkills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}

                <h3 className="mt-6 text-base font-bold text-foreground">
                  Technical Interests
                </h3>
                {displayInterests.length === 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    No technical interests added yet.
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {displayInterests.map((interest) => (
                      <span
                        key={interest}
                        className="badge-primary rounded-xl px-3 py-1 text-xs font-semibold"
                      >
                        {interest}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="min-w-0 space-y-6">
              <div className="saas-panel min-w-0 p-6">
                <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
                  <GraduationCap size={18} className="text-primary" />
                  Education &amp; Account
                </h3>
                <dl className="mt-4 space-y-3 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Student ID (Permanent)</dt>
                    <dd className="mt-0.5 font-mono font-bold text-primary">
                      {user?.publicId || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Education</dt>
                    <dd className="mt-0.5 break-words font-semibold text-foreground">
                      {displayEducation || "Not specified"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Email</dt>
                    <dd className="mt-0.5 break-all font-semibold text-foreground">
                      {user?.email}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Role</dt>
                    <dd className="mt-0.5 font-semibold text-foreground">
                      {user?.role}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="saas-panel min-w-0 p-6">
                <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
                  <UserCheck size={18} className="text-primary" />
                  1-on-1 Connection
                </h3>
                {user?.assignedPartner ? (
                  <div className="mt-4 space-y-3">
                    <div>
                      <span className="badge-success inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
                        Fixed Active Mentor
                      </span>
                      <p className="mt-2 font-bold text-foreground">
                        {user.assignedPartner.profile?.fullName ||
                          user.assignedPartner.email}
                      </p>
                      {user.assignedPartner.publicId && (
                        <p className="mt-0.5 font-mono text-xs text-primary">
                          {user.assignedPartner.publicId}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/mentors/${user.assignedPartner.id}`}
                        className="inline-flex h-8 items-center rounded-lg border border-border bg-surface-elevated px-3 text-xs font-semibold text-foreground hover:border-primary/50"
                      >
                        View mentor
                      </Link>
                      <Link
                        href={`/messages?partnerId=${user.assignedPartner.id}`}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-hover"
                      >
                        <MessageSquare size={12} /> Message
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 space-y-2">
                    <p className="text-xs text-muted-foreground">
                      Not paired with an active mentor yet.
                    </p>
                    <Link
                      href="/dashboard#connections"
                      className="inline-flex text-xs font-semibold text-primary hover:underline"
                    >
                      Connect using a Mentor ID →
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
