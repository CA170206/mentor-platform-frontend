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
} from "lucide-react";
import { authApi } from "../../src/lib/api";
import {
  getHomeRouteForRole,
  useAuth,
} from "../../src/components/providers/AuthContext";
import { useToast } from "../../src/components/providers/ToastContext";

export default function MentorLoginPage() {
  const router = useRouter();
  const { user, loading: authLoading, refreshUser, setUser, logout } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoading && user) {
      router.replace(getHomeRouteForRole(user.role));
    }
  }, [authLoading, user, router]);

  async function handleMentorLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await authApi.login({
        email: email.trim(),
        password,
      });

      if (response.user.role !== "MENTOR") {
        await logout();
        setError(
          "This portal is restricted to Mentor accounts. Please sign in through the Student Login page."
        );
        return;
      }

      const verifiedUser = await refreshUser();
      if (!verifiedUser) {
        setUser(null);
        setError(
          "Your browser did not persist the authentication session cookie. Please allow cookies for this site and try again."
        );
        return;
      }

      showToast({
        title: "Mentor workspace unlocked",
        description: `Welcome back, ${verifiedUser.profile?.fullName || response.user.email}`,
        variant: "success",
      });
      router.replace("/mentor/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Mentor sign in failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10 text-foreground sm:px-5 sm:py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground"
          >
            <ArrowLeft size={16} /> Back to home
          </Link>

          <Link
            href="/login"
            className="text-xs font-semibold text-primary hover:underline"
          >
            Student login →
          </Link>
        </div>

        <div className="card-surface p-6 shadow-xl sm:p-9">
          <div className="mb-8 text-center">
            <div className="badge-info mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl">
              <ShieldCheck size={30} />
            </div>

            <span className="badge-info inline-flex rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wider">
              Mentor Portal
            </span>

            <h1 className="mt-3 text-2xl font-bold sm:text-3xl">
              Mentor sign in
            </h1>

            <p className="mt-2.5 text-sm text-muted-foreground">
              Access your assigned students, mentorship requests, and live rooms.
            </p>
          </div>

          {error && (
            <div role="alert" className="alert-error mb-5 p-3 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleMentorLogin} className="space-y-5">
            <div>
              <label
                htmlFor="mentor-email"
                className="mb-2 block text-sm font-medium text-foreground"
              >
                Mentor email
              </label>

              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                  size={18}
                />
                <input
                  id="mentor-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="mentor@mentorhub.dev"
                  style={{ paddingLeft: "2.65rem" }}
                  className="input-field text-sm"
                />
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <label
                  htmlFor="mentor-password"
                  className="block text-sm font-medium text-foreground"
                >
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>

              <div className="relative">
                <LockKeyhole
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                  size={18}
                />

                <input
                  id="mentor-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter mentor password"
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

            <button
              type="submit"
              disabled={loading}
              className="primary-button flex items-center justify-center gap-2"
            >
              <span>{loading ? "Verifying mentor..." : "Sign in to MentorHub"}</span>
              {!loading && <ArrowRight size={18} />}
            </button>
          </form>

          <div className="saas-panel-subtle mt-6 flex flex-wrap items-center gap-x-1.5 gap-y-1 p-3.5 text-xs text-muted-foreground">
            <span>New to MentorHub?</span>
            <Link
              href="/mentor-register"
              className="font-semibold text-primary hover:underline"
            >
              Register as a mentor
            </Link>
            <span>or</span>
            <Link
              href="/register"
              className="font-semibold text-primary hover:underline"
            >
              register as a student
            </Link>
            <span>.</span>
          </div>
        </div>
      </div>
    </main>
  );
}
