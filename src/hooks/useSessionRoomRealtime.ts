"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { authApi, sessionsApi, SOCKET_URL } from "../lib/api";
import type { PlaybackDiagnosticsUpdate } from "../components/room/VideoParticipantCard";
import type {
  CodeSnapshot,
  RoomParticipantPresence,
  Session,
  SessionMessage,
  UserRole,
} from "../lib/types";

export interface TrackDiagnosticInfo {
  id: string;
  kind: string;
  enabled: boolean;
  muted: boolean;
  readyState: string;
}

export interface CandidateCounts {
  total: number;
  host: number;
  srflx: number;
  relay: number;
  prflx: number;
  unknown: number;
}

export interface WebRtcDiagnosticsSnapshot {
  updatedAt: string;
  role: UserRole | "UNKNOWN";
  socketConnected: boolean;
  socketState: string;
  turnConfigured: boolean;
  turnProvider: string;
  iceTransportPolicy: RTCIceTransportPolicy;
  iceServerUrls: string[];
  peerConnectionState: string;
  iceConnectionState: string;
  iceGatheringState: string;
  signalingState: string;
  localTracks: {
    videoCount: number;
    audioCount: number;
    tracks: TrackDiagnosticInfo[];
  };
  candidatesGenerated: CandidateCounts;
  candidatesReceived: CandidateCounts;
  negotiation: {
    offersSent: number;
    offersReceived: number;
    answersSent: number;
    answersReceived: number;
    renegotiationRequests: number;
  };
  ontrackCount: number;
  remoteTracks: {
    videoCount: number;
    audioCount: number;
    tracks: TrackDiagnosticInfo[];
  };
  playback: {
    remoteVideoHasSrcObject: boolean;
    remoteVideoReadyState: number;
    remoteVideoWidth: number;
    remoteVideoHeight: number;
    remoteVideoPlaying: boolean;
    remoteAudioHasSrcObject: boolean;
    remoteAudioPlaying: boolean;
    lastPlaybackError: string | null;
  };
  recentErrors: Array<{ timestamp: string; stage: string; message: string }>;
}

function emptyCandidateCounts(): CandidateCounts {
  return { total: 0, host: 0, srflx: 0, relay: 0, prflx: 0, unknown: 0 };
}

function createEmptyDiagnostics(role?: UserRole): WebRtcDiagnosticsSnapshot {
  return {
    updatedAt: new Date().toISOString(),
    role: role || "UNKNOWN",
    socketConnected: false,
    socketState: "disconnected",
    turnConfigured: false,
    turnProvider: "none",
    iceTransportPolicy: "all",
    iceServerUrls: [],
    peerConnectionState: "new",
    iceConnectionState: "new",
    iceGatheringState: "new",
    signalingState: "stable",
    localTracks: { videoCount: 0, audioCount: 0, tracks: [] },
    candidatesGenerated: emptyCandidateCounts(),
    candidatesReceived: emptyCandidateCounts(),
    negotiation: {
      offersSent: 0,
      offersReceived: 0,
      answersSent: 0,
      answersReceived: 0,
      renegotiationRequests: 0,
    },
    ontrackCount: 0,
    remoteTracks: { videoCount: 0, audioCount: 0, tracks: [] },
    playback: {
      remoteVideoHasSrcObject: false,
      remoteVideoReadyState: 0,
      remoteVideoWidth: 0,
      remoteVideoHeight: 0,
      remoteVideoPlaying: false,
      remoteAudioHasSrcObject: false,
      remoteAudioPlaying: false,
      lastPlaybackError: null,
    },
    recentErrors: [],
  };
}

function parseCandidateType(candidate: RTCIceCandidateInit | RTCIceCandidate): keyof CandidateCounts {
  const direct = (candidate as RTCIceCandidate).type;
  if (direct === "host" || direct === "srflx" || direct === "relay" || direct === "prflx") {
    return direct;
  }
  const str = candidate.candidate || "";
  const match = str.match(/\styp\s(host|srflx|relay|prflx)\b/);
  if (match && (match[1] === "host" || match[1] === "srflx" || match[1] === "relay" || match[1] === "prflx")) {
    return match[1];
  }
  return "unknown";
}

function sanitizeIceServerUrls(iceServers: RTCIceServer[]): string[] {
  const urls: string[] = [];
  for (const s of iceServers) {
    if (Array.isArray(s.urls)) {
      for (const u of s.urls) if (typeof u === "string") urls.push(u);
    } else if (typeof s.urls === "string") {
      urls.push(s.urls);
    }
  }
  return urls;
}

function serializeTrackInfo(track: MediaStreamTrack): TrackDiagnosticInfo {
  return {
    id: track.id,
    kind: track.kind,
    enabled: track.enabled,
    muted: track.muted,
    readyState: track.readyState,
  };
}

export type PeerConnectionStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "failed";

interface UseSessionRoomRealtimeOptions {
  sessionId?: string;
  userId?: string;
  userRole?: UserRole;
  sessionStatus?: string;
  onRemoteCodeUpdate: (payload: {
    code: string;
    language: string;
    version: number;
    fromName?: string;
    conflictDetected?: boolean;
  }) => void;
  onRemoteLanguageUpdate: (payload: {
    language: string;
    code?: string;
    version: number;
    fromName?: string;
  }) => void;
  onRemoteChatMessage: (msg: SessionMessage) => void;
  onRemoteSnapshot: (snap: CodeSnapshot) => void;
  onSessionEnded: (session: Session) => void;
  onSessionUpdated?: (session: Session) => void;
}

function classifyMediaError(err: unknown, deviceType: "camera" | "microphone" | "screen") {
  const e = err as { name?: string; message?: string };
  const name = e?.name || "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return deviceType === "screen"
      ? "Screen sharing permission was denied by the browser."
      : `Browser denied ${deviceType} permission. Allow ${deviceType} access in site settings and retry.`;
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return `No ${deviceType} device found on this machine.`;
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return `${deviceType === "camera" ? "Camera" : "Microphone"} is currently in use by another application.`;
  }
  if (name === "OverconstrainedError") {
    return `Requested ${deviceType} device could not be started cleanly.`;
  }
  if (name === "SecurityError") {
    return `Secure context (HTTPS or localhost) is required for ${deviceType} access.`;
  }
  return e?.message || `Unable to access ${deviceType}.`;
}

function logMediaDiag(
  role: UserRole | undefined,
  stage: string,
  details?: Record<string, unknown>
) {
  const debugFlag =
    typeof window !== "undefined" &&
    Boolean((window as { __MENTORHUB_MEDIA_DEBUG__?: boolean }).__MENTORHUB_MEDIA_DEBUG__);
  if (process.env.NODE_ENV === "production" && !debugFlag) {
    return;
  }
  console.info(`[MentorHub Media][${role || "UNKNOWN"}] ${stage}`, details ?? {});
}

