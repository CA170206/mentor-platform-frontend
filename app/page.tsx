
import Link from "next/link";
import {
  ArrowRight,
  Code2,
  Video,
  MessageSquare,
  Users,
  Zap,
  ShieldCheck,
  GraduationCap,
  CheckCircle2,
} from "lucide-react";

const features = [
  {
    icon: Code2,
    title: "Collaborative Coding",
    description:
      "Work on code together with your mentor in a real-time shared editor.",
  },
  {
    icon: Video,
    title: "Live Video Sessions",
    description:
      "Connect face-to-face and get personalized guidance from anywhere.",
  },
  {
    icon: MessageSquare,
    title: "Instant Communication",
    description:
      "Discuss problems, share ideas and stay connected through live chat.",
  },
  {
    icon: Users,
    title: "Personalized Mentorship",
    description:
      "Get one-on-one attention and guidance tailored to your learning goals.",
  },
];

export default function Home() {
  return (
    <main data-theme="dark" className="min-h-screen overflow-hidden bg-[#090d18] text-slate-50">
      {/* Navigation */}
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-6 sm:px-6">
        <Link href="/" className="flex items-center gap-3">
          <div className="rounded-xl bg-violet-600 p-2.5 text-white">
            <GraduationCap size={23} />
          </div>
          <span className="text-xl font-bold tracking-tight text-white">
            Mentor<span className="text-violet-400">Hub</span>
          </span>
        </Link>

        <div className="hidden items-center gap-8 text-sm text-slate-400 md:flex">
          <a href="#features" className="hover:text-white">Features</a>
          <a href="#about" className="hover:text-white">About</a>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="hidden rounded-lg px-4 py-2.5 text-sm font-medium text-slate-300 hover:text-white sm:block"
          >
            Log in
          </Link>
          <Link
            href="/register"
            className="rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
          >
            Get started <ArrowRight className="ml-1 inline" size={15} />
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 pb-24 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-2 lg:pt-28">
        <div className="absolute -left-40 top-10 -z-10 h-96 w-96 rounded-full bg-violet-700/10 blur-[120px]" />

        <div>
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-2 text-sm text-violet-300">
            <Zap size={15} />
            Your personal learning companion
          </div>

          <h1 className="max-w-2xl text-4xl font-bold leading-[1.12] tracking-tight text-white sm:text-5xl md:text-6xl">
            Learn faster.
            <br />
            Build smarter.
            <br />
            <span className="bg-gradient-to-r from-violet-400 to-blue-400 bg-clip-text text-transparent">
              Grow together.
            </span>
          </h1>

          <p className="mt-7 max-w-xl text-lg leading-8 text-slate-400">
            Connect with experienced mentors through personalized
            one-on-one sessions, live coding, video calls and
            real-time collaboration.
          </p>

          <div className="mt-9 flex flex-wrap gap-4">
            <Link
              href="/register"
              className="rounded-xl bg-violet-600 px-7 py-4 font-semibold shadow-lg shadow-violet-900/30 transition hover:-translate-y-0.5 hover:bg-violet-500"
            >
              Start learning <ArrowRight className="ml-2 inline" size={18} />
            </Link>

            <Link
              href="/login"
              className="rounded-xl border border-slate-700 px-7 py-4 font-semibold text-slate-200 transition hover:border-violet-500"
            >
              Sign in
            </Link>
          </div>

          <div className="mt-10 flex flex-wrap gap-5 text-sm text-slate-400">
            <span className="flex items-center gap-2">
              <CheckCircle2 size={17} className="text-emerald-400" />
              One-on-one learning
            </span>
            <span className="flex items-center gap-2">
              <CheckCircle2 size={17} className="text-emerald-400" />
              Live collaboration
            </span>
          </div>
        </div>

        {/* Product preview */}
        <div className="relative">
          <div className="absolute inset-0 rounded-full bg-violet-600/15 blur-[100px]" />

          <div className="card-surface relative overflow-hidden p-5 text-slate-100 shadow-2xl shadow-black/40">
            <div className="flex items-center justify-between border-b border-slate-700/70 pb-4">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-violet-600/20 p-2 text-violet-300">
                  <Code2 size={20} />
                </div>
                <div>
                  <p className="font-semibold">Live coding session</p>
                  <p className="text-xs text-slate-500">JavaScript practice</p>
                </div>
              </div>
              <span className="flex items-center gap-2 text-xs text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Live
              </span>
            </div>

            <div className="mt-5 rounded-xl bg-[#090d18] p-5 font-mono text-sm leading-8">
              <p className="text-slate-500">// Your next breakthrough</p>
              <p><span className="text-violet-400">function</span> <span className="text-blue-300">learn</span>() {"{"}</p>
              <p className="pl-5 text-slate-300">
                <span className="text-violet-400">const</span> mentor = <span className="text-emerald-300">"expert"</span>;
              </p>
              <p className="pl-5 text-slate-300">
                <span className="text-violet-400">return</span> growth;
              </p>
              <p>{"}"}</p>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-800/70 p-4">
                <Video size={20} className="mb-3 text-violet-400" />
                <p className="text-sm font-semibold">Video call</p>
                <p className="mt-1 text-xs text-slate-500">Face-to-face guidance</p>
              </div>
              <div className="rounded-xl bg-slate-800/70 p-4">
                <MessageSquare size={20} className="mb-3 text-blue-400" />
                <p className="text-sm font-semibold">Live chat</p>
                <p className="mt-1 text-xs text-slate-500">Instant discussions</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t border-slate-800/80 bg-[#0c1220] px-6 py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto mb-14 max-w-2xl text-center">
            <p className="font-semibold text-violet-400">WHAT WE OFFER</p>
            <h2 className="mt-4 text-3xl font-bold md:text-4xl">
              Everything you need to learn together
            </h2>
            <p className="mt-4 text-slate-400">
              A focused environment designed for meaningful mentor-student collaboration.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => {
              const Icon = feature.icon;

              return (
                <div
                  key={feature.title}
                  className="card-surface p-6 text-slate-100 transition hover:-translate-y-1 hover:border-violet-500/50"
                >
                  <div className="mb-5 inline-flex rounded-xl bg-violet-500/10 p-3 text-violet-400">
                    <Icon size={23} />
                  </div>
                  <h3 className="text-lg font-semibold">{feature.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-slate-400">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* About / CTA */}
      <section id="about" className="px-6 py-24">
        <div className="mx-auto max-w-5xl rounded-3xl border border-violet-500/20 bg-gradient-to-br from-violet-950/50 to-slate-900 p-10 text-center md:p-16">
          <ShieldCheck className="mx-auto text-violet-400" size={40} />
          <h2 className="mt-6 text-3xl font-bold md:text-4xl">
            Your growth starts with one session.
          </h2>
          <p className="mx-auto mt-5 max-w-xl leading-7 text-slate-400">
            Create your student account and take the next step in your learning journey.
          </p>
          <Link
            href="/register"
            className="mt-8 inline-flex items-center rounded-xl bg-violet-600 px-7 py-4 font-semibold hover:bg-violet-500"
          >
            Create free account <ArrowRight className="ml-2" size={18} />
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-800 px-6 py-8 text-center text-sm text-slate-500">
        © 2026 MentorHub. Built for better learning.
      </footer>
    </main>
  );
}
