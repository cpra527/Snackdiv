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
  ChatMessageView,
  ConversationMemberRole,
  ConversationNotificationLevel,
  ConversationView,
  MessageAttachmentRecord,
  MessageReactionSummary,
  MessageSearchHit,
  MessagingDirectoryUser,
  MessagingNotificationRecord,
  RealtimeMessagingEventRecord,
  UserMessagePreferences,
} from '../types/messaging';
import { getInMemoryAuthHeaders } from '../lib/sessionBridge';
import {
  loadAllDraftsForUser,
  loadLastEventSeq,
  saveConversationDraft,
  saveLastEventSeq,
} from '../lib/messagingVault';
import { loadFirestoreMessagePrefs, saveFirestoreMessagePrefs } from '../lib/firestoreMessaging';
import {
  lookupPublicDirectoryUserByUsername,
  searchPublicDirectoryUsers,
  type PublicDirectoryEntry,
} from '../lib/firestoreProfiles';
import { resolvePersistentApiBase } from '../lib/persistentApi';
import { useAuth } from './AuthContext';
import { useRealtime } from './RealtimeContext';

export type InboxFilter = 'all' | 'unread' | 'pinned' | 'archived';

export interface TypingUserEntry {
  userId: string;
  username: string | null;
  expiresAt: number;
}

export interface StagedAttachmentUpload {
  localId: string;
  fileName: string;
  mediaType: 'image' | 'video' | 'file';
  byteSize: number;
  previewUrl: string | null;
  status: 'uploading' | 'ready' | 'failed';
  progress: number;
  error?: string;
  attachment?: MessageAttachmentRecord;
  file: File;
}

