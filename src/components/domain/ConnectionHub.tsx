"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Clock,
  Inbox,
  Search,
  Send,
  UserCheck,
  UserPlus,
  X,
  XCircle,
} from "lucide-react";
import { connectionsApi, usersApi } from "../../lib/api";
import type {
  ConnectionRequestRecord,
  ConnectionRequestStatus,
  MentorshipRecord,
  UserLookupResponse,
  UserRole,
} from "../../lib/types";
import { useAuth } from "../providers/AuthContext";
import { useNotifications } from "../providers/NotificationContext";
import { useToast } from "../providers/ToastContext";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { FormTextarea } from "../ui/FormInput";
import { LoadingSkeleton } from "../ui/LoadingSkeleton";
import { UserAvatar } from "../ui/UserAvatar";

interface ConnectionHubProps {
  mode: UserRole;
  onConnectionChanged?: () => void | Promise<void>;
}

const statusBadgeMap: Record<ConnectionRequestStatus, string> = {
  PENDING: "badge-warning",
  ACCEPTED: "badge-success",
  REJECTED: "badge-error",
  CANCELLED: "badge-neutral",
};

export function ConnectionHub({
  mode,
  onConnectionChanged,
}: ConnectionHubProps) {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const { refreshNotifications } = useNotifications();

  const [lookupId, setLookupId] = useState("");
  const [searching, setSearching] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<UserLookupResponse | null>(null);

  const [requestNote, setRequestNote] = useState("");
  const [sendingRequest, setSendingRequest] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const [incomingRequests, setIncomingRequests] = useState<
    ConnectionRequestRecord[]
  >([]);
  const [outgoingRequests, setOutgoingRequests] = useState<
    ConnectionRequestRecord[]
  >([]);
  const [activeRelationship, setActiveRelationship] =
    useState<MentorshipRecord | null>(null);
  const [loadingLists, setLoadingLists] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"incoming" | "outgoing">(
    "incoming"
  );

  const isMentor = mode === "MENTOR";
  const expectedPrefix = isMentor ? "STU-" : "MEN-";

  const loadConnections = useCallback(async () => {
    if (!user) return;
    try {
      const res = await connectionsApi.getMy();
      setIncomingRequests(res.incomingRequests || []);
      setOutgoingRequests(res.outgoingRequests || []);
      setActiveRelationship(res.activeRelationship || null);
      setListError(null);
    } catch (err) {
      setListError(
        err instanceof Error ? err.message : "Unable to load connection requests."
      );
    } finally {
      setLoadingLists(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;

    connectionsApi
      .getMy()
      .then((res) => {
        if (!active) return;
        setIncomingRequests(res.incomingRequests || []);
        setOutgoingRequests(res.outgoingRequests || []);
        setActiveRelationship(res.activeRelationship || null);
        setListError(null);
      })
      .catch((err) => {
        if (!active) return;
        setListError(
          err instanceof Error
            ? err.message
            : "Unable to load connection requests."
        );
      })
      .finally(() => {
        if (active) setLoadingLists(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const onForeground = () => {
      if (document.visibilityState === "visible") {
        void loadConnections();
      }
    };
    const onFocus = () => {
      void loadConnections();
    };
    document.addEventListener("visibilitychange", onForeground);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onForeground);
      window.removeEventListener("focus", onFocus);
    };
  }, [user, loadConnections]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = lookupId.trim().toUpperCase();
    if (!cleaned) {
      setLookupError(
        `Please enter a ${isMentor ? "Student ID (STU-XXXXXXXX)" : "Mentor ID (MEN-XXXXXXXX)"}.`
      );
      setLookupResult(null);
      return;
    }

    setSearching(true);
    setLookupError(null);
    try {
      const res = await usersApi.lookupByPublicId(cleaned);
      setLookupResult(res);
    } catch (err) {
      setLookupResult(null);
      setLookupError(
        err instanceof Error ? err.message : "No matching user found."
      );
    } finally {
      setSearching(false);
    }
  };

  const refreshAll = async (recheckPublicId?: string) => {
    await Promise.all([
      loadConnections(),
      refreshUser(),
      refreshNotifications(),
      onConnectionChanged ? Promise.resolve(onConnectionChanged()) : Promise.resolve(),
    ]);
    if (recheckPublicId) {
      try {
        const latest = await usersApi.lookupByPublicId(recheckPublicId);
        setLookupResult(latest);
      } catch {
        // Ignore re-lookup error
      }
    }
  };

  const handleSendRequest = async () => {
    if (!lookupResult) return;
    setSendingRequest(true);
    try {
      const res = await connectionsApi.request({
        publicId: lookupResult.user.publicId,
        note: requestNote.trim() || undefined,
      });

      const direction = res.alreadyPendingFromOtherParty
        ? "INCOMING"
        : "OUTGOING";
      setLookupResult((prev) =>
        prev
          ? {
              ...prev,
              connectionState: {
                ...prev.connectionState,
                pendingRequest: { ...res.connectionRequest, direction },
                latestRequest: res.connectionRequest,
              },
            }
          : prev
      );

      if (res.alreadyPendingFromOtherParty) {
        setIncomingRequests((prev) =>
          prev.some((r) => r.id === res.connectionRequest.id)
            ? prev
            : [res.connectionRequest, ...prev]
        );
        showToast({
          title: "Incoming request already pending",
          description:
            "This user already requested to connect with you. Accept or decline below.",
          variant: "info",
        });
        setActiveTab("incoming");
      } else {
        setOutgoingRequests((prev) => [
          res.connectionRequest,
          ...prev.filter((r) => r.id !== res.connectionRequest.id),
        ]);
        showToast({
          title: "Connection request sent",
          description: `Request sent to ${
            lookupResult.user.profile?.fullName || lookupResult.user.publicId
          }. Waiting for their acceptance.`,
          variant: "success",
        });
        setRequestNote("");
      }

      await refreshAll(lookupResult.user.publicId);
    } catch (err) {
      showToast({
        title: "Could not send connection request",
        description: err instanceof Error ? err.message : "Request failed.",
        variant: "error",
      });
    } finally {
      setSendingRequest(false);
    }
  };

  const handleAction = async (
    requestId: string,
    action: "accept" | "reject" | "cancel"
  ) => {
    setProcessingId(requestId);
    try {
      if (action === "accept") {
        const res = await connectionsApi.accept(requestId);
        setIncomingRequests((prev) =>
          prev.map((r) => (r.id === requestId ? res.connectionRequest : r))
        );
        if (!isMentor) {
          setActiveRelationship(res.mentorship);
        }
        showToast({
          title: "Connection accepted",
          description: res.message,
          variant: "success",
        });
      } else if (action === "reject") {
        const res = await connectionsApi.reject(requestId);
        setIncomingRequests((prev) =>
          prev.map((r) => (r.id === requestId ? res.connectionRequest : r))
        );
        showToast({
          title: "Connection declined",
          description: "The connection request has been rejected.",
          variant: "info",
        });
      } else {
        const res = await connectionsApi.cancel(requestId);
        setOutgoingRequests((prev) =>
          prev.map((r) => (r.id === requestId ? res.connectionRequest : r))
        );
        showToast({
          title: "Request cancelled",
          description: "Your pending outgoing request was cancelled.",
          variant: "info",
        });
      }

      await refreshAll(lookupResult?.user.publicId);
    } catch (err) {
      showToast({
        title: "Action failed",
        description:
          err instanceof Error ? err.message : "Could not update request.",
        variant: "error",
      });
    } finally {
      setProcessingId(null);
    }
  };

  const pendingIncomingCount = incomingRequests.filter(
    (r) => r.status === "PENDING"
  ).length;
  const pendingOutgoingCount = outgoingRequests.filter(
    (r) => r.status === "PENDING"
  ).length;
  const studentAlreadyPaired = !isMentor && Boolean(activeRelationship);

  return (
    <section id="connections" className="saas-panel space-y-6 p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-center">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-bold text-foreground">
            <UserPlus size={19} className="text-primary" />
            {isMentor ? "Connect with Student" : "Connect with Mentor"}
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {isMentor
              ? "Look up a student using their STU-XXXXXXXX ID and send a 1-on-1 connection request."
              : "Look up a mentor using their MEN-XXXXXXXX ID and send a 1-on-1 connection request."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="badge-warning rounded-full px-2.5 py-1 font-semibold">
            {pendingIncomingCount} incoming pending
          </span>
          <span className="badge-info rounded-full px-2.5 py-1 font-semibold">
            {pendingOutgoingCount} sent pending
          </span>
        </div>
      </div>

      {/* ID Search Box */}
      <form onSubmit={handleSearch} className="space-y-3">
        <label
          htmlFor="connection-id-input"
          className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {isMentor ? "Enter Student ID" : "Enter Mentor ID"}
        </label>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              id="connection-id-input"
              type="text"
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value.toUpperCase())}
              placeholder={`e.g., ${expectedPrefix}A1B2C3D4`}
              style={{ paddingLeft: "2.4rem" }}
              className="input-field font-mono text-sm uppercase tracking-wider"
            />
          </div>
          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={searching}
            leftIcon={<Search size={15} />}
            className="shrink-0"
          >
            Search
          </Button>
        </div>
      </form>

      {lookupError && (
        <div role="alert" className="alert-error px-4 py-3 text-xs sm:text-sm">
          {lookupError}
        </div>
      )}

      {/* Target User Preview */}
      {lookupResult && (
        <div className="saas-panel-subtle space-y-4 border-primary/35 p-4 sm:p-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="flex min-w-0 items-start gap-3.5">
              <UserAvatar
                name={
                  lookupResult.user.profile?.fullName ||
                  lookupResult.user.publicId
                }
                avatarUrl={lookupResult.user.profile?.avatarUrl}
                size="lg"
                online={
                  lookupResult.user.profile?.availabilityStatus === "Available"
                }
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-base font-bold text-foreground">
                    {lookupResult.user.profile?.fullName || "MentorHub Member"}
                  </h4>
                  <span className="badge-primary rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold">
                    {lookupResult.user.publicId}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {lookupResult.user.profile?.headline ||
                    lookupResult.user.profile?.education ||
                    lookupResult.user.role}
                </p>
                {lookupResult.user.profile?.bio && (
                  <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground">
                    {lookupResult.user.profile.bio}
                  </p>
                )}
                {lookupResult.user.profile?.learningGoals && (
                  <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">Goals: </span>
                    {lookupResult.user.profile.learningGoals}
                  </p>
                )}
                {lookupResult.user.profile?.skills &&
                  lookupResult.user.profile.skills.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {lookupResult.user.profile.skills.slice(0, 6).map((skill) => (
                        <span
                          key={skill}
                          className="rounded-lg border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-foreground"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
              </div>
            </div>

            <div className="shrink-0">
              {lookupResult.connectionState.isConnected ? (
                <span className="badge-success inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold">
                  <UserCheck size={13} /> Connected 1-on-1
                </span>
              ) : lookupResult.connectionState.pendingRequest ? (
                <span className="badge-warning inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold">
                  <Clock size={13} />{" "}
                  {lookupResult.connectionState.pendingRequest.direction ===
                  "INCOMING"
                    ? "Incoming Request Pending"
                    : "Pending Approval"}
                </span>
              ) : lookupResult.connectionState.latestRequest ? (
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                    statusBadgeMap[
                      lookupResult.connectionState.latestRequest.status
                    ]
                  }`}
                >
                  Last: {lookupResult.connectionState.latestRequest.status}
                </span>
              ) : null}
            </div>
          </div>

          {lookupResult.connectionState.isConnected ? (
            <div className="alert-info flex flex-wrap items-center justify-between gap-3 p-3 text-xs">
              <span>
                You already have a fixed 1-on-1 connection with this{" "}
                {isMentor ? "student" : "mentor"}.
              </span>
              <Link
                href={`/messages?partnerId=${lookupResult.user.id}`}
                className="font-semibold underline underline-offset-4"
              >
                Open private chat
              </Link>
            </div>
          ) : lookupResult.connectionState.pendingRequest?.direction ===
            "INCOMING" ? (
            <div className="alert-warning flex flex-col justify-between gap-3 p-3.5 text-xs sm:flex-row sm:items-center">
              <span>
                This {isMentor ? "student" : "mentor"} already sent you a
                connection request. Accept to establish your 1-on-1 pairing.
              </span>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={
                    processingId ===
                    lookupResult.connectionState.pendingRequest.id
                  }
                  onClick={() =>
                    void handleAction(
                      lookupResult.connectionState.pendingRequest!.id,
                      "reject"
                    )
                  }
                  leftIcon={<X size={14} />}
                >
                  Reject
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  loading={
                    processingId ===
                    lookupResult.connectionState.pendingRequest.id
                  }
                  disabled={studentAlreadyPaired}
                  onClick={() =>
                    void handleAction(
                      lookupResult.connectionState.pendingRequest!.id,
                      "accept"
                    )
                  }
                  leftIcon={<Check size={14} />}
                >
                  Accept Connection
                </Button>
              </div>
            </div>
          ) : lookupResult.connectionState.pendingRequest?.direction ===
            "OUTGOING" ? (
            <div className="alert-info flex flex-wrap items-center justify-between gap-3 p-3 text-xs">
              <span>
                Your connection request is pending acceptance by{" "}
                {lookupResult.user.profile?.fullName ||
                  lookupResult.user.publicId}
                .
              </span>
              <Button
                size="sm"
                variant="secondary"
                loading={
                  processingId ===
                  lookupResult.connectionState.pendingRequest.id
                }
                onClick={() =>
                  void handleAction(
                    lookupResult.connectionState.pendingRequest!.id,
                    "cancel"
                  )
                }
              >
                Cancel request
              </Button>
            </div>
          ) : lookupResult.connectionState.studentAlreadyHasMentor ? (
            <div className="alert-warning p-3 text-xs">
              {isMentor
                ? "This student already has an active assigned mentor and cannot receive a new connection."
                : "You already have an active assigned mentor. Each student can connect with one mentor at a time."}
            </div>
          ) : (
            <div className="space-y-3 border-t border-border pt-3">
              <FormTextarea
                id="conn-request-note"
                label="Personal note (optional)"
                value={requestNote}
                onChange={(e) => setRequestNote(e.target.value)}
                placeholder={`Introduce yourself and your goals to ${
                  lookupResult.user.profile?.fullName ||
                  lookupResult.user.publicId
                }...`}
                rows={2}
                maxLength={500}
              />
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setLookupResult(null)}
                >
                  Clear preview
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={sendingRequest}
                  onClick={() => void handleSendRequest()}
                  leftIcon={<Send size={14} />}
                >
                  Send Connection Request
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Incoming / Outgoing Requests Tabs */}
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2 border-b border-border pb-3">
          <button
            type="button"
            onClick={() => setActiveTab("incoming")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === "incoming"
                ? "bg-primary text-white"
                : "bg-surface-elevated text-muted-foreground hover:text-foreground"
            }`}
          >
            <Inbox size={14} />
            Incoming Requests ({incomingRequests.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("outgoing")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === "outgoing"
                ? "bg-primary text-white"
                : "bg-surface-elevated text-muted-foreground hover:text-foreground"
            }`}
          >
            <Send size={14} />
            Sent Requests ({outgoingRequests.length})
          </button>
        </div>

        {listError && (
          <div role="alert" className="alert-error px-4 py-3 text-xs">
            {listError}
          </div>
        )}

        {loadingLists ? (
          <LoadingSkeleton className="h-32" />
        ) : activeTab === "incoming" ? (
          incomingRequests.length === 0 ? (
            <EmptyState
              icon={<Inbox size={22} />}
              title="No incoming connection requests"
              description={`Share your ${
                user?.publicId || expectedPrefix
              } ID so ${
                isMentor ? "students" : "a mentor"
              } can send you a 1-on-1 request.`}
            />
          ) : (
            <div className="space-y-3">
              {incomingRequests.map((req) => {
                const counterpart = isMentor ? req.student : req.mentor;
                const counterpartName =
                  counterpart.profile?.fullName ||
                  counterpart.publicId ||
                  counterpart.email;
                const isPending = req.status === "PENDING";
                const busy = processingId === req.id;

                return (
                  <div
                    key={req.id}
                    className="saas-panel-subtle flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <UserAvatar
                        name={counterpartName}
                        avatarUrl={counterpart.profile?.avatarUrl}
                        size="md"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-foreground">
                            {counterpartName}
                          </p>
                          {counterpart.publicId && (
                            <span className="badge-primary rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold">
                              {counterpart.publicId}
                            </span>
                          )}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              statusBadgeMap[req.status]
                            }`}
                          >
                            {req.status}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {counterpart.profile?.headline ||
                            counterpart.profile?.education ||
                            counterpart.role}
                        </p>
                        {req.note && (
                          <p className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground">
                            &ldquo;{req.note}&rdquo;
                          </p>
                        )}
                      </div>
                    </div>

                    {isPending && (
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={Boolean(processingId)}
                          loading={busy}
                          onClick={() => void handleAction(req.id, "reject")}
                          leftIcon={<XCircle size={14} />}
                        >
                          Reject
                        </Button>
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={
                            Boolean(processingId) || studentAlreadyPaired
                          }
                          loading={busy}
                          onClick={() => void handleAction(req.id, "accept")}
                          leftIcon={<CheckCircle2 size={14} />}
                        >
                          Accept
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
              {studentAlreadyPaired &&
                incomingRequests.some((r) => r.status === "PENDING") && (
                  <p className="text-xs text-muted-foreground">
                    Because you already have an active assigned mentor, you cannot accept additional mentor requests.
                  </p>
                )}
            </div>
          )
        ) : outgoingRequests.length === 0 ? (
          <EmptyState
            icon={<Send size={22} />}
            title="No sent connection requests"
            description={`Use the ID search box above to look up a ${
              isMentor ? "student" : "mentor"
            } and send your first request.`}
          />
        ) : (
          <div className="space-y-3">
            {outgoingRequests.map((req) => {
              const target = isMentor ? req.student : req.mentor;
              const targetName =
                target.profile?.fullName || target.publicId || target.email;
              const isPending = req.status === "PENDING";
              const busy = processingId === req.id;

              return (
                <div
                  key={req.id}
                  className="saas-panel-subtle flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <UserAvatar
                      name={targetName}
                      avatarUrl={target.profile?.avatarUrl}
                      size="md"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-foreground">
                          {targetName}
                        </p>
                        {target.publicId && (
                          <span className="badge-primary rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold">
                            {target.publicId}
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            statusBadgeMap[req.status]
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Sent {new Date(req.createdAt).toLocaleString()}
                      </p>
                      {req.note && (
                        <p className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground">
                          &ldquo;{req.note}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>

                  {isPending && (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={Boolean(processingId)}
                      loading={busy}
                      onClick={() => void handleAction(req.id, "cancel")}
                    >
                      Cancel pending
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
