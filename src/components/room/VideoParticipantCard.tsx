"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  Mic,
  MicOff,
  MonitorUp,
  Volume2,
  Wifi,
  WifiOff,
} from "lucide-react";
import type { PeerConnectionStatus } from "../../hooks/useSessionRoomRealtime";
import type { UserRole } from "../../lib/types";
import { UserAvatar } from "../ui/UserAvatar";

export interface PlaybackDiagnosticsUpdate {
  hasRemoteVideoSrc?: boolean;
  videoReadyState?: number;
  videoWidth?: number;
  videoHeight?: number;
  videoPlaying?: boolean;
  hasRemoteAudioSrc?: boolean;
  audioPlaying?: boolean;
  playbackError?: string | null;
}

interface VideoParticipantCardProps {
  name: string;
  role: UserRole;
  isLocal: boolean;
  isOnline: boolean;
  micEnabled: boolean;
  camEnabled: boolean;
  screenSharing: boolean;
  videoStream: MediaStream | null;
  audioStream?: MediaStream | null;
  connectionStatus?: PeerConnectionStatus;
  compact?: boolean;
  featured?: boolean;
  suppressRemoteScreenFromTile?: boolean;
  onPlaybackDiagnostics?: (update: PlaybackDiagnosticsUpdate) => void;
}

