"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  LockKeyhole,
  Mail,
  User,
} from "lucide-react";
import { authApi } from "../../src/lib/api";
import {
  getHomeRouteForRole,
  useAuth,
} from "../../src/components/providers/AuthContext";
import { useToast } from "../../src/components/providers/ToastContext";

export default function RegisterPage() {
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
        role: "STUDENT",
      });

      const verifiedUser = await refreshUser();
      if (!verifiedUser) {
        setUser(null);
        setError(
          "Account was created, but your browser blocked the session cookie. Please enable cookies and sign in."
        );
        return;
      }

      showToast({
        title: "Account created!",
        description: "Welcome to MentorHub.",
        variant: "success",
      });
      router.replace(getHomeRouteForRole(verifiedUser.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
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
            href="/mentor-register"
            className="text-xs font-semibold text-primary hover:underline"
          >
            Mentor registration →
          </Link>
        </div>

        <div className="card-surface p-6 shadow-xl sm:p-9">
          <div className="mb-7 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <GraduationCap size={30} />
            </div>

            <h1 className="text-2xl font-bold sm:text-3xl">
              Create your account
            </h1>

            <p className="mt-2.5 text-sm text-muted-foreground">
              Start learning with dedicated one-on-one mentorship.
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
                htmlFor="fullName"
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
                  id="fullName"
                  type="text"
                  autoComplete="name"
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
                htmlFor="email"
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
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  style={{ paddingLeft: "2.65rem" }}
                  className="input-field text-sm"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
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
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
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
                htmlFor="confirmPassword"
                className="mb-2 block text-sm font-medium text-foreground"
              >
                Confirm password
              </label>

              <input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className="input-field text-sm"
              />
            </div>

            <div className="alert-info p-3 text-xs leading-5">
              You are creating a{" "}
              <span className="font-semibold">Student</span> account. Once
              signed in, you can browse mentors and request a 1-on-1 match.
            </div>

            <button
              type="submit"
              disabled={loading}
              className="primary-button flex items-center justify-center gap-2"
            >
              <span>{loading ? "Creating account..." : "Create account"}</span>
              {!loading && <ArrowRight size={18} />}
            </button>
          </form>

          <div className="my-6 border-t border-border" />

          <p className="text-center text-sm text-muted-foreground">
            Already have an account?{" "}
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
