"use client";

import { useEffect, useRef, useState } from "react";
import {
  Maximize2,
  Minimize2,
  MonitorOff,
  MonitorUp,
  RefreshCw,
} from "lucide-react";
import type { PeerConnectionStatus } from "../../hooks/useSessionRoomRealtime";
import type { UserRole } from "../../lib/types";
import { MeetCallToolbar } from "./MeetCallToolbar";
import {
  VideoParticipantCard,
  type PlaybackDiagnosticsUpdate,
} from "./VideoParticipantCard";

export interface MeetParticipantCardItem {
  id: string;
  name: string;
  role: UserRole;
  isLocal: boolean;
  isOnline: boolean;
  micEnabled: boolean;
  camEnabled: boolean;
  screenSharing: boolean;
  videoStream: MediaStream | null;
  audioStream: MediaStream | null;
}

interface MeetVideoStageProps {
  participantCards: MeetParticipantCardItem[];
  socketConnected: boolean;
  peerConnectionStatus: PeerConnectionStatus;
  micEnabled: boolean;
  camEnabled: boolean;
  screenSharing: boolean;
  localScreenStream: MediaStream | null;
  remoteVideoStream: MediaStream | null;
  turnConfigured?: boolean;
  isCompleted: boolean;
  isMentor: boolean;
  chatOpen: boolean;
  participantsOpen: boolean;
  chatCount: number;
  unreadChatCount?: number;
  participantsCount: number;
  availableCameras: MediaDeviceInfo[];
  selectedCameraId: string;
  fullscreenSideDrawer?: React.ReactNode;
  onToggleMic: () => void;
  onToggleCamera: (deviceId?: string) => void;
  onToggleScreenShare: () => void;
  onStopScreenShare: () => void;
  onReconnectPeer: () => void;
  onToggleChat: () => void;
  onToggleParticipants: () => void;
  onLeave: () => void;
  onEndSession: () => void;
  onPlaybackDiagnostics?: (update: PlaybackDiagnosticsUpdate) => void;
}

