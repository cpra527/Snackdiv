import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  DirectMessage,
  ExternalIntegrationLink,
  OwnerProfileBundle,
  ProfessionalIdentity,
  PublicProfileCore,
} from '../types/profile';
import type { RealtimeMessagingEventRecord } from '../types/messaging';
import { getInMemoryAuthHeaders } from '../lib/sessionBridge';
import { useAuth } from './AuthContext';

export interface RealtimeProfileUpdateEvent {
  userId: string;
  username: string;
  revision: number;
  updatedAt: string;
  core: PublicProfileCore;
  identity: ProfessionalIdentity;
  integrations: ExternalIntegrationLink[];
}

export interface RealtimeChatMessageEvent {
  threadId: string;
  message: DirectMessage;
}

export interface RealtimePresenceEvent {
  room?: string;
  userId: string | null;
  online: boolean;
  membersCount?: number;
  timestamp: string;
}

export interface RealtimeTypingEvent {
  conversationId?: string;
  threadId: string;
  userId: string;
  username: string | null;
  isTyping: boolean;
  expiresAt?: number;
}

interface RealtimeContextValue {
  connected: boolean;
  wsAvailable: boolean;
  resolvedWsUrl: string | null;
  joinRoom: (room: string) => void;
  leaveRoom: (room: string) => void;
  sendChatMessage: (payload: {
    threadId?: string;
    recipientUsername?: string;
    body: string;
  }) => { clientMessageId: string; sentViaWs: boolean };
  sendTyping: (threadId: string, isTyping: boolean) => void;
  sendConversationTyping: (conversationId: string, isTyping: boolean) => void;
  requestEventsSync: (sinceSeq: number) => void;
  setLastEventSeq: (seq: number) => void;
  broadcastLocalProfileUpdate: (bundle: OwnerProfileBundle) => void;
  onProfileUpdated: (cb: (event: RealtimeProfileUpdateEvent) => void) => () => void;
  onChatMessage: (cb: (event: RealtimeChatMessageEvent) => void) => () => void;
  onMessagingEvent: (cb: (event: RealtimeMessagingEventRecord) => void) => () => void;
  onPresenceUpdate: (cb: (event: RealtimePresenceEvent) => void) => () => void;
  onTyping: (cb: (event: RealtimeTypingEvent) => void) => () => void;
  onReconnected: (cb: () => void) => () => void;
  sendChatNudge: (conversationId: string) => void;
  sendProfileNudge: (payload: { username: string; revision?: number; avatarUrl?: string | null }) => void;
  onMessagingNudge: (cb: (event: { conversationId: string; fromUserId?: string }) => void) => () => void;
  onProfileNudge: (cb: (event: { userId: string; username: string; revision?: number; avatarUrl?: string | null }) => void) => () => void;
  sendCallSignal: (
    type:
      | 'call:invite'
      | 'call:accept'
      | 'call:decline'
      | 'call:hangup'
      | 'call:offer'
      | 'call:answer'
      | 'call:ice-candidate',
    payload: Record<string, unknown>
  ) => boolean;
  onCallSignal: (cb: (event: { type: string; payload: Record<string, unknown> }) => void) => () => void;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);
const BROADCAST_CHANNEL_NAME = 'tressle_realtime_sync_v1';

