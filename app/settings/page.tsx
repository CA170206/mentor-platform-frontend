"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Info,
  LockKeyhole,
  LogOut,
  Moon,
  Palette,
  Shield,
  Sun,
  User as UserIcon,
} from "lucide-react";
import { DashboardLayout } from "../../src/components/layout/DashboardLayout";
import { useAuth } from "../../src/components/providers/AuthContext";
import { useTheme } from "../../src/components/providers/ThemeContext";
import { useToast } from "../../src/components/providers/ToastContext";
import { Button } from "../../src/components/ui/Button";
import { FormInput } from "../../src/components/ui/FormInput";
import { ConfirmDialog } from "../../src/components/ui/ConfirmDialog";

export default function SettingsPage() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const [notifPrefs, setNotifPrefs] = useState({
    sessionReminders: true,
    roomJoins: true,
    directMessages: true,
    weeklyDigest: false,
  });

  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const handlePasswordChange = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");

    if (!currentPassword) {
      setPasswordError("Please enter your current password.");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    showToast({
      title: "Password change API not mounted yet",
      description:
        "Validation succeeded, but no backend password-update endpoint exists yet so no change was saved.",
      variant: "info",
    });
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  };

  const handleConfirmLogout = async () => {
    await logout();
    setLogoutConfirmOpen(false);
    showToast({
      title: "Signed out",
      description: "Your HTTP-only session cookie has been cleared.",
      variant: "success",
    });
    router.replace("/login");
  };

  return (
    <DashboardLayout
      title="Settings"
      subtitle="Manage your account details, theme preference, notifications, and security."
      allowedRoles={["STUDENT", "MENTOR"]}
    >
      <div className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Account Information */}
          <section className="saas-panel min-w-0 space-y-4 p-6">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
                <UserIcon size={18} className="text-primary" />
                Account Information
              </h2>
              <Link
                href={user?.role === "MENTOR" ? "/mentor/profile" : "/profile"}
                className="text-xs font-semibold text-primary hover:opacity-80"
              >
                Edit profile →
              </Link>
            </div>

            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4 border-b border-border pb-2.5">
                <dt className="text-muted-foreground">Full name</dt>
                <dd className="font-semibold text-foreground">
                  {user?.profile?.fullName || "Not set"}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-border pb-2.5">
                <dt className="text-muted-foreground">Email</dt>
                <dd className="truncate font-semibold text-foreground">
                  {user?.email}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-border pb-2.5">
                <dt className="text-muted-foreground">Role</dt>
                <dd className="badge-primary rounded-full px-2.5 py-0.5 text-xs font-semibold">
                  {user?.role}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">User ID</dt>
                <dd className="truncate font-mono text-xs text-muted-foreground">
                  {user?.id}
                </dd>
              </div>
            </dl>
          </section>

          {/* Theme Preferences */}
          <section className="saas-panel min-w-0 space-y-4 p-6">
            <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
              <Palette size={18} className="text-primary" />
              Appearance &amp; Theme
            </h2>
            <p className="text-xs text-muted-foreground">
              Choose your preferred workspace appearance. Dark theme is the
              default across MentorHub.
            </p>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setTheme("dark")}
                className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition ${
                  theme === "dark"
                    ? "border-primary bg-primary/15"
                    : "border-border bg-surface-elevated hover:border-primary/40"
                }`}
              >
                <Moon size={18} className="text-primary" />
                <div>
                  <p className="text-sm font-semibold text-foreground">Dark Mode</p>
                  <p className="text-xs text-muted-foreground">
                    Warm charcoal &amp; pine
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTheme("light")}
                className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition ${
                  theme === "light"
                    ? "border-primary bg-primary/15"
                    : "border-border bg-surface-elevated hover:border-primary/40"
                }`}
              >
                <Sun size={18} className="text-warning" />
                <div>
                  <p className="text-sm font-semibold text-foreground">Light Mode</p>
                  <p className="text-xs text-muted-foreground">
                    Warm paper &amp; pine
                  </p>
                </div>
              </button>
            </div>
          </section>

          {/* Password Change UI */}
          <section className="saas-panel min-w-0 space-y-4 p-6">
            <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
              <LockKeyhole size={18} className="text-primary" />
              Change Password
            </h2>

            <div className="alert-info flex items-start gap-2 p-3 text-xs">
              <Info size={14} className="mt-0.5 shrink-0" />
              <span>
                Password-change UI preview. Backend endpoint is pending
                implementation.
              </span>
            </div>

            {passwordError && (
              <p role="alert" className="text-xs text-error">
                {passwordError}
              </p>
            )}

            <form onSubmit={handlePasswordChange} className="space-y-3.5">
              <FormInput
                id="cur-pass"
                type="password"
                label="Current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
              />
              <FormInput
                id="new-pass"
                type="password"
                label="New password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
              />
              <FormInput
                id="conf-pass"
                type="password"
                label="Confirm new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
              />
              <Button type="submit" variant="secondary">
                Update password
              </Button>
            </form>
          </section>

          {/* Notification Preferences + Session / Logout */}
          <div className="min-w-0 space-y-6">
            <section className="saas-panel space-y-4 p-6">
              <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
                <Bell size={18} className="text-primary" />
                Notification Preferences
              </h2>

              <div className="space-y-2.5">
                {[
                  {
                    key: "sessionReminders" as const,
                    label: "Upcoming session reminders",
                    desc: "Alert before scheduled sessions start",
                  },
                  {
                    key: "roomJoins" as const,
                    label: "Participant room activity",
                    desc: "Notify when a mentor or student joins",
                  },
                  {
                    key: "directMessages" as const,
                    label: "Direct messages",
                    desc: "In-app notifications for new chat messages",
                  },
                  {
                    key: "weeklyDigest" as const,
                    label: "Weekly progress digest",
                    desc: "Summary of mentorship hours and goals",
                  },
                ].map((pref) => (
                  <label
                    key={pref.key}
                    className="saas-panel-subtle flex cursor-pointer items-center justify-between p-3.5"
                  >
                    <div>
                      <p className="text-xs font-semibold text-foreground">{pref.label}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {pref.desc}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={notifPrefs[pref.key]}
                      onChange={(e) => {
                        setNotifPrefs((prev) => ({
                          ...prev,
                          [pref.key]: e.target.checked,
                        }));
                        showToast({
                          title: "Preference updated locally",
                          variant: "info",
                        });
                      }}
                      className="h-4 w-4 accent-[var(--primary)]"
                    />
                  </label>
                ))}
              </div>
            </section>

            <section className="saas-panel flex flex-wrap items-center justify-between gap-4 p-6">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
                  <Shield size={18} className="text-primary" />
                  Session Authentication
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Sign out to clear your HTTP-only authentication cookie on this
                  device.
                </p>
              </div>
              <Button
                variant="danger"
                leftIcon={<LogOut size={15} />}
                onClick={() => setLogoutConfirmOpen(true)}
              >
                Log out
              </Button>
            </section>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={handleConfirmLogout}
        danger
        title="Sign out of MentorHub?"
        description="You will be logged out and redirected to the login screen."
        confirmLabel="Log out"
      />
    </DashboardLayout>
  );
}
