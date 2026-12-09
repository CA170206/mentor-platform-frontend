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
  return e?.message || `Unable to access ${deviceType}.`;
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
  const remoteStreamRef = useRef<MediaStream | null>(null);

  const micEnabledRef = useRef(false);
  const camEnabledRef = useRef(false);
  const screenSharingRef = useRef(false);
  const peerPresentRef = useRef(false);
  const makingOfferRef = useRef(false);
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
      if (!socketRef.current || !sessionId) return;
      socketRef.current.emit("media:state", {
        sessionId,
        micEnabled: patch?.micEnabled ?? micEnabledRef.current,
        camEnabled: patch?.camEnabled ?? camEnabledRef.current,
        screenSharing: patch?.screenSharing ?? screenSharingRef.current,
      });
    },
    [sessionId]
  );

  const refreshCameraList = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === "videoinput");
      setAvailableCameras(cams);
      if (cams.length > 0 && !selectedCameraId) {
        setSelectedCameraId(cams[0].deviceId);
      }
    } catch {
      // Ignore enumerate failure before permission
    }
  }, [selectedCameraId]);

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
    [sessionId]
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
    pendingIceRef.current = [];
    pendingOfferRef.current = { needed: false, restartIce: false };
    makingOfferRef.current = false;

    if (pcRef.current) {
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
    remoteStreamRef.current = new MediaStream();

    // Only the offerer (MENTOR) initializes sendrecv m-line transceivers;
    // the answerer (STUDENT) binds to those exact negotiated transceivers upon setRemoteDescription.
    if (userRole === "MENTOR") {
      const videoTransceiver = pc.addTransceiver("video", {
        direction: "sendrecv",
      });
      const audioTransceiver = pc.addTransceiver("audio", {
        direction: "sendrecv",
      });
      videoSenderRef.current = videoTransceiver.sender;
      audioSenderRef.current = audioTransceiver.sender;

      const activeVideoTrack = screenTrackRef.current || camTrackRef.current;
      if (activeVideoTrack && videoSenderRef.current) {
        void videoSenderRef.current.replaceTrack(activeVideoTrack);
      }
      if (micTrackRef.current && micEnabledRef.current && audioSenderRef.current) {
        void audioSenderRef.current.replaceTrack(micTrackRef.current);
      }
    }

    pc.onicecandidate = (event) => {
      if (event.candidate && socketRef.current && sessionId) {
        socketRef.current.emit("webrtc:ice-candidate", {
          sessionId,
          candidate: event.candidate,
        });
      }
    };

    pc.ontrack = (event) => {
      const incomingTrack = event.track;
      const incomingStream = event.streams?.[0] || new MediaStream([incomingTrack]);
      if (incomingTrack.kind === "video") {
        setRemoteVideoStream(new MediaStream([incomingTrack]));
        incomingTrack.onunmute = () => {
          setRemoteVideoStream(new MediaStream([incomingTrack]));
        };
        incomingTrack.onended = () => {
          setRemoteVideoStream((prev) =>
            prev?.getVideoTracks()[0]?.id === incomingTrack.id ? null : prev
          );
        };
      } else if (incomingTrack.kind === "audio") {
        const audioOnlyStream = new MediaStream([incomingTrack]);
        if (incomingStream.getAudioTracks().length > 0) {
          setRemoteAudioStream(audioOnlyStream);
        }
        incomingTrack.onunmute = () => {
          setRemoteAudioStream(new MediaStream([incomingTrack]));
        };
        incomingTrack.onended = () => {
          setRemoteAudioStream((prev) =>
            prev?.getAudioTracks()[0]?.id === incomingTrack.id ? null : prev
          );
        };
      }
    };

    const evaluateConnectionStates = () => {
      const conn = pc.connectionState;
      const ice = pc.iceConnectionState;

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
  ]);

  const stopAllMediaAndConnections = useCallback(() => {
    clearHandshakeWatchdog();
    pendingIceRef.current = [];
    pendingOfferRef.current = { needed: false, restartIce: false };
    autoRetryCountRef.current = 0;
    wasConnectedRef.current = false;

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

  // Socket.IO connection + signaling setup
  useEffect(() => {
    if (!sessionId || !userId) return;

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
      (payload: {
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

    socket.on("room:peer-joined", () => {
      peerPresentRef.current = true;
      autoRetryCountRef.current = 0;
      if (!pcRef.current || pcRef.current.connectionState === "closed") {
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
        const pc = pcRef.current || createOrResetPeerConnection();
        try {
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
              if (activeVideoTrack) {
                await t.sender.replaceTrack(activeVideoTrack);
              }
            } else if (kind === "audio") {
              t.direction = "sendrecv";
              audioSenderRef.current = t.sender;
              if (micTrackRef.current && micEnabledRef.current) {
                await t.sender.replaceTrack(micTrackRef.current);
              }
            }
          }
          while (pendingIceRef.current.length > 0) {
            const c = pendingIceRef.current.shift();
            if (c) await pc.addIceCandidate(new RTCIceCandidate(c));
          }
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit("webrtc:answer", {
            sessionId,
            sdp: pc.localDescription,
          });
          setPeerConnectionStatus((prev) =>
            prev === "connected" ? prev : "connecting"
          );
        } catch (err) {
          console.warn("Error handling webrtc:offer:", err);
        }
      }
    );

    socket.on(
      "webrtc:answer",
      async (payload: { fromUserId: string; sdp: RTCSessionDescriptionInit }) => {
        if (payload.fromUserId === userId || !pcRef.current) return;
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
          console.warn("Error handling webrtc:answer:", err);
        }
      }
    );

    socket.on(
      "webrtc:ice-candidate",
      async (payload: { fromUserId: string; candidate: RTCIceCandidateInit }) => {
        if (payload.fromUserId === userId || !pcRef.current) return;
        try {
          if (pcRef.current.remoteDescription) {
            await pcRef.current.addIceCandidate(
              new RTCIceCandidate(payload.candidate)
            );
          } else {
            pendingIceRef.current.push(payload.candidate);
          }
        } catch (err) {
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
  ]);

  const isCompleted = sessionStatus === "COMPLETED";

  const toggleCamera = useCallback(
    async (explicitDeviceId?: string) => {
      setMediaError(null);
      if (isCompleted) return;

      const targetDevice =
        typeof explicitDeviceId === "string"
          ? explicitDeviceId
          : selectedCameraId;

      if (camEnabledRef.current && typeof explicitDeviceId !== "string") {
        // Turn camera OFF: actually stop track & detach from sender
        camTrackRef.current?.stop();
        camTrackRef.current = null;
        camEnabledRef.current = false;
        setCamEnabled(false);

        if (!screenSharingRef.current) {
          setLocalVideoStream(null);
          if (videoSenderRef.current) {
            await videoSenderRef.current.replaceTrack(null);
          }
        }
        emitMediaState({ camEnabled: false });
        return;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setMediaError("Camera access is not supported in this browser.");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: targetDevice
            ? { deviceId: { exact: targetDevice }, width: { ideal: 1280 }, height: { ideal: 720 } }
            : { width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        const newTrack = stream.getVideoTracks()[0];
        if (!newTrack) {
          setMediaError("No camera video track was returned.");
          return;
        }

        // Stop old camera track if switching devices
        camTrackRef.current?.stop();
        camTrackRef.current = newTrack;
        camEnabledRef.current = true;
        setCamEnabled(true);

        const settings = newTrack.getSettings();
        if (settings.deviceId) {
          setSelectedCameraId(settings.deviceId);
        }

        newTrack.onended = () => {
          camTrackRef.current = null;
          camEnabledRef.current = false;
          setCamEnabled(false);
          setMediaError("Camera was disconnected or stopped by the device.");
          if (!screenSharingRef.current) {
            setLocalVideoStream(null);
            if (videoSenderRef.current) {
              void videoSenderRef.current.replaceTrack(null);
            }
          }
          emitMediaState({ camEnabled: false });
        };

        if (!screenSharingRef.current) {
          setLocalVideoStream(new MediaStream([newTrack]));
          const sender = getSenderForKind("video");
          if (sender) {
            await sender.replaceTrack(newTrack);
            if (peerPresentRef.current) {
              if (userRole === "MENTOR") {
                void sendOffer(false);
              } else {
                socketRef.current?.emit("webrtc:renegotiate-request", { sessionId });
              }
            }
          }
        } else {
          setLocalVideoStream(new MediaStream([newTrack]));
        }

        emitMediaState({ camEnabled: true });
        await refreshCameraList();
      } catch (err) {
        setMediaError(classifyMediaError(err, "camera"));
        camEnabledRef.current = false;
        setCamEnabled(false);
        emitMediaState({ camEnabled: false });
      }
    },
    [
      selectedCameraId,
      isCompleted,
      emitMediaState,
      refreshCameraList,
      getSenderForKind,
      userRole,
      sendOffer,
      sessionId,
    ]
  );

  const toggleMic = useCallback(async () => {
    setMediaError(null);
    if (isCompleted) return;

    if (micEnabledRef.current) {
      // Actually stop audio transmission (both disable track and detach from RTCRtpSender)
      if (micTrackRef.current) {
        micTrackRef.current.enabled = false;
        micTrackRef.current.stop();
        micTrackRef.current = null;
      }
      const sender = getSenderForKind("audio");
      if (sender) {
        await sender.replaceTrack(null);
      }
      micEnabledRef.current = false;
      setMicEnabled(false);
      emitMediaState({ micEnabled: false });
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaError("Microphone access is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioTrack = stream.getAudioTracks()[0];
      if (!audioTrack) {
        setMediaError("No microphone audio track was returned.");
        return;
      }

      micTrackRef.current = audioTrack;
      micEnabledRef.current = true;
      setMicEnabled(true);

      audioTrack.onended = () => {
        micTrackRef.current = null;
        micEnabledRef.current = false;
        setMicEnabled(false);
        setMediaError("Microphone was disconnected.");
        const s = getSenderForKind("audio");
        if (s) {
          void s.replaceTrack(null);
        }
        emitMediaState({ micEnabled: false });
      };

      const sender = getSenderForKind("audio");
      if (sender) {
        await sender.replaceTrack(audioTrack);
        if (peerPresentRef.current) {
          if (userRole === "MENTOR") {
            void sendOffer(false);
          } else {
            socketRef.current?.emit("webrtc:renegotiate-request", { sessionId });
          }
        }
      }
      emitMediaState({ micEnabled: true });
    } catch (err) {
      setMediaError(classifyMediaError(err, "microphone"));
      micEnabledRef.current = false;
      setMicEnabled(false);
      emitMediaState({ micEnabled: false });
    }
  }, [isCompleted, emitMediaState, getSenderForKind, userRole, sendOffer, sessionId]);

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
    if (camTrackRef.current && camEnabledRef.current) {
      setLocalVideoStream(new MediaStream([camTrackRef.current]));
      if (sender) {
        await sender.replaceTrack(camTrackRef.current);
      }
    } else {
      setLocalVideoStream(null);
      if (sender) {
        await sender.replaceTrack(null);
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
  }, [emitMediaState, getSenderForKind, userRole, sendOffer, sessionId]);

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
        await sender.replaceTrack(screenTrack);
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
  }, [isCompleted, stopScreenShare, emitMediaState, getSenderForKind, userRole, sendOffer, sessionId]);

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
