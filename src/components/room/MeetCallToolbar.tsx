"use client";

import {
  Camera,
  CameraOff,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  MonitorOff,
  MonitorUp,
  PhoneOff,
  StopCircle,
  Users,
} from "lucide-react";

interface MeetCallToolbarProps {
  micEnabled: boolean;
  camEnabled: boolean;
  screenSharing: boolean;
  isFullscreen: boolean;
  isCompleted: boolean;
  isMentor: boolean;
  chatOpen: boolean;
  participantsOpen: boolean;
  chatCount: number;
  unreadChatCount?: number;
  participantsCount: number;
  availableCameras: MediaDeviceInfo[];
  selectedCameraId: string;
  onToggleMic: () => void;
  onToggleCamera: (deviceId?: string) => void;
  onToggleScreenShare: () => void;
  onToggleFullscreen: () => void;
  onToggleChat: () => void;
  onToggleParticipants: () => void;
  onLeave: () => void;
  onEndSession: () => void;
}

export function MeetCallToolbar({
  micEnabled,
  camEnabled,
  screenSharing,
  isFullscreen,
  isCompleted,
  isMentor,
  chatOpen,
  participantsOpen,
  chatCount,
  unreadChatCount = 0,
  participantsCount,
  availableCameras,
  selectedCameraId,
  onToggleMic,
  onToggleCamera,
  onToggleScreenShare,
  onToggleFullscreen,
  onToggleChat,
  onToggleParticipants,
  onLeave,
  onEndSession,
}: MeetCallToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Meeting controls"
      className="mx-auto flex max-w-full flex-wrap items-center justify-center gap-2 rounded-2xl border border-slate-700/80 bg-slate-900/90 px-3 py-2 text-slate-100 shadow-2xl backdrop-blur-md"
    >
      {/* Microphone Toggle */}
      <button
        type="button"
        disabled={isCompleted}
        onClick={onToggleMic}
        title={micEnabled ? "Mute microphone" : "Turn on microphone"}
        aria-label={micEnabled ? "Mute microphone" : "Turn on microphone"}
        className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition disabled:opacity-45 ${
          micEnabled
            ? "bg-slate-800 text-white hover:bg-slate-700"
            : "bg-red-500/20 text-red-300 ring-1 ring-red-500/40 hover:bg-red-500/30"
        }`}
      >
        {micEnabled ? <Mic size={16} /> : <MicOff size={16} />}
        <span className="hidden sm:inline">
          {micEnabled ? "Mic on" : "Muted"}
        </span>
      </button>

      {/* Camera Toggle + Device Switcher */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={isCompleted}
          onClick={() => onToggleCamera()}
          title={camEnabled ? "Turn camera off" : "Turn camera on"}
          aria-label={camEnabled ? "Turn camera off" : "Turn camera on"}
          className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition disabled:opacity-45 ${
            camEnabled
              ? "bg-slate-800 text-white hover:bg-slate-700"
              : "bg-red-500/20 text-red-300 ring-1 ring-red-500/40 hover:bg-red-500/30"
          }`}
        >
          {camEnabled ? <Camera size={16} /> : <CameraOff size={16} />}
          <span className="hidden sm:inline">
            {camEnabled ? "Cam on" : "Cam off"}
          </span>
        </button>

        {availableCameras.length >= 2 && (
          <select
            value={selectedCameraId}
            disabled={isCompleted}
            aria-label="Switch camera"
            title="Switch camera device"
            onChange={(e) => onToggleCamera(e.target.value)}
            className="h-10 max-w-[125px] rounded-xl border border-slate-700 bg-slate-800 px-2 text-[11px] text-slate-200 outline-none focus:border-emerald-500"
          >
            {availableCameras.map((cam, idx) => (
              <option key={cam.deviceId || idx} value={cam.deviceId}>
                {cam.label || `Camera ${idx + 1}`}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Screen Sharing Toggle */}
      <button
        type="button"
        disabled={isCompleted}
        onClick={onToggleScreenShare}
        title={screenSharing ? "Stop presenting screen" : "Present your screen"}
        aria-label={
          screenSharing ? "Stop presenting screen" : "Present your screen"
        }
        className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition disabled:opacity-45 ${
          screenSharing
            ? "bg-emerald-700 text-white hover:bg-emerald-600"
            : "bg-slate-800 text-slate-100 hover:bg-slate-700"
        }`}
      >
        {screenSharing ? <MonitorOff size={16} /> : <MonitorUp size={16} />}
        <span className="hidden sm:inline">
          {screenSharing ? "Stop sharing" : "Share screen"}
        </span>
      </button>

      {/* Fullscreen Toggle */}
      <button
        type="button"
        onClick={onToggleFullscreen}
        title={isFullscreen ? "Exit fullscreen (Esc)" : "Enter fullscreen video"}
        aria-label={
          isFullscreen ? "Exit fullscreen (Esc)" : "Enter fullscreen video"
        }
        className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition ${
          isFullscreen
            ? "bg-emerald-700 text-white hover:bg-emerald-600"
            : "bg-slate-800 text-slate-100 hover:bg-slate-700"
        }`}
      >
        {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        <span className="hidden md:inline">
          {isFullscreen ? "Exit fullscreen" : "Fullscreen"}
        </span>
      </button>

      <div className="mx-0.5 hidden h-6 w-px bg-slate-700 sm:block" />

      {/* Participants Panel Button */}
      <button
        type="button"
        onClick={onToggleParticipants}
        title="Toggle participants panel"
        aria-label="Toggle participants panel"
        className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition ${
          participantsOpen
            ? "bg-emerald-700/30 text-emerald-200 ring-1 ring-emerald-500/60"
            : "bg-slate-800 text-slate-200 hover:bg-slate-700"
        }`}
      >
        <Users size={15} />
        <span className="rounded-full bg-slate-700 px-1.5 py-0.5 text-[10px]">
          {participantsCount}
        </span>
      </button>

      {/* Chat Panel Button */}
      <button
        type="button"
        onClick={onToggleChat}
        title="Toggle chat panel"
        aria-label="Toggle chat panel"
        className={`relative inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition ${
          chatOpen
            ? "bg-emerald-700/30 text-emerald-200 ring-1 ring-emerald-500/60"
            : "bg-slate-800 text-slate-200 hover:bg-slate-700"
        }`}
      >
        <MessageSquare size={15} />
        <span className="rounded-full bg-slate-700 px-1.5 py-0.5 text-[10px]">
          {chatCount}
        </span>
        {unreadChatCount > 0 && !chatOpen && (
          <span
            data-testid="room-chat-unread-badge"
            className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-bold text-slate-950"
          >
            {unreadChatCount > 9 ? "9+" : unreadChatCount}
          </span>
        )}
      </button>

      <div className="mx-0.5 hidden h-6 w-px bg-slate-700 sm:block" />

      {/* Leave Call */}
      <button
        type="button"
        onClick={onLeave}
        title="Leave live room"
        aria-label="Leave live room"
        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-slate-100 transition hover:bg-slate-700"
      >
        <PhoneOff size={15} />
        <span className="hidden sm:inline">Leave</span>
      </button>

      {/* End Session (Mentor only) */}
      {isMentor && !isCompleted && (
        <button
          type="button"
          onClick={onEndSession}
          title="End mentorship session for both participants"
          aria-label="End mentorship session"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-red-600 px-3 text-xs font-semibold text-white transition hover:bg-red-500"
        >
          <StopCircle size={15} />
          <span className="hidden sm:inline">End session</span>
        </button>
      )}
    </div>
  );
}
