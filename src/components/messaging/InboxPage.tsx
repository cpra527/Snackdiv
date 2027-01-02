import { useEffect, useMemo, useState } from 'react';
import { MotionConfig } from 'motion/react';
import type { ChatMessageView, MessageAttachmentRecord, MessageSearchHit } from '../../types/messaging';
import { useAuth } from '../../contexts/AuthContext';
import { useMessaging } from '../../contexts/MessagingContext';
import { ConversationHeader } from './ConversationHeader';
import { ConversationList } from './ConversationList';
import { EmptyState } from './EmptyState';
import { ForwardModal } from './ForwardModal';
import { GroupDetails } from './GroupDetails';
import { MediaViewer } from './MediaViewer';
import { MessageComposer } from './MessageComposer';
import { MessageSearch } from './MessageSearch';
import { MessageTimeline } from './MessageTimeline';
import { MessagingSettingsModal } from './MessagingSettingsModal';
import { NewConversationModal, type NewConversationTab } from './NewConversationModal';
import { NotificationsPanel } from './NotificationsPanel';
import { ReportModal } from './ReportModal';
import {
  PULL_THRESHOLD_PX,
  TRESSLE_PULL_EVENT,
  type PullStateDetail,
} from '../PullToRefresh';

interface InboxPageProps {
  initialConversationId?: string | null;
  onConversationUrlChange?: (conversationId: string | null) => void;
  onRequestSignIn: () => void;
  onViewProfile?: (username: string) => void;
}

