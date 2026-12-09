"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { authApi, SOCKET_URL } from "../lib/api";
import type {
  CodeSnapshot,
  RoomParticipantPresence,
  Session,
  SessionMessage,
  UserRole,
} from "../lib/types";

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
  const autoRetryCountRef = useRef(0);
  const wasConnectedRef = useRef(false);
  const isCompletedRef = useRef(sessionStatus === "COMPLETED");

  useEffect(() => {
    isCompletedRef.current = sessionStatus === "COMPLETED";
  }, [sessionStatus]);

  const clearHandshakeWatchdog = useCallback(() => {
    if (handshakeTimerRef.current) {
      window.clearTimeout(handshakeTimerRef.current);
      handshakeTimerRef.current = null;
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
        console.warn("WebRTC offer error:", err);
      } finally {
        makingOfferRef.current = false;
      }
    },
    [sessionId, userRole]
  );

  const scheduleHandshakeWatchdog = useCallback(() => {
    const arm = () => {
      clearHandshakeWatchdog();
      if (!peerPresentRef.current || isCompletedRef.current) return;

      handshakeTimerRef.current = window.setTimeout(() => {
        const pc = pcRef.current;
        if (!pc || !peerPresentRef.current || isCompletedRef.current) return;
        if (pc.connectionState === "connected") return;

        if (autoRetryCountRef.current < 2) {
          autoRetryCountRef.current += 1;
          updatePeerStatus("reconnecting");
          if (userRole === "MENTOR") {
            void sendOffer(true);
          } else {
            socketRef.current?.emit("webrtc:renegotiate-request", { sessionId });
          }
          arm();
        } else {
          updatePeerStatus("failed");
        }
      }, 12000);
    };
    arm();
  }, [clearHandshakeWatchdog, updatePeerStatus, userRole, sendOffer, sessionId]);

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
      pcRef.current.close();
      pcRef.current = null;
      videoSenderRef.current = null;
      audioSenderRef.current = null;
    }

    const pc = new RTCPeerConnection({
      iceServers: iceServersRef.current,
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
      hasVideoTrack: Boolean(screenTrackRef.current || camTrackRef.current),
      hasAudioTrack: Boolean(micTrackRef.current),
    });

    pc.onicecandidate = (event) => {
      if (event.candidate && socketRef.current && sessionId) {
        logMediaDiag(userRole, "webrtc_ice_candidate_sent", {
          type: event.candidate.type || "unknown",
        });
        socketRef.current.emit("webrtc:ice-candidate", {
          sessionId,
          candidate: event.candidate,
        });
      }
    };

    pc.ontrack = (event) => {
      const incomingTrack = event.track;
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
        };
        incomingTrack.onended = () => {
          logMediaDiag(userRole, "remote_track_ended", {
            kind: "video",
            trackId: incomingTrack.id,
          });
          setRemoteVideoStream((prev) =>
            prev?.getVideoTracks()[0]?.id === incomingTrack.id ? null : prev
          );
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
        };
        incomingTrack.onended = () => {
          logMediaDiag(userRole, "remote_track_ended", {
            kind: "audio",
            trackId: incomingTrack.id,
          });
          setRemoteAudioStream((prev) =>
            prev?.getAudioTracks()[0]?.id === incomingTrack.id ? null : prev
          );
        };
      }
    };

    const evaluateConnectionStates = () => {
      const conn = pc.connectionState;
      const ice = pc.iceConnectionState;
      logMediaDiag(userRole, "peer_connection_state", {
        connectionState: conn,
        iceConnectionState: ice,
        signalingState: pc.signalingState,
      });

      if (conn === "connected" || ice === "connected" || ice === "completed") {
        clearHandshakeWatchdog();
        autoRetryCountRef.current = 0;
        wasConnectedRef.current = true;
        updatePeerStatus("connected");
      } else if (conn === "connecting" || ice === "checking") {
        updatePeerStatus(autoRetryCountRef.current > 0 ? "reconnecting" : "connecting");
        scheduleHandshakeWatchdog();
      } else if (conn === "disconnected" || ice === "disconnected") {
        updatePeerStatus("reconnecting");
        if (autoRetryCountRef.current < 2 && peerPresentRef.current) {
          autoRetryCountRef.current += 1;
          if (userRole === "MENTOR") {
            void sendOffer(true);
          } else {
            socketRef.current?.emit("webrtc:renegotiate-request", { sessionId });
          }
          scheduleHandshakeWatchdog();
        } else {
          clearHandshakeWatchdog();
          updatePeerStatus("failed");
        }
      } else if (conn === "failed" || ice === "failed") {
        if (autoRetryCountRef.current < 2 && peerPresentRef.current) {
          autoRetryCountRef.current += 1;
          updatePeerStatus("reconnecting");
          if (userRole === "MENTOR") {
            void sendOffer(true);
          } else {
            socketRef.current?.emit("webrtc:renegotiate-request", { sessionId });
          }
          scheduleHandshakeWatchdog();
        } else {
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
    localOutboundStreamRef.current = null;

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
    setLocalVideoStream(null);
    setLocalScreenStream(null);
    setRemoteVideoStream(null);
    setRemoteAudioStream(null);

    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.oniceconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    videoSenderRef.current = null;
    audioSenderRef.current = null;
    setPeerConnectionStatus("disconnected");
  }, [clearHandshakeWatchdog]);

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
    async (newTrack: MediaStreamTrack, stopPrevious = true) => {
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
      };

      setLocalVideoStream(new MediaStream([newTrack]));

      if (!screenSharingRef.current) {
        const sender = getSenderForKind("video");
        if (sender) {
          const hadTrackBefore = Boolean(sender.track);
          await attachTrackToSender(sender, newTrack, "video");
          if (!hadTrackBefore && peerPresentRef.current && pcRef.current) {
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
    },
    [
      attachTrackToSender,
      emitMediaState,
      getSenderForKind,
      sendOffer,
      sessionId,
      syncOutboundTrack,
      userRole,
    ]
  );

  const bindMicTrack = useCallback(
    async (audioTrack: MediaStreamTrack) => {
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
      };

      const sender = getSenderForKind("audio");
      if (sender) {
        const hadTrackBefore = Boolean(sender.track);
        await attachTrackToSender(sender, audioTrack, "audio");
        if (!hadTrackBefore && peerPresentRef.current && pcRef.current) {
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
    },
    [
      attachTrackToSender,
      emitMediaState,
      getSenderForKind,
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
        logMediaDiag(userRole, "local_media_unsupported");
        return;
      }

      logMediaDiag(userRole, "local_media_init_start");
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
        if (vTrack) await bindCameraTrack(vTrack);
        if (aTrack) await bindMicTrack(aTrack);
        await refreshCameraList();
        emitMediaState();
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

      if (camResult.status === "fulfilled") {
        await bindCameraTrack(camResult.value);
      } else {
        const camMsg = classifyMediaError(camResult.reason, "camera");
        errors.push(camMsg);
        logMediaDiag(userRole, "local_camera_failed", {
          errorName: (camResult.reason as { name?: string })?.name || "Error",
          message: camMsg,
        });
      }

      if (micResult.status === "fulfilled") {
        await bindMicTrack(micResult.value);
      } else {
        const micMsg = classifyMediaError(micResult.reason, "microphone");
        errors.push(micMsg);
        logMediaDiag(userRole, "local_mic_failed", {
          errorName: (micResult.reason as { name?: string })?.name || "Error",
          message: micMsg,
        });
      }

      if (errors.length > 0) {
        setMediaError(errors.join(" "));
      }
      await refreshCameraList();
      emitMediaState();
    })();

    initMediaPromiseRef.current = run;
    await run;
  }, [
    acquireCameraTrack,
    acquireMicTrack,
    bindCameraTrack,
    bindMicTrack,
    emitMediaState,
    refreshCameraList,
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

  // Socket.IO connection + signaling setup
  useEffect(() => {
    if (!sessionId || !userId) return;

    if (!isCompletedRef.current) {
      void initLocalMediaRef.current();
    }

    const socket = io(SOCKET_URL, {
      withCredentials: true,
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1200,
      auth: async (cb) => {
        try {
          const { socketToken } = await authApi.getSocketToken();
          cb({ token: socketToken });
        } catch {
          cb({});
        }
      },
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      setSocketConnected(true);
      setSignalingError(null);
      socket.emit("room:join", { sessionId });
    });

    socket.on("connect_error", (err) => {
      setSocketConnected(false);
      setSignalingError(err.message || "Signaling connection failed.");
      setPeerConnectionStatus((prev) =>
        prev === "failed" ? "failed" : peerPresentRef.current ? "reconnecting" : "disconnected"
      );
    });

    socket.on("disconnect", (reason) => {
      setSocketConnected(false);
      if (reason !== "io client disconnect" && !isCompletedRef.current) {
        setPeerConnectionStatus((prev) =>
          prev === "failed" ? "failed" : peerPresentRef.current || wasConnectedRef.current ? "reconnecting" : "disconnected"
        );
      }
    });

    socket.on("room:error", (payload: { message?: string }) => {
      setSignalingError(payload?.message || "Room signaling error.");
    });

    socket.on(
      "room:joined",
      async (payload: {
        status?: string;
        iceServers?: RTCIceServer[];
        turnConfigured?: boolean;
        participants?: RoomParticipantPresence[];
        collab?: { code: string; language: string; version: number };
      }) => {
        if (payload.iceServers && payload.iceServers.length > 0) {
          iceServersRef.current = payload.iceServers;
        }
        setTurnConfigured(Boolean(payload.turnConfigured));
        const list = payload.participants || [];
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
      if (
        !pcRef.current ||
        pcRef.current.connectionState === "closed" ||
        Boolean(pcRef.current.remoteDescription)
      ) {
        createOrResetPeerConnection();
      }
      updatePeerStatus("connecting");
      scheduleHandshakeWatchdog();
      emitMediaState();
      if (userRole === "MENTOR") {
        void sendOffer(false);
      }
    });

    socket.on("webrtc:renegotiate-request", () => {
      if (userRole === "MENTOR" && peerPresentRef.current) {
        void sendOffer(false);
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
      async (payload: { fromUserId: string; sdp: RTCSessionDescriptionInit }) => {
        if (payload.fromUserId === userId) return;
        logMediaDiag(userRole, "webrtc_offer_received", {
          fromUserId: payload.fromUserId,
        });
        if (initMediaPromiseRef.current) {
          await Promise.race([
            initMediaPromiseRef.current,
            new Promise<void>((resolve) => window.setTimeout(resolve, 1500)),
          ]);
        }
        if (socketRef.current !== socket || isCompletedRef.current) return;

        const pc = pcRef.current || createOrResetPeerConnection();
        try {
          if (pc.signalingState !== "stable") {
            await pc.setLocalDescription({ type: "rollback" });
          }
          await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
          const outboundStream = getOutboundStream();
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
          void outboundStream;
          while (pendingIceRef.current.length > 0) {
            const c = pendingIceRef.current.shift();
            if (c) await pc.addIceCandidate(new RTCIceCandidate(c));
          }
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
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
        } catch (err) {
          logMediaDiag(userRole, "webrtc_offer_failed", {
            error: err instanceof Error ? err.message : String(err),
          });
          console.warn("Error handling webrtc:offer:", err);
        }
      }
    );

    socket.on(
      "webrtc:answer",
      async (payload: { fromUserId: string; sdp: RTCSessionDescriptionInit }) => {
        if (payload.fromUserId === userId || !pcRef.current) return;
        logMediaDiag(userRole, "webrtc_answer_received", {
          fromUserId: payload.fromUserId,
        });
        try {
          await pcRef.current.setRemoteDescription(
            new RTCSessionDescription(payload.sdp)
          );
          while (pendingIceRef.current.length > 0) {
            const c = pendingIceRef.current.shift();
            if (c) await pcRef.current.addIceCandidate(new RTCIceCandidate(c));
          }
          if (pendingOfferRef.current.needed && peerPresentRef.current) {
            const restart = pendingOfferRef.current.restartIce;
            pendingOfferRef.current = { needed: false, restartIce: false };
            void sendOffer(restart);
          }
        } catch (err) {
          logMediaDiag(userRole, "webrtc_answer_failed", {
            error: err instanceof Error ? err.message : String(err),
          });
          console.warn("Error handling webrtc:answer:", err);
        }
      }
    );

    socket.on(
      "webrtc:ice-candidate",
      async (payload: { fromUserId: string; candidate: RTCIceCandidateInit }) => {
        if (payload.fromUserId === userId) return;
        try {
          if (pcRef.current && pcRef.current.remoteDescription) {
            await pcRef.current.addIceCandidate(
              new RTCIceCandidate(payload.candidate)
            );
            logMediaDiag(userRole, "webrtc_ice_candidate_received", {
              appliedImmediately: true,
            });
          } else {
            pendingIceRef.current.push(payload.candidate);
            logMediaDiag(userRole, "webrtc_ice_candidate_queued", {
              queueLength: pendingIceRef.current.length,
            });
          }
        } catch (err) {
          logMediaDiag(userRole, "webrtc_ice_candidate_failed", {
            error: err instanceof Error ? err.message : String(err),
          });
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
      socket.emit("room:leave", { sessionId });
      socket.disconnect();
      socketRef.current = null;
      stopAllMediaAndConnections();
    };
  }, [
    sessionId,
    userId,
    userRole,
    clearHandshakeWatchdog,
    scheduleHandshakeWatchdog,
    updatePeerStatus,
    createOrResetPeerConnection,
    emitMediaState,
    sendOffer,
    stopAllMediaAndConnections,
    attachTrackToSender,
    getOutboundStream,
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
    if (!socketRef.current?.connected) {
      socketRef.current?.connect();
    }
    if (!peerPresentRef.current) {
      updatePeerStatus("idle", false);
      return;
    }
    autoRetryCountRef.current = 0;
    createOrResetPeerConnection();
    updatePeerStatus("connecting");
    scheduleHandshakeWatchdog();
    if (userRole === "MENTOR") {
      await sendOffer(true);
    } else {
      socketRef.current?.emit("room:join", { sessionId });
      socketRef.current?.emit("webrtc:renegotiate-request", { sessionId });
    }
  }, [
    sessionId,
    userRole,
    sendOffer,
    createOrResetPeerConnection,
    updatePeerStatus,
    scheduleHandshakeWatchdog,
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
  };
}
