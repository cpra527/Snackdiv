import { useEffect, useRef, useState } from 'react';
import { Pencil, Send, Smile, X } from 'lucide-react';
import type { ChatMessageView, MessageAttachmentRecord } from '../../types/messaging';
import type { StagedAttachmentUpload } from '../../contexts/MessagingContext';
import { AttachmentPicker } from './AttachmentPicker';
import { EmojiPicker } from './EmojiPicker';
import { ReplyPreview } from './ReplyPreview';
import { UploadProgress } from './UploadProgress';

const MAX_MESSAGE_CHARS = 4000;
const MAX_ATTACHMENTS = 5;

function dataUrlToFile(dataUrl: string, mimeType: string, fileName: string): File | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx < 0) return null;
    const raw = atob(dataUrl.slice(commaIdx + 1));
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) {
      bytes[i] = raw.charCodeAt(i);
    }
    return new File([bytes], fileName || `keyboard-${Date.now()}.gif`, {
      type: mimeType || 'image/gif',
    });
  } catch {
    return null;
  }
}

interface MessageComposerProps {
  conversationId: string;
  currentUserId?: string | null;
  draft: string;
  disabled: boolean;
  disabledReason?: string;
  replyTo: ChatMessageView | null;
  editingMessage: ChatMessageView | null;
  onDraftChange: (text: string) => void;
  onTyping: (isTyping: boolean) => void;
  onCancelReply: () => void;
  onCancelEdit: () => void;
  onSend: (payload: {
    body: string;
    attachments: MessageAttachmentRecord[];
    replyToMessageId?: string | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  onSaveEdit: (messageId: string, body: string) => Promise<{ ok: boolean; error?: string }>;
  onUploadFile: (
    file: File,
    onProgress: (percent: number) => void,
    registerAbort: (abortFn: () => void) => void
  ) => Promise<{ ok: boolean; attachment?: MessageAttachmentRecord; error?: string; aborted?: boolean }>;
}

export function MessageComposer({
  conversationId,
  currentUserId,
  draft,
  disabled,
  disabledReason,
  replyTo,
  editingMessage,
  onDraftChange,
  onTyping,
  onCancelReply,
  onCancelEdit,
  onSend,
  onSaveEdit,
  onUploadFile,
}: MessageComposerProps) {
  const [text, setText] = useState(draft);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [uploads, setUploads] = useState<StagedAttachmentUpload[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortersRef = useRef<Map<string, () => void>>(new Map());
  const typingTimeoutRef = useRef<number | null>(null);
  const handleFilesSelectedRef = useRef<(files: File[]) => void>(() => {});

  // Sync draft when switching conversation
  useEffect(() => {
    if (editingMessage) {
      setText(editingMessage.body);
      textareaRef.current?.focus();
    } else {
      setText(draft);
    }
    setLocalError(null);
  }, [conversationId, editingMessage]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reset staged uploads when switching conversations
  useEffect(() => {
    return () => {
      for (const abort of abortersRef.current.values()) abort();
      abortersRef.current.clear();
    };
  }, [conversationId]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(144, Math.max(44, el.scrollHeight))}px`;
  }, [text]);

  const emitTypingDebounced = (val: string) => {
    if (disabled || editingMessage) return;
    if (val.trim()) {
      onTyping(true);
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = window.setTimeout(() => {
        onTyping(false);
      }, 4500);
    } else {
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
      onTyping(false);
    }
  };

  const handleChange = (val: string) => {
    const clipped = val.slice(0, MAX_MESSAGE_CHARS);
    setText(clipped);
    setLocalError(null);
    if (!editingMessage) {
      onDraftChange(clipped);
    }
    emitTypingDebounced(clipped);
  };

  const runUpload = async (localId: string, file: File) => {
    setUploads((prev) =>
      prev.map((u) => (u.localId === localId ? { ...u, status: 'uploading', progress: 0, error: undefined } : u))
    );
    const res = await onUploadFile(
      file,
      (percent) => {
        setUploads((prev) => prev.map((u) => (u.localId === localId ? { ...u, progress: percent } : u)));
      },
      (abortFn) => {
        abortersRef.current.set(localId, abortFn);
      }
    );
    abortersRef.current.delete(localId);
    if (res.aborted) {
      setUploads((prev) => prev.filter((u) => u.localId !== localId));
      return;
    }
    if (!res.ok || !res.attachment) {
      setUploads((prev) =>
        prev.map((u) =>
          u.localId === localId
            ? { ...u, status: 'failed', error: res.error || 'Upload failed' }
            : u
        )
      );
      return;
    }
    setUploads((prev) =>
      prev.map((u) =>
        u.localId === localId
          ? { ...u, status: 'ready', progress: 100, attachment: res.attachment }
          : u
      )
    );
  };

  const handleFilesSelected = (files: File[]) => {
    setLocalError(null);
    const room = MAX_ATTACHMENTS - uploads.length;
    if (room <= 0) {
      setLocalError(`You can attach up to ${MAX_ATTACHMENTS} files per message.`);
      return;
    }
    const chosen = files.slice(0, room);
    for (const file of chosen) {
      const localId = `up-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const mediaType: 'image' | 'video' | 'file' = file.type.startsWith('image/')
        ? 'image'
        : file.type.startsWith('video/')
        ? 'video'
        : 'file';
      const previewUrl = mediaType === 'image' ? URL.createObjectURL(file) : null;
      setUploads((prev) => [
        ...prev,
        {
          localId,
          fileName: file.name,
          mediaType,
          byteSize: file.size,
          previewUrl,
          status: 'uploading',
          progress: 0,
          file,
        },
      ]);
      void runUpload(localId, file);
    }
  };

  handleFilesSelectedRef.current = handleFilesSelected;

  // Receive GIFs and stickers inserted from Android built-in keyboards (Gboard, Samsung Keyboard)
  useEffect(() => {
    const onKeyboardMedia = (ev: Event) => {
      if (disabled || editingMessage) return;
      const custom = ev as CustomEvent<{
        dataUrl?: string;
        mimeType?: string;
        fileName?: string;
      }>;
      const { dataUrl, mimeType, fileName } = custom.detail ?? {};
      if (!dataUrl || typeof dataUrl !== 'string') return;
      const file = dataUrlToFile(
        dataUrl,
        typeof mimeType === 'string' && mimeType ? mimeType : 'image/gif',
        typeof fileName === 'string' && fileName ? fileName : `keyboard-${Date.now()}.gif`
      );
      if (file) {
        handleFilesSelectedRef.current([file]);
      }
    };
    window.addEventListener('tressle:keyboard-media', onKeyboardMedia);
    return () => {
      window.removeEventListener('tressle:keyboard-media', onKeyboardMedia);
    };
  }, [disabled, editingMessage]);

  const handleCancelOrRemove = (localId: string) => {
    const abort = abortersRef.current.get(localId);
    if (abort) abort();
    abortersRef.current.delete(localId);
    setUploads((prev) => {
      const target = prev.find((u) => u.localId === localId);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((u) => u.localId !== localId);
    });
  };

  const handleRetryUpload = (localId: string) => {
    const target = uploads.find((u) => u.localId === localId);
    if (target) void runUpload(localId, target.file);
  };

  const hasUploading = uploads.some((u) => u.status === 'uploading');
  const readyAttachments = uploads
    .filter((u) => u.status === 'ready' && u.attachment)
    .map((u) => u.attachment!);
  const canSubmit =
    !disabled &&
    !submitting &&
    !hasUploading &&
    (editingMessage ? text.trim().length > 0 : text.trim().length > 0 || readyAttachments.length > 0);

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setLocalError(null);
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    onTyping(false);

    if (editingMessage) {
      const res = await onSaveEdit(editingMessage.id, text.trim());
      setSubmitting(false);
      if (!res.ok) {
        setLocalError(res.error || 'Could not edit message.');
        return;
      }
      setText('');
      onCancelEdit();
      return;
    }

    const bodyToSend = text.trim();
    const attachmentsToSend = readyAttachments;
    const replyId = replyTo?.id ?? null;

    setText('');
    onDraftChange('');
    for (const u of uploads) {
      if (u.previewUrl) URL.revokeObjectURL(u.previewUrl);
    }
    setUploads([]);
    onCancelReply();

    const res = await onSend({
      body: bodyToSend,
      attachments: attachmentsToSend,
      replyToMessageId: replyId,
    });
    setSubmitting(false);
    if (!res.ok) {
      setLocalError(res.error || 'Failed to send message.');
    }
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      // Desktop: Enter sends; mobile touch keyboards insert newline safely via Shift/multiline
      const isTouch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
      if (!isTouch) {
        e.preventDefault();
        void handleSubmit();
      }
    }
    if (e.key === 'Escape') {
      if (emojiOpen) setEmojiOpen(false);
      else if (editingMessage) onCancelEdit();
      else if (replyTo) onCancelReply();
    }
  };

