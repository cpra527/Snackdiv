import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { persistentApiUrl, resolvePersistentApiBase } from '../lib/persistentApi';
import { getInMemoryAuthHeaders } from '../lib/sessionBridge';
import { isRunningInAndroidApp, useAuth } from './AuthContext';
import { useRealtime } from './RealtimeContext';
import { canRequestNativePermissions, requestNativePermissions } from '../lib/nativePermissions';
import { notifyAppUpdateRequired } from '../utils/androidApp';

export type CallMediaKind = 'audio' | 'video';
export type CallPhase = 'idle' | 'outgoing' | 'incoming' | 'connecting' | 'active';

interface CallIceResponse {
  iceServers?: RTCIceServer[];
  turnConfigured?: boolean;
}

interface StartCallInput {
  conversationId: string;
  peerName: string;
  peerAvatarUrl?: string | null;
  media: CallMediaKind;
}

interface CallContextValue {
  phase: CallPhase;
  callId: string | null;
  conversationId: string | null;
  peerName: string;
  peerAvatarUrl: string | null;
  media: CallMediaKind;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  micMuted: boolean;
  cameraOff: boolean;
  turnConfigured: boolean;
  durationSec: number;
  error: string | null;
  startCall: (input: StartCallInput) => Promise<void>;
  acceptCall: () => Promise<void>;
  declineCall: () => void;
  endCall: () => void;
  toggleMic: () => void;
  toggleCamera: () => void;
  clearError: () => void;
}

const CallContext = createContext<CallContextValue | null>(null);

const FALLBACK_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

function authHeaders(): Record<string, string> {
  return {
    'X-Requested-With': 'Pendiv',
    ...getInMemoryAuthHeaders(),
  };
}

function describeMediaError(err: unknown, media: CallMediaKind): string {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return media === 'video'
      ? 'Camera or microphone permission was denied.'
      : 'Microphone permission was denied.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return media === 'video'
      ? 'No camera or microphone was detected on this device.'
      : 'No microphone was detected on this device.';
  }
  return 'Could not access your audio/video device.';
}