interface MessagingContextValue {
  conversations: ConversationView[];
  totalUnread: number;
  inboxFilter: InboxFilter;
  setInboxFilter: (f: InboxFilter) => void;
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  activeConversation: ConversationView | null;
  messagesByConv: Record<string, ChatMessageView[]>;
  hasMoreOlderByConv: Record<string, boolean>;
  typingByConv: Record<string, TypingUserEntry[]>;
  presenceByUserId: Record<string, boolean>;
  notifications: MessagingNotificationRecord[];
  notificationsUnread: number;
  preferences: UserMessagePreferences | null;
  drafts: Record<string, string>;
  loadingConversations: boolean;
  loadingMessages: Record<string, boolean>;
  loadingOlder: Record<string, boolean>;
  error: string | null;
  clearError: () => void;
  isOffline: boolean;
  wsConnected: boolean;
  refreshConversations: (
    filterOverride?: InboxFilter,
    query?: string,
    options?: { silent?: boolean }
  ) => Promise<ConversationView[]>;
  loadConversationById: (id: string) => Promise<ConversationView | null>;
  loadMessages: (
    conversationId: string,
    options?: { beforeSeq?: number | null; aroundSeq?: number | null; limit?: number; silent?: boolean }
  ) => Promise<ChatMessageView[]>;
  sendMessage: (params: {
    conversationId: string;
    body: string;
    replyToMessageId?: string | null;
    forwardedFromMessageId?: string | null;
    attachments?: MessageAttachmentRecord[];
    retryKey?: string;
  }) => Promise<{ ok: boolean; message?: ChatMessageView; error?: string }>;
  editMessage: (messageId: string, body: string) => Promise<{ ok: boolean; error?: string }>;
  deleteMessage: (
    conversationId: string,
    messageId: string,
    scope: 'me' | 'everyone'
  ) => Promise<{ ok: boolean; error?: string }>;
  toggleReaction: (
    conversationId: string,
    messageId: string,
    emoji: string
  ) => Promise<{ ok: boolean; error?: string }>;
  markRead: (conversationId: string, lastReadMessageId?: string) => Promise<void>;
  updateConversation: (
    conversationId: string,
    patch: {
      title?: string;
      description?: string;
      avatarUrl?: string | null;
      inviteEnabled?: boolean;
      rotateInviteCode?: boolean;
      pinned?: boolean;
      muted?: boolean;
      mutedUntil?: string | null;
      archived?: boolean;
      markedUnread?: boolean;
      notificationLevel?: ConversationNotificationLevel;
      deleteLocally?: boolean;
    }
  ) => Promise<{ ok: boolean; conversation?: ConversationView; error?: string }>;
  createDirectConversation: (payload: {
    participantId?: string;
    participantUsername?: string;
  }) => Promise<{ ok: boolean; conversation?: ConversationView; error?: string }>;
  createGroupConversation: (payload: {
    title: string;
    description?: string;
    participantIds: string[];
    avatarUrl?: string | null;
  }) => Promise<{ ok: boolean; conversation?: ConversationView; error?: string }>;
  joinGroupByInvite: (inviteCode: string) => Promise<{ ok: boolean; conversation?: ConversationView; error?: string }>;
  addMembers: (conversationId: string, userIds: string[]) => Promise<{ ok: boolean; conversation?: ConversationView; error?: string }>;
  updateMemberRole: (
    conversationId: string,
    targetUserId: string,
    role: ConversationMemberRole
  ) => Promise<{ ok: boolean; conversation?: ConversationView; error?: string }>;
  removeOrLeaveMember: (
    conversationId: string,
    targetUserId: string | 'me'
  ) => Promise<{ ok: boolean; leftSelf?: boolean; error?: string }>;
  searchDirectory: (q: string) => Promise<MessagingDirectoryUser[]>;
  searchMessages: (params: {
    q: string;
    conversationId?: string;
    limit?: number;
    offset?: number;
  }) => Promise<{ results: MessageSearchHit[]; hasMore: boolean; error?: string }>;
  uploadAttachment: (
    conversationId: string,
    file: File,
    onProgress: (percent: number) => void,
    registerAbort: (abortFn: () => void) => void
  ) => Promise<{ ok: boolean; attachment?: MessageAttachmentRecord; error?: string; aborted?: boolean }>;
  setDraft: (conversationId: string, text: string) => void;
  sendTypingSignal: (conversationId: string, isTyping: boolean) => void;
  refreshNotifications: () => Promise<void>;
  markNotificationsRead: (notificationId?: string) => Promise<void>;
  updatePreferences: (patch: Partial<UserMessagePreferences>) => Promise<{ ok: boolean; error?: string }>;
  submitReport: (payload: {
    conversationId: string;
    messageId?: string | null;
    reportedUserId?: string | null;
    reason: string;
    details?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

const MessagingContext = createContext<MessagingContextValue | null>(null);

function apiHeaders(includeJson = false): Record<string, string> {
  return {
    'X-Requested-With': 'Pendiv',
    ...(includeJson ? { 'Content-Type': 'application/json' } : {}),
    ...getInMemoryAuthHeaders(),
  };
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  try {
    const res = await fetch(url, {
      credentials: 'include',
      ...init,
      headers: {
        ...apiHeaders(Boolean(init?.body)),
        ...(init?.headers as Record<string, string> | undefined),
      },
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: typeof data?.error === 'string' && data.error ? data.error : 'Request failed.',
      };
    }
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Network error. Check your connection and try again.',
    };
  }
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

function sortAndDedupeMessages(list: ChatMessageView[]): ChatMessageView[] {
  const byId = new Map<string, ChatMessageView>();
  const byIdem = new Map<string, string>();
  for (const m of list) {
    if (m.deliveryStatus !== 'sending' && m.deliveryStatus !== 'failed') {
      const prevId = byIdem.get(m.clientIdempotencyKey);
      if (prevId && prevId.startsWith('local-')) {
        byId.delete(prevId);
      }
      byIdem.set(m.clientIdempotencyKey, m.id);
      byId.set(m.id, m);
    } else {
      const existingReal = byIdem.get(m.clientIdempotencyKey);
      if (existingReal && !existingReal.startsWith('local-')) continue;
      byIdem.set(m.clientIdempotencyKey, m.id);
      byId.set(m.id, m);
    }
  }
  return Array.from(byId.values()).sort((a, b) => {
    if (a.seq > 0 && b.seq > 0 && a.seq !== b.seq) return a.seq - b.seq;
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
}

export function MessagingProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const realtime = useRealtime();
  const currentUserId = auth.authenticated && auth.user?.id ? auth.user.id : null;

  const [conversations, setConversations] = useState<ConversationView[]>([]);
  const [totalUnread, setTotalUnread] = useState(0);
  const [inboxFilter, setInboxFilter] = useState<InboxFilter>('all');
  const [activeConversationId, setActiveConversationIdState] = useState<string | null>(null);
  const [messagesByConv, setMessagesByConv] = useState<Record<string, ChatMessageView[]>>({});
  const [hasMoreOlderByConv, setHasMoreOlderByConv] = useState<Record<string, boolean>>({});
  const [typingByConv, setTypingByConv] = useState<Record<string, TypingUserEntry[]>>({});
  const [presenceByUserId, setPresenceByUserId] = useState<Record<string, boolean>>({});
  const [notifications, setNotifications] = useState<MessagingNotificationRecord[]>([]);
  const [notificationsUnread, setNotificationsUnread] = useState(0);
  const [preferences, setPreferences] = useState<UserMessagePreferences | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState<Record<string, boolean>>({});
  const [loadingOlder, setLoadingOlder] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  const activeConvIdRef = useRef<string | null>(null);
  const inboxFilterRef = useRef<InboxFilter>('all');
  const lastSeqRef = useRef(0);
  const lastTypingSentRef = useRef<Record<string, number>>({});
  const typingPruneRef = useRef<number | null>(null);
  const messagingApiBaseRef = useRef<string>('');
  const firestorePeersByIdRef = useRef<Map<string, PublicDirectoryEntry>>(new Map());

  const apiUrl = useCallback((path: string): string => {
    if (!path.startsWith('/')) return path;
    return `${messagingApiBaseRef.current}${path}`;
  }, []);

  useEffect(() => {
    inboxFilterRef.current = inboxFilter;
  }, [inboxFilter]);

  useEffect(() => {
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const setActiveConversationId = useCallback((id: string | null) => {
    activeConvIdRef.current = id;
    setActiveConversationIdState(id);
    setError(null);
  }, []);

  const setDraft = useCallback(
    (conversationId: string, text: string) => {
      setDrafts((prev) => {
        if (!text && !(conversationId in prev)) return prev;
        const next = { ...prev };
        if (!text) delete next[conversationId];
        else next[conversationId] = text;
        return next;
      });
      if (currentUserId) {
        saveConversationDraft(currentUserId, conversationId, text);
      }
    },
    [currentUserId]
  );

  const refreshConversations = useCallback(
    async (
      filterOverride?: InboxFilter,
      query?: string,
      options?: { silent?: boolean }
    ): Promise<ConversationView[]> => {
      if (!currentUserId) return [];
      const f = filterOverride ?? inboxFilterRef.current;
      const params = new URLSearchParams({ filter: f, limit: '60' });
      if (query?.trim()) params.set('q', query.trim());
      if (!options?.silent) setLoadingConversations(true);
      const res = await apiJson<{ conversations: ConversationView[]; totalUnread: number }>(
        apiUrl(`/api/messaging/conversations?${params.toString()}`)
      );
      if (!options?.silent) setLoadingConversations(false);
      if (!res.ok) {
        if (!options?.silent) setError(res.error);
        return [];
      }
      setError(null);
      setConversations(res.data.conversations);
      setTotalUnread(res.data.totalUnread);
      setPresenceByUserId((prev) => {
        const next = { ...prev };
        for (const c of res.data.conversations) {
          for (const m of c.members) {
            if (typeof m.online === 'boolean') {
              next[m.userId] = m.online;
            }
          }
        }
        return next;
      });
      return res.data.conversations;
    },
    [apiUrl, currentUserId]
  );

  const loadConversationById = useCallback(
    async (id: string): Promise<ConversationView | null> => {
      if (!currentUserId || !id) return null;
      const res = await apiJson<{ conversation: ConversationView }>(
        apiUrl(`/api/messaging/conversations/${encodeURIComponent(id)}`)
      );
      if (!res.ok) return null;
      const conv = res.data.conversation;
      setError(null);
      setConversations((prev) => {
        const idx = prev.findIndex((c) => c.id === conv.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = conv;
          return copy;
        }
        return [conv, ...prev];
      });
      return conv;
    },
    [apiUrl, currentUserId]
  );

  const loadMessages = useCallback(
    async (
      conversationId: string,
      options?: { beforeSeq?: number | null; aroundSeq?: number | null; limit?: number; silent?: boolean }
    ): Promise<ChatMessageView[]> => {
      if (!currentUserId || !conversationId) return [];
      const isPagingOlder = Boolean(options?.beforeSeq);
      if (!options?.silent) {
        if (isPagingOlder) {
          setLoadingOlder((p) => ({ ...p, [conversationId]: true }));
        } else {
          setLoadingMessages((p) => ({ ...p, [conversationId]: true }));
        }
      }
      const params = new URLSearchParams({ limit: String(options?.limit ?? 35) });
      if (options?.beforeSeq) params.set('before', String(options.beforeSeq));
      if (options?.aroundSeq) params.set('around', String(options.aroundSeq));

      const res = await apiJson<{
        messages: ChatMessageView[];
        hasMoreOlder: boolean;
      }>(apiUrl(`/api/messaging/conversations/${encodeURIComponent(conversationId)}/messages?${params.toString()}`));

      if (!options?.silent) {
        if (isPagingOlder) {
          setLoadingOlder((p) => ({ ...p, [conversationId]: false }));
        } else {
          setLoadingMessages((p) => ({ ...p, [conversationId]: false }));
        }
      }

      if (!res.ok) {
        if (!options?.silent && res.status !== 404) {
          setError(res.error);
        }
        return [];
      }

      setError(null);
      setHasMoreOlderByConv((p) => ({ ...p, [conversationId]: res.data.hasMoreOlder }));
      setMessagesByConv((prev) => {
        const existing = options?.aroundSeq ? [] : prev[conversationId] ?? [];
        const merged = sortAndDedupeMessages([...existing, ...res.data.messages]);
        return { ...prev, [conversationId]: merged };
      });
      return res.data.messages;
    },
    [apiUrl, currentUserId]
  );

  const refreshNotifications = useCallback(async () => {
    if (!currentUserId) return;
    const res = await apiJson<{
      notifications: MessagingNotificationRecord[];
      unreadCount: number;
    }>(apiUrl('/api/messaging/notifications'));
    if (res.ok) {
      setNotifications(res.data.notifications);
      setNotificationsUnread(res.data.unreadCount);
    }
  }, [apiUrl, currentUserId]);

  const markNotificationsRead = useCallback(
    async (notificationId?: string) => {
      if (!currentUserId) return;
      const res = await apiJson<{ ok: boolean }>(apiUrl('/api/messaging/notifications/read'), {
        method: 'POST',
        body: JSON.stringify(notificationId ? { notificationId } : {}),
      });
      if (res.ok) {
        const nowIso = new Date().toISOString();
        setNotifications((prev) =>
          prev.map((n) => (!notificationId || n.id === notificationId ? { ...n, readAt: n.readAt || nowIso } : n))
        );
        setNotificationsUnread((prev) => (notificationId ? Math.max(0, prev - 1) : 0));
      }
    },
    [apiUrl, currentUserId]
  );

  const loadPreferences = useCallback(async () => {
    if (!currentUserId) return;
    const res = await apiJson<{ preferences: UserMessagePreferences }>(apiUrl('/api/messaging/preferences'));
    if (res.ok) {
      setPreferences(res.data.preferences);
    } else {
      const fbPrefs = await loadFirestoreMessagePrefs();
      if (fbPrefs && fbPrefs.allowDirectMessagesFrom) {
        setPreferences(fbPrefs as UserMessagePreferences);
      }
    }
  }, [apiUrl, currentUserId]);

  const updatePreferences = useCallback(
    async (patch: Partial<UserMessagePreferences>): Promise<{ ok: boolean; error?: string }> => {
      const res = await apiJson<{ preferences: UserMessagePreferences }>(apiUrl('/api/messaging/preferences'), {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      if (!res.ok) return { ok: false, error: res.error };
      setPreferences(res.data.preferences);
      void saveFirestoreMessagePrefs(res.data.preferences).catch(() => undefined);
      void refreshConversations(undefined, undefined, { silent: true });
      return { ok: true };
    },
    [apiUrl, refreshConversations]
  );

  const markRead = useCallback(
    async (conversationId: string, lastReadMessageId?: string) => {
      if (!currentUserId || !conversationId) return;
      const res = await apiJson<{ ok: boolean; lastReadSeq: number }>(
        apiUrl(`/api/messaging/conversations/${encodeURIComponent(conversationId)}/read`),
        {
          method: 'POST',
          body: JSON.stringify(lastReadMessageId ? { lastReadMessageId } : {}),
        }
      );
      if (res.ok) {
        setConversations((prev) => {
          let unreadDelta = 0;
          const next = prev.map((c) => {
            if (c.id !== conversationId) return c;
            if (!c.isArchived && !c.isMuted) unreadDelta += c.unreadCount;
            return { ...c, unreadCount: 0 };
          });
          if (unreadDelta > 0) {
            setTotalUnread((t) => Math.max(0, t - unreadDelta));
          }
          return next;
        });
      }
    },
    [apiUrl, currentUserId]
  );

  // Initial load / reset on auth change
  useEffect(() => {
    if (!currentUserId) {
      messagingApiBaseRef.current = '';
      setConversations([]);
      setTotalUnread(0);
      setActiveConversationIdState(null);
      activeConvIdRef.current = null;
      setMessagesByConv({});
      setHasMoreOlderByConv({});
      setTypingByConv({});
      setNotifications([]);
      setNotificationsUnread(0);
      setPreferences(null);
      setDrafts({});
      setError(null);
      return;
    }

    const savedSeq = loadLastEventSeq(currentUserId);
    lastSeqRef.current = savedSeq;
    realtime.setLastEventSeq(savedSeq);
    setDrafts(loadAllDraftsForUser(currentUserId));
    void refreshConversations('all');
    void refreshNotifications();
    void loadPreferences();
  }, [currentUserId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Resolve the persistent backend host (e.g. Render) so all phones share one live messaging DB
  useEffect(() => {
    if (!currentUserId) return;
    let cancelled = false;
    void (async () => {
      const candidateBase = await resolvePersistentApiBase(realtime.resolvedWsUrl);
      if (cancelled || !candidateBase) return;
      const probe = await apiJson<{ conversations: ConversationView[]; totalUnread: number }>(
        `${candidateBase}/api/messaging/conversations?limit=1`
      );
      if (cancelled || !probe.ok) return;
      if (messagingApiBaseRef.current !== candidateBase) {
        messagingApiBaseRef.current = candidateBase;
        lastSeqRef.current = 0;
        realtime.setLastEventSeq(0);
        void refreshConversations(inboxFilterRef.current, undefined, { silent: true });
        void refreshNotifications();
        void loadPreferences();
        if (activeConvIdRef.current) {
          void loadMessages(activeConvIdRef.current, { silent: true });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentUserId, realtime.resolvedWsUrl, refreshConversations, refreshNotifications, loadPreferences, loadMessages, realtime]);

  // Re-fetch when inbox filter changes
  useEffect(() => {
    if (!currentUserId) return;
    void refreshConversations(inboxFilter);
  }, [currentUserId, inboxFilter, refreshConversations]);

  // Keep server room membership in sync for active conversation
  useEffect(() => {
    if (!currentUserId || !activeConversationId) return;
    const room = `conv:${activeConversationId}`;
    realtime.joinRoom(room);
    return () => {
      realtime.leaveRoom(room);
    };
  }, [currentUserId, activeConversationId, realtime]);

  // Apply realtime events from WebSocket or fallback polling
  const applyRealtimeEvent = useCallback(
    (ev: RealtimeMessagingEventRecord) => {
      if (ev.eventSeq > 0 && ev.eventSeq > lastSeqRef.current) {
        lastSeqRef.current = ev.eventSeq;
        realtime.setLastEventSeq(ev.eventSeq);
        if (currentUserId) saveLastEventSeq(currentUserId, ev.eventSeq);
      }

      if (ev.type === 'message.created') {
        const incoming = ev.payload.message as ChatMessageView | undefined;
        if (incoming && ev.conversationId) {
          setMessagesByConv((prev) => {
            const list = prev[ev.conversationId];
            if (!list && activeConvIdRef.current !== ev.conversationId) return prev;
            const merged = sortAndDedupeMessages([...(list ?? []), incoming]);
            return { ...prev, [ev.conversationId]: merged };
          });
          if (activeConvIdRef.current === ev.conversationId && incoming.senderId !== currentUserId) {
            void markRead(ev.conversationId, incoming.id);
          }
          // Refresh list so ordering/unread/previews stay server-authoritative
          void refreshConversations(undefined, undefined, { silent: true });
        }
        return;
      }

      if (ev.type === 'message.updated') {
        const updated = ev.payload.message as ChatMessageView | undefined;
        if (updated && ev.conversationId) {
          setMessagesByConv((prev) => {
            const list = prev[ev.conversationId];
            if (!list) return prev;
            return {
              ...prev,
              [ev.conversationId]: list.map((m) => (m.id === updated.id ? updated : m)),
            };
          });
          void refreshConversations(undefined, undefined, { silent: true });
        }
        return;
      }

      if (ev.type === 'message.deleted') {
        const deletedId = String(ev.payload.messageId || '');
        const scope = String(ev.payload.scope || 'everyone');
        const updatedMsg = ev.payload.message as ChatMessageView | undefined;
        if (deletedId && ev.conversationId && scope === 'everyone') {
          setMessagesByConv((prev) => {
            const list = prev[ev.conversationId];
            if (!list) return prev;
            return {
              ...prev,
              [ev.conversationId]: list.map((m) =>
                m.id === deletedId
                  ? updatedMsg || {
                      ...m,
                      body: '',
                      attachments: [],
                      deletedForEveryone: true,
                      canEdit: false,
                      canDeleteForEveryone: false,
                    }
                  : m
              ),
            };
          });
          void refreshConversations(undefined, undefined, { silent: true });
        }
        return;
      }

      if (ev.type === 'message.reaction_added' || ev.type === 'message.reaction_removed') {
        const messageId = String(ev.payload.messageId || '');
        const rawReactions = ev.payload.reactions as MessageReactionSummary[] | undefined;
        if (messageId && Array.isArray(rawReactions) && ev.conversationId) {
          const normalized = rawReactions.map((r) => ({
            ...r,
            reactedByMe: Boolean(currentUserId && r.userIds.includes(currentUserId)),
          }));
          setMessagesByConv((prev) => {
            const list = prev[ev.conversationId];
            if (!list) return prev;
            return {
              ...prev,
              [ev.conversationId]: list.map((m) => (m.id === messageId ? { ...m, reactions: normalized } : m)),
            };
          });
        }
        return;
      }

      if (ev.type === 'message.read') {
        const readerId = String(ev.payload.userId || '');
        const readSeq = Number(ev.payload.lastReadSeq) || 0;
        if (readerId && readerId !== currentUserId && readSeq > 0 && ev.conversationId) {
          setMessagesByConv((prev) => {
            const list = prev[ev.conversationId];
            if (!list) return prev;
            return {
              ...prev,
              [ev.conversationId]: list.map((m) =>
                m.senderId === currentUserId && m.seq > 0 && m.seq <= readSeq
                  ? { ...m, deliveryStatus: 'read' }
                  : m
              ),
            };
          });
          setConversations((prev) =>
            prev.map((c) =>
              c.id === ev.conversationId && c.lastMessageSenderId === currentUserId
                ? { ...c, lastMessageDeliveryStatus: 'read' }
                : c
            )
          );
        }
        return;
      }

      if (ev.type === 'notification.created') {
        const notif = ev.payload as unknown as MessagingNotificationRecord;
        if (notif?.id) {
          setNotifications((prev) => {
            if (prev.some((x) => x.id === notif.id)) return prev;
            return [notif, ...prev].slice(0, 60);
          });
          setNotificationsUnread((c) => c + 1);
        }
        return;
      }

      if (
        ev.type === 'conversation.created' ||
        ev.type === 'conversation.updated' ||
        ev.type === 'conversation.member_added' ||
        ev.type === 'conversation.member_removed'
      ) {
        void refreshConversations(undefined, undefined, { silent: true });
        if (activeConvIdRef.current === ev.conversationId) {
          void loadConversationById(ev.conversationId);
        }
      }
    },
    [currentUserId, loadConversationById, markRead, realtime, refreshConversations]
  );

  // Subscribe to realtime WS events, typing, presence, reconnects
  useEffect(() => {
    if (!currentUserId) return;
    const unsubMsg = realtime.onMessagingEvent(applyRealtimeEvent);
    const unsubPresence = realtime.onPresenceUpdate((ev) => {
      if (ev.userId) {
        setPresenceByUserId((prev) => ({ ...prev, [ev.userId!]: Boolean(ev.online) }));
      }
    });
    const unsubTyping = realtime.onTyping((ev) => {
      const convId = ev.conversationId || ev.threadId;
      if (!convId || ev.userId === currentUserId) return;
      const expiresAt = ev.expiresAt ?? Date.now() + 4500;
      setTypingByConv((prev) => {
        const list = (prev[convId] ?? []).filter((t) => t.userId !== ev.userId && t.expiresAt > Date.now());
        if (ev.isTyping) {
          list.push({ userId: ev.userId, username: ev.username, expiresAt });
        }
        return { ...prev, [convId]: list };
      });
    });
    const unsubNudge = realtime.onMessagingNudge((ev) => {
      if (!ev.conversationId) return;
      void refreshConversations(undefined, undefined, { silent: true });
      if (activeConvIdRef.current === ev.conversationId) {
        void loadMessages(ev.conversationId, { silent: true });
      }
    });
    const unsubReconnect = realtime.onReconnected(() => {
      void refreshConversations(undefined, undefined, { silent: true });
      if (activeConvIdRef.current) {
        void loadMessages(activeConvIdRef.current, { silent: true });
      }
    });

    typingPruneRef.current = window.setInterval(() => {
      const now = Date.now();
      setTypingByConv((prev) => {
        let changed = false;
        const next: Record<string, TypingUserEntry[]> = {};
        for (const [cid, arr] of Object.entries(prev)) {
          const alive = arr.filter((t) => t.expiresAt > now);
          if (alive.length !== arr.length) changed = true;
          if (alive.length > 0) next[cid] = alive;
        }
        return changed ? next : prev;
      });
    }, 500);

    return () => {
      unsubMsg();
      unsubPresence();
      unsubTyping();
      unsubNudge();
      unsubReconnect();
      if (typingPruneRef.current !== null) {
        window.clearInterval(typingPruneRef.current);
        typingPruneRef.current = null;
      }
    };
  }, [currentUserId, realtime, applyRealtimeEvent, refreshConversations, loadMessages]);

  // Adaptive sync polling stays active even when WS is connected because REST (Vercel) and WS (Render) run separately
  useEffect(() => {
    if (!currentUserId) return;
    let cancelled = false;
    const poll = async () => {
      if (cancelled || document.visibilityState === 'hidden' || navigator.onLine === false) return;
      const res = await apiJson<{
        events: RealtimeMessagingEventRecord[];
        latestSeq: number;
      }>(apiUrl(`/api/messaging/events?sinceSeq=${lastSeqRef.current}`));
      if (cancelled || !res.ok) return;
      let sawActivity = false;
      if (res.data.latestSeq > lastSeqRef.current) {
        lastSeqRef.current = res.data.latestSeq;
        realtime.setLastEventSeq(res.data.latestSeq);
        saveLastEventSeq(currentUserId, res.data.latestSeq);
        sawActivity = true;
      }
      for (const ev of res.data.events) {
        applyRealtimeEvent(ev);
      }
      if (!sawActivity && activeConvIdRef.current) {
        void loadMessages(activeConvIdRef.current, { silent: true });
      }
    };
    const intervalMs = activeConversationId ? 1800 : 6000;
    const timer = window.setInterval(() => {
      void poll();
    }, intervalMs);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [apiUrl, currentUserId, activeConversationId, realtime, applyRealtimeEvent, loadMessages]);

  const sendMessage = useCallback(
    async (params: {
      conversationId: string;
      body: string;
      replyToMessageId?: string | null;
      forwardedFromMessageId?: string | null;
      attachments?: MessageAttachmentRecord[];
      retryKey?: string;
    }): Promise<{ ok: boolean; message?: ChatMessageView; error?: string }> => {
      if (!currentUserId || !auth.user) return { ok: false, error: 'Sign in required.' };
      const idempotencyKey =
        params.retryKey ||
        (typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
      const localId = `local-${idempotencyKey}`;
      const existingConv = conversations.find((c) => c.id === params.conversationId);
      const replyTarget = params.replyToMessageId
        ? (messagesByConv[params.conversationId] ?? []).find((m) => m.id === params.replyToMessageId) ?? null
        : null;

      const optimisticMsg: ChatMessageView = {
        id: localId,
        seq: 0,
        conversationId: params.conversationId,
        senderId: currentUserId,
        senderName: auth.user.fullName || auth.user.username,
        senderUsername: auth.user.username,
        senderAvatarUrl: null,
        body: params.body,
        messageType: params.forwardedFromMessageId
          ? 'forward'
          : params.attachments && params.attachments.length > 0 && !params.body.trim()
          ? 'media'
          : 'text',
        replyToMessageId: params.replyToMessageId ?? null,
        replyTo: replyTarget
          ? {
              id: replyTarget.id,
              senderId: replyTarget.senderId,
              senderName: replyTarget.senderName,
              body: replyTarget.body,
              messageType: replyTarget.messageType,
              deletedForEveryone: replyTarget.deletedForEveryone,
              hasAttachments: replyTarget.attachments.length > 0,
            }
          : null,
        forwardedFromMessageId: params.forwardedFromMessageId ?? null,
        clientIdempotencyKey: idempotencyKey,
        attachments: params.attachments ?? [],
        reactions: [],
        linkPreview: null,
        createdAt: new Date().toISOString(),
        editedAt: null,
        deletedAt: null,
        deletedForEveryone: false,
        deliveryStatus: 'sending',
        canEdit: false,
        canDeleteForEveryone: false,
      };

      // Insert optimistic message unless retrying an existing failed message
      setMessagesByConv((prev) => {
        const current = prev[params.conversationId] ?? [];
        const withoutOld = current.filter((m) => m.clientIdempotencyKey !== idempotencyKey);
        return {
          ...prev,
          [params.conversationId]: sortAndDedupeMessages([...withoutOld, optimisticMsg]),
        };
      });

      const res = await apiJson<{ message: ChatMessageView }>(
        apiUrl(`/api/messaging/conversations/${encodeURIComponent(params.conversationId)}/messages`),
        {
          method: 'POST',
          body: JSON.stringify({
            body: params.body,
            replyToMessageId: params.replyToMessageId ?? null,
            forwardedFromMessageId: params.forwardedFromMessageId ?? null,
            attachmentIds: (params.attachments ?? []).map((a) => a.id),
            clientIdempotencyKey: idempotencyKey,
          }),
        }
      );

      if (!res.ok) {
        setMessagesByConv((prev) => {
          const list = prev[params.conversationId] ?? [];
          return {
            ...prev,
            [params.conversationId]: list.map((m) =>
              m.clientIdempotencyKey === idempotencyKey ? { ...m, deliveryStatus: 'failed' } : m
            ),
          };
        });
        return { ok: false, error: res.error };
      }

      const saved = res.data.message;
      setMessagesByConv((prev) => {
        const list = (prev[params.conversationId] ?? []).filter(
          (m) => m.clientIdempotencyKey !== idempotencyKey && m.id !== saved.id
        );
        return {
          ...prev,
          [params.conversationId]: sortAndDedupeMessages([...list, saved]),
        };
      });

      if (existingConv) {
        setConversations((prev) =>
          prev
            .map((c) =>
              c.id === params.conversationId
                ? {
                    ...c,
                    lastMessageId: saved.id,
                    lastMessageAt: saved.createdAt,
                    lastMessagePreview: saved.body || (saved.attachments.length > 0 ? 'Attachment' : ''),
                    lastMessageType: saved.messageType,
                    lastMessageSenderId: saved.senderId,
                    lastMessageDeliveryStatus: saved.deliveryStatus,
                  }
                : c
            )
            .sort((a, b) => {
              if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
              return new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime();
            })
        );
      } else {
        void refreshConversations(undefined, undefined, { silent: true });
      }
      realtime.sendChatNudge(params.conversationId);
      return { ok: true, message: saved };
    },
    [apiUrl, auth.user, conversations, currentUserId, messagesByConv, refreshConversations, realtime]
  );

  const editMessage = useCallback(
    async (messageId: string, body: string): Promise<{ ok: boolean; error?: string }> => {
      const res = await apiJson<{ message: ChatMessageView }>(
        apiUrl(`/api/messaging/messages/${encodeURIComponent(messageId)}`),
        {
          method: 'PATCH',
          body: JSON.stringify({ body }),
        }
      );
      if (!res.ok) return { ok: false, error: res.error };
      const updated = res.data.message;
      setMessagesByConv((prev) => {
        const list = prev[updated.conversationId];
        if (!list) return prev;
        return {
          ...prev,
          [updated.conversationId]: list.map((m) => (m.id === updated.id ? updated : m)),
        };
      });
      void refreshConversations(undefined, undefined, { silent: true });
      realtime.sendChatNudge(updated.conversationId);
      return { ok: true };
    },
    [apiUrl, refreshConversations, realtime]
  );

  const deleteMessage = useCallback(
    async (
      conversationId: string,
      messageId: string,
      scope: 'me' | 'everyone'
    ): Promise<{ ok: boolean; error?: string }> => {
      // Allow discarding unsent failed optimistic message locally
      if (messageId.startsWith('local-')) {
        setMessagesByConv((prev) => ({
          ...prev,
          [conversationId]: (prev[conversationId] ?? []).filter((m) => m.id !== messageId),
        }));
        return { ok: true };
      }

      const res = await apiJson<{ ok: boolean; scope: string; message: ChatMessageView | null }>(
        apiUrl(`/api/messaging/messages/${encodeURIComponent(messageId)}?scope=${scope}`),
        { method: 'DELETE' }
      );
      if (!res.ok) return { ok: false, error: res.error };

      setMessagesByConv((prev) => {
        const list = prev[conversationId] ?? [];
        if (scope === 'me') {
          return { ...prev, [conversationId]: list.filter((m) => m.id !== messageId) };
        }
        return {
          ...prev,
          [conversationId]: list.map((m) =>
            m.id === messageId
              ? res.data.message || {
                  ...m,
                  body: '',
                  attachments: [],
                  deletedForEveryone: true,
                  canEdit: false,
                  canDeleteForEveryone: false,
                }
              : m
          ),
        };
      });
      void refreshConversations(undefined, undefined, { silent: true });
      if (scope === 'everyone') {
        realtime.sendChatNudge(conversationId);
      }
      return { ok: true };
    },
    [apiUrl, refreshConversations, realtime]
  );

  const toggleReaction = useCallback(
    async (
      conversationId: string,
      messageId: string,
      emoji: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const res = await apiJson<{ action: string; reactions: MessageReactionSummary[] }>(
        apiUrl(`/api/messaging/messages/${encodeURIComponent(messageId)}/reactions`),
        {
          method: 'POST',
          body: JSON.stringify({ emoji }),
        }
      );
      if (!res.ok) return { ok: false, error: res.error };
      setMessagesByConv((prev) => {
        const list = prev[conversationId];
        if (!list) return prev;
        return {
          ...prev,
          [conversationId]: list.map((m) =>
            m.id === messageId ? { ...m, reactions: res.data.reactions } : m
          ),
        };
      });
      realtime.sendChatNudge(conversationId);
      return { ok: true };
    },
    [apiUrl, realtime]
  );

  const updateConversation = useCallback(
    async (
      conversationId: string,
      patch: {
        title?: string;
        description?: string;
        avatarUrl?: string | null;
        inviteEnabled?: boolean;
        rotateInviteCode?: boolean;
        pinned?: boolean;
        muted?: boolean;
        mutedUntil?: string | null;
        archived?: boolean;
        markedUnread?: boolean;
        notificationLevel?: ConversationNotificationLevel;
        deleteLocally?: boolean;
      }
    ): Promise<{ ok: boolean; conversation?: ConversationView; error?: string }> => {
      const res = await apiJson<{ conversation: ConversationView; deletedLocally?: boolean }>(
        apiUrl(`/api/messaging/conversations/${encodeURIComponent(conversationId)}`),
        {
          method: 'PATCH',
          body: JSON.stringify(patch),
        }
      );
      if (!res.ok) return { ok: false, error: res.error };
      if (patch.deleteLocally) {
        setConversations((prev) => prev.filter((c) => c.id !== conversationId));
        setMessagesByConv((prev) => {
          const next = { ...prev };
          delete next[conversationId];
          return next;
        });
        if (activeConvIdRef.current === conversationId) {
          setActiveConversationId(null);
        }
      }
      await refreshConversations(undefined, undefined, { silent: true });
      return { ok: true, conversation: res.data.conversation };
    },
    [apiUrl, refreshConversations, setActiveConversationId]
  );

  const ensurePeerUserId = useCallback(
    async (rawId?: string, username?: string): Promise<string | undefined> => {
      const cached = rawId ? firestorePeersByIdRef.current.get(rawId) : undefined;
      let entry = cached;
      if (!entry && username) {
        entry = (await lookupPublicDirectoryUserByUsername(username)) ?? undefined;
      }
      if (!entry) return rawId;
      const ensured = await apiJson<{ ok: boolean; userId: string; username: string }>(
        apiUrl('/api/profiles/ensure-peer'),
        {
          method: 'POST',
          body: JSON.stringify({
            userId: entry.uid,
            username: entry.username,
            displayUsername: entry.displayUsername,
            displayName: entry.displayName,
            avatarUrl: entry.avatarUrl || null,
            professionalTitle: entry.professionalTitle || '',
            bio: entry.bio || '',
            allowFriendRequests: entry.allowFriendRequests,
            allowDirectMessages: entry.allowDirectMessages,
          }),
        }
      );
      return ensured.ok && ensured.data.userId ? ensured.data.userId : rawId;
    },
    [apiUrl]
  );

  const createDirectConversation = useCallback(
    async (payload: {
      participantId?: string;
      participantUsername?: string;
    }): Promise<{ ok: boolean; conversation?: ConversationView; error?: string }> => {
      const resolvedId = await ensurePeerUserId(payload.participantId, payload.participantUsername);
      let res = await apiJson<{ conversation: ConversationView; created: boolean }>(
        apiUrl('/api/messaging/conversations'),
        {
          method: 'POST',
          body: JSON.stringify({
            type: 'direct',
            participantIds: resolvedId ? [resolvedId] : undefined,
            participantUsername: payload.participantUsername,
          }),
        }
      );
      if (!res.ok && res.status === 404 && payload.participantUsername) {
        const retryId = await ensurePeerUserId(payload.participantId, payload.participantUsername);
        if (retryId) {
          res = await apiJson<{ conversation: ConversationView; created: boolean }>(
            apiUrl('/api/messaging/conversations'),
            {
              method: 'POST',
              body: JSON.stringify({
                type: 'direct',
                participantIds: [retryId],
                participantUsername: payload.participantUsername,
              }),
            }
          );
        }
      }
      if (!res.ok) return { ok: false, error: res.error };
      await refreshConversations(undefined, undefined, { silent: true });
      setActiveConversationId(res.data.conversation.id);
      return { ok: true, conversation: res.data.conversation };
    },
    [apiUrl, ensurePeerUserId, refreshConversations, setActiveConversationId]
  );

  const createGroupConversation = useCallback(
    async (payload: {
      title: string;
      description?: string;
      participantIds: string[];
      avatarUrl?: string | null;
    }): Promise<{ ok: boolean; conversation?: ConversationView; error?: string }> => {
      const resolvedIds = await Promise.all(
        payload.participantIds.map(async (id) => (await ensurePeerUserId(id)) || id)
      );
      const res = await apiJson<{ conversation: ConversationView }>(apiUrl('/api/messaging/conversations'), {
        method: 'POST',
        body: JSON.stringify({
          type: 'group',
          title: payload.title,
          description: payload.description,
          participantIds: resolvedIds,
          avatarUrl: payload.avatarUrl ?? null,
        }),
      });
      if (!res.ok) return { ok: false, error: res.error };
      await refreshConversations(undefined, undefined, { silent: true });
      setActiveConversationId(res.data.conversation.id);
      return { ok: true, conversation: res.data.conversation };
    },
    [apiUrl, ensurePeerUserId, refreshConversations, setActiveConversationId]
  );

  const joinGroupByInvite = useCallback(
    async (inviteCode: string): Promise<{ ok: boolean; conversation?: ConversationView; error?: string }> => {
      const res = await apiJson<{ conversation: ConversationView }>(apiUrl('/api/messaging/conversations/join'), {
        method: 'POST',
        body: JSON.stringify({ inviteCode }),
      });
      if (!res.ok) return { ok: false, error: res.error };
      await refreshConversations(undefined, undefined, { silent: true });
      setActiveConversationId(res.data.conversation.id);
      return { ok: true, conversation: res.data.conversation };
    },
    [apiUrl, refreshConversations, setActiveConversationId]
  );

  const addMembers = useCallback(
    async (conversationId: string, userIds: string[]) => {
      const res = await apiJson<{ conversation: ConversationView }>(
        apiUrl(`/api/messaging/conversations/${encodeURIComponent(conversationId)}/members`),
        {
          method: 'POST',
          body: JSON.stringify({ userIds }),
        }
      );
      if (!res.ok) return { ok: false, error: res.error };
      await refreshConversations(undefined, undefined, { silent: true });
      await loadMessages(conversationId, { silent: true });
      return { ok: true, conversation: res.data.conversation };
    },
    [apiUrl, loadMessages, refreshConversations]
  );

  const updateMemberRole = useCallback(
    async (conversationId: string, targetUserId: string, role: ConversationMemberRole) => {
      const res = await apiJson<{ conversation: ConversationView }>(
        apiUrl(`/api/messaging/conversations/${encodeURIComponent(conversationId)}/members/${encodeURIComponent(targetUserId)}`),
        {
          method: 'PATCH',
          body: JSON.stringify({ role }),
        }
      );
      if (!res.ok) return { ok: false, error: res.error };
      await refreshConversations(undefined, undefined, { silent: true });
      return { ok: true, conversation: res.data.conversation };
    },
    [apiUrl, refreshConversations]
  );

  const removeOrLeaveMember = useCallback(
    async (conversationId: string, targetUserId: string | 'me') => {
      const res = await apiJson<{ ok: boolean; leftSelf: boolean }>(
        apiUrl(`/api/messaging/conversations/${encodeURIComponent(conversationId)}/members/${encodeURIComponent(targetUserId)}`),
        { method: 'DELETE' }
      );
      if (!res.ok) return { ok: false, error: res.error };
      if (res.data.leftSelf) {
        setConversations((prev) => prev.filter((c) => c.id !== conversationId));
        if (activeConvIdRef.current === conversationId) setActiveConversationId(null);
      } else {
        await loadMessages(conversationId, { silent: true });
      }
      await refreshConversations(undefined, undefined, { silent: true });
      return { ok: true, leftSelf: res.data.leftSelf };
    },
    [apiUrl, loadMessages, refreshConversations, setActiveConversationId]
  );

  const searchDirectory = useCallback(async (q: string): Promise<MessagingDirectoryUser[]> => {
    const [res, fsEntries] = await Promise.all([
      apiJson<{ users: MessagingDirectoryUser[] }>(
        apiUrl(`/api/messaging/users?q=${encodeURIComponent(q)}`)
      ),
      searchPublicDirectoryUsers(q, null),
    ]);
    const list: MessagingDirectoryUser[] = res.ok ? [...res.data.users] : [];
    const seenHandles = new Set(list.map((u) => u.username.toLowerCase()));
    const selfHandle = auth.user?.username?.toLowerCase();

    for (const fsUser of fsEntries) {
      const handle = fsUser.username.toLowerCase();
      if (selfHandle && handle === selfHandle) continue;
      if (seenHandles.has(handle)) continue;
      const mappedId = `usr-fb-${fsUser.uid.slice(0, 28)}`;
      firestorePeersByIdRef.current.set(mappedId, fsUser);
      seenHandles.add(handle);
      list.push({
        userId: mappedId,
        username: fsUser.username,
        displayUsername: fsUser.displayUsername || fsUser.username,
        displayName: fsUser.displayName || fsUser.displayUsername || fsUser.username,
        avatarUrl: fsUser.avatarUrl || null,
        professionalTitle: fsUser.professionalTitle || '',
        canMessage: true,
        isOnline: false,
        goldBadge: Boolean(fsUser.goldBadge),
      });
    }
    return list.slice(0, 30);
  }, [apiUrl, auth.user?.username]);

  const searchMessages = useCallback(
    async (params: {
      q: string;
      conversationId?: string;
      limit?: number;
      offset?: number;
    }): Promise<{ results: MessageSearchHit[]; hasMore: boolean; error?: string }> => {
      const qs = new URLSearchParams({
        q: params.q,
        limit: String(params.limit ?? 25),
        offset: String(params.offset ?? 0),
      });
      if (params.conversationId) qs.set('conversationId', params.conversationId);
      const res = await apiJson<{ results: MessageSearchHit[]; hasMore: boolean }>(
        apiUrl(`/api/messaging/search?${qs.toString()}`)
      );
      if (!res.ok) return { results: [], hasMore: false, error: res.error };
      return res.data;
    },
    [apiUrl]
  );

  const uploadAttachment = useCallback(
    async (
      conversationId: string,
      file: File,
      onProgress: (percent: number) => void,
      registerAbort: (abortFn: () => void) => void
    ): Promise<{ ok: boolean; attachment?: MessageAttachmentRecord; error?: string; aborted?: boolean }> => {
      const intent = await apiJson<{
        attachmentId: string;
        uploadToken: string;
        uploadUrl: string;
      }>(apiUrl('/api/messaging/attachments/upload-intent'), {
        method: 'POST',
        body: JSON.stringify({ conversationId, fileName: file.name }),
      });
      if (!intent.ok) {
        return { ok: false, error: intent.error };
      }

      let dataUrl = '';
      try {
        dataUrl = await fileToDataUrl(file);
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed to read file.' };
      }

      return new Promise((resolve) => {
        const xhr = new XMLHttpRequest();
        registerAbort(() => xhr.abort());
        xhr.open('POST', apiUrl(intent.data.uploadUrl), true);
        xhr.withCredentials = true;
        const headers = apiHeaders(true);
        for (const [k, v] of Object.entries(headers)) {
          xhr.setRequestHeader(k, v);
        }
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable && ev.total > 0) {
            onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
          }
        };
        xhr.onload = () => {
          let body: { attachment?: MessageAttachmentRecord; error?: string } = {};
          try {
            body = JSON.parse(xhr.responseText || '{}');
          } catch {
            // ignore
          }
          if (xhr.status >= 200 && xhr.status < 300 && body.attachment) {
            onProgress(100);
            resolve({ ok: true, attachment: body.attachment });
          } else {
            resolve({ ok: false, error: body.error || 'Upload rejected by server.' });
          }
        };
        xhr.onerror = () => resolve({ ok: false, error: 'Upload failed due to network error.' });
        xhr.onabort = () => resolve({ ok: false, error: 'Upload cancelled.', aborted: true });
        xhr.send(JSON.stringify({ uploadToken: intent.data.uploadToken, dataUrl }));
      });
    },
    []
  );

  const sendTypingSignal = useCallback(
    (conversationId: string, isTyping: boolean) => {
      const now = Date.now();
      const last = lastTypingSentRef.current[conversationId] ?? 0;
      if (isTyping && now - last < 600) return;
      lastTypingSentRef.current[conversationId] = now;
      realtime.sendConversationTyping(conversationId, isTyping);
    },
    [realtime]
  );

  const submitReport = useCallback(
    async (payload: {
      conversationId: string;
      messageId?: string | null;
      reportedUserId?: string | null;
      reason: string;
      details?: string;
    }) => {
      const res = await apiJson<{ ok: boolean }>(apiUrl('/api/messaging/reports'), {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res.ok) return { ok: false, error: res.error };
      return { ok: true };
    },
    [apiUrl]
  );

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) ?? null;

  return (
    <MessagingContext.Provider
      value={{
        conversations,
        totalUnread,
        inboxFilter,
        setInboxFilter,
        activeConversationId,
        setActiveConversationId,
        activeConversation,
        messagesByConv,
        hasMoreOlderByConv,
        typingByConv,
        presenceByUserId,
        notifications,
        notificationsUnread,
        preferences,
        drafts,
        loadingConversations,
        loadingMessages,
        loadingOlder,
        error,
        clearError,
        isOffline,
        wsConnected: realtime.connected,
        refreshConversations,
        loadConversationById,
        loadMessages,
        sendMessage,
        editMessage,
        deleteMessage,
        toggleReaction,
        markRead,
        updateConversation,
        createDirectConversation,
        createGroupConversation,
        joinGroupByInvite,
        addMembers,
        updateMemberRole,
        removeOrLeaveMember,
        searchDirectory,
        searchMessages,
        uploadAttachment,
        setDraft,
        sendTypingSignal,
        refreshNotifications,
        markNotificationsRead,
        updatePreferences,
        submitReport,
      }}
    >
      {children}
    </MessagingContext.Provider>
  );
}

export function useMessaging(): MessagingContextValue {
  const ctx = useContext(MessagingContext);
  if (!ctx) throw new Error('useMessaging must be used inside MessagingProvider');
  return ctx;
}
