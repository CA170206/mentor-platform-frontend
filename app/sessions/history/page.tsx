"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Calendar, Clock, Eye, History, Video } from "lucide-react";
import { formatSessionDuration } from "../../../src/components/domain/SessionCard";
import { DashboardLayout } from "../../../src/components/layout/DashboardLayout";
import { useAuth } from "../../../src/components/providers/AuthContext";
import { Button } from "../../../src/components/ui/Button";
import { EmptyState } from "../../../src/components/ui/EmptyState";
import { FilterDropdown } from "../../../src/components/ui/FilterDropdown";
import { LoadingSkeleton } from "../../../src/components/ui/LoadingSkeleton";
import { Modal } from "../../../src/components/ui/Modal";
import { SearchBar } from "../../../src/components/ui/SearchBar";
import type { Session } from "../../../src/lib/types";
import { useSessionsData } from "../../../src/lib/useSessionsData";

export default function SessionHistoryPage() {
  const { user } = useAuth();
  const { sessions, loading, error } = useSessionsData(Boolean(user));

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("COMPLETED");
  const [selected, setSelected] = useState<Session | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessions.filter((s) => {
      const matchesStatus = statusFilter === "ALL" || s.status === statusFilter;
      const matchesQuery =
        !q ||
        (s.title || "").toLowerCase().includes(q) ||
        s.joinCode.toLowerCase().includes(q) ||
        (s.mentor?.profile?.fullName || "").toLowerCase().includes(q) ||
        (s.student?.profile?.fullName || "").toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [sessions, query, statusFilter]);

  return (
    <DashboardLayout
      title="Session History"
      subtitle="Completed and recorded mentorship sessions from PostgreSQL."
      allowedRoles={["STUDENT", "MENTOR"]}
    >
      <div className="space-y-6">
        {error && (
          <div role="alert" className="alert-error rounded-xl px-4 py-3 text-sm">
            {error}
          </div>
        )}

        <div className="saas-panel grid gap-3 p-4 md:grid-cols-3">
          <SearchBar
            value={query}
            onChange={setQuery}
            placeholder="Search by session title, code, or participant..."
            className="md:col-span-2"
          />
          <FilterDropdown
            label="Status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { label: "Completed only", value: "COMPLETED" },
              { label: "All sessions", value: "ALL" },
              { label: "Active", value: "ACTIVE" },
              { label: "Pending", value: "PENDING" },
            ]}
          />
        </div>

        {loading ? (
          <LoadingSkeleton className="h-64" />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<History size={24} />}
            title="No session history yet"
            description={
              statusFilter === "COMPLETED"
                ? "Completed mentorship sessions will appear here once a session has ended."
                : "No sessions match your selected filter."
            }
            actionLabel={statusFilter !== "ALL" ? "Show all sessions" : undefined}
            onAction={
              statusFilter !== "ALL" ? () => setStatusFilter("ALL") : undefined
            }
          />
        ) : (
          <div className="saas-panel overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-border bg-surface-elevated text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Session</th>
                    <th className="px-5 py-3.5 font-semibold">Mentor</th>
                    <th className="px-5 py-3.5 font-semibold">Student</th>
                    <th className="px-5 py-3.5 font-semibold">Created</th>
                    <th className="px-5 py-3.5 font-semibold">Start / End</th>
                    <th className="px-5 py-3.5 font-semibold">Duration</th>
                    <th className="px-5 py-3.5 font-semibold">Status</th>
                    <th className="px-5 py-3.5 text-right font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((session) => {
                    const duration = formatSessionDuration(session);
                    return (
                      <tr
                        key={session.id}
                        className="transition hover:bg-primary/5"
                      >
                        <td className="px-5 py-4">
                          <p className="font-semibold text-foreground">
                            {session.title || "Mentorship Session"}
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-primary">
                            {session.joinCode}
                          </p>
                        </td>
                        <td className="px-5 py-4 text-xs text-foreground">
                          {session.mentor?.profile?.fullName ||
                            session.mentor?.email ||
                            "—"}
                        </td>
                        <td className="px-5 py-4 text-xs text-foreground">
                          {session.student?.profile?.fullName ||
                            session.student?.email ||
                            "Not joined"}
                        </td>
                        <td className="px-5 py-4 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar size={13} />
                            {new Date(session.createdAt).toLocaleDateString()}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-[11px] text-muted-foreground">
                          <div>
                            Start:{" "}
                            {session.startedAt
                              ? new Date(session.startedAt).toLocaleTimeString(
                                  [],
                                  { hour: "2-digit", minute: "2-digit" }
                                )
                              : "—"}
                          </div>
                          <div>
                            End:{" "}
                            {session.endedAt
                              ? new Date(session.endedAt).toLocaleTimeString(
                                  [],
                                  { hour: "2-digit", minute: "2-digit" }
                                )
                              : "—"}
                          </div>
                        </td>
                        <td className="px-5 py-4 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Clock size={13} />
                            {duration || "—"}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              session.status === "COMPLETED"
                                ? "badge-neutral"
                                : session.status === "ACTIVE"
                                ? "badge-success"
                                : "badge-warning"
                            }`}
                          >
                            {session.status}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={<Eye size={13} />}
                            onClick={() => setSelected(session)}
                          >
                            Details
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title || "Session Details"}
        subtitle={selected ? `Code: ${selected.joinCode}` : undefined}
        footer={
          selected && (
            <>
              <Button variant="ghost" onClick={() => setSelected(null)}>
                Close
              </Button>
              {selected.status === "ACTIVE" && (
                <Link
                  href={`/sessions/${selected.id}/room`}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
                >
                  <Video size={14} /> Enter live room
                </Link>
              )}
            </>
          )
        }
      >
        {selected && (
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4 border-b border-border pb-2">
              <dt className="text-muted-foreground">Status</dt>
              <dd className="font-semibold text-foreground">{selected.status}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-border pb-2">
              <dt className="text-muted-foreground">Mentor</dt>
              <dd className="font-semibold text-foreground">
                {selected.mentor?.profile?.fullName ||
                  selected.mentor?.email ||
                  selected.mentorId}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-border pb-2">
              <dt className="text-muted-foreground">Student</dt>
              <dd className="font-semibold text-foreground">
                {selected.student?.profile?.fullName ||
                  selected.student?.email ||
                  "Not joined"}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-border pb-2">
              <dt className="text-muted-foreground">Created at</dt>
              <dd className="text-foreground">
                {new Date(selected.createdAt).toLocaleString()}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-border pb-2">
              <dt className="text-muted-foreground">Started at</dt>
              <dd className="text-foreground">
                {selected.startedAt
                  ? new Date(selected.startedAt).toLocaleString()
                  : "Not started"}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-border pb-2">
              <dt className="text-muted-foreground">Ended at</dt>
              <dd className="text-foreground">
                {selected.endedAt
                  ? new Date(selected.endedAt).toLocaleString()
                  : "Not ended"}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-border pb-2">
              <dt className="text-muted-foreground">Actual duration</dt>
              <dd className="font-semibold text-foreground">
                {formatSessionDuration(selected) || "0m"}
              </dd>
            </div>
            {selected.topic && (
              <div>
                <dt className="text-muted-foreground">Topic</dt>
                <dd className="mt-1 text-foreground">{selected.topic}</dd>
              </div>
            )}
          </dl>
        )}
      </Modal>
    </DashboardLayout>
  );
}