  return (
    <div className="shrink-0 border-t border-white/[0.08] bg-[#000000] pb-[env(safe-area-inset-bottom)]">
      {editingMessage && (
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.1] bg-[#000000] px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2 text-xs text-[#BDBDBD]">
            <Pencil className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate font-medium">Editing message</span>
          </div>
          <button
            type="button"
            onClick={() => {
              onCancelEdit();
              setText(draft);
            }}
            aria-label="Cancel edit"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#BDBDBD] hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {!editingMessage && replyTo && (
        <ReplyPreview
          reply={{
            id: replyTo.id,
            senderId: replyTo.senderId,
            senderName: replyTo.senderName,
            body: replyTo.body,
            messageType: replyTo.messageType,
            deletedForEveryone: replyTo.deletedForEveryone,
            hasAttachments: replyTo.attachments.length > 0,
          }}
          variant="composer"
          onCancel={onCancelReply}
        />
      )}

      {!editingMessage && (
        <UploadProgress
          items={uploads}
          onCancelOrRemove={handleCancelOrRemove}
          onRetry={handleRetryUpload}
        />
      )}

      {localError && (
        <div className="border-b border-[#BDBDBD]/20 bg-[#BDBDBD]/10 px-4 py-1.5 text-xs text-[#BDBDBD]">
          {localError}
        </div>
      )}

      {disabled ? (
        <div className="px-4 py-3.5 text-center text-xs text-[#BDBDBD]">
          {disabledReason || 'You cannot send messages in this conversation.'}
        </div>
      ) : (
        <div className="relative flex items-end gap-1.5 px-2.5 py-2.5 sm:px-4">
          {!editingMessage && (
            <AttachmentPicker
              disabled={hasUploading}
              userId={currentUserId}
              onFilesSelected={handleFilesSelected}
              onSendFavoriteGifUrl={(url) => {
                void onSend({
                  body: url,
                  attachments: [],
                  replyToMessageId: replyTo?.id ?? null,
                });
                onCancelReply();
              }}
            />
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => setEmojiOpen((v) => !v)}
              aria-label="Open emoji picker"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#BDBDBD] transition hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Smile className="h-[18px] w-[18px]" />
            </button>
            {emojiOpen && (
              <div className="absolute bottom-14 left-0 z-40">
                <EmojiPicker
                  onSelect={(emoji) => {
                    handleChange(text + emoji);
                    setEmojiOpen(false);
                    textareaRef.current?.focus();
                  }}
                  onClose={() => setEmojiOpen(false)}
                />
              </div>
            )}
          </div>

          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => handleChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={(e) => {
              if (disabled || editingMessage) return;
              const items = e.clipboardData?.items;
              if (!items) return;
              const mediaFiles: File[] = [];
              for (let i = 0; i < items.length; i += 1) {
                const item = items[i];
                if (item.kind === 'file' && (item.type.startsWith('image/') || item.type.startsWith('video/'))) {
                  const file = item.getAsFile();
                  if (file) mediaFiles.push(file);
                }
              }
              if (mediaFiles.length > 0) {
                e.preventDefault();
                handleFilesSelected(mediaFiles);
              }
            }}
            placeholder={editingMessage ? 'Edit your message...' : 'Message...'}
            aria-label="Message input"
            className="max-h-36 min-h-[44px] flex-1 resize-none rounded-2xl border border-white/[0.12] bg-[#000000] px-4 py-2.5 text-sm leading-relaxed text-white placeholder-[#BDBDBD] focus:border-[#BDBDBD] focus:outline-none"
          />

          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => void handleSubmit()}
            aria-label={editingMessage ? 'Save edited message' : 'Send message'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFFFFF] text-[#000000] transition hover:bg-[#BDBDBD]/90 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Send className="h-[18px] w-[18px]" />
          </button>
        </div>
      )}
    </div>
  );
}
