"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, LogIn } from "lucide-react";
import { DashboardLayout } from "../../../src/components/layout/DashboardLayout";
import { useAuth } from "../../../src/components/providers/AuthContext";
import { useNotifications } from "../../../src/components/providers/NotificationContext";
import { useToast } from "../../../src/components/providers/ToastContext";
import { Button } from "../../../src/components/ui/Button";
import { FormInput } from "../../../src/components/ui/FormInput";
import { sessionsApi } from "../../../src/lib/api";
import { useSessionsData } from "../../../src/lib/useSessionsData";

export default function JoinSessionPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { refreshNotifications } = useNotifications();
  const { sessions, loading: sessionsLoading } = useSessionsData(Boolean(user));

  const [joinCode, setJoinCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const pendingSessions = sessions.filter((s) => s.status === "PENDING");

  async function submitJoin(codeToJoin: string) {
    setError("");
    const code = codeToJoin.trim().toUpperCase();

    if (code.length < 4) {
      setError("Please enter a valid session join code.");
      return;
    }

    setLoading(true);
    try {
      const session = await sessionsApi.joinSession({ joinCode: code });
      await refreshNotifications();
      showToast({
        title: "Session joined!",
        description: `Session ${session.joinCode} is now ACTIVE.`,
        variant: "success",
      });
      router.push(`/sessions/${session.id}/room`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to join session.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <DashboardLayout
      title="Join Session"
      subtitle="Enter the private joining code provided by your mentor to start your 1-on-1 session."
      allowedRoles={["STUDENT"]}
    >
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="saas-panel p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary">
              <LogIn size={24} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-foreground">
                Enter Session Code
              </h2>
              <p className="text-xs text-muted-foreground">
                Validates the code against PostgreSQL and activates your live 1-on-1 mentorship room.
              </p>
            </div>
          </div>

          {error && (
            <div role="alert" className="alert-error mt-5 p-3.5 text-sm">
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitJoin(joinCode);
            }}
            className="mt-6 space-y-4"
          >
            <FormInput
              id="join-code-input"
              label="Session join code"
              leftIcon={<KeyRound size={16} />}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="e.g., MH-XXXX"
              className="font-mono uppercase tracking-widest"
              required
            />

            <Button
              type="submit"
              loading={loading}
              fullWidth
              rightIcon={<ArrowRight size={16} />}
            >
              Join mentorship room
            </Button>
          </form>
        </div>

        {/* Real Pending Sessions created by Mentor */}
        <div className="saas-panel p-6">
          <h3 className="text-sm font-bold text-foreground">
            Available Pending Sessions
          </h3>
          {sessionsLoading ? (
            <p className="mt-2 text-xs text-muted-foreground">
              Checking for pending sessions...
            </p>
          ) : pendingSessions.length === 0 ? (
            <p className="mt-2 text-xs text-muted-foreground">
              No pending sessions from your mentor right now.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {pendingSessions.map((s) => (
                <div
                  key={s.id}
                  className="saas-panel-subtle flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {s.title || "Mentorship Session"}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-primary">
                      Code: {s.joinCode}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => void submitJoin(s.joinCode)}
                    loading={loading}
                  >
                    Join now
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