function buildWsUrl(info: { wsUrl?: string | null; wsPath?: string }): string | null {
  const envUrl = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_WS_URL?.trim();
  const explicit = envUrl || info.wsUrl?.trim();
  const defaultPath = info.wsPath || '/ws';
  if (explicit) {
    const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(explicit)
      ? explicit
      : explicit.startsWith('localhost') || explicit.startsWith('127.')
      ? `ws://${explicit}`
      : `wss://${explicit}`;
    try {
      const parsed = new URL(withScheme);
      if (parsed.protocol === 'http:') parsed.protocol = 'ws:';
      else if (parsed.protocol === 'https:') parsed.protocol = 'wss:';
      if (!parsed.pathname || parsed.pathname === '/') {
        parsed.pathname = defaultPath;
      }
      return parsed.toString();
    } catch {
      return null;
    }
  }
  if (typeof window === 'undefined') return null;
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${defaultPath}`;
}

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const [connected, setConnected] = useState(false);
  const [wsAvailable, setWsAvailable] = useState(false);
  const [resolvedWsUrl, setResolvedWsUrl] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const pingTimerRef = useRef<number | null>(null);
  const backoffMsRef = useRef(1000);
  const hasConnectedOnceRef = useRef(false);
  const lastEventSeqRef = useRef(0);
  const desiredRoomsRef = useRef<Map<string, number>>(new Map());
  const outboundQueueRef = useRef<Array<{ type: string; payload?: unknown }>>([]);
  const bcRef = useRef<BroadcastChannel | null>(null);

  const profileListenersRef = useRef<Set<(ev: RealtimeProfileUpdateEvent) => void>>(new Set());
  const chatListenersRef = useRef<Set<(ev: RealtimeChatMessageEvent) => void>>(new Set());
  const messagingListenersRef = useRef<Set<(ev: RealtimeMessagingEventRecord) => void>>(new Set());
  const presenceListenersRef = useRef<Set<(ev: RealtimePresenceEvent) => void>>(new Set());
  const typingListenersRef = useRef<Set<(ev: RealtimeTypingEvent) => void>>(new Set());
  const reconnectListenersRef = useRef<Set<() => void>>(new Set());
  const messagingNudgeListenersRef = useRef<Set<(ev: { conversationId: string; fromUserId?: string }) => void>>(new Set());
  const profileNudgeListenersRef = useRef<Set<(ev: { userId: string; username: string; revision?: number; avatarUrl?: string | null }) => void>>(new Set());
  const callSignalListenersRef = useRef<
    Set<(ev: { type: string; payload: Record<string, unknown> }) => void>
  >(new Set());

  const sendFrame = useCallback((type: string, payload?: unknown): boolean => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify({ type, payload }));
        return true;
      } catch {
        // Fall through to queue
      }
    }
    if (outboundQueueRef.current.length < 50) {
      outboundQueueRef.current.push({ type, payload });
    }
    return false;
  }, []);

  const identifySessionOverWs = useCallback(() => {
    const headers = getInMemoryAuthHeaders();
    const bearer = headers.Authorization?.startsWith('Bearer ')
      ? headers.Authorization.slice(7).trim()
      : undefined;
    const snapshot = headers['X-Pendiv-Session'];
    if (bearer || snapshot) {
      sendFrame('auth:identify', {
        sessionToken: bearer,
        sessionSnapshot: snapshot,
      });
    }
  }, [sendFrame]);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    bcRef.current = bc;
    bc.onmessage = (msg) => {
      const data = msg.data as { type?: string; payload?: unknown } | null;
      if (!data) return;
      if (data.type === 'profile:updated' && data.payload) {
        const ev = data.payload as RealtimeProfileUpdateEvent;
        for (const cb of profileListenersRef.current) cb(ev);
      } else if (data.type === 'chat:message' && data.payload) {
        const ev = data.payload as RealtimeChatMessageEvent;
        for (const cb of chatListenersRef.current) cb(ev);
      }
    };
    return () => {
      bc.close();
      bcRef.current = null;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let resolvedUrl: string | null = null;

    const clearTimers = () => {
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (pingTimerRef.current !== null) {
        window.clearInterval(pingTimerRef.current);
        pingTimerRef.current = null;
      }
    };

    const connectSocket = () => {
      if (cancelled || !resolvedUrl) return;
      if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
        return;
      }
      try {
        const socket = new WebSocket(resolvedUrl);
        wsRef.current = socket;

        socket.onopen = () => {
          if (cancelled) {
            socket.close();
            return;
          }
          backoffMsRef.current = 1000;
          const isReconnect = hasConnectedOnceRef.current;
          hasConnectedOnceRef.current = true;
          setConnected(true);
          identifySessionOverWs();
          for (const room of desiredRoomsRef.current.keys()) {
            socket.send(JSON.stringify({ type: 'room:join', payload: { room } }));
          }
          if (isReconnect && lastEventSeqRef.current > 0) {
            socket.send(
              JSON.stringify({
                type: 'events:sync',
                payload: { sinceSeq: lastEventSeqRef.current },
              })
            );
          }
          while (outboundQueueRef.current.length > 0 && socket.readyState === WebSocket.OPEN) {
            const next = outboundQueueRef.current.shift();
            if (next) socket.send(JSON.stringify(next));
          }
          if (isReconnect) {
            for (const cb of reconnectListenersRef.current) cb();
          }
          pingTimerRef.current = window.setInterval(() => {
            if (socket.readyState === WebSocket.OPEN) {
              socket.send(JSON.stringify({ type: 'ping' }));
            }
          }, 22_000);
        };

        socket.onmessage = (event) => {
          try {
            const parsed = JSON.parse(String(event.data || '{}')) as {
              type?: string;
              payload?: unknown;
            };
            if (parsed.type === 'profile:updated' && parsed.payload) {
              const payload = parsed.payload as RealtimeProfileUpdateEvent;
              for (const cb of profileListenersRef.current) cb(payload);
            } else if (parsed.type === 'chat:message' && parsed.payload) {
              const payload = parsed.payload as RealtimeChatMessageEvent;
              for (const cb of chatListenersRef.current) cb(payload);
            } else if (parsed.type === 'messaging:event' && parsed.payload) {
              const payload = parsed.payload as RealtimeMessagingEventRecord;
              if (payload.eventSeq && payload.eventSeq > lastEventSeqRef.current) {
                lastEventSeqRef.current = payload.eventSeq;
              }
              for (const cb of messagingListenersRef.current) cb(payload);
            } else if (parsed.type === 'posts:event' && parsed.payload) {
              window.dispatchEvent(
                new CustomEvent('tressle:posts-event', { detail: parsed.payload })
              );
            } else if (parsed.type === 'posts:notification' && parsed.payload) {
              window.dispatchEvent(
                new CustomEvent('tressle:posts-notification', { detail: parsed.payload })
              );
            } else if (parsed.type === 'events:sync_result' && parsed.payload) {
              const res = parsed.payload as {
                events?: RealtimeMessagingEventRecord[];
                latestSeq?: number;
              };
              if (typeof res.latestSeq === 'number' && res.latestSeq > lastEventSeqRef.current) {
                lastEventSeqRef.current = res.latestSeq;
              }
              if (Array.isArray(res.events)) {
                for (const ev of res.events) {
                  if (ev.eventSeq > lastEventSeqRef.current) {
                    lastEventSeqRef.current = ev.eventSeq;
                  }
                  for (const cb of messagingListenersRef.current) cb(ev);
                }
              }
            } else if (parsed.type === 'presence:update' && parsed.payload) {
              const payload = parsed.payload as RealtimePresenceEvent;
              for (const cb of presenceListenersRef.current) cb(payload);
            } else if (parsed.type === 'chat:typing' && parsed.payload) {
              const payload = parsed.payload as RealtimeTypingEvent;
              for (const cb of typingListenersRef.current) cb(payload);
            } else if (parsed.type === 'messaging:nudge' && parsed.payload) {
              const payload = parsed.payload as { conversationId: string; fromUserId?: string };
              for (const cb of messagingNudgeListenersRef.current) cb(payload);
            } else if (parsed.type === 'profile:nudge' && parsed.payload) {
              const payload = parsed.payload as {
                userId: string;
                username: string;
                revision?: number;
                avatarUrl?: string | null;
              };
              for (const cb of profileNudgeListenersRef.current) cb(payload);
            } else if (
              parsed.type &&
              parsed.type.startsWith('call:') &&
              parsed.payload &&
              typeof parsed.payload === 'object'
            ) {
              const ev = {
                type: parsed.type,
                payload: parsed.payload as Record<string, unknown>,
              };
              for (const cb of callSignalListenersRef.current) cb(ev);
            }
          } catch {
            // Ignore malformed server frame
          }
        };

        socket.onclose = () => {
          setConnected(false);
          clearTimers();
          if (wsRef.current === socket) {
            wsRef.current = null;
          }
          if (!cancelled && navigator.onLine !== false) {
            const baseDelay = backoffMsRef.current;
            const jittered = Math.round(baseDelay * (0.7 + Math.random() * 0.6));
            backoffMsRef.current = Math.min(15_000, backoffMsRef.current * 2);
            reconnectTimerRef.current = window.setTimeout(connectSocket, jittered);
          }
        };

        socket.onerror = () => {
          // Handled cleanly in onclose backoff
        };
      } catch {
        setConnected(false);
      }
    };

    const init = async () => {
      try {
        const res = await fetch('/api/realtime/info', { cache: 'no-store' });
        const info = (await res.json().catch(() => ({}))) as {
          wsSupported?: boolean;
          wsPath?: string;
          wsUrl?: string | null;
        };
        if (cancelled) return;
        const envWs = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_WS_URL?.trim();
        const supported = Boolean(info?.wsSupported || envWs);
        setWsAvailable(supported);
        if (!supported) return;
        resolvedUrl = buildWsUrl(info);
        setResolvedWsUrl(resolvedUrl);
        connectSocket();
      } catch {
        setWsAvailable(false);
        setResolvedWsUrl(null);
      }
    };

    void init();

    const onOnline = () => {
      if (!cancelled && resolvedUrl) {
        backoffMsRef.current = 1000;
        connectSocket();
      }
    };
    window.addEventListener('online', onOnline);

    return () => {
      cancelled = true;
      window.removeEventListener('online', onOnline);
      clearTimers();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [identifySessionOverWs]);

  useEffect(() => {
    if (connected && auth.authenticated && auth.user?.id) {
      identifySessionOverWs();
      sendFrame('room:join', { room: `user:${auth.user.id}` });
      for (const room of desiredRoomsRef.current.keys()) {
        sendFrame('room:join', { room });
      }
    }
  }, [connected, auth.authenticated, auth.user?.id, identifySessionOverWs, sendFrame]);

  const joinRoom = useCallback(
    (room: string) => {
      if (!room) return;
      const currentCount = desiredRoomsRef.current.get(room) ?? 0;
      desiredRoomsRef.current.set(room, currentCount + 1);
      if (currentCount === 0 && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'room:join', payload: { room } }));
      }
    },
    []
  );

  const leaveRoom = useCallback((room: string) => {
    if (!room) return;
    const currentCount = desiredRoomsRef.current.get(room) ?? 0;
    if (currentCount <= 1) {
      desiredRoomsRef.current.delete(room);
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'room:leave', payload: { room } }));
      }
    } else {
      desiredRoomsRef.current.set(room, currentCount - 1);
    }
  }, []);

  const sendChatMessage = useCallback(
    (payload: { threadId?: string; recipientUsername?: string; body: string }) => {
      const clientMessageId =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const sentViaWs = Boolean(
        wsRef.current && wsRef.current.readyState === WebSocket.OPEN
      );
      if (sentViaWs) {
        sendFrame('chat:send', { ...payload, clientMessageId });
      }
      return { clientMessageId, sentViaWs };
    },
    [sendFrame]
  );

  const sendTyping = useCallback(
    (threadId: string, isTyping: boolean) => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
      wsRef.current.send(JSON.stringify({ type: 'chat:typing', payload: { threadId, isTyping } }));
    },
    []
  );

  const sendConversationTyping = useCallback((conversationId: string, isTyping: boolean) => {
    if (!conversationId || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(
      JSON.stringify({
        type: 'chat:typing',
        payload: { conversationId, threadId: conversationId, isTyping },
      })
    );
  }, []);

  const requestEventsSync = useCallback((sinceSeq: number) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(
      JSON.stringify({
        type: 'events:sync',
        payload: { sinceSeq: Math.max(0, Math.floor(sinceSeq)) },
      })
    );
  }, []);

  const setLastEventSeq = useCallback((seq: number) => {
    if (Number.isFinite(seq) && seq > lastEventSeqRef.current) {
      lastEventSeqRef.current = Math.floor(seq);
    }
  }, []);

  const broadcastLocalProfileUpdate = useCallback((bundle: OwnerProfileBundle) => {
    const payload: RealtimeProfileUpdateEvent = {
      userId: bundle.core.userId,
      username: bundle.core.username,
      revision: bundle.core.revision ?? 0,
      updatedAt: bundle.core.updatedAt,
      core: bundle.core,
      identity: bundle.identity,
      integrations: bundle.integrations,
    };
    bcRef.current?.postMessage({ type: 'profile:updated', payload });
  }, []);

  const onProfileUpdated = useCallback((cb: (event: RealtimeProfileUpdateEvent) => void) => {
    profileListenersRef.current.add(cb);
    return () => {
      profileListenersRef.current.delete(cb);
    };
  }, []);

  const onChatMessage = useCallback((cb: (event: RealtimeChatMessageEvent) => void) => {
    chatListenersRef.current.add(cb);
    return () => {
      chatListenersRef.current.delete(cb);
    };
  }, []);

  const onMessagingEvent = useCallback((cb: (event: RealtimeMessagingEventRecord) => void) => {
    messagingListenersRef.current.add(cb);
    return () => {
      messagingListenersRef.current.delete(cb);
    };
  }, []);

  const onPresenceUpdate = useCallback((cb: (event: RealtimePresenceEvent) => void) => {
    presenceListenersRef.current.add(cb);
    return () => {
      presenceListenersRef.current.delete(cb);
    };
  }, []);

  const onTyping = useCallback((cb: (event: RealtimeTypingEvent) => void) => {
    typingListenersRef.current.add(cb);
    return () => {
      typingListenersRef.current.delete(cb);
    };
  }, []);

  const onReconnected = useCallback((cb: () => void) => {
    reconnectListenersRef.current.add(cb);
    return () => {
      reconnectListenersRef.current.delete(cb);
    };
  }, []);

  const sendChatNudge = useCallback((conversationId: string) => {
    if (!conversationId || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    try {
      wsRef.current.send(JSON.stringify({ type: 'chat:nudge', payload: { conversationId } }));
    } catch {
      // ignore
    }
  }, []);

  const sendProfileNudge = useCallback(
    (payload: { username: string; revision?: number; avatarUrl?: string | null }) => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
      try {
        wsRef.current.send(JSON.stringify({ type: 'profile:nudge', payload }));
      } catch {
        // ignore
      }
    },
    []
  );

  const onMessagingNudge = useCallback(
    (cb: (event: { conversationId: string; fromUserId?: string }) => void) => {
      messagingNudgeListenersRef.current.add(cb);
      return () => {
        messagingNudgeListenersRef.current.delete(cb);
      };
    },
    []
  );

  const onProfileNudge = useCallback(
    (
      cb: (event: { userId: string; username: string; revision?: number; avatarUrl?: string | null }) => void
    ) => {
      profileNudgeListenersRef.current.add(cb);
      return () => {
        profileNudgeListenersRef.current.delete(cb);
      };
    },
    []
  );

  const sendCallSignal = useCallback(
    (
      type:
        | 'call:invite'
        | 'call:accept'
        | 'call:decline'
        | 'call:hangup'
        | 'call:offer'
        | 'call:answer'
        | 'call:ice-candidate',
      payload: Record<string, unknown>
    ): boolean => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return false;
      try {
        ws.send(JSON.stringify({ type, payload }));
        return true;
      } catch {
        return false;
      }
    },
    []
  );

  const onCallSignal = useCallback(
    (cb: (event: { type: string; payload: Record<string, unknown> }) => void) => {
      callSignalListenersRef.current.add(cb);
      return () => {
        callSignalListenersRef.current.delete(cb);
      };
    },
    []
  );

  return (
    <RealtimeContext.Provider
      value={{
        connected,
        wsAvailable,
        resolvedWsUrl,
        joinRoom,
        leaveRoom,
        sendChatMessage,
        sendTyping,
        sendConversationTyping,
        requestEventsSync,
        setLastEventSeq,
        broadcastLocalProfileUpdate,
        onProfileUpdated,
        onChatMessage,
        onMessagingEvent,
        onPresenceUpdate,
        onTyping,
        onReconnected,
        sendChatNudge,
        sendProfileNudge,
        onMessagingNudge,
        onProfileNudge,
        sendCallSignal,
        onCallSignal,
      }}
    >
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtime(): RealtimeContextValue {
  const ctx = useContext(RealtimeContext);
  if (!ctx) throw new Error('useRealtime must be used inside RealtimeProvider');
  return ctx;
}
