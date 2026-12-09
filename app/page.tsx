"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Code2,
  GraduationCap,
  MessageSquare,
  Moon,
  ShieldCheck,
  Sun,
  Users,
  Video,
} from "lucide-react";
import { useTheme } from "../src/components/providers/ThemeContext";

const features = [
  {
    icon: Code2,
    tone: "primary" as const,
    title: "Collaborative Coding",
    description:
      "Work on code together with your mentor in a real-time shared editor.",
  },
  {
    icon: Video,
    tone: "accent" as const,
    title: "Live Video Sessions",
    description:
      "Connect face-to-face and get personalized guidance from anywhere.",
  },
  {
    icon: MessageSquare,
    tone: "primary" as const,
    title: "Instant Communication",
    description:
      "Discuss problems, share ideas and stay connected through live chat.",
  },
  {
    icon: Users,
    tone: "accent" as const,
    title: "Personalized Mentorship",
    description:
      "Get one-on-one attention and guidance tailored to your learning goals.",
  },
];

export default function Home() {
  const { theme, toggleTheme } = useTheme();

  return (
    <main className="min-h-screen bg-background text-foreground transition-colors">
      {/* Navigation */}
      <header className="border-b border-border/70 bg-background/95 backdrop-blur-sm">
        <nav className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <div className="rounded-xl bg-primary p-2.5 text-primary-foreground shadow-sm">
              <GraduationCap size={22} />
            </div>
            <span className="text-xl font-bold tracking-tight text-foreground">
              Mentor<span className="text-primary">Hub</span>
            </span>
          </Link>

          <div className="hidden items-center gap-8 text-sm font-medium text-muted-foreground md:flex">
            <a href="#features" className="transition hover:text-foreground">
              Features
            </a>
            <a href="#about" className="transition hover:text-foreground">
              About
            </a>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              data-testid="landing-theme-toggle"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground transition hover:border-primary/60"
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
              <span className="hidden sm:inline">
                {theme === "dark" ? "Light" : "Dark"}
              </span>
            </button>

            <Link
              href="/login"
              className="hidden rounded-xl px-4 py-2.5 text-sm font-medium text-muted-foreground transition hover:text-foreground sm:inline-flex"
            >
              Log in
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary-hover"
            >
              Get started <ArrowRight className="ml-1.5 inline" size={15} />
            </Link>
          </div>
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-12 sm:px-6 sm:pt-18 lg:grid-cols-12 lg:gap-14 lg:pb-24 lg:pt-24">
        <div className="lg:col-span-7">
          <div className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-semibold text-muted-foreground shadow-xs">
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
            Focused one-on-one engineering mentorship
          </div>

          <h1 className="max-w-2xl text-4xl font-bold leading-[1.12] tracking-tight text-foreground sm:text-5xl md:text-6xl">
            Learn faster.
            <br />
            Build smarter.
            <br />
            <span className="text-primary underline decoration-[var(--accent)] decoration-2 underline-offset-8">
              Grow together.
            </span>
          </h1>

          <p className="mt-7 max-w-xl text-base leading-8 text-muted-foreground sm:text-lg">
            Connect with experienced mentors through personalized one-on-one
            sessions, live coding, video calls and real-time collaboration.
          </p>

          <div className="mt-9 flex flex-wrap gap-3.5">
            <Link
              href="/register"
              className="inline-flex items-center rounded-xl bg-primary px-7 py-3.5 font-semibold text-primary-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-hover"
            >
              Start learning <ArrowRight className="ml-2 inline" size={18} />
            </Link>

            <Link
              href="/login"
              className="inline-flex items-center rounded-xl border border-border bg-card px-7 py-3.5 font-semibold text-foreground transition hover:border-primary/60"
            >
              Sign in
            </Link>
          </div>

          <div className="mt-9 flex flex-wrap gap-6 text-sm text-muted-foreground">
            <span className="flex items-center gap-2">
              <CheckCircle2 size={17} className="text-success" />
              One-on-one learning
            </span>
            <span className="flex items-center gap-2">
              <CheckCircle2 size={17} className="text-success" />
              Live collaboration
            </span>
          </div>
        </div>

        {/* Product preview */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-border bg-card p-5 text-foreground shadow-lg shadow-black/5">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-primary/12 p-2.5 text-primary">
                  <Code2 size={20} />
                </div>
                <div>
                  <p className="font-semibold text-foreground">
                    Live coding session
                  </p>
                  <p className="text-xs text-muted-foreground">
                    JavaScript practice
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--success-border)] bg-[var(--success-bg)] px-2.5 py-1 text-xs font-medium text-success">
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                Live
              </span>
            </div>

            <div className="mt-4 rounded-xl border border-border bg-card-subtle p-5 font-mono text-sm leading-8">
              <p className="text-muted-foreground">
                {"// Your next breakthrough"}
              </p>
              <p>
                <span className="font-medium text-[var(--accent)]">
                  function
                </span>{" "}
                <span className="font-semibold text-primary">learn</span>(){" "}
                {"{"}
              </p>
              <p className="pl-5 text-foreground">
                <span className="font-medium text-[var(--accent)]">const</span>{" "}
                mentor ={" "}
                <span className="text-success">&quot;expert&quot;</span>;
              </p>
              <p className="pl-5 text-foreground">
                <span className="font-medium text-[var(--accent)]">return</span>{" "}
                growth;
              </p>
              <p>{"}"}</p>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-border bg-surface-elevated p-4">
                <Video size={20} className="mb-2.5 text-primary" />
                <p className="text-sm font-semibold text-foreground">
                  Video call
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Face-to-face guidance
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface-elevated p-4">
                <MessageSquare
                  size={20}
                  className="mb-2.5 text-[var(--accent)]"
                />
                <p className="text-sm font-semibold text-foreground">
                  Live chat
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Instant discussions
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section
        id="features"
        className="border-t border-border bg-card-subtle px-4 py-20 sm:px-6 sm:py-24"
      >
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto mb-14 max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--accent)]">
              What we offer
            </p>
            <h2 className="mt-3 text-3xl font-bold text-foreground md:text-4xl">
              Everything you need to learn together
            </h2>
            <p className="mt-4 text-muted-foreground">
              A focused environment designed for meaningful mentor-student
              collaboration.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => {
              const Icon = feature.icon;
              const isAccent = feature.tone === "accent";

              return (
                <div
                  key={feature.title}
                  className="rounded-2xl border border-border bg-card p-6 text-foreground shadow-xs transition hover:-translate-y-0.5 hover:border-primary/50"
                >
                  <div
                    className={`mb-5 inline-flex rounded-xl p-3 ${
                      isAccent
                        ? "bg-[var(--accent)]/12 text-[var(--accent)]"
                        : "bg-primary/12 text-primary"
                    }`}
                  >
                    <Icon size={22} />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground">
                    {feature.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-7 text-muted-foreground">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* About / CTA */}
      <section id="about" className="px-4 py-20 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-5xl rounded-3xl border border-border border-t-4 border-t-primary bg-card p-10 text-center shadow-sm md:p-16">
          <ShieldCheck className="mx-auto text-primary" size={38} />
          <h2 className="mt-5 text-3xl font-bold text-foreground md:text-4xl">
            Your growth starts with one session.
          </h2>
          <p className="mx-auto mt-4 max-w-xl leading-7 text-muted-foreground">
            Create your student account and take the next step in your learning
            journey.
          </p>
          <Link
            href="/register"
            className="mt-8 inline-flex items-center rounded-xl bg-primary px-7 py-3.5 font-semibold text-primary-foreground shadow-sm transition hover:bg-primary-hover"
          >
            Create free account <ArrowRight className="ml-2 inline" size={18} />
          </Link>
        </div>
      </section>

      <footer className="border-t border-border px-6 py-8 text-center text-sm text-muted-foreground">
        © 2026 MentorHub. Built for better learning.
      </footer>
    </main>
  );
}
