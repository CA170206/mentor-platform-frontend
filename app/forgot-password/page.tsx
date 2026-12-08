"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Info, KeyRound, Mail } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submittedNotice, setSubmittedNotice] = useState(false);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Please enter a valid email address.");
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
              <KeyRound size={28} />
            </div>

            <h1 className="text-2xl font-bold sm:text-3xl">
              Reset your password
            </h1>

            <p className="mt-2.5 text-sm text-muted-foreground">
              Enter the email linked to your MentorHub account to request a
              password reset link.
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
                    Password reset email service not configured
                  </p>
                  <p className="mt-1 opacity-90">
                    An external email delivery service is not attached yet, so no
                    email was sent for{" "}
                    <span className="font-semibold">{email}</span>.
                  </p>
                  <Link
                    href="/reset-password"
                    className="mt-2 inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                  >
                    Preview reset password screen <ArrowRight size={13} />
                  </Link>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="reset-email"
                className="mb-2 block text-sm font-medium text-foreground"
              >
                Email address
              </label>

              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                  size={18}
                />
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  style={{ paddingLeft: "2.65rem" }}
                  className="input-field text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="primary-button flex items-center justify-center gap-2"
            >
              <span>Request reset link</span>
              <ArrowRight size={18} />
            </button>
          </form>

          <div className="my-6 border-t border-border" />

          <p className="text-center text-sm text-muted-foreground">
            Remembered your password?{" "}
            <Link
              href="/login"
              className="font-semibold text-primary hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