export function CallProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const realtime = useRealtime();

  const [phase, setPhase] = useState<CallPhase>('idle');
  const [callId, setCallId] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [peerName, setPeerName] = useState('');
  const [peerAvatarUrl, setPeerAvatarUrl] = useState<string | null>(null);
  const [media, setMedia] = useState<CallMediaKind>('audio');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [micMuted, setMicMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [turnConfigured, setTurnConfigured] = useState(true);
  const [durationSec, setDurationSec] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const phaseRef = useRef<CallPhase>('idle');
  const callIdRef = useRef<string | null>(null);
  const convIdRef = useRef<string | null>(null);
  const mediaRef = useRef<CallMediaKind>('audio');

  phaseRef.current = phase;
  callIdRef.current = callId;
  convIdRef.current = conversationId;
  mediaRef.current = media;

  const stopTracks = useCallback((stream: MediaStream | null) => {
    if (!stream) return;
    for (const track of stream.getTracks()) {
      try {
        track.stop();
      } catch {
        // ignore
      }
    }
  }, []);

  const cleanupCall = useCallback(
    (opts?: { keepError?: boolean }) => {
      const pc = pcRef.current;
      pcRef.current = null;
      if (pc) {
        pc.onicecandidate = null;
        pc.ontrack = null;
        pc.onconnectionstatechange = null;
        try {
          pc.close();
        } catch {
          // ignore
        }
      }
      stopTracks(localStreamRef.current);
      localStreamRef.current = null;
      pendingIceRef.current = [];
      setLocalStream(null);
      setRemoteStream(null);
      setMicMuted(false);
      setCameraOff(false);
      setDurationSec(0);
      setCallId(null);
      setConversationId(null);
      setPhase('idle');
      if (!opts?.keepError) {
        setError(null);
      }
    },
    [stopTracks]
  );

  const fetchIceConfig = useCallback(async (): Promise<{
    iceServers: RTCIceServer[];
    turnConfigured: boolean;
  }> => {
    try {
      const base = await resolvePersistentApiBase(realtime.resolvedWsUrl);
      const res = await fetch(persistentApiUrl('/api/messaging/calls/ice-servers', base), {
        credentials: 'include',
        headers: authHeaders(),
      });
      if (!res.ok) {
        return { iceServers: FALLBACK_ICE_SERVERS, turnConfigured: false };
      }
      const data = (await res.json()) as CallIceResponse;
      const servers =
        Array.isArray(data.iceServers) && data.iceServers.length > 0
          ? data.iceServers
          : FALLBACK_ICE_SERVERS;
      return { iceServers: servers, turnConfigured: Boolean(data.turnConfigured) };
    } catch {
      return { iceServers: FALLBACK_ICE_SERVERS, turnConfigured: false };
    }
  }, [realtime.resolvedWsUrl]);

  const flushPendingIce = useCallback(async (pc: RTCPeerConnection) => {
    if (!pc.remoteDescription) return;
    const queued = pendingIceRef.current;
    pendingIceRef.current = [];
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // ignore stale candidate
      }
    }
  }, []);

  const createPeerConnection = useCallback(
    (
      activeCallId: string,
      activeConvId: string,
      iceServers: RTCIceServer[],
      stream: MediaStream
    ): RTCPeerConnection => {
      const existing = pcRef.current;
      if (existing) {
        try {
          existing.close();
        } catch {
          // ignore
        }
      }

      const pc = new RTCPeerConnection({ iceServers });
      pcRef.current = pc;

      for (const track of stream.getTracks()) {
        pc.addTrack(track, stream);
      }

      pc.ontrack = (event) => {
        const inbound = event.streams[0];
        if (inbound) {
          setRemoteStream(inbound);
        } else {
          setRemoteStream((prev) => {
            const next = prev ? new MediaStream(prev.getTracks()) : new MediaStream();
            next.addTrack(event.track);
            return next;
          });
        }
      };

      pc.onicecandidate = (event) => {
        if (!event.candidate) return;
        realtime.sendCallSignal('call:ice-candidate', {
          conversationId: activeConvId,
          callId: activeCallId,
          candidate: event.candidate.toJSON(),
        });
      };

      pc.onconnectionstatechange = () => {
        if (pcRef.current !== pc) return;
        const st = pc.connectionState;
        if (st === 'connected') {
          setPhase('active');
        } else if (st === 'failed') {
          setError('Call connection failed. If you are on a strict network, configure a TURN relay server.');
          realtime.sendCallSignal('call:hangup', {
            conversationId: activeConvId,
            callId: activeCallId,
          });
          cleanupCall({ keepError: true });
        } else if (st === 'closed') {
          cleanupCall();
        }
      };

      return pc;
    },
    [cleanupCall, realtime]
  );

  const acquireMedia = useCallback(async (kind: CallMediaKind): Promise<MediaStream | null> => {
    const inAndroid = isRunningInAndroidApp();
    const hasNativePermBridge = canRequestNativePermissions();
    const nativePerm = await requestNativePermissions(kind === 'video' ? 'call' : 'audio');
    if (!nativePerm.granted) {
      if (inAndroid && !nativePerm.handledByNative) {
        notifyAppUpdateRequired();
        setError('We require you to update to the new version.');
      } else {
        setError(
          kind === 'video'
            ? 'Camera or microphone permission was denied in Android settings.'
            : 'Microphone permission was denied in Android settings.'
        );
      }
      return null;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      if (inAndroid && !hasNativePermBridge) {
        notifyAppUpdateRequired();
      }
      setError(
        inAndroid
          ? 'We require you to update to the new version.'
          : 'Audio/video calling is not supported in this browser.'
      );
      return null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: kind === 'video' ? { facingMode: 'user' } : false,
      });
      localStreamRef.current = stream;
      setLocalStream(stream);
      return stream;
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      if (
        inAndroid &&
        !hasNativePermBridge &&
        (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'NotSupportedError')
      ) {
        notifyAppUpdateRequired();
        setError('We require you to update to the new version.');
      } else {
        setError(describeMediaError(err, kind));
      }
      return null;
    }
  }, []);

  const startCall = useCallback(
    async (input: StartCallInput) => {
      if (phaseRef.current !== 'idle') return;
      if (!auth.authenticated) {
        setError('Sign in to start a call.');
        return;
      }
      if (!realtime.connected) {
        setError('Live WebSocket connection is required to place voice or video calls.');
        return;
      }

      setError(null);
      const nextCallId =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `call-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      setCallId(nextCallId);
      setConversationId(input.conversationId);
      setPeerName(input.peerName);
      setPeerAvatarUrl(input.peerAvatarUrl ?? null);
      setMedia(input.media);
      setPhase('outgoing');

      const [iceConfig, stream] = await Promise.all([
        fetchIceConfig(),
        acquireMedia(input.media),
      ]);

      setTurnConfigured(iceConfig.turnConfigured);

      if (!stream || callIdRef.current !== nextCallId) {
        if (stream) stopTracks(stream);
        cleanupCall({ keepError: true });
        return;
      }

      createPeerConnection(nextCallId, input.conversationId, iceConfig.iceServers, stream);

      const sent = realtime.sendCallSignal('call:invite', {
        conversationId: input.conversationId,
        callId: nextCallId,
        media: input.media,
        callerName: auth.user?.fullName || auth.user?.username || 'Tressle user',
        callerAvatarUrl: auth.user?.avatarUrl ?? null,
      });

      if (!sent) {
        setError('Connection lost before call invite could be sent.');
        cleanupCall({ keepError: true });
      }
    },
    [
      acquireMedia,
      auth.authenticated,
      auth.user?.avatarUrl,
      auth.user?.fullName,
      auth.user?.username,
      cleanupCall,
      createPeerConnection,
      fetchIceConfig,
      realtime,
      stopTracks,
    ]
  );

  const acceptCall = useCallback(async () => {
    const activeCallId = callIdRef.current;
    const activeConvId = convIdRef.current;
    if (phaseRef.current !== 'incoming' || !activeCallId || !activeConvId) return;

    setError(null);
    setPhase('connecting');

    const [iceConfig, stream] = await Promise.all([
      fetchIceConfig(),
      acquireMedia(mediaRef.current),
    ]);
    setTurnConfigured(iceConfig.turnConfigured);

    if (!stream || callIdRef.current !== activeCallId) {
      if (stream) stopTracks(stream);
      realtime.sendCallSignal('call:decline', {
        conversationId: activeConvId,
        callId: activeCallId,
      });
      cleanupCall({ keepError: true });
      return;
    }

    createPeerConnection(activeCallId, activeConvId, iceConfig.iceServers, stream);
    realtime.sendCallSignal('call:accept', {
      conversationId: activeConvId,
      callId: activeCallId,
    });
  }, [acquireMedia, cleanupCall, createPeerConnection, fetchIceConfig, realtime, stopTracks]);

  const declineCall = useCallback(() => {
    const activeCallId = callIdRef.current;
    const activeConvId = convIdRef.current;
    if (activeCallId && activeConvId) {
      realtime.sendCallSignal('call:decline', {
        conversationId: activeConvId,
        callId: activeCallId,
      });
    }
    cleanupCall();
  }, [cleanupCall, realtime]);

  const endCall = useCallback(() => {
    const activeCallId = callIdRef.current;
    const activeConvId = convIdRef.current;
    if (activeCallId && activeConvId) {
      realtime.sendCallSignal('call:hangup', {
        conversationId: activeConvId,
        callId: activeCallId,
      });
    }
    cleanupCall();
  }, [cleanupCall, realtime]);

  const toggleMic = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    setMicMuted((prev) => {
      const next = !prev;
      for (const track of stream.getAudioTracks()) {
        track.enabled = !next;
      }
      return next;
    });
  }, []);

  const toggleCamera = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    setCameraOff((prev) => {
      const next = !prev;
      for (const track of stream.getVideoTracks()) {
        track.enabled = !next;
      }
      return next;
    });
  }, []);

  const clearError = useCallback(() => setError(null), []);

  // Call timer when active
  useEffect(() => {
    if (phase !== 'active') return;
    const startedAt = Date.now();
    setDurationSec(0);
    const id = window.setInterval(() => {
      setDurationSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Listen to WebRTC signaling frames over WebSocket
  useEffect(() => {
    return realtime.onCallSignal(async ({ type, payload }) => {
      const incomingCallId = typeof payload.callId === 'string' ? payload.callId : '';
      const incomingConvId = typeof payload.conversationId === 'string' ? payload.conversationId : '';
      if (!incomingCallId || !incomingConvId) return;

      if (type === 'call:invite') {
        if (phaseRef.current !== 'idle') {
          realtime.sendCallSignal('call:decline', {
            conversationId: incomingConvId,
            callId: incomingCallId,
            reason: 'busy',
          });
          return;
        }
        setError(null);
        setCallId(incomingCallId);
        setConversationId(incomingConvId);
        setPeerName(
          typeof payload.callerName === 'string' && payload.callerName.trim()
            ? payload.callerName.trim()
            : typeof payload.fromUsername === 'string'
            ? `@${payload.fromUsername}`
            : 'Incoming caller'
        );
        setPeerAvatarUrl(typeof payload.callerAvatarUrl === 'string' ? payload.callerAvatarUrl : null);
        setMedia(payload.media === 'video' ? 'video' : 'audio');
        setPhase('incoming');
        return;
      }

      // Ignore events for other calls
      if (incomingCallId !== callIdRef.current) return;

      if (type === 'call:peer-offline') {
        setError('This user is offline right now and cannot answer the call.');
        cleanupCall({ keepError: true });
        return;
      }

      if (type === 'call:decline') {
        setError(payload.reason === 'busy' ? 'User is on another call.' : 'Call was declined.');
        cleanupCall({ keepError: true });
        return;
      }

      if (type === 'call:hangup') {
        cleanupCall();
        return;
      }

      if (type === 'call:accept') {
        const pc = pcRef.current;
        if (!pc) return;
        setPhase('connecting');
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          realtime.sendCallSignal('call:offer', {
            conversationId: incomingConvId,
            callId: incomingCallId,
            sdp: offer,
          });
        } catch {
          setError('Could not negotiate call connection.');
          cleanupCall({ keepError: true });
        }
        return;
      }

      if (type === 'call:offer') {
        const pc = pcRef.current;
        const sdp = payload.sdp as RTCSessionDescriptionInit | undefined;
        if (!pc || !sdp) return;
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(sdp));
          await flushPendingIce(pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          realtime.sendCallSignal('call:answer', {
            conversationId: incomingConvId,
            callId: incomingCallId,
            sdp: answer,
          });
        } catch {
          setError('Could not accept call offer.');
          cleanupCall({ keepError: true });
        }
        return;
      }

      if (type === 'call:answer') {
        const pc = pcRef.current;
        const sdp = payload.sdp as RTCSessionDescriptionInit | undefined;
        if (!pc || !sdp) return;
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(sdp));
          await flushPendingIce(pc);
        } catch {
          setError('Could not complete call handshake.');
          cleanupCall({ keepError: true });
        }
        return;
      }

      if (type === 'call:ice-candidate') {
        const candidate = payload.candidate as RTCIceCandidateInit | undefined;
        if (!candidate) return;
        const pc = pcRef.current;
        if (!pc || !pc.remoteDescription) {
          pendingIceRef.current.push(candidate);
          return;
        }
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // ignore stale candidate
        }
      }
    });
  }, [cleanupCall, flushPendingIce, realtime]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      cleanupCall();
    };
  }, [cleanupCall]);

  return (
    <CallContext.Provider
      value={{
        phase,
        callId,
        conversationId,
        peerName,
        peerAvatarUrl,
        media,
        localStream,
        remoteStream,
        micMuted,
        cameraOff,
        turnConfigured,
        durationSec,
        error,
        startCall,
        acceptCall,
        declineCall,
        endCall,
        toggleMic,
        toggleCamera,
        clearError,
      }}
    >
      {children}
    </CallContext.Provider>
  );
}

export function useCall(): CallContextValue {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error('useCall must be used inside CallProvider');
  return ctx;
}