export function InboxPage({
  initialConversationId,
  onConversationUrlChange,
  onRequestSignIn,
  onViewProfile,
}: InboxPageProps) {
  const auth = useAuth();
  const msg = useMessaging();
  const currentUserId = auth.authenticated && auth.user?.id ? auth.user.id : null;

  const [inboxSearch, setInboxSearch] = useState('');
  const [newConvTab, setNewConvTab] = useState<NewConversationTab | null>(null);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [convSearchOpen, setConvSearchOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessageView | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessageView | null>(null);
  const [forwardMsg, setForwardMsg] = useState<ChatMessageView | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    title: string;
    messageId?: string | null;
    reportedUserId?: string | null;
  } | null>(null);
  const [viewerAttachmentId, setViewerAttachmentId] = useState<string | null>(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const [pullState, setPullState] = useState<PullStateDetail>({
    pullPx: 0,
    refreshing: false,
    pulling: false,
    threshold: PULL_THRESHOLD_PX,
  });

  useEffect(() => {
    const handlePull = (ev: Event) => {
      const detail = (ev as CustomEvent<PullStateDetail>).detail;
      if (detail) setPullState(detail);
    };
    window.addEventListener(TRESSLE_PULL_EVENT, handlePull);
    return () => window.removeEventListener(TRESSLE_PULL_EVENT, handlePull);
  }, []);

  const activeId = msg.activeConversationId;
  const activeConv = msg.activeConversation;
  const activeMessages = activeId ? msg.messagesByConv[activeId] ?? [] : [];

  // Open initial conversation from URL if provided
  useEffect(() => {
    if (!currentUserId || !initialConversationId) return;
    if (msg.activeConversationId !== initialConversationId) {
      msg.setActiveConversationId(initialConversationId);
      void msg.loadConversationById(initialConversationId);
    }
  }, [currentUserId, initialConversationId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load messages & mark read whenever active conversation changes
  useEffect(() => {
    if (!currentUserId || !activeId) return;
    setReplyTo(null);
    setEditingMsg(null);
    void msg.loadMessages(activeId).then((loaded) => {
      const last = loaded[loaded.length - 1];
      void msg.markRead(activeId, last?.id);
    });
  }, [currentUserId, activeId]); // eslint-disable-line react-hooks/exhaustive-deps

  const mediaViewerItems = useMemo<MessageAttachmentRecord[]>(() => {
    const out: MessageAttachmentRecord[] = [];
    for (const m of activeMessages) {
      if (m.deletedForEveryone) continue;
      for (const a of m.attachments) {
        if (a.mediaType === 'image' || a.mediaType === 'video') out.push(a);
      }
    }
    return out;
  }, [activeMessages]);

  const handleSelectConversation = (id: string) => {
    msg.setActiveConversationId(id);
    onConversationUrlChange?.(id);
  };

  const handleBackMobile = () => {
    msg.setActiveConversationId(null);
    onConversationUrlChange?.(null);
  };

  useEffect(() => {
    const onConsumeBack = (ev: Event) => {
      if (ev.defaultPrevented) return;
      if (viewerAttachmentId) {
        ev.preventDefault();
        setViewerAttachmentId(null);
        return;
      }
      if (reportTarget) {
        ev.preventDefault();
        setReportTarget(null);
        return;
      }
      if (forwardMsg) {
        ev.preventDefault();
        setForwardMsg(null);
        return;
      }
      if (notificationsOpen) {
        ev.preventDefault();
        setNotificationsOpen(false);
        return;
      }
      if (settingsOpen) {
        ev.preventDefault();
        setSettingsOpen(false);
        return;
      }
      if (detailsOpen) {
        ev.preventDefault();
        setDetailsOpen(false);
        return;
      }
      if (convSearchOpen || globalSearchOpen) {
        ev.preventDefault();
        setConvSearchOpen(false);
        setGlobalSearchOpen(false);
        return;
      }
      if (newConvTab) {
        ev.preventDefault();
        setNewConvTab(null);
        return;
      }
      if (typeof window !== 'undefined' && window.innerWidth < 768 && activeId) {
        ev.preventDefault();
        msg.setActiveConversationId(null);
        onConversationUrlChange?.(null);
      }
    };
    window.addEventListener('tressle:consume-back', onConsumeBack);
    return () => window.removeEventListener('tressle:consume-back', onConsumeBack);
  }, [
    viewerAttachmentId,
    reportTarget,
    forwardMsg,
    notificationsOpen,
    settingsOpen,
    detailsOpen,
    convSearchOpen,
    globalSearchOpen,
    newConvTab,
    activeId,
    msg,
    onConversationUrlChange,
  ]);

  const highlightTemporarily = (messageId: string) => {
    setHighlightedMsgId(messageId);
    window.setTimeout(() => {
      setHighlightedMsgId((cur) => (cur === messageId ? null : cur));
    }, 2200);
  };

  const handleJumpToMessage = (messageId: string) => {
    if (activeMessages.some((m) => m.id === messageId)) {
      highlightTemporarily(messageId);
    }
  };

  const handleJumpToSearchHit = async (hit: MessageSearchHit) => {
    if (hit.conversationId !== activeId) {
      msg.setActiveConversationId(hit.conversationId);
      onConversationUrlChange?.(hit.conversationId);
      await msg.loadConversationById(hit.conversationId);
    }
    await msg.loadMessages(hit.conversationId, { aroundSeq: hit.seq, limit: 35 });
    highlightTemporarily(hit.messageId);
  };

  if (!currentUserId) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="flex min-h-[70vh] w-full flex-col bg-[#000000]">
          <EmptyState variant="guest" onSignIn={onRequestSignIn} />
        </div>
      </MotionConfig>
    );
  }

  const peerId = activeConv?.directPeer?.userId;
  const peerOnline =
    peerId && peerId in msg.presenceByUserId
      ? msg.presenceByUserId[peerId]
      : activeConv?.directPeer?.online;

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="mx-auto flex h-[calc(100dvh-76px)] w-full max-w-6xl overflow-hidden bg-[#000000] md:my-2 md:h-[calc(100dvh-96px)] md:rounded-2xl"
        style={{
          transform: pullState.pullPx > 0 ? `translate3d(0, ${pullState.pullPx}px, 0)` : 'none',
          transition: pullState.pulling ? 'none' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {/* Left pane: Inbox list (full width on mobile when no active chat) */}
        <aside
          className={`w-full shrink-0 md:flex md:w-[340px] md:flex-col lg:w-[360px] ${
            activeId ? 'hidden md:flex' : 'flex flex-col'
          }`}
        >
          <ConversationList
            conversations={msg.conversations}
            currentUserId={currentUserId}
            activeConversationId={activeId}
            filter={msg.inboxFilter}
            searchQuery={inboxSearch}
            loading={msg.loadingConversations}
            error={msg.error}
            isOffline={msg.isOffline}
            notificationsUnread={msg.notificationsUnread}
            presenceByUserId={msg.presenceByUserId}
            onFilterChange={msg.setInboxFilter}
            onSearchQueryChange={setInboxSearch}
            onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
            onSelectConversation={handleSelectConversation}
            onNewDirect={() => setNewConvTab('direct')}
            onNewGroup={() => setNewConvTab('group')}
            onOpenNotifications={() => {
              void msg.refreshNotifications();
              setNotificationsOpen(true);
            }}
            onOpenSettings={() => setSettingsOpen(true)}
            onRetryLoad={() => {
              msg.clearError();
              void msg.refreshConversations();
            }}
            onRefresh={async () => {
              msg.clearError();
              await Promise.all([
                msg.refreshConversations(),
                msg.refreshNotifications(),
              ]);
            }}
            onTogglePin={(c) => void msg.updateConversation(c.id, { pinned: !c.isPinned })}
            onToggleMute={(c) => void msg.updateConversation(c.id, { muted: !c.isMuted })}
            onToggleArchive={(c) => void msg.updateConversation(c.id, { archived: !c.isArchived })}
            onToggleUnread={(c) =>
              c.unreadCount > 0
                ? void msg.markRead(c.id)
                : void msg.updateConversation(c.id, { markedUnread: true })
            }
            onDeleteLocal={(c) => void msg.updateConversation(c.id, { deleteLocally: true })}
          />
        </aside>

        {/* Right pane: Active conversation */}
        <main
          className={`min-w-0 flex-1 flex-col bg-[#000000] ${
            activeId ? 'flex' : 'hidden md:flex'
          }`}
        >
          {activeConv ? (
            <>
              <ConversationHeader
                conversation={activeConv}
                peerOnline={peerOnline}
                onBackMobile={handleBackMobile}
                onToggleSearch={() => setConvSearchOpen(true)}
                onOpenDetails={() => setDetailsOpen(true)}
              />

              <MessageTimeline
                conversationId={activeConv.id}
                messages={activeMessages}
                currentUserId={currentUserId}
                isGroup={activeConv.type === 'group'}
                loading={Boolean(msg.loadingMessages[activeConv.id])}
                loadingOlder={Boolean(msg.loadingOlder[activeConv.id])}
                hasMoreOlder={Boolean(msg.hasMoreOlderByConv[activeConv.id])}
                typingUsers={msg.typingByConv[activeConv.id] ?? []}
                highlightedMessageId={highlightedMsgId}
                onLoadOlder={async () => {
                  const oldest = activeMessages.find((m) => m.seq > 0);
                  if (oldest) {
                    await msg.loadMessages(activeConv.id, { beforeSeq: oldest.seq, limit: 35 });
                  }
                }}
                onReply={(m) => {
                  setEditingMsg(null);
                  setReplyTo(m);
                }}
                onEdit={(m) => {
                  setReplyTo(null);
                  setEditingMsg(m);
                }}
                onReact={(messageId, emoji) =>
                  void msg.toggleReaction(activeConv.id, messageId, emoji)
                }
                onForward={(m) => setForwardMsg(m)}
                onReport={(m) =>
                  setReportTarget({
                    title: 'Report message',
                    messageId: m.id,
                    reportedUserId: m.senderId,
                  })
                }
                onDelete={(m, scope) => void msg.deleteMessage(activeConv.id, m.id, scope)}
                onRetry={(m) =>
                  void msg.sendMessage({
                    conversationId: activeConv.id,
                    body: m.body,
                    replyToMessageId: m.replyToMessageId,
                    attachments: m.attachments,
                    retryKey: m.clientIdempotencyKey,
                  })
                }
                onJumpToMessage={handleJumpToMessage}
                onOpenViewer={(attId) => setViewerAttachmentId(attId)}
              />

              <MessageComposer
                conversationId={activeConv.id}
                currentUserId={currentUserId}
                draft={msg.drafts[activeConv.id] ?? ''}
                disabled={!activeConv.canSend}
                disabledReason={
                  activeConv.blockedByMe || activeConv.blockedMe
                    ? 'Messaging is unavailable because a user block is active.'
                    : 'You cannot send messages in this conversation.'
                }
                replyTo={replyTo}
                editingMessage={editingMsg}
                onDraftChange={(txt) => msg.setDraft(activeConv.id, txt)}
                onTyping={(isTyping) => msg.sendTypingSignal(activeConv.id, isTyping)}
                onCancelReply={() => setReplyTo(null)}
                onCancelEdit={() => setEditingMsg(null)}
                onSend={(payload) =>
                  msg.sendMessage({
                    conversationId: activeConv.id,
                    body: payload.body,
                    attachments: payload.attachments,
                    replyToMessageId: payload.replyToMessageId,
                  })
                }
                onSaveEdit={(messageId, body) => msg.editMessage(messageId, body)}
                onUploadFile={(file, onProgress, registerAbort) =>
                  msg.uploadAttachment(activeConv.id, file, onProgress, registerAbort)
                }
              />
            </>
          ) : (
            <EmptyState
              variant="select-chat"
              onStartDirect={() => setNewConvTab('direct')}
              onNewGroup={() => setNewConvTab('group')}
            />
          )}
        </main>
      </div>

      {/* Modals & drawers */}
      {newConvTab && (
        <NewConversationModal
          initialTab={newConvTab}
          onClose={() => setNewConvTab(null)}
          onSearchUsers={msg.searchDirectory}
          onCreateDirect={async (user) => {
            const res = await msg.createDirectConversation({
              participantId: user.userId,
              participantUsername: user.username,
            });
            if (res.ok && res.conversation) {
              onConversationUrlChange?.(res.conversation.id);
            }
            return res;
          }}
          onCreateGroup={async (payload) => {
            const res = await msg.createGroupConversation(payload);
            if (res.ok && res.conversation) {
              onConversationUrlChange?.(res.conversation.id);
            }
            return res;
          }}
          onJoinInvite={async (code) => {
            const res = await msg.joinGroupByInvite(code);
            if (res.ok && res.conversation) {
              onConversationUrlChange?.(res.conversation.id);
            }
            return res;
          }}
        />
      )}

      {(globalSearchOpen || convSearchOpen) && (
        <MessageSearch
          conversationId={convSearchOpen && activeConv ? activeConv.id : undefined}
          title={convSearchOpen ? 'Search in conversation' : 'Search all messages'}
          onSearch={msg.searchMessages}
          onJumpToHit={(hit) => void handleJumpToSearchHit(hit)}
          onClose={() => {
            setGlobalSearchOpen(false);
            setConvSearchOpen(false);
          }}
        />
      )}

      {detailsOpen && activeConv && (
        <GroupDetails
          conversation={activeConv}
          currentUserId={currentUserId}
          onClose={() => setDetailsOpen(false)}
          onUpdateConversation={(patch) => msg.updateConversation(activeConv.id, patch)}
          onSearchUsers={msg.searchDirectory}
          onAddMembers={(userIds) => msg.addMembers(activeConv.id, userIds)}
          onUpdateRole={(targetId, role) => msg.updateMemberRole(activeConv.id, targetId, role)}
          onRemoveOrLeave={(targetId) => msg.removeOrLeaveMember(activeConv.id, targetId)}
          onReportConversation={() => {
            setDetailsOpen(false);
            setReportTarget({
              title: 'Report conversation',
              reportedUserId: activeConv.directPeer?.userId ?? null,
            });
          }}
          onViewProfile={onViewProfile}
        />
      )}

      {settingsOpen && (
        <MessagingSettingsModal
          preferences={msg.preferences}
          onSave={msg.updatePreferences}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {notificationsOpen && (
        <NotificationsPanel
          notifications={msg.notifications}
          onMarkRead={(id) => void msg.markNotificationsRead(id)}
          onOpenConversation={handleSelectConversation}
          onClose={() => setNotificationsOpen(false)}
        />
      )}

      {forwardMsg && (
        <ForwardModal
          conversations={msg.conversations.filter((c) => c.id !== forwardMsg.conversationId)}
          onSelectTarget={async (targetConvId) => {
            const res = await msg.sendMessage({
              conversationId: targetConvId,
              body: forwardMsg.body,
              forwardedFromMessageId: forwardMsg.id,
            });
            if (res.ok) handleSelectConversation(targetConvId);
            return res;
          }}
          onClose={() => setForwardMsg(null)}
        />
      )}

      {reportTarget && activeConv && (
        <ReportModal
          title={reportTarget.title}
          onSubmit={(reason, details) =>
            msg.submitReport({
              conversationId: activeConv.id,
              messageId: reportTarget.messageId ?? null,
              reportedUserId: reportTarget.reportedUserId ?? null,
              reason,
              details,
            })
          }
          onClose={() => setReportTarget(null)}
        />
      )}

      {viewerAttachmentId && mediaViewerItems.length > 0 && (
        <MediaViewer
          items={mediaViewerItems}
          initialAttachmentId={viewerAttachmentId}
          userId={currentUserId}
          onClose={() => setViewerAttachmentId(null)}
        />
      )}
    </MotionConfig>
  );
}