export function VideoParticipantCard({
  name,
  role,
  isLocal,
  isOnline,
  micEnabled,
  camEnabled,
  screenSharing,
  videoStream,
  audioStream = null,
  connectionStatus = "idle",
  compact = false,
  featured = false,
  suppressRemoteScreenFromTile = false,
  onPlaybackDiagnostics,
}: VideoParticipantCardProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioBlocked, setAudioBlocked] = useState(false);

  const shouldShowVideo = Boolean(
    videoStream &&
      camEnabled &&
      !(suppressRemoteScreenFromTile && screenSharing && !isLocal)
  );

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (shouldShowVideo && videoStream) {
      if (el.srcObject !== videoStream) {
        el.srcObject = videoStream;
      }
      // Audio playback uses dedicated <audio> below; keep <video> muted so mobile autoplay policies never block remote frames.
      el.muted = true;
      if (!isLocal) {
        onPlaybackDiagnostics?.({
          hasRemoteVideoSrc: true,
          videoReadyState: el.readyState,
          videoWidth: el.videoWidth,
          videoHeight: el.videoHeight,
        });
      }
      const attemptVideoPlay = () => {
        void el
          .play()
          .then(() => {
            if (!isLocal) {
              onPlaybackDiagnostics?.({
                hasRemoteVideoSrc: true,
                videoReadyState: el.readyState,
                videoWidth: el.videoWidth,
                videoHeight: el.videoHeight,
                videoPlaying: true,
              });
            }
          })
          .catch((err) => {
            if (!isLocal) {
              onPlaybackDiagnostics?.({
                videoPlaying: false,
                playbackError:
                  err instanceof Error ? `Video play failed: ${err.message}` : "Video play failed",
              });
            }
          });
      };
      el.onloadedmetadata = () => {
        if (process.env.NODE_ENV !== "production") {
          console.info(`[MentorHub Media][${role}] video_metadata`, {
            isLocal,
            videoWidth: el.videoWidth,
            videoHeight: el.videoHeight,
          });
        }
        attemptVideoPlay();
      };
      attemptVideoPlay();
    } else {
      if (el.srcObject !== null) {
        el.srcObject = null;
      }
      if (!isLocal) {
        onPlaybackDiagnostics?.({
          hasRemoteVideoSrc: false,
          videoReadyState: 0,
          videoWidth: 0,
          videoHeight: 0,
          videoPlaying: false,
        });
      }
    }
  }, [shouldShowVideo, videoStream, isLocal, role, onPlaybackDiagnostics]);

  useEffect(() => {
    if (isLocal) return;
    const el = audioRef.current;
    if (!el) return;

    if (!audioStream) {
      if (el.srcObject !== null) {
        el.srcObject = null;
      }
      onPlaybackDiagnostics?.({
        hasRemoteAudioSrc: false,
        audioPlaying: false,
      });
      return;
    }

    if (el.srcObject !== audioStream) {
      el.srcObject = audioStream;
    }
    el.muted = false;
    onPlaybackDiagnostics?.({ hasRemoteAudioSrc: true });

    const tryPlay = () => {
      void el
        .play()
        .then(() => {
          setAudioBlocked(false);
          onPlaybackDiagnostics?.({
            hasRemoteAudioSrc: true,
            audioPlaying: true,
            playbackError: null,
          });
          if (process.env.NODE_ENV !== "production") {
            console.info(`[MentorHub Media][${role}] remote_audio_playing`, {
              trackCount: audioStream.getAudioTracks().length,
            });
          }
        })
        .catch((err) => {
          setAudioBlocked(true);
          const msg = err instanceof Error ? err.message : String(err);
          onPlaybackDiagnostics?.({
            hasRemoteAudioSrc: true,
            audioPlaying: false,
            playbackError: `Audio play blocked: ${msg}`,
          });
          if (process.env.NODE_ENV !== "production") {
            console.warn(`[MentorHub Media][${role}] remote_audio_play_blocked`, {
              error: msg,
            });
          }
        });
    };

    tryPlay();
    window.addEventListener("pointerdown", tryPlay, { once: true });
    window.addEventListener("keydown", tryPlay, { once: true });
    return () => {
      window.removeEventListener("pointerdown", tryPlay);
      window.removeEventListener("keydown", tryPlay);
    };
  }, [isLocal, audioStream, role, onPlaybackDiagnostics]);

  const statusLabel = !isOnline
    ? connectionStatus === "disconnected"
      ? "Disconnected"
      : "Waiting"
    : connectionStatus === "connected"
    ? "Connected"
    : connectionStatus === "connecting"
    ? "Connecting"
    : connectionStatus === "reconnecting"
    ? "Reconnecting"
    : connectionStatus === "failed"
    ? "Retry needed"
    : connectionStatus === "disconnected"
    ? "Disconnected"
    : "Ready";

  const statusBadgeClass =
    connectionStatus === "connected" && isOnline
      ? "badge-success"
      : connectionStatus === "connecting" || connectionStatus === "reconnecting"
      ? "badge-warning"
      : connectionStatus === "failed"
      ? "badge-error"
      : "badge-neutral";

  const heightClasses = compact
    ? "h-36 sm:h-40"
    : featured
    ? "min-h-[260px] sm:min-h-[320px] xl:min-h-[360px]"
    : "min-h-[230px] sm:min-h-[280px] xl:min-h-[330px]";

  return (
    <div
      className={`relative flex w-full ${heightClasses} flex-col items-center justify-center overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-[#0e1526] to-[#080c17] shadow-lg transition-all`}
    >
      {!isLocal && (
        <audio ref={audioRef} autoPlay playsInline className="hidden" />
      )}

      {shouldShowVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex flex-col items-center justify-center p-4 text-center">
          <UserAvatar
            name={name}
            size={compact ? "md" : "xl"}
            online={isOnline}
          />
          <p className="mt-2.5 max-w-[200px] truncate text-sm font-semibold text-white">
            {name}
          </p>
          <span className="mt-0.5 text-[11px] uppercase tracking-wider text-emerald-300">
            {role} {isLocal ? "(You)" : ""}
          </span>
          {screenSharing && (
            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-600/25 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200">
              <MonitorUp size={10} /> Presenting screen
            </span>
          )}
        </div>
      )}

      {/* Subtle bottom gradient for clean readable overlay labels */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />

      {/* Top Right: Connection Status & Presenting Pill */}
      <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
        {!isLocal && audioBlocked && audioStream && (
          <button
            type="button"
            onClick={() => {
              void audioRef.current
                ?.play()
                .then(() => setAudioBlocked(false))
                .catch(() => {});
            }}
            className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-semibold text-slate-950 shadow"
          >
            <Volume2 size={10} /> Enable audio
          </button>
        )}
        {screenSharing && shouldShowVideo && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/90 px-2 py-0.5 text-[10px] font-semibold text-white">
            <MonitorUp size={10} /> Presenting
          </span>
        )}
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusBadgeClass}`}
        >
          {isOnline ? <Wifi size={10} /> : <WifiOff size={10} />}
          {statusLabel}
        </span>
      </div>

      {/* Bottom Bar: Participant Name Overlay + Media Badges */}
      <div className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5 rounded-lg bg-black/55 px-2.5 py-1 text-xs text-white backdrop-blur-sm">
          <span className="truncate font-semibold">{name}</span>
          <span className="shrink-0 text-[10px] uppercase text-emerald-300">
            · {role}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 rounded-lg bg-black/55 px-2 py-1 text-[11px] text-slate-200 backdrop-blur-sm">
          <span
            className="inline-flex items-center"
            title={micEnabled ? "Microphone active" : "Microphone muted"}
          >
            {micEnabled ? (
              <Mic size={13} className="text-emerald-400" />
            ) : (
              <MicOff size={13} className="text-red-400" />
            )}
          </span>
          <span
            className="inline-flex items-center"
            title={camEnabled ? "Camera on" : "Camera off"}
          >
            {camEnabled ? (
              <Camera size={13} className="text-emerald-400" />
            ) : (
              <CameraOff size={13} className="text-red-400" />
            )}
          </span>
        </div>
      </div>
    </div>
  );
}
