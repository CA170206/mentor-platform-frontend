"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Info,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";

export default function ResetPasswordPage() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const strength =
    password.length === 0
      ? 0
      : password.length < 8
      ? 1
      : /[A-Z]/.test(password) &&
        /[0-9]/.test(password) &&
        /[^A-Za-z0-9]/.test(password)
      ? 3
      : 2;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (!token.trim()) {
      setError("Please enter your password reset token.");
      return;
    }

    if (password.length < 8) {
      setError("New password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmittedNotice(true);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10 text-foreground sm:px-5 sm:py-12">
      <div className="w-full max-w-md">
        <Link
          href="/login"
          className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft size={16} /> Back to login
        </Link>

        <div className="card-surface p-6 shadow-xl sm:p-9">
          <div className="mb-7 text-center">
            <div className="badge-info mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl">
              <ShieldCheck size={28} />
            </div>

            <h1 className="text-2xl font-bold sm:text-3xl">
              Set a new password
            </h1>

            <p className="mt-2.5 text-sm text-muted-foreground">
              Choose a strong password for your MentorHub account.
            </p>
          </div>

          {error && (
            <div role="alert" className="alert-error mb-5 p-3 text-sm">
              {error}
            </div>
          )}

          {submittedNotice && (
            <div className="alert-warning mb-5 p-4 text-xs leading-5">
              <div className="flex items-start gap-2.5">
                <Info size={16} className="mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold">
                    Password reset endpoint not connected
                  </p>
                  <p className="mt-1 opacity-90">
                    Validation passed locally, but token-based password reset
                    requires email token issuance on the backend.
                  </p>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="reset-token"
                className="mb-2 block text-sm font-medium text-foreground"
              >
                Reset token
              </label>
              <input
                id="reset-token"
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste the token from your email"
                className="input-field font-mono text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="new-password"
                className="mb-2 block text-sm font-medium text-foreground"
              >
                New password
              </label>

              <div className="relative">
                <LockKeyhole
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                  size={18}
                />

                <input
                  id="new-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  style={{ paddingLeft: "2.65rem", paddingRight: "2.85rem" }}
                  className="input-field text-sm"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              {password.length > 0 && (
                <div className="mt-2 flex items-center gap-2">
                  <div className="grid flex-1 grid-cols-3 gap-1.5">
                    {[1, 2, 3].map((step) => (
                      <div
                        key={step}
                        className={`h-1.5 rounded-full ${
                          strength >= step
                            ? strength === 1
                              ? "bg-red-500"
                              : strength === 2
                              ? "bg-amber-400"
                              : "bg-emerald-400"
                            : "bg-[var(--progress-track)]"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    {strength === 1
                      ? "Weak"
                      : strength === 2
                      ? "Good"
                      : "Strong"}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="confirm-new-password"
                className="mb-2 block text-sm font-medium text-foreground"
              >
                Confirm new password
              </label>
              <input
                id="confirm-new-password"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                className="input-field text-sm"
              />
            </div>

            <button
              type="submit"
              className="primary-button mt-2 flex items-center justify-center gap-2"
            >
              <span>Update password</span>
              <ArrowRight size={18} />
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
