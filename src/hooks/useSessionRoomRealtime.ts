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

  const sendOffer = useCallback(async (restartIce = false) => {
    const pc = pcRef.current;
    const socket = socketRef.current;
    if (!pc || !socket || !sessionId || !peerPresentRef.current) return;
    if (makingOfferRef.current) return;

    try {
      makingOfferRef.current = true;
      if (restartIce && typeof pc.restartIce === "function") {
        pc.restartIce();
      }
      const offer = await pc.createOffer({ iceRestart: restartIce });
      if (pc.signalingState !== "stable") return;
      await pc.setLocalDescription(offer);
      socket.emit("webrtc:offer", {
        sessionId,
        sdp: pc.localDescription,
      });
      setPeerConnectionStatus((prev) =>
        prev === "connected" ? prev : "connecting"
      );
    } catch (err) {
      console.warn("WebRTC offer error:", err);
    } finally {
      makingOfferRef.current = false;
    }
  }, [sessionId]);

  const createOrResetPeerConnection = useCallback(() => {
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
      if (incomingTrack.kind === "video") {
        setRemoteVideoStream(new MediaStream([incomingTrack]));
        incomingTrack.onunmute = () => {
          setRemoteVideoStream(new MediaStream([incomingTrack]));
        };
        incomingTrack.onended = () => {
          setRemoteVideoStream(null);
        };
      } else if (incomingTrack.kind === "audio") {
        setRemoteAudioStream(new MediaStream([incomingTrack]));
        incomingTrack.onunmute = () => {
          setRemoteAudioStream(new MediaStream([incomingTrack]));
        };
        incomingTrack.onended = () => {
          setRemoteAudioStream(null);
        };
      }
    };

    pc.onconnectionstatechange = () => {
      const st = pc.connectionState;
      if (st === "connected") {
        setPeerConnectionStatus("connected");
      } else if (st === "connecting") {
        setPeerConnectionStatus("connecting");
      } else if (st === "disconnected") {
        setPeerConnectionStatus("reconnecting");
      } else if (st === "failed") {
        setPeerConnectionStatus("failed");
        if (userRole === "MENTOR" && peerPresentRef.current) {
          void sendOffer(true);
        }
      } else if (st === "closed") {
        setPeerConnectionStatus("disconnected");
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === "failed" && userRole === "MENTOR" && peerPresentRef.current) {
        void sendOffer(true);
      }
    };

    return pc;
  }, [sessionId, userRole, sendOffer]);

  const stopAllMediaAndConnections = useCallback(() => {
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
  }, []);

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
    });

    socket.on("disconnect", () => {
      setSocketConnected(false);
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

        if (payload.collab) {
          setCollabVersion(payload.collab.version);
          callbacksRef.current.onRemoteCodeUpdate({
            code: payload.collab.code,
            language: payload.collab.language,
            version: payload.collab.version,
          });
        }

        if (payload.status !== "COMPLETED") {
          createOrResetPeerConnection();
          if (peerPresentRef.current) {
            setPeerConnectionStatus("connecting");
            if (userRole === "MENTOR") {
              void sendOffer(false);
            }
          }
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
      setPeerConnectionStatus("connecting");
      if (!pcRef.current || pcRef.current.connectionState === "closed") {
        createOrResetPeerConnection();
      }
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

    socket.on("room:peer-left", () => {
      peerPresentRef.current = false;
      setRemoteVideoStream(null);
      setRemoteAudioStream(null);
      setPeerConnectionStatus("disconnected");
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

    return () => {
      socket.emit("room:leave", { sessionId });
      socket.disconnect();
      socketRef.current = null;
      stopAllMediaAndConnections();
    };
  }, [
    sessionId,
    userId,
    userRole,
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
          if (videoSenderRef.current) {
            await videoSenderRef.current.replaceTrack(newTrack);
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
      if (audioSenderRef.current) {
        await audioSenderRef.current.replaceTrack(null);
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
        if (audioSenderRef.current) {
          void audioSenderRef.current.replaceTrack(null);
        }
        emitMediaState({ micEnabled: false });
      };

      if (audioSenderRef.current) {
        await audioSenderRef.current.replaceTrack(audioTrack);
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
  }, [isCompleted, emitMediaState, userRole, sendOffer, sessionId]);

  const stopScreenShare = useCallback(async () => {
    if (screenTrackRef.current) {
      screenTrackRef.current.onended = null;
      screenTrackRef.current.stop();
      screenTrackRef.current = null;
    }
    screenSharingRef.current = false;
    setScreenSharing(false);
    setLocalScreenStream(null);

    if (camTrackRef.current && camEnabledRef.current) {
      setLocalVideoStream(new MediaStream([camTrackRef.current]));
      if (videoSenderRef.current) {
        await videoSenderRef.current.replaceTrack(camTrackRef.current);
      }
    } else {
      setLocalVideoStream(null);
      if (videoSenderRef.current) {
        await videoSenderRef.current.replaceTrack(null);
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
  }, [emitMediaState, userRole, sendOffer, sessionId]);

  const startScreenShare = useCallback(async () => {
    setMediaError(null);
    if (isCompleted) return;

    if (screenSharingRef.current) {
      await stopScreenShare();
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaError("Screen sharing is not supported in this browser.");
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

      if (videoSenderRef.current) {
        await videoSenderRef.current.replaceTrack(screenTrack);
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
  }, [isCompleted, stopScreenShare, emitMediaState, userRole, sendOffer, sessionId]);

  const reconnectPeer = useCallback(async () => {
    if (!peerPresentRef.current) return;
    setPeerConnectionStatus("connecting");
    if (userRole === "MENTOR") {
      await sendOffer(true);
    } else {
      socketRef.current?.emit("room:join", { sessionId });
    }
  }, [sessionId, userRole, sendOffer]);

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
