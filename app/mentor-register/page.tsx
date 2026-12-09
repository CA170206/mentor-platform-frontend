"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import { authApi } from "../../src/lib/api";
import {
  getHomeRouteForRole,
  useAuth,
} from "../../src/components/providers/AuthContext";
import { useToast } from "../../src/components/providers/ToastContext";

export default function MentorRegisterPage() {
  const router = useRouter();
  const { user, loading: authLoading, refreshUser, setUser } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoading && user) {
      router.replace(getHomeRouteForRole(user.role));
    }
  }, [authLoading, user, router]);

  async function handleRegister(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (fullName.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await authApi.register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        role: "MENTOR",
      });

      const verifiedUser = await refreshUser();
      if (!verifiedUser) {
        setUser(null);
        setError(
          "Mentor account was created, but your browser blocked the session cookie. Please enable cookies and sign in."
        );
        return;
      }

      showToast({
        title: "Mentor account created!",
        description: "Your mentor workspace is ready.",
        variant: "success",
      });
      router.replace("/mentor/dashboard");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Mentor registration failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10 text-foreground sm:px-5 sm:py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/mentor-login"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground"
          >
            <ArrowLeft size={16} /> Back to mentor login
          </Link>

          <Link
            href="/register"
            className="text-xs font-semibold text-primary hover:underline"
          >
            Student registration →
          </Link>
        </div>

        <div className="card-surface p-6 shadow-xl sm:p-9">
          <div className="mb-7 text-center">
            <div className="badge-info mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl">
              <ShieldCheck size={30} />
            </div>

            <span className="badge-info inline-flex rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wider">
              Mentor Onboarding
            </span>

            <h1 className="mt-3 text-2xl font-bold sm:text-3xl">
              Register as Mentor
            </h1>
            <p className="mt-2.5 text-sm text-muted-foreground">
              Guide students through dedicated one-on-one mentorship sessions.
            </p>
          </div>

          {error && (
            <div role="alert" className="alert-error mb-5 p-3 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label
                htmlFor="mentor-fullName"
                className="mb-2 block text-sm font-medium text-foreground"
              >
                Full name
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                  size={18}
                />
                <input
                  id="mentor-fullName"
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  style={{ paddingLeft: "2.65rem" }}
                  className="input-field text-sm"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="mentor-reg-email"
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
                  id="mentor-reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="mentor@example.com"
                  style={{ paddingLeft: "2.65rem" }}
                  className="input-field text-sm"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="mentor-reg-password"
                className="mb-2 block text-sm font-medium text-foreground"
              >
                Password
              </label>
              <div className="relative">
                <LockKeyhole
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                  size={18}
                />
                <input
                  id="mentor-reg-password"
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
            </div>

            <div>
              <label
                htmlFor="mentor-reg-confirm"
                className="mb-2 block text-sm font-medium text-foreground"
              >
                Confirm password
              </label>
              <input
                id="mentor-reg-confirm"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className="input-field text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="primary-button flex items-center justify-center gap-2"
            >
              <span>
                {loading ? "Creating mentor account..." : "Create mentor account"}
              </span>
              {!loading && <ArrowRight size={18} />}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
