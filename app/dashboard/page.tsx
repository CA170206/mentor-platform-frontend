
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
    GraduationCap,
    LogOut,
    User,
    Video,
    Code2,
    MessageSquare,
    Loader2,
    ArrowRight,
} from "lucide-react";
import { apiRequest, User as UserType } from "../../src/lib/api";

export default function DashboardPage() {
    const router = useRouter();

    const [user, setUser] = useState<UserType | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;

        async function loadUser() {
            try {
                const response = await apiRequest<{
                    success: boolean;
                    user: UserType;
                }>("/api/auth/me");

                if (active) {
                    setUser(response.user);
                }
            } catch {
                if (active) {
                    router.replace("/login");
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        loadUser();

        return () => {
            active = false;
        };
    }, [router]);

    async function handleLogout() {
        setError("");

        try {
            await apiRequest("/api/auth/logout", {
                method: "POST",
            });

            router.replace("/login");
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Logout failed."
            );
        }
    }

    if (loading) {
        return (
            <main className="flex min-h-screen items-center justify-center">
                <div className="text-center">
                    <Loader2 className="mx-auto animate-spin text-violet-400" size={35} />
                    <p className="mt-4 text-sm text-slate-400">
                        Loading your dashboard...
                    </p>
                </div>
            </main>
        );
    }

    if (!user) return null;

    const fullName = user.profile?.fullName || "User";

    const cards = [
        {
            title: "Mentorship Sessions",
            description: "Join your personalized learning sessions.",
            icon: Video,
        },
        {
            title: "Collaborative Editor",
            description: "Practice coding with your mentor.",
            icon: Code2,
        },
        {
            title: "Messages",
            description: "Communicate with your mentor.",
            icon: MessageSquare,
        },
    ];

    return (
        <main className="min-h-screen">
            <nav className="flex items-center justify-between border-b border-slate-800 px-6 py-5">
                <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-violet-600 p-2">
                        <GraduationCap size={22} />
                    </div>
                    <span className="text-lg font-bold">
                        Mentor<span className="text-violet-400">Hub</span>
                    </span>
                </div>

                <button
                    onClick={handleLogout}
                    className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:border-red-500 hover:text-red-400"
                >
                    <LogOut size={16} />
                    Logout
                </button>
            </nav>

            <section className="mx-auto max-w-7xl px-6 py-12">
                <div className="card-surface relative overflow-hidden p-8 md:p-10">
                    <div className="absolute -right-20 -top-28 h-72 w-72 rounded-full bg-violet-600/10 blur-3xl" />

                    <div className="relative">
                        <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-400">
                            <span className="h-2 w-2 rounded-full bg-emerald-400" />
                            Authenticated successfully
                        </div>

                        <h1 className="text-3xl font-bold md:text-4xl">
                            Welcome, {fullName}!
                        </h1>

                        <p className="mt-3 text-slate-400">
                            Your mentorship journey starts here.
                        </p>

                        <div className="mt-7 flex flex-wrap gap-3">
                            <div className="flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-3 text-sm">
                                <User size={17} className="text-violet-400" />
                                {user.role}
                            </div>

                            <div className="rounded-lg bg-slate-800 px-4 py-3 text-sm text-slate-300">
                                {user.email}
                            </div>
                        </div>
                    </div>
                </div>

                {error && (
                    <p role="alert" className="mt-5 text-sm text-red-400">
                        {error}
                    </p>
                )}

                <div className="mb-7 mt-12">
                    <h2 className="text-2xl font-bold">Your workspace</h2>
                    <p className="mt-2 text-sm text-slate-400">
                        Everything you need for your mentorship sessions.
                    </p>
                </div>

                <div className="grid gap-5 md:grid-cols-3">
                    {cards.map((card) => {
                        const Icon = card.icon;

                        return (
                            <div
                                key={card.title}
                                className="card-surface p-6 transition hover:-translate-y-1 hover:border-violet-500/50"
                            >
                                <div className="mb-5 inline-flex rounded-xl bg-violet-500/10 p-3 text-violet-400">
                                    <Icon size={24} />
                                </div>

                                <h3 className="text-lg font-semibold">
                                    {card.title}
                                </h3>

                                <p className="mt-3 text-sm leading-6 text-slate-400">
                                    {card.description}
                                </p>

                                <div className="mt-6 flex items-center gap-2 text-sm text-slate-500">
                                    Coming soon <ArrowRight size={15} />
                                </div>
                            </div>
                        );
                    })}
                </div>
            </section>
        </main>
    );
}