export function MeetVideoStage({
  participantCards,
  socketConnected,
  peerConnectionStatus,
  micEnabled,
  camEnabled,
  screenSharing,
  localScreenStream,
  remoteVideoStream,
  turnConfigured = true,
  isCompleted,
  isMentor,
  chatOpen,
  participantsOpen,
  chatCount,
  unreadChatCount = 0,
  participantsCount,
  availableCameras,
  selectedCameraId,
  fullscreenSideDrawer,
  onToggleMic,
  onToggleCamera,
  onToggleScreenShare,
  onStopScreenShare,
  onReconnectPeer,
  onToggleChat,
  onToggleParticipants,
  onLeave,
  onEndSession,
  onPlaybackDiagnostics,
}: MeetVideoStageProps) {
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const presentationVideoRef = useRef<HTMLVideoElement | null>(null);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isViewportFullscreen, setIsViewportFullscreen] = useState(false);
  const isFullscreen = isNativeFullscreen || isViewportFullscreen;

  const bothOnline =
    participantCards.length >= 2 && participantCards.every((p) => p.isOnline);

  const getTileConnectionStatus = (p: MeetParticipantCardItem): PeerConnectionStatus => {
    if (isCompleted) return "disconnected";
    if (!socketConnected) {
      return peerConnectionStatus === "failed" ? "failed" : "reconnecting";
    }
    if (!p.isOnline) {
      return peerConnectionStatus === "disconnected" ? "disconnected" : "idle";
    }
    if (!bothOnline && p.isLocal) {
      return "idle";
    }
    return peerConnectionStatus;
  };
  const presenter = participantCards.find((p) => p.screenSharing) || null;
  const isPresentingStage = Boolean(presenter);
  const presentationStream = presenter
    ? presenter.isLocal
      ? localScreenStream
      : remoteVideoStream
    : null;

  useEffect(() => {
    const onFullscreenChange = () => {
      const active = document.fullscreenElement === stageContainerRef.current;
      setIsNativeFullscreen(active);
      if (active) setIsViewportFullscreen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        isViewportFullscreen &&
        !document.fullscreenElement
      ) {
        setIsViewportFullscreen(false);
      }
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isViewportFullscreen]);

  useEffect(() => {
    const el = presentationVideoRef.current;
    if (!el) return;
    if (isPresentingStage && presentationStream) {
      if (el.srcObject !== presentationStream) {
        el.srcObject = presentationStream;
      }
      el.muted = true;
      el.onloadedmetadata = () => {
        void el.play().catch(() => {});
      };
      void el.play().catch(() => {});
    } else if (el.srcObject !== null) {
      el.srcObject = null;
    }
  }, [isPresentingStage, presentationStream]);

  const handleToggleFullscreen = async () => {
    const el = stageContainerRef.current;
    if (!el) return;
    if (document.fullscreenElement === el) {
      await document.exitFullscreen().catch(() => {});
      setIsNativeFullscreen(false);
      setIsViewportFullscreen(false);
      return;
    }
    if (isViewportFullscreen) {
      setIsViewportFullscreen(false);
      return;
    }
    try {
      if (el.requestFullscreen) {
        await el.requestFullscreen();
        return;
      }
    } catch {
      // Fallback to viewport theater fullscreen when native Fullscreen API is unavailable or denied
    }
    setIsViewportFullscreen(true);
  };

  return (
    <div
      ref={stageContainerRef}
      data-testid="meet-video-stage"
      data-fullscreen={isFullscreen ? "true" : "false"}
      className={`relative flex flex-col justify-between gap-3 bg-[#080d1a] text-slate-100 ${
        isFullscreen
          ? `${
              isViewportFullscreen && !isNativeFullscreen
                ? "fixed inset-0 z-50 "
                : ""
            }h-screen w-screen overflow-hidden p-4 sm:p-6`
          : "rounded-2xl border border-slate-800 p-3 sm:p-4"
      }`}
    >
      {/* Top Status Strip for Reconnect / Fullscreen Exit */}
      {(peerConnectionStatus === "failed" ||
        peerConnectionStatus === "reconnecting" ||
        isFullscreen) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            {(peerConnectionStatus === "failed" ||
              peerConnectionStatus === "reconnecting") && (
              <button
                type="button"
                onClick={onReconnectPeer}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
              >
                <RefreshCw size={12} />{" "}
                {peerConnectionStatus === "failed"
                  ? "Retry connection"
                  : "Reconnect call"}
              </button>
            )}
          </div>

          {isFullscreen && (
            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
            >
              <Minimize2 size={14} /> Exit fullscreen (Esc)
            </button>
          )}
        </div>
      )}

      {/* Main Content Row (Video Area + Optional Fullscreen Side Drawer) */}
      <div
        className={`flex min-h-0 flex-1 gap-4 ${
          isFullscreen ? "flex-col lg:flex-row" : "flex-col"
        }`}
      >
        <div className="flex min-h-0 min-w-0 flex-1 flex-col justify-center">
          {isPresentingStage && presenter ? (
            /* Google Meet Screen-Share Presentation Layout */
            <div
              className={`grid min-h-0 flex-1 gap-3 ${
                isFullscreen
                  ? "lg:grid-cols-12"
                  : "grid-cols-1 lg:grid-cols-12"
              }`}
            >
              {/* Primary Large Presentation Tile */}
              <div className="relative flex min-h-[260px] flex-col overflow-hidden rounded-2xl border border-emerald-500/40 bg-black sm:min-h-[340px] lg:col-span-9">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-3.5 py-2 text-xs">
                  <div className="flex items-center gap-2">
                    <MonitorUp size={14} className="text-emerald-400" />
                    <span className="font-semibold text-white">
                      {presenter.isLocal
                        ? "You are presenting"
                        : `${presenter.name} is presenting`}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {presenter.isLocal && (
                      <button
                        type="button"
                        onClick={onStopScreenShare}
                        className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-red-500"
                      >
                        <MonitorOff size={12} /> Stop sharing
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleToggleFullscreen()}
                      title={
                        isFullscreen
                          ? "Exit fullscreen presentation"
                          : "Expand presentation fullscreen"
                      }
                      aria-label={
                        isFullscreen
                          ? "Exit fullscreen presentation"
                          : "Expand presentation fullscreen"
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:bg-slate-700"
                    >
                      {isFullscreen ? (
                        <Minimize2 size={12} />
                      ) : (
                        <Maximize2 size={12} />
                      )}
                      <span className="hidden sm:inline">
                        {isFullscreen ? "Restore" : "Fullscreen presentation"}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="relative flex flex-1 items-center justify-center bg-black p-1">
                  {presentationStream &&
                  (presenter.isLocal || peerConnectionStatus === "connected") ? (
                    <video
                      ref={presentationVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className="max-h-full w-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 px-4 text-center text-xs text-slate-300">
                      <p className="font-medium">
                        {presenter.isLocal
                          ? "Connecting local screen stream..."
                          : peerConnectionStatus === "failed"
                          ? "Unable to receive presenter screen stream over direct P2P."
                          : "Connecting shared screen stream..."}
                      </p>
                      {!presenter.isLocal && !turnConfigured && (
                        <p className="max-w-md text-[11px] text-amber-300">
                          No TURN relay server is configured on the backend; cross-network screen sharing, camera, and audio require TURN credentials on Render.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Participant Strip (keeps both Mentor & Student visible cleanly) */}
              <div className="grid grid-cols-2 gap-3 lg:col-span-3 lg:grid-cols-1 lg:content-start">
                {participantCards.map((p) => (
                  <VideoParticipantCard
                    key={p.id}
                    name={p.name}
                    role={p.role}
                    isLocal={p.isLocal}
                    isOnline={p.isOnline}
                    micEnabled={p.micEnabled}
                    camEnabled={p.camEnabled}
                    screenSharing={p.screenSharing}
                    videoStream={p.videoStream}
                    audioStream={p.audioStream}
                    compact
                    suppressRemoteScreenFromTile
                    connectionStatus={getTileConnectionStatus(p)}
                    onPlaybackDiagnostics={onPlaybackDiagnostics}
                  />
                ))}
              </div>
            </div>
          ) : (
            /* Normal Symmetric Google Meet 2-Person Video Grid */
            <div
              className={`grid gap-3 ${
                participantCards.length <= 1
                  ? "mx-auto w-full max-w-2xl grid-cols-1"
                  : "grid-cols-1 md:grid-cols-2"
              }`}
            >
              {participantCards.length === 0 ? (
                <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/60 text-xs text-slate-400">
                  No participants connected yet.
                </div>
              ) : (
                participantCards.map((p) => (
                  <VideoParticipantCard
                    key={p.id}
                    name={p.name}
                    role={p.role}
                    isLocal={p.isLocal}
                    isOnline={p.isOnline}
                    micEnabled={p.micEnabled}
                    camEnabled={p.camEnabled}
                    screenSharing={p.screenSharing}
                    videoStream={p.videoStream}
                    audioStream={p.audioStream}
                    featured={isFullscreen}
                    connectionStatus={getTileConnectionStatus(p)}
                    onPlaybackDiagnostics={onPlaybackDiagnostics}
                  />
                ))
              )}
            </div>
          )}
        </div>

        {/* Fullscreen Overlay Chat / Participants Drawer */}
        {isFullscreen && fullscreenSideDrawer}
      </div>

      {/* Floating Google Meet-Style Bottom Call Toolbar (always accessible in normal & fullscreen) */}
      <div className="pt-1">
        <MeetCallToolbar
          micEnabled={micEnabled}
          camEnabled={camEnabled}
          screenSharing={screenSharing}
          isFullscreen={isFullscreen}
          isCompleted={isCompleted}
          isMentor={isMentor}
          chatOpen={chatOpen}
          participantsOpen={participantsOpen}
          chatCount={chatCount}
          unreadChatCount={unreadChatCount}
          participantsCount={participantsCount}
          availableCameras={availableCameras}
          selectedCameraId={selectedCameraId}
          onToggleMic={onToggleMic}
          onToggleCamera={onToggleCamera}
          onToggleScreenShare={onToggleScreenShare}
          onToggleFullscreen={() => void handleToggleFullscreen()}
          onToggleChat={onToggleChat}
          onToggleParticipants={onToggleParticipants}
          onLeave={onLeave}
          onEndSession={onEndSession}
        />
      </div>
    </div>
  );
}