export function useSessionRoomRealtime({
  sessionId,
  userId,
  userRole,
  sessionStatus,
  onRemoteCodeUpdate,
  onRemoteLanguageUpdate,
  onRemoteChatMessage,
  onRemoteSnapshot,
  onSessionEnded,
  onSessionUpdated,
}: UseSessionRoomRealtimeOptions) {
  const [socketConnected, setSocketConnected] = useState(false);
  const [turnConfigured, setTurnConfigured] = useState(false);
  const [participants, setParticipants] = useState<RoomParticipantPresence[]>([]);
  const [peerConnectionStatus, setPeerConnectionStatus] =
    useState<PeerConnectionStatus>("idle");
  const [signalingError, setSignalingError] = useState<string | null>(null);

  // Media controls & device lists
  const [camEnabled, setCamEnabled] = useState(false);
  const [micEnabled, setMicEnabled] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [availableCameras, setAvailableCameras] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");

  // MediaStreams exposed cleanly to <video> and <audio> elements
  const [localVideoStream, setLocalVideoStream] = useState<MediaStream | null>(null);
  const [localScreenStream, setLocalScreenStream] = useState<MediaStream | null>(null);
  const [remoteVideoStream, setRemoteVideoStream] = useState<MediaStream | null>(null);
  const [remoteAudioStream, setRemoteAudioStream] = useState<MediaStream | null>(null);

  // Code collaboration state
  const [collabVersion, setCollabVersion] = useState(1);
  const [syncStatus, setSyncStatus] = useState<"synced" | "syncing" | "conflict">("synced");

  const socketRef = useRef<Socket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const iceServersRef = useRef<RTCIceServer[]>([
    { urls: "stun:stun.l.google.com:19302" },
  ]);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);

  const camTrackRef = useRef<MediaStreamTrack | null>(null);
  const micTrackRef = useRef<MediaStreamTrack | null>(null);
  const screenTrackRef = useRef<MediaStreamTrack | null>(null);
  const videoSenderRef = useRef<RTCRtpSender | null>(null);
  const audioSenderRef = useRef<RTCRtpSender | null>(null);
  const localOutboundStreamRef = useRef<MediaStream | null>(null);

  const micEnabledRef = useRef(false);
  const camEnabledRef = useRef(false);
  const screenSharingRef = useRef(false);
  const peerPresentRef = useRef(false);
  const joinedRoomRef = useRef(false);
  const initMediaStartedRef = useRef(false);
  const initMediaPromiseRef = useRef<Promise<void> | null>(null);
  const makingOfferRef = useRef(false);
  const selectedCameraIdRef = useRef(selectedCameraId);
  useEffect(() => {
    selectedCameraIdRef.current = selectedCameraId;
  }, [selectedCameraId]);
  const pendingOfferRef = useRef<{ needed: boolean; restartIce: boolean }>({
    needed: false,
    restartIce: false,
  });
  const handshakeTimerRef = useRef<number | null>(null);
  const disconnectGraceTimerRef = useRef<number | null>(null);
  const autoRetryCountRef = useRef(0);
  const wasConnectedRef = useRef(false);
  const isCompletedRef = useRef(sessionStatus === "COMPLETED");
  const turnProviderRef = useRef<string>("none");
  const iceTransportPolicyRef = useRef<RTCIceTransportPolicy>("all");
  const sdpQueueRef = useRef<Promise<void>>(Promise.resolve());
  const diagnosticsRef = useRef<WebRtcDiagnosticsSnapshot>(createEmptyDiagnostics(userRole));

  useEffect(() => {
    isCompletedRef.current = sessionStatus === "COMPLETED";
  }, [sessionStatus]);

  const publishDiagnostics = useCallback(() => {
    const pc = pcRef.current;
    const localTracksList: TrackDiagnosticInfo[] = [];
    if (camTrackRef.current) localTracksList.push(serializeTrackInfo(camTrackRef.current));
    if (micTrackRef.current) localTracksList.push(serializeTrackInfo(micTrackRef.current));
    if (screenTrackRef.current) localTracksList.push(serializeTrackInfo(screenTrackRef.current));

    const remoteTracksList: TrackDiagnosticInfo[] = [];
    if (pc) {
      for (const receiver of pc.getReceivers()) {
        if (receiver.track) {
          remoteTracksList.push(serializeTrackInfo(receiver.track));
        }
      }
    }

    const nextSnapshot: WebRtcDiagnosticsSnapshot = {
      ...diagnosticsRef.current,
      updatedAt: new Date().toISOString(),
      role: userRole || "UNKNOWN",
      socketConnected: Boolean(socketRef.current?.connected),
      socketState: socketRef.current?.connected ? "connected" : "disconnected",
      turnConfigured: iceServersRef.current.some((s) =>
        (Array.isArray(s.urls) ? s.urls : [s.urls]).some((u) => /^turns?:/i.test(String(u)))
      ),
      turnProvider: turnProviderRef.current,
      iceTransportPolicy: iceTransportPolicyRef.current,
      iceServerUrls: sanitizeIceServerUrls(iceServersRef.current),
      peerConnectionState: pc?.connectionState || "closed",
      iceConnectionState: pc?.iceConnectionState || "closed",
      iceGatheringState: pc?.iceGatheringState || "complete",
      signalingState: pc?.signalingState || "closed",
      localTracks: {
        videoCount: localTracksList.filter((t) => t.kind === "video").length,
        audioCount: localTracksList.filter((t) => t.kind === "audio").length,
        tracks: localTracksList,
      },
      remoteTracks: {
        videoCount: remoteTracksList.filter((t) => t.kind === "video").length,
        audioCount: remoteTracksList.filter((t) => t.kind === "audio").length,
        tracks: remoteTracksList,
      },
      candidatesGenerated: { ...diagnosticsRef.current.candidatesGenerated },
      candidatesReceived: { ...diagnosticsRef.current.candidatesReceived },
      negotiation: { ...diagnosticsRef.current.negotiation },
      playback: { ...diagnosticsRef.current.playback },
      recentErrors: [...diagnosticsRef.current.recentErrors],
    };
    diagnosticsRef.current = nextSnapshot;
    if (typeof window !== "undefined") {
      const w = window as { __MENTORHUB_WEBRTC_DIAG__?: WebRtcDiagnosticsSnapshot };
      w.__MENTORHUB_WEBRTC_DIAG__ = nextSnapshot;
    }
  }, [userRole]);

  const recordDiagError = useCallback(
    (stage: string, message: string) => {
      const entry = { timestamp: new Date().toISOString(), stage, message };
      diagnosticsRef.current.recentErrors = [
        ...diagnosticsRef.current.recentErrors.slice(-19),
        entry,
      ];
      logMediaDiag(userRole, stage, { message });
      publishDiagnostics();
    },
    [publishDiagnostics, userRole]
  );

  const reportPlaybackDiagnostics = useCallback(
    (update: PlaybackDiagnosticsUpdate) => {
      const p = diagnosticsRef.current.playback;
      if (typeof update.hasRemoteVideoSrc === "boolean") {
        p.remoteVideoHasSrcObject = update.hasRemoteVideoSrc;
      }
      if (typeof update.videoReadyState === "number") {
        p.remoteVideoReadyState = update.videoReadyState;
      }
      if (typeof update.videoWidth === "number") {
        p.remoteVideoWidth = update.videoWidth;
      }
      if (typeof update.videoHeight === "number") {
        p.remoteVideoHeight = update.videoHeight;
      }
      if (typeof update.videoPlaying === "boolean") {
        p.remoteVideoPlaying = update.videoPlaying;
      }
      if (typeof update.hasRemoteAudioSrc === "boolean") {
        p.remoteAudioHasSrcObject = update.hasRemoteAudioSrc;
      }
      if (typeof update.audioPlaying === "boolean") {
        p.remoteAudioPlaying = update.audioPlaying;
      }
      if (update.playbackError !== undefined) {
        p.lastPlaybackError = update.playbackError;
      }
      publishDiagnostics();
    },
    [publishDiagnostics]
  );

  const clearHandshakeWatchdog = useCallback(() => {
    if (handshakeTimerRef.current) {
      window.clearTimeout(handshakeTimerRef.current);
      handshakeTimerRef.current = null;
    }
    if (disconnectGraceTimerRef.current) {
      window.clearTimeout(disconnectGraceTimerRef.current);
      disconnectGraceTimerRef.current = null;
    }
  }, []);

  const updatePeerStatus = useCallback(
    (nextStatus: PeerConnectionStatus, broadcast = true) => {
      setPeerConnectionStatus(nextStatus);
      if (broadcast && socketRef.current?.connected && sessionId) {
        socketRef.current.emit("webrtc:status", {
          sessionId,
          status: nextStatus,
        });
      }
    },
    [sessionId]
  );

  // Keep latest callbacks in refs to avoid reconnecting socket when closures update
  const callbacksRef = useRef({
    onRemoteCodeUpdate,
    onRemoteLanguageUpdate,
    onRemoteChatMessage,
    onRemoteSnapshot,
    onSessionEnded,
    onSessionUpdated,
  });

  useEffect(() => {
    callbacksRef.current = {
      onRemoteCodeUpdate,
      onRemoteLanguageUpdate,
      onRemoteChatMessage,
      onRemoteSnapshot,
      onSessionEnded,
      onSessionUpdated,
    };
  }, [
    onRemoteCodeUpdate,
    onRemoteLanguageUpdate,
    onRemoteChatMessage,
    onRemoteSnapshot,
    onSessionEnded,
    onSessionUpdated,
  ]);

  const emitMediaState = useCallback(
    (patch?: Partial<{ micEnabled: boolean; camEnabled: boolean; screenSharing: boolean }>) => {
      if (!socketRef.current?.connected || !joinedRoomRef.current || !sessionId) return;
      socketRef.current.emit("media:state", {
        sessionId,
        micEnabled: patch?.micEnabled ?? micEnabledRef.current,
        camEnabled: patch?.camEnabled ?? camEnabledRef.current,
        screenSharing: patch?.screenSharing ?? screenSharingRef.current,
      });
    },
    [sessionId]
  );

  const getOutboundStream = useCallback(() => {
    if (!localOutboundStreamRef.current) {
      localOutboundStreamRef.current = new MediaStream();
    }
    return localOutboundStreamRef.current;
  }, []);

  const syncOutboundTrack = useCallback(
    (kind: "video" | "audio", track: MediaStreamTrack | null) => {
      const outbound = getOutboundStream();
      for (const existing of outbound.getTracks()) {
        if (existing.kind === kind && existing.id !== track?.id) {
          outbound.removeTrack(existing);
        }
      }
      if (track && !outbound.getTracks().some((t) => t.id === track.id)) {
        outbound.addTrack(track);
      }
      return outbound;
    },
    [getOutboundStream]
  );

  const attachTrackToSender = useCallback(
    async (
      sender: RTCRtpSender | null,
      track: MediaStreamTrack | null,
      kind: "video" | "audio"
    ) => {
      const outbound = syncOutboundTrack(kind, track);
      if (!sender) return false;
      try {
        await sender.replaceTrack(track);
        const setStreamsFn = (
          sender as RTCRtpSender & { setStreams?: (...streams: MediaStream[]) => void }
        ).setStreams;
        if (typeof setStreamsFn === "function") {
          setStreamsFn.call(sender, outbound);
        }
        return true;
      } catch (err) {
        logMediaDiag(userRole, "sender_replace_track_failed", {
          kind,
          error: err instanceof Error ? err.message : String(err),
        });
        return false;
      }
    },
    [syncOutboundTrack, userRole]
  );

  const refreshCameraList = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === "videoinput");
      setAvailableCameras(cams);
      if (cams.length > 0 && !selectedCameraIdRef.current) {
        setSelectedCameraId(cams[0].deviceId);
      }
    } catch {
      // Ignore enumerate failure before permission
    }
  }, []);

  const refreshIceServers = useCallback(async () => {
    if (!sessionId) return;
    try {
      const cfg = await sessionsApi.getIceServers(sessionId);
      if (cfg.iceServers && cfg.iceServers.length > 0) {
        iceServersRef.current = cfg.iceServers;
        setTurnConfigured(Boolean(cfg.turnConfigured));
        turnProviderRef.current = cfg.turnProvider || (cfg.turnConfigured ? "configured" : "none");
        if (cfg.iceTransportPolicy === "relay" || cfg.iceTransportPolicy === "all") {
          iceTransportPolicyRef.current = cfg.iceTransportPolicy;
        }
        const pc = pcRef.current;
        if (pc && pc.connectionState !== "closed" && typeof pc.setConfiguration === "function") {
          const forcedPolicy =
            typeof window !== "undefined" &&
              (window as { __MENTORHUB_FORCE_ICE_POLICY__?: string }).__MENTORHUB_FORCE_ICE_POLICY__ === "relay"
              ? "relay"
              : iceTransportPolicyRef.current;
          pc.setConfiguration({
            iceServers: iceServersRef.current,
            iceTransportPolicy: forcedPolicy,
          });
        }
        publishDiagnostics();
      }
    } catch (err) {
      recordDiagError(
        "ice_config_refresh_failed",
        err instanceof Error ? err.message : String(err)
      );
    }
  }, [sessionId, publishDiagnostics, recordDiagError]);

  const sendOffer = useCallback(
    async (restartIce = false) => {
      const pc = pcRef.current;
      const socket = socketRef.current;
      if (!pc || !socket || !sessionId || !peerPresentRef.current) return;
      if (makingOfferRef.current || pc.signalingState !== "stable") {
        pendingOfferRef.current = {
          needed: true,
          restartIce: pendingOfferRef.current.restartIce || restartIce,
        };
        return;
      }

      try {
        makingOfferRef.current = true;
        pendingOfferRef.current = { needed: false, restartIce: false };
        if (restartIce && typeof pc.restartIce === "function") {
          pc.restartIce();
        }
        const offer = await pc.createOffer({ iceRestart: restartIce });
        if (pc.signalingState !== "stable") {
          pendingOfferRef.current = {
            needed: true,
            restartIce: pendingOfferRef.current.restartIce || restartIce,
          };
          return;
        }
        await pc.setLocalDescription(offer);
        diagnosticsRef.current.negotiation.offersSent += 1;
        publishDiagnostics();
        logMediaDiag(userRole, "webrtc_offer_sent", {
          restartIce,
          videoTrackActive: Boolean(videoSenderRef.current?.track),
          audioTrackActive: Boolean(audioSenderRef.current?.track),
        });
        socket.emit("webrtc:offer", {
          sessionId,
          sdp: pc.localDescription,
        });
        setPeerConnectionStatus((prev) =>
          prev === "connected" || prev === "reconnecting" ? prev : "connecting"
        );
      } catch (err) {
        recordDiagError("webrtc_offer_error", err instanceof Error ? err.message : String(err));
        console.warn("WebRTC offer error:", err);
      } finally {
        makingOfferRef.current = false;
      }
    },
    [sessionId, userRole, publishDiagnostics, recordDiagError]
  );

  const scheduleHandshakeWatchdog = useCallback(() => {
    const arm = () => {
      if (handshakeTimerRef.current) {
        window.clearTimeout(handshakeTimerRef.current);
        handshakeTimerRef.current = null;
      }
      if (!peerPresentRef.current || isCompletedRef.current) return;

      handshakeTimerRef.current = window.setTimeout(async () => {
        const pc = pcRef.current;
        if (!pc || !peerPresentRef.current || isCompletedRef.current) return;
        if (pc.connectionState === "connected" || pc.iceConnectionState === "connected" || pc.iceConnectionState === "completed") {
          return;
        }

        if (autoRetryCountRef.current < 2) {
          autoRetryCountRef.current += 1;
          updatePeerStatus("reconnecting");
          await refreshIceServers();
          if (userRole === "MENTOR") {
            void sendOffer(true);
          } else {
            diagnosticsRef.current.negotiation.renegotiationRequests += 1;
            socketRef.current?.emit("webrtc:renegotiate-request", { sessionId });
          }
          arm();
        } else {
          recordDiagError(
            "handshake_timeout",
            `WebRTC failed to connect (pc=${pc.connectionState}, ice=${pc.iceConnectionState}, turnConfigured=${diagnosticsRef.current.turnConfigured}, relayGenerated=${diagnosticsRef.current.candidatesGenerated.relay})`
          );
          updatePeerStatus("failed");
        }
      }, 14000);
    };
    arm();
  }, [updatePeerStatus, userRole, sendOffer, sessionId, refreshIceServers, recordDiagError]);

  const getSenderForKind = useCallback((kind: "video" | "audio") => {
    if (kind === "video" && videoSenderRef.current) {
      return videoSenderRef.current;
    }
    if (kind === "audio" && audioSenderRef.current) {
      return audioSenderRef.current;
    }
    const pc = pcRef.current;
    if (!pc) return null;
    const found =
      pc
        .getTransceivers()
        .find((t) => t.receiver?.track?.kind === kind || t.sender?.track?.kind === kind)
        ?.sender ||
      pc.getSenders().find((s) => s.track?.kind === kind) ||
      null;
    if (kind === "video" && found) videoSenderRef.current = found;
    if (kind === "audio" && found) audioSenderRef.current = found;
    return found;
  }, []);

  const createOrResetPeerConnection = useCallback(() => {
    clearHandshakeWatchdog();
    pendingOfferRef.current = { needed: false, restartIce: false };
    makingOfferRef.current = false;

    if (pcRef.current) {
      pendingIceRef.current = [];
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.oniceconnectionstatechange = null;
      pcRef.current.onicegatheringstatechange = null;
      pcRef.current.onsignalingstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
      videoSenderRef.current = null;
      audioSenderRef.current = null;
    }

    const forcedPolicy =
      typeof window !== "undefined" &&
        (window as { __MENTORHUB_FORCE_ICE_POLICY__?: string }).__MENTORHUB_FORCE_ICE_POLICY__ === "relay"
        ? "relay"
        : iceTransportPolicyRef.current;

    diagnosticsRef.current.candidatesGenerated = emptyCandidateCounts();
    diagnosticsRef.current.candidatesReceived = emptyCandidateCounts();
    diagnosticsRef.current.ontrackCount = 0;

    const pc = new RTCPeerConnection({
      iceServers: iceServersRef.current,
      iceTransportPolicy: forcedPolicy,
    });
    pcRef.current = pc;

    // Only the offerer (MENTOR) initializes sendrecv m-line transceivers;
    // the answerer (STUDENT) binds to those exact negotiated transceivers upon setRemoteDescription.
    if (userRole === "MENTOR") {
      const outboundStream = getOutboundStream();
      const activeVideoTrack = screenTrackRef.current || camTrackRef.current;
      syncOutboundTrack("video", activeVideoTrack);
      syncOutboundTrack("audio", micTrackRef.current);

      const videoTransceiver = activeVideoTrack
        ? pc.addTransceiver(activeVideoTrack, {
          direction: "sendrecv",
          streams: [outboundStream],
        })
        : pc.addTransceiver("video", {
          direction: "sendrecv",
          streams: [outboundStream],
        });
      const audioTransceiver = micTrackRef.current
        ? pc.addTransceiver(micTrackRef.current, {
          direction: "sendrecv",
          streams: [outboundStream],
        })
        : pc.addTransceiver("audio", {
          direction: "sendrecv",
          streams: [outboundStream],
        });
      videoSenderRef.current = videoTransceiver.sender;
      audioSenderRef.current = audioTransceiver.sender;
    }

    logMediaDiag(userRole, "peer_connection_created", {
      iceServerCount: iceServersRef.current.length,
      iceTransportPolicy: forcedPolicy,
      turnConfigured: iceServersRef.current.some((s) =>
        (Array.isArray(s.urls) ? s.urls : [s.urls]).some((u) => /^turns?:/i.test(String(u)))
      ),
      hasVideoTrack: Boolean(screenTrackRef.current || camTrackRef.current),
      hasAudioTrack: Boolean(micTrackRef.current),
    });
    publishDiagnostics();

    pc.onicecandidate = (event) => {
      if (event.candidate && socketRef.current && sessionId) {
        const cType = parseCandidateType(event.candidate);
        diagnosticsRef.current.candidatesGenerated.total += 1;
        diagnosticsRef.current.candidatesGenerated[cType] += 1;
        publishDiagnostics();
        logMediaDiag(userRole, "webrtc_ice_candidate_sent", {
          type: cType,
        });
        socketRef.current.emit("webrtc:ice-candidate", {
          sessionId,
          candidate: event.candidate,
        });
      }
    };

    pc.onicegatheringstatechange = () => {
      publishDiagnostics();
      logMediaDiag(userRole, "ice_gathering_state", {
        iceGatheringState: pc.iceGatheringState,
        candidatesGenerated: diagnosticsRef.current.candidatesGenerated,
      });
    };

    pc.onsignalingstatechange = () => {
      publishDiagnostics();
    };

    pc.ontrack = (event) => {
      const incomingTrack = event.track;
      diagnosticsRef.current.ontrackCount += 1;
      logMediaDiag(userRole, "remote_track_received", {
        kind: incomingTrack.kind,
        trackId: incomingTrack.id,
        readyState: incomingTrack.readyState,
        muted: incomingTrack.muted,
        streamCount: event.streams?.length ?? 0,
      });
      if (incomingTrack.kind === "video") {
        setRemoteVideoStream((prev) =>
          prev?.getVideoTracks()[0]?.id === incomingTrack.id
            ? prev
            : new MediaStream([incomingTrack])
        );
        incomingTrack.onunmute = () => {
          logMediaDiag(userRole, "remote_track_unmuted", {
            kind: "video",
            trackId: incomingTrack.id,
          });
          setRemoteVideoStream((prev) =>
            prev?.getVideoTracks()[0]?.id === incomingTrack.id
              ? prev
              : new MediaStream([incomingTrack])
          );
          publishDiagnostics();
        };
        incomingTrack.onended = () => {
          logMediaDiag(userRole, "remote_track_ended", {
            kind: "video",
            trackId: incomingTrack.id,
          });
          setRemoteVideoStream((prev) =>
            prev?.getVideoTracks()[0]?.id === incomingTrack.id ? null : prev
          );
          publishDiagnostics();
        };
      } else if (incomingTrack.kind === "audio") {
        setRemoteAudioStream((prev) =>
          prev?.getAudioTracks()[0]?.id === incomingTrack.id
            ? prev
            : new MediaStream([incomingTrack])
        );
        incomingTrack.onunmute = () => {
          logMediaDiag(userRole, "remote_track_unmuted", {
            kind: "audio",
            trackId: incomingTrack.id,
          });
          setRemoteAudioStream((prev) =>
            prev?.getAudioTracks()[0]?.id === incomingTrack.id
              ? prev
              : new MediaStream([incomingTrack])
          );
          publishDiagnostics();
        };
        incomingTrack.onended = () => {
          logMediaDiag(userRole, "remote_track_ended", {
            kind: "audio",
            trackId: incomingTrack.id,
          });
          setRemoteAudioStream((prev) =>
            prev?.getAudioTracks()[0]?.id === incomingTrack.id ? null : prev
          );
          publishDiagnostics();
        };
      }
      publishDiagnostics();
    };

    const evaluateConnectionStates = () => {
      const conn = pc.connectionState;
      const ice = pc.iceConnectionState;
      logMediaDiag(userRole, "peer_connection_state", {
        connectionState: conn,
        iceConnectionState: ice,
        signalingState: pc.signalingState,
      });
      publishDiagnostics();

      if (conn === "connected" || ice === "connected" || ice === "completed") {
        clearHandshakeWatchdog();
        autoRetryCountRef.current = 0;
        wasConnectedRef.current = true;
        updatePeerStatus("connected");
        emitMediaState();

        // Ensure any live incoming receiver tracks missed during rapid negotiation are attached to UI state
        for (const r of pc.getReceivers()) {
          if (r.track && r.track.readyState === "live") {
            if (r.track.kind === "video") {
              setRemoteVideoStream((prev) =>
                prev?.getVideoTracks()[0]?.id === r.track.id ? prev : new MediaStream([r.track])
              );
            } else if (r.track.kind === "audio") {
              setRemoteAudioStream((prev) =>
                prev?.getAudioTracks()[0]?.id === r.track.id ? prev : new MediaStream([r.track])
              );
            }
          }
        }
      } else if (conn === "connecting" || ice === "checking") {
        if (disconnectGraceTimerRef.current) {
          window.clearTimeout(disconnectGraceTimerRef.current);
          disconnectGraceTimerRef.current = null;
        }
        updatePeerStatus(autoRetryCountRef.current > 0 ? "reconnecting" : "connecting");
        scheduleHandshakeWatchdog();
      } else if (conn === "disconnected" || ice === "disconnected") {
        updatePeerStatus("reconnecting");
        // Allow transient mobile NAT/Wi-Fi handoffs 3s to self-recover before burning an ICE restart retry
        if (!disconnectGraceTimerRef.current && peerPresentRef.current) {
          disconnectGraceTimerRef.current = window.setTimeout(async () => {
            disconnectGraceTimerRef.current = null;
            if (
              pcRef.current !== pc ||
              !peerPresentRef.current ||
              isCompletedRef.current ||
              pc.connectionState === "connected" ||
              pc.iceConnectionState === "connected" ||
              pc.iceConnectionState === "completed"
            ) {
              return;
            }
            if (autoRetryCountRef.current < 2) {
              autoRetryCountRef.current += 1;
              await refreshIceServers();
              if (userRole === "MENTOR") {
                void sendOffer(true);
              } else {
                diagnosticsRef.current.negotiation.renegotiationRequests += 1;
                socketRef.current?.emit("webrtc:renegotiate-request", { sessionId });
              }
              scheduleHandshakeWatchdog();
            } else {
              recordDiagError("ice_disconnected_timeout", "Peer remained disconnected after retries.");
              clearHandshakeWatchdog();
              updatePeerStatus("failed");
            }
          }, 3000);
        }
      } else if (conn === "failed" || ice === "failed") {
        if (disconnectGraceTimerRef.current) {
          window.clearTimeout(disconnectGraceTimerRef.current);
          disconnectGraceTimerRef.current = null;
        }
        if (autoRetryCountRef.current < 2 && peerPresentRef.current) {
          autoRetryCountRef.current += 1;
          updatePeerStatus("reconnecting");
          void refreshIceServers().then(() => {
            if (pcRef.current !== pc || !peerPresentRef.current) return;
            if (userRole === "MENTOR") {
              void sendOffer(true);
            } else {
              diagnosticsRef.current.negotiation.renegotiationRequests += 1;
              socketRef.current?.emit("webrtc:renegotiate-request", { sessionId });
            }
            scheduleHandshakeWatchdog();
          });
        } else {
          recordDiagError(
            "ice_connection_failed",
            `Connection failed (conn=${conn}, ice=${ice}, turnConfigured=${diagnosticsRef.current.turnConfigured}, relayCandidates=${diagnosticsRef.current.candidatesGenerated.relay})`
          );
          clearHandshakeWatchdog();
          updatePeerStatus("failed");
        }
      } else if (conn === "closed") {
        clearHandshakeWatchdog();
        updatePeerStatus("disconnected");
      }
    };

    pc.onconnectionstatechange = evaluateConnectionStates;
    pc.oniceconnectionstatechange = evaluateConnectionStates;

    return pc;
  }, [
    clearHandshakeWatchdog,
    scheduleHandshakeWatchdog,
    sessionId,
    userRole,
    sendOffer,
    updatePeerStatus,
    getOutboundStream,
    syncOutboundTrack,
    emitMediaState,
    publishDiagnostics,
    refreshIceServers,
    recordDiagError,
  ]);

  const stopAllMediaAndConnections = useCallback(() => {
    clearHandshakeWatchdog();
    pendingIceRef.current = [];
    pendingOfferRef.current = { needed: false, restartIce: false };
    autoRetryCountRef.current = 0;
    wasConnectedRef.current = false;
    joinedRoomRef.current = false;
    initMediaStartedRef.current = false;
    initMediaPromiseRef.current = null;
    peerPresentRef.current = false;

    if (localOutboundStreamRef.current) {
      for (const track of localOutboundStreamRef.current.getTracks()) {
        track.stop();
      }
      localOutboundStreamRef.current = null;
    }

    camTrackRef.current?.stop();
    camTrackRef.current = null;
    micTrackRef.current?.stop();
    micTrackRef.current = null;
    screenTrackRef.current?.stop();
    screenTrackRef.current = null;

    camEnabledRef.current = false;
    micEnabledRef.current = false;
    screenSharingRef.current = false;

    setCamEnabled(false);
    setMicEnabled(false);
    setScreenSharing(false);
    setSocketConnected(false);
    setMediaError(null);
    setSignalingError(null);
    setLocalVideoStream(null);
    setLocalScreenStream(null);
    setRemoteVideoStream(null);
    setRemoteAudioStream(null);

    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.oniceconnectionstatechange = null;
      pcRef.current.onicegatheringstatechange = null;
      pcRef.current.onsignalingstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    videoSenderRef.current = null;
    audioSenderRef.current = null;

    if (socketRef.current) {
      const sock = socketRef.current;
      sock.io.opts.reconnection = false;
      if (sock.connected && sessionId) {
        sock.emit("room:leave", { sessionId });
      }
      sock.removeAllListeners();
      sock.disconnect();
      socketRef.current = null;
    }

    setPeerConnectionStatus("disconnected");
  }, [clearHandshakeWatchdog, sessionId]);

  const acquireCameraTrack = useCallback(async (preferredDeviceId?: string) => {
    const attempts: MediaTrackConstraints[] = preferredDeviceId
      ? [
        {
          deviceId: { exact: preferredDeviceId },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
        {},
      ]
      : [
        { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
        {},
      ];

    let lastErr: unknown = null;
    for (let i = 0; i < attempts.length; i += 1) {
      const constraint = Object.keys(attempts[i]).length > 0 ? attempts[i] : true;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: constraint });
        const track = stream.getVideoTracks()[0];
        if (!track) {
          throw new Error("No camera video track was returned.");
        }
        return track;
      } catch (err) {
        lastErr = err;
        const name = (err as { name?: string })?.name || "";
        // Only fall back when the constraint/device ID was stale/overconstrained or unavailable for fallback
        if (
          i === attempts.length - 1 ||
          (name !== "OverconstrainedError" && !(preferredDeviceId && name === "NotFoundError"))
        ) {
          throw err;
        }
      }
    }
    throw lastErr;
  }, []);

  const acquireMicTrack = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const track = stream.getAudioTracks()[0];
      if (!track) throw new Error("No microphone audio track was returned.");
      return track;
    } catch (err) {
      const name = (err as { name?: string })?.name || "";
      if (name === "OverconstrainedError") {
        const fallbackStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const track = fallbackStream.getAudioTracks()[0];
        if (!track) throw new Error("No microphone audio track was returned.");
        return track;
      }
      throw err;
    }
  }, []);

  const bindCameraTrack = useCallback(
    async (newTrack: MediaStreamTrack, stopPrevious = true, skipRenegotiate = false) => {
      const prev = camTrackRef.current;
      if (stopPrevious && prev && prev.id !== newTrack.id) {
        prev.onended = null;
        prev.stop();
      }
      newTrack.enabled = true;
      camTrackRef.current = newTrack;
      camEnabledRef.current = true;
      setCamEnabled(true);

      const settings = newTrack.getSettings?.();
      if (settings?.deviceId) {
        setSelectedCameraId(settings.deviceId);
      }

      newTrack.onended = () => {
        if (camTrackRef.current?.id !== newTrack.id) return;
        camTrackRef.current = null;
        camEnabledRef.current = false;
        setCamEnabled(false);
        setMediaError("Camera was disconnected or stopped by the device.");
        logMediaDiag(userRole, "local_camera_ended", { trackId: newTrack.id });
        if (!screenSharingRef.current) {
          setLocalVideoStream(null);
          void attachTrackToSender(getSenderForKind("video"), null, "video");
        }
        emitMediaState({ camEnabled: false });
        publishDiagnostics();
      };

      setLocalVideoStream(new MediaStream([newTrack]));

      if (!screenSharingRef.current) {
        const sender = getSenderForKind("video");
        if (sender) {
          const hadTrackBefore = Boolean(sender.track);
          await attachTrackToSender(sender, newTrack, "video");
          if (!skipRenegotiate && !hadTrackBefore && peerPresentRef.current && pcRef.current) {
            if (userRole === "MENTOR") {
              void sendOffer(false);
            } else {
              socketRef.current?.emit("webrtc:renegotiate-request", { sessionId });
            }
          }
        } else {
          syncOutboundTrack("video", newTrack);
        }
      }
      logMediaDiag(userRole, "local_camera_ready", {
        trackId: newTrack.id,
        enabled: newTrack.enabled,
        readyState: newTrack.readyState,
      });
      publishDiagnostics();
    },
    [
      attachTrackToSender,
      emitMediaState,
      getSenderForKind,
      publishDiagnostics,
      sendOffer,
      sessionId,
      syncOutboundTrack,
      userRole,
    ]
  );

  const bindMicTrack = useCallback(
    async (audioTrack: MediaStreamTrack, skipRenegotiate = false) => {
      const prev = micTrackRef.current;
      if (prev && prev.id !== audioTrack.id) {
        prev.onended = null;
        prev.stop();
      }
      audioTrack.enabled = true;
      micTrackRef.current = audioTrack;
      micEnabledRef.current = true;
      setMicEnabled(true);

      audioTrack.onended = () => {
        if (micTrackRef.current?.id !== audioTrack.id) return;
        micTrackRef.current = null;
        micEnabledRef.current = false;
        setMicEnabled(false);
        setMediaError("Microphone was disconnected.");
        logMediaDiag(userRole, "local_mic_ended", { trackId: audioTrack.id });
        void attachTrackToSender(getSenderForKind("audio"), null, "audio");
        emitMediaState({ micEnabled: false });
        publishDiagnostics();
      };

      const sender = getSenderForKind("audio");
      if (sender) {
        const hadTrackBefore = Boolean(sender.track);
        await attachTrackToSender(sender, audioTrack, "audio");
        if (!skipRenegotiate && !hadTrackBefore && peerPresentRef.current && pcRef.current) {
          if (userRole === "MENTOR") {
            void sendOffer(false);
          } else {
            socketRef.current?.emit("webrtc:renegotiate-request", { sessionId });
          }
        }
      } else {
        syncOutboundTrack("audio", audioTrack);
      }
      logMediaDiag(userRole, "local_mic_ready", {
        trackId: audioTrack.id,
        enabled: audioTrack.enabled,
        readyState: audioTrack.readyState,
      });
      publishDiagnostics();
    },
    [
      attachTrackToSender,
      emitMediaState,
      getSenderForKind,
      publishDiagnostics,
      sendOffer,
      sessionId,
      syncOutboundTrack,
      userRole,
    ]
  );

  const initializeLocalMedia = useCallback(async () => {
    if (isCompletedRef.current) return;
    if (initMediaStartedRef.current) {
      if (initMediaPromiseRef.current) {
        await initMediaPromiseRef.current;
      }
      return;
    }

    initMediaStartedRef.current = true;
    const run = (async () => {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        const msg = "Camera and microphone access is not supported in this browser.";
        setMediaError(msg);
        recordDiagError("local_media_unsupported", msg);
        return;
      }

      logMediaDiag(userRole, "local_media_init_start");
      const hadPcBeforeInit = Boolean(pcRef.current);
      const errors: string[] = [];

      // Try combined video+audio prompt first for clean single-prompt UX on desktop and mobile
      try {
        const preferredCam = selectedCameraIdRef.current;
        const combined = await navigator.mediaDevices.getUserMedia({
          video: preferredCam
            ? { deviceId: { ideal: preferredCam }, width: { ideal: 1280 }, height: { ideal: 720 } }
            : { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        const vTrack = combined.getVideoTracks()[0];
        const aTrack = combined.getAudioTracks()[0];
        if (vTrack) await bindCameraTrack(vTrack, true, true);
        if (aTrack) await bindMicTrack(aTrack, true);
        await refreshCameraList();
        emitMediaState();
        publishDiagnostics();
        if (hadPcBeforeInit && peerPresentRef.current && pcRef.current && (vTrack || aTrack)) {
          if (userRole === "MENTOR") {
            void sendOffer(false);
          } else {
            socketRef.current?.emit("webrtc:renegotiate-request", { sessionId });
          }
        }
        logMediaDiag(userRole, "local_media_acquired", {
          videoCount: vTrack ? 1 : 0,
          audioCount: aTrack ? 1 : 0,
        });
        return;
      } catch (combinedErr) {
        logMediaDiag(userRole, "local_media_combined_fallback", {
          errorName: (combinedErr as { name?: string })?.name || "Error",
        });
      }

      // Fall back to acquiring camera and microphone independently so one unavailable device does not block the other
      const [camResult, micResult] = await Promise.allSettled([
        acquireCameraTrack(selectedCameraIdRef.current || undefined),
        acquireMicTrack(),
      ]);

      let acquiredAny = false;
      if (camResult.status === "fulfilled") {
        await bindCameraTrack(camResult.value, true, true);
        acquiredAny = true;
      } else {
        const camMsg = classifyMediaError(camResult.reason, "camera");
        errors.push(camMsg);
        recordDiagError("local_camera_failed", camMsg);
      }

      if (micResult.status === "fulfilled") {
        await bindMicTrack(micResult.value, true);
        acquiredAny = true;
      } else {
        const micMsg = classifyMediaError(micResult.reason, "microphone");
        errors.push(micMsg);
        recordDiagError("local_mic_failed", micMsg);
      }

      if (errors.length > 0) {
        setMediaError(errors.join(" "));
      }
      await refreshCameraList();
      emitMediaState();
      publishDiagnostics();
      if (acquiredAny && hadPcBeforeInit && peerPresentRef.current && pcRef.current) {
        if (userRole === "MENTOR") {
          void sendOffer(false);
        } else {
          socketRef.current?.emit("webrtc:renegotiate-request", { sessionId });
        }
      }
    })();

    initMediaPromiseRef.current = run;
    await run;
  }, [
    acquireCameraTrack,
    acquireMicTrack,
    bindCameraTrack,
    bindMicTrack,
    emitMediaState,
    publishDiagnostics,
    recordDiagError,
    refreshCameraList,
    sendOffer,
    sessionId,
    userRole,
  ]);

  const initLocalMediaRef = useRef(initializeLocalMedia);
  useEffect(() => {
    initLocalMediaRef.current = initializeLocalMedia;
  }, [initializeLocalMedia]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.addEventListener) {
      return;
    }
    const handleDeviceChange = () => {
      void refreshCameraList();
    };
    navigator.mediaDevices.addEventListener("devicechange", handleDeviceChange);
    return () => {
      navigator.mediaDevices.removeEventListener("devicechange", handleDeviceChange);
    };
  }, [refreshCameraList]);

  // Wait until persisted session status is known and non-COMPLETED before acquiring media or joining room signaling
  const isRoomLive = Boolean(sessionStatus && sessionStatus !== "COMPLETED");

  // Socket.IO connection + signaling setup
  useEffect(() => {
    if (!sessionId || !userId || !isRoomLive) {
      return;
    }

    void initLocalMediaRef.current();

    console.info("[MentorHub Socket] initializing", {
      socketUrl: SOCKET_URL,
      path: "/socket.io/",
      transports: ["polling", "websocket"],
      userId,
      role: userRole,
      sessionId,
    });

    const socket = io(SOCKET_URL, {
      path: "/socket.io/",
      withCredentials: true,
      transports: ["polling", "websocket"],
      upgrade: true,
      tryAllTransports: true,
      reconnection: true,
      reconnectionAttempts: 20,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 8000,
      timeout: 30000,
      auth: async (cb) => {
        try {
          const { socketToken } = await authApi.getSocketToken();
          cb({ token: socketToken });
        } catch (err) {
          const authErr = err as Error;
          console.error("[MentorHub Socket] socketToken fetch failed:", {
            message: authErr?.message || String(err),
            stack: authErr?.stack,
            userId,
            sessionId,
          });
          recordDiagError(
            "socket_token_fetch_failed",
            authErr?.message || "Failed to fetch socket token"
          );
          cb({});
        }
      },
    });
    socketRef.current = socket;

    const getTransportName = () => socket.io?.engine?.transport?.name || "unknown";

    socket.on("connect", () => {
      const transport = getTransportName();
      console.info("[MentorHub Socket] connect", {
        socketId: socket.id,
        transport,
        userId,
        role: userRole,
        sessionId,
      });
      socket.io?.engine?.once("upgrade", (upgradedTransport: { name?: string }) => {
        console.info("[MentorHub Socket] transport_upgrade", {
          socketId: socket.id,
          transport: upgradedTransport?.name || "unknown",
          sessionId,
        });
      });
      setSocketConnected(true);
      setSignalingError(null);
      publishDiagnostics();
      socket.emit("room:join", { sessionId });
    });

    socket.on("connect_error", (err) => {
      const e = err as Error & { description?: unknown; context?: unknown };
      console.error("[MentorHub Socket] connect_error", {
        message: e?.message || "Signaling connection failed.",
        description:
          typeof e?.description === "string"
            ? e.description
            : (e?.description as { message?: string } | undefined)?.message,
        stack: e?.stack,
        socketUrl: SOCKET_URL,
        transport: getTransportName(),
        userId,
        role: userRole,
        sessionId,
      });
      setSocketConnected(false);
      if (isCompletedRef.current) return;
      recordDiagError("socket_connect_error", e?.message || "Signaling connection failed.");
      setSignalingError(e?.message || "Signaling connection failed.");
      setPeerConnectionStatus((prev) =>
        prev === "failed" ? "failed" : peerPresentRef.current ? "reconnecting" : "disconnected"
      );
    });

    socket.on("disconnect", (reason) => {
      console.warn("[MentorHub Socket] disconnect", {
        socketId: socket.id,
        reason,
        transport: getTransportName(),
        userId,
        role: userRole,
        sessionId,
      });
      setSocketConnected(false);
      publishDiagnostics();
      if (reason !== "io client disconnect" && !isCompletedRef.current) {
        setPeerConnectionStatus((prev) =>
          prev === "failed" ? "failed" : peerPresentRef.current || wasConnectedRef.current ? "reconnecting" : "disconnected"
        );
      }
    });

    socket.io.on("reconnect_attempt", (attempt) => {
      console.info("[MentorHub Socket] reconnect_attempt", {
        attempt,
        socketUrl: SOCKET_URL,
        userId,
        sessionId,
      });
    });

    socket.io.on("reconnect", (attempt) => {
      console.info("[MentorHub Socket] reconnect", {
        attempt,
        socketId: socket.id,
        transport: getTransportName(),
        userId,
        sessionId,
      });
    });

    socket.io.on("reconnect_failed", () => {
      console.error("[MentorHub Socket] reconnect_failed", {
        socketUrl: SOCKET_URL,
        userId,
        role: userRole,
        sessionId,
      });
      if (!isCompletedRef.current) {
        recordDiagError("socket_reconnect_failed", "Unable to reconnect to signaling server.");
        setSignalingError("Signaling server unreachable. Check your connection or backend status.");
      }
    });

    socket.on("room:error", (payload: { message?: string }) => {
      console.error("[MentorHub Socket] room:error", {
        message: payload?.message,
        socketId: socket.id,
        userId,
        sessionId,
      });
      setSignalingError(payload?.message || "Room signaling error.");
    });

    socket.on(
      "room:joined",
      async (payload: {
        status?: string;
        iceServers?: RTCIceServer[];
        turnConfigured?: boolean;
        turnProvider?: string;
        iceTransportPolicy?: RTCIceTransportPolicy;
        participants?: RoomParticipantPresence[];
        collab?: { code: string; language: string; version: number };
      }) => {
        if (payload.iceServers && payload.iceServers.length > 0) {
          iceServersRef.current = payload.iceServers;
        }
        setTurnConfigured(Boolean(payload.turnConfigured));
        turnProviderRef.current =
          payload.turnProvider || (payload.turnConfigured ? "configured" : "none");
        if (payload.iceTransportPolicy === "relay" || payload.iceTransportPolicy === "all") {
          iceTransportPolicyRef.current = payload.iceTransportPolicy;
        }
        const list = payload.participants || [];
        console.info("[MentorHub Socket] room:joined", {
          socketId: socket.id,
          transport: getTransportName(),
          sessionId,
          userId,
          role: userRole,
          status: payload.status,
          participantCount: list.length,
        });
        setParticipants(list);
        peerPresentRef.current = list.some((p) => p.userId !== userId);
        autoRetryCountRef.current = 0;

        if (payload.collab) {
          setCollabVersion(payload.collab.version);
          callbacksRef.current.onRemoteCodeUpdate({
            code: payload.collab.code,
            language: payload.collab.language,
            version: payload.collab.version,
          });
        }

        if (payload.status === "COMPLETED") {
          clearHandshakeWatchdog();
          setPeerConnectionStatus("disconnected");
          return;
        }

        const initPromise = initLocalMediaRef.current();
        await Promise.race([
          initPromise,
          new Promise<void>((resolve) => window.setTimeout(resolve, 1500)),
        ]);
        if (socketRef.current !== socket || isCompletedRef.current) return;

        joinedRoomRef.current = true;
        createOrResetPeerConnection();
        emitMediaState();
        publishDiagnostics();
        if (peerPresentRef.current) {
          updatePeerStatus("connecting");
          scheduleHandshakeWatchdog();
          if (userRole === "MENTOR") {
            void sendOffer(false);
          }
        } else {
          updatePeerStatus("idle", false);
        }
      }
    );

    socket.on("room:participants", (payload: { participants: RoomParticipantPresence[] }) => {
      const list = payload.participants || [];
      setParticipants(list);
      peerPresentRef.current = list.some((p) => p.userId !== userId);
    });

    socket.on(
      "media:peer-state",
      (payload: {
        userId: string;
        micEnabled: boolean;
        camEnabled: boolean;
        screenSharing: boolean;
      }) => {
        if (!payload?.userId) return;
        logMediaDiag(userRole, "media_peer_state_received", {
          fromUserId: payload.userId,
          micEnabled: payload.micEnabled,
          camEnabled: payload.camEnabled,
          screenSharing: payload.screenSharing,
        });
        setParticipants((prev) =>
          prev.map((p) =>
            p.userId === payload.userId
              ? {
                ...p,
                micEnabled: payload.micEnabled,
                camEnabled: payload.camEnabled,
                screenSharing: payload.screenSharing,
              }
              : p
          )
        );
      }
    );

    socket.on("room:peer-joined", () => {
      logMediaDiag(userRole, "room_peer_joined", { joined: joinedRoomRef.current });
      peerPresentRef.current = true;
      autoRetryCountRef.current = 0;
      if (!joinedRoomRef.current) {
        return;
      }
      // Reset only when there is no connection or the previous one is closed;
      // trigger an ICE restart if reusing a previously negotiated PeerConnection.
      const hadNegotiatedPc = Boolean(
        pcRef.current &&
          pcRef.current.connectionState !== "closed" &&
          pcRef.current.remoteDescription
      );
      if (!pcRef.current || pcRef.current.connectionState === "closed") {
        createOrResetPeerConnection();
      }
      updatePeerStatus("connecting");
      scheduleHandshakeWatchdog();
      emitMediaState();
      if (userRole === "MENTOR") {
        void sendOffer(hadNegotiatedPc);
      }
    });

    socket.on("webrtc:renegotiate-request", (payload?: { resetPeer?: boolean }) => {
      if (userRole === "MENTOR" && peerPresentRef.current) {
        if (payload?.resetPeer) {
          createOrResetPeerConnection();
          emitMediaState();
          void sendOffer(true);
        } else {
          void sendOffer(false);
        }
      }
    });

    socket.on(
      "webrtc:peer-status",
      (payload: { fromUserId: string; status: PeerConnectionStatus }) => {
        if (!payload || payload.fromUserId === userId) return;
        const pcConn = pcRef.current?.connectionState;
        if (payload.status === "failed") {
          clearHandshakeWatchdog();
          setPeerConnectionStatus("failed");
        } else if (
          payload.status === "reconnecting" &&
          pcConn !== "connected"
        ) {
          setPeerConnectionStatus((prev) =>
            prev === "failed" ? "failed" : "reconnecting"
          );
        } else if (payload.status === "connecting" && pcConn !== "connected") {
          setPeerConnectionStatus((prev) =>
            prev === "connected" ? prev : "connecting"
          );
        }
      }
    );

    socket.on("room:peer-left", () => {
      clearHandshakeWatchdog();
      peerPresentRef.current = false;
      autoRetryCountRef.current = 0;
      setRemoteVideoStream(null);
      setRemoteAudioStream(null);
      setPeerConnectionStatus(wasConnectedRef.current ? "disconnected" : "idle");
    });

    socket.on(
      "webrtc:offer",
      (payload: { fromUserId: string; sdp: RTCSessionDescriptionInit }) => {
        if (payload.fromUserId === userId) return;
        diagnosticsRef.current.negotiation.offersReceived += 1;
        publishDiagnostics();
        logMediaDiag(userRole, "webrtc_offer_received", {
          fromUserId: payload.fromUserId,
        });

        sdpQueueRef.current = sdpQueueRef.current
          .then(async () => {
            if (initMediaPromiseRef.current) {
              await Promise.race([
                initMediaPromiseRef.current,
                new Promise<void>((resolve) => window.setTimeout(resolve, 1500)),
              ]);
            }
            if (socketRef.current !== socket || isCompletedRef.current) return;

            const pc = pcRef.current || createOrResetPeerConnection();
            if (pc.signalingState !== "stable") {
              await pc.setLocalDescription({ type: "rollback" });
            }
            await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
            // Bind answerer transceivers directly to the offer's negotiated m-lines as sendrecv
            for (const t of pc.getTransceivers()) {
              const kind = t.receiver?.track?.kind;
              if (kind === "video") {
                t.direction = "sendrecv";
                videoSenderRef.current = t.sender;
                const activeVideoTrack =
                  screenTrackRef.current || camTrackRef.current;
                await attachTrackToSender(t.sender, activeVideoTrack || null, "video");
              } else if (kind === "audio") {
                t.direction = "sendrecv";
                audioSenderRef.current = t.sender;
                await attachTrackToSender(t.sender, micTrackRef.current || null, "audio");
              }
            }
            while (pendingIceRef.current.length > 0) {
              const c = pendingIceRef.current.shift();
              if (c) await pc.addIceCandidate(new RTCIceCandidate(c));
            }
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            diagnosticsRef.current.negotiation.answersSent += 1;
            publishDiagnostics();
            logMediaDiag(userRole, "webrtc_answer_sent", {
              videoTrackActive: Boolean(videoSenderRef.current?.track),
              audioTrackActive: Boolean(audioSenderRef.current?.track),
            });
            socket.emit("webrtc:answer", {
              sessionId,
              sdp: pc.localDescription,
            });
            setPeerConnectionStatus((prev) =>
              prev === "connected" ? prev : "connecting"
            );
          })
          .catch((err) => {
            recordDiagError("webrtc_offer_failed", err instanceof Error ? err.message : String(err));
            console.warn("Error handling webrtc:offer:", err);
          });
      }
    );

    socket.on(
      "webrtc:answer",
      (payload: { fromUserId: string; sdp: RTCSessionDescriptionInit }) => {
        if (payload.fromUserId === userId || !pcRef.current) return;
        diagnosticsRef.current.negotiation.answersReceived += 1;
        publishDiagnostics();
        logMediaDiag(userRole, "webrtc_answer_received", {
          fromUserId: payload.fromUserId,
        });
        sdpQueueRef.current = sdpQueueRef.current
          .then(async () => {
            const pc = pcRef.current;
            if (!pc) return;
            await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
            while (pendingIceRef.current.length > 0) {
              const c = pendingIceRef.current.shift();
              if (c) await pc.addIceCandidate(new RTCIceCandidate(c));
            }
            publishDiagnostics();
            if (pendingOfferRef.current.needed && peerPresentRef.current) {
              const restart = pendingOfferRef.current.restartIce;
              pendingOfferRef.current = { needed: false, restartIce: false };
              void sendOffer(restart);
            }
          })
          .catch((err) => {
            recordDiagError("webrtc_answer_failed", err instanceof Error ? err.message : String(err));
            console.warn("Error handling webrtc:answer:", err);
          });
      }
    );

    socket.on(
      "webrtc:ice-candidate",
      async (payload: { fromUserId: string; candidate: RTCIceCandidateInit }) => {
        if (payload.fromUserId === userId) return;
        const cType = parseCandidateType(payload.candidate);
        diagnosticsRef.current.candidatesReceived.total += 1;
        diagnosticsRef.current.candidatesReceived[cType] += 1;
        publishDiagnostics();
        try {
          if (pcRef.current && pcRef.current.remoteDescription) {
            await pcRef.current.addIceCandidate(
              new RTCIceCandidate(payload.candidate)
            );
            logMediaDiag(userRole, "webrtc_ice_candidate_received", {
              type: cType,
              appliedImmediately: true,
            });
          } else {
            pendingIceRef.current.push(payload.candidate);
            logMediaDiag(userRole, "webrtc_ice_candidate_queued", {
              type: cType,
              queueLength: pendingIceRef.current.length,
            });
          }
        } catch (err) {
          recordDiagError("webrtc_ice_candidate_failed", err instanceof Error ? err.message : String(err));
          console.warn("Error adding ICE candidate:", err);
        }
      }
    );

    socket.on("code:ack", (payload: { version: number; conflictDetected?: boolean }) => {
      setCollabVersion(payload.version);
      setSyncStatus(payload.conflictDetected ? "conflict" : "synced");
    });

    socket.on(
      "code:remote-update",
      (payload: {
        code: string;
        language: string;
        version: number;
        fromUserId: string;
        fromName?: string;
        conflictDetected?: boolean;
      }) => {
        if (payload.fromUserId === userId) return;
        setCollabVersion(payload.version);
        setSyncStatus("synced");
        callbacksRef.current.onRemoteCodeUpdate(payload);
      }
    );

    socket.on(
      "language:remote-update",
      (payload: {
        language: string;
        code?: string;
        version: number;
        fromUserId: string;
        fromName?: string;
      }) => {
        setCollabVersion(payload.version);
        if (payload.fromUserId !== userId) {
          callbacksRef.current.onRemoteLanguageUpdate(payload);
        }
      }
    );

    socket.on("chat:message", (msg: SessionMessage) => {
      callbacksRef.current.onRemoteChatMessage(msg);
    });

    socket.on("snapshot:created", (snap: CodeSnapshot) => {
      callbacksRef.current.onRemoteSnapshot(snap);
    });

    socket.on("session:updated", (sess: Session) => {
      callbacksRef.current.onSessionUpdated?.(sess);
    });

    socket.on("session:ended", (payload: { session: Session }) => {
      isCompletedRef.current = true;
      stopAllMediaAndConnections();
      callbacksRef.current.onSessionEnded(payload.session);
    });

    const onOffline = () => {
      if (isCompletedRef.current) return;
      setSocketConnected(false);
      setPeerConnectionStatus((prev) =>
        prev === "failed"
          ? "failed"
          : peerPresentRef.current || wasConnectedRef.current
            ? "reconnecting"
            : "disconnected"
      );
      socket.io?.engine?.close();
    };

    const onOnline = () => {
      if (isCompletedRef.current) return;
      if (!socket.connected) {
        socket.connect();
      } else if (
        peerPresentRef.current &&
        pcRef.current &&
        pcRef.current.connectionState !== "connected"
      ) {
        updatePeerStatus("reconnecting");
        if (userRole === "MENTOR") {
          void sendOffer(true);
        } else {
          socket.emit("webrtc:renegotiate-request", { sessionId });
        }
      }
    };

    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);

    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      clearHandshakeWatchdog();
      stopAllMediaAndConnections();
    };
  }, [
    sessionId,
    userId,
    userRole,
    sessionStatus,
    isRoomLive,
    clearHandshakeWatchdog,
    scheduleHandshakeWatchdog,
    updatePeerStatus,
    createOrResetPeerConnection,
    emitMediaState,
    sendOffer,
    stopAllMediaAndConnections,
    attachTrackToSender,
    publishDiagnostics,
    recordDiagError,
  ]);

  const isCompleted = sessionStatus === "COMPLETED";

  const toggleCamera = useCallback(
    async (explicitDeviceId?: string) => {
      setMediaError(null);
      if (isCompleted) return;

      const isSwitchDevice = typeof explicitDeviceId === "string";
      if (!isSwitchDevice && camTrackRef.current && camTrackRef.current.readyState === "live") {
        const nextEnabled = !camEnabledRef.current;
        camTrackRef.current.enabled = nextEnabled;
        camEnabledRef.current = nextEnabled;
        setCamEnabled(nextEnabled);

        if (!screenSharingRef.current) {
          setLocalVideoStream(nextEnabled ? new MediaStream([camTrackRef.current]) : null);
          const sender = getSenderForKind("video");
          if (sender && sender.track !== camTrackRef.current) {
            await attachTrackToSender(sender, camTrackRef.current, "video");
          }
        }
        emitMediaState({ camEnabled: nextEnabled });
        logMediaDiag(userRole, "camera_toggled", {
          enabled: nextEnabled,
          trackId: camTrackRef.current.id,
          readyState: camTrackRef.current.readyState,
        });
        return;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setMediaError("Camera access is not supported in this browser.");
        return;
      }

      const targetDevice = isSwitchDevice
        ? explicitDeviceId
        : selectedCameraIdRef.current || undefined;

      try {
        let newTrack: MediaStreamTrack;
        try {
          newTrack = await acquireCameraTrack(targetDevice);
        } catch (err) {
          const name = (err as { name?: string })?.name || "";
          // Release active camera track and retry once when OS/browser holds exclusive camera lock during device switch
          if (isSwitchDevice && camTrackRef.current && (name === "NotReadableError" || name === "TrackStartError")) {
            camTrackRef.current.onended = null;
            camTrackRef.current.stop();
            camTrackRef.current = null;
            newTrack = await acquireCameraTrack(targetDevice);
          } else {
            throw err;
          }
        }

        await bindCameraTrack(newTrack, true);
        emitMediaState({ camEnabled: true });
        await refreshCameraList();
      } catch (err) {
        const msg = classifyMediaError(err, "camera");
        setMediaError(msg);
        logMediaDiag(userRole, "camera_toggle_failed", {
          errorName: (err as { name?: string })?.name || "Error",
          message: msg,
        });
        if (!camTrackRef.current || camTrackRef.current.readyState !== "live") {
          camEnabledRef.current = false;
          setCamEnabled(false);
          emitMediaState({ camEnabled: false });
        }
      }
    },
    [
      isCompleted,
      acquireCameraTrack,
      bindCameraTrack,
      attachTrackToSender,
      emitMediaState,
      refreshCameraList,
      getSenderForKind,
      userRole,
    ]
  );

  const toggleMic = useCallback(async () => {
    setMediaError(null);
    if (isCompleted) return;

    if (micTrackRef.current && micTrackRef.current.readyState === "live") {
      const nextEnabled = !micEnabledRef.current;
      micTrackRef.current.enabled = nextEnabled;
      micEnabledRef.current = nextEnabled;
      setMicEnabled(nextEnabled);

      const sender = getSenderForKind("audio");
      if (sender && sender.track !== micTrackRef.current) {
        await attachTrackToSender(sender, micTrackRef.current, "audio");
      }
      emitMediaState({ micEnabled: nextEnabled });
      logMediaDiag(userRole, "mic_toggled", {
        enabled: nextEnabled,
        trackId: micTrackRef.current.id,
        readyState: micTrackRef.current.readyState,
      });
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaError("Microphone access is not supported in this browser.");
      return;
    }

    try {
      const audioTrack = await acquireMicTrack();
      await bindMicTrack(audioTrack);
      emitMediaState({ micEnabled: true });
    } catch (err) {
      const msg = classifyMediaError(err, "microphone");
      setMediaError(msg);
      logMediaDiag(userRole, "mic_toggle_failed", {
        errorName: (err as { name?: string })?.name || "Error",
        message: msg,
      });
      micEnabledRef.current = false;
      setMicEnabled(false);
      emitMediaState({ micEnabled: false });
    }
  }, [
    isCompleted,
    acquireMicTrack,
    bindMicTrack,
    attachTrackToSender,
    emitMediaState,
    getSenderForKind,
    userRole,
  ]);

  const stopScreenShare = useCallback(async () => {
    if (screenTrackRef.current) {
      screenTrackRef.current.onended = null;
      screenTrackRef.current.stop();
      screenTrackRef.current = null;
    }
    screenSharingRef.current = false;
    setScreenSharing(false);
    setLocalScreenStream(null);

    const sender = getSenderForKind("video");
    if (camTrackRef.current && camTrackRef.current.readyState === "live") {
      camTrackRef.current.enabled = camEnabledRef.current;
      setLocalVideoStream(camEnabledRef.current ? new MediaStream([camTrackRef.current]) : null);
      if (sender) {
        await attachTrackToSender(sender, camTrackRef.current, "video");
      }
    } else {
      setLocalVideoStream(null);
      if (sender) {
        await attachTrackToSender(sender, null, "video");
      }
    }

    if (peerPresentRef.current) {
      if (userRole === "MENTOR") {
        void sendOffer(false);
      } else {
        socketRef.current?.emit("webrtc:renegotiate-request", { sessionId });
      }
    }

    emitMediaState({ screenSharing: false });
  }, [attachTrackToSender, emitMediaState, getSenderForKind, userRole, sendOffer, sessionId]);

  const startScreenShare = useCallback(async () => {
    setMediaError(null);
    if (isCompleted) return;

    if (screenSharingRef.current) {
      await stopScreenShare();
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getDisplayMedia !== "function"
    ) {
      setMediaError(
        "Screen sharing is not supported on this mobile browser or device. Use a desktop browser to share your screen."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const screenTrack = stream.getVideoTracks()[0];
      if (!screenTrack) return;

      screenTrackRef.current = screenTrack;
      screenSharingRef.current = true;
      setScreenSharing(true);
      setLocalScreenStream(new MediaStream([screenTrack]));

      const sender = getSenderForKind("video");
      if (sender) {
        await attachTrackToSender(sender, screenTrack, "video");
        if (peerPresentRef.current) {
          if (userRole === "MENTOR") {
            void sendOffer(false);
          } else {
            socketRef.current?.emit("webrtc:renegotiate-request", { sessionId });
          }
        }
      }

      screenTrack.onended = () => {
        void stopScreenShare();
      };

      emitMediaState({ screenSharing: true });
    } catch (err) {
      setMediaError(classifyMediaError(err, "screen"));
      screenSharingRef.current = false;
      setScreenSharing(false);
      setLocalScreenStream(null);
    }
  }, [
    isCompleted,
    stopScreenShare,
    attachTrackToSender,
    emitMediaState,
    getSenderForKind,
    userRole,
    sendOffer,
    sessionId,
  ]);

  const reconnectPeer = useCallback(async () => {
    if (isCompletedRef.current) return;
    if (!socketRef.current?.connected) {
      socketRef.current?.connect();
    }
    if (!peerPresentRef.current) {
      updatePeerStatus("idle", false);
      return;
    }
    autoRetryCountRef.current = 0;
    await refreshIceServers();
    createOrResetPeerConnection();
    updatePeerStatus("connecting");
    scheduleHandshakeWatchdog();
    emitMediaState();
    if (userRole === "MENTOR") {
      await sendOffer(true);
    } else {
      if (!joinedRoomRef.current) {
        socketRef.current?.emit("room:join", { sessionId });
      } else {
        diagnosticsRef.current.negotiation.renegotiationRequests += 1;
        socketRef.current?.emit("webrtc:renegotiate-request", {
          sessionId,
          resetPeer: true,
        });
      }
    }
  }, [
    sessionId,
    userRole,
    refreshIceServers,
    sendOffer,
    createOrResetPeerConnection,
    updatePeerStatus,
    scheduleHandshakeWatchdog,
    emitMediaState,
  ]);

  const sendCodeChange = useCallback(
    (code: string, language: string) => {
      if (!socketRef.current || !sessionId) return;
      setSyncStatus("syncing");
      socketRef.current.emit("code:sync-change", {
        sessionId,
        code,
        language,
        baseVersion: collabVersion,
      });
    },
    [sessionId, collabVersion]
  );

  const sendLanguageChange = useCallback(
    (language: string, code?: string) => {
      if (!socketRef.current || !sessionId) return;
      socketRef.current.emit("language:change", {
        sessionId,
        language,
        code,
      });
    },
    [sessionId]
  );

  return {
    socketConnected,
    turnConfigured,
    participants,
    peerConnectionStatus,
    signalingError,
    mediaError,
    clearMediaError: () => setMediaError(null),
    camEnabled,
    micEnabled,
    screenSharing,
    availableCameras,
    selectedCameraId,
    localVideoStream,
    localScreenStream,
    remoteVideoStream,
    remoteAudioStream,
    collabVersion,
    syncStatus,
    toggleCamera,
    toggleMic,
    startScreenShare,
    stopScreenShare,
    reconnectPeer,
    stopAllMediaAndConnections,
    sendCodeChange,
    sendLanguageChange,
    getDiagnostics: () => diagnosticsRef.current,
    reportPlaybackDiagnostics,
  };
}
