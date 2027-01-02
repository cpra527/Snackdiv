import { useEffect, useRef, useState } from 'react';
import {
  BadgeCheck,
  Heart,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Send,
  SmilePlus,
  Trash2,
  X,
} from 'lucide-react';
import type { PostMediaAttachment, PostReactionKey, PostReplyView } from '../../types/posts';
import { ReactionPicker, ReactionSummaryBar } from './ReactionPicker';
import { RichPostText } from './RichPostText';
import {
  createReplyRequest,
  deleteReplyRequest,
  fetchReplies,
  formatRelativeTime,
  reactToReply,
  readFileAsDataUrl,
  toggleReplyLike,
  uploadPostMedia,
} from './socialApi';

interface ReplyThreadProps {
  postId: string;
  isAuthenticated: boolean;
  onRequireAuth?: () => void;
  onMentionClick?: (username: string) => void;
  onHashtagClick?: (tag: string) => void;
  onRepliesCountChange?: (count: number) => void;
  onNotify?: (message: string) => void;
}

function updateReplyInTree(
  list: PostReplyView[],
  replyId: string,
  updater: (r: PostReplyView) => PostReplyView
): PostReplyView[] {
  return list.map((item) => {
    const next = item.id === replyId ? updater(item) : item;
    if (next.children && next.children.length > 0) {
      return { ...next, children: updateReplyInTree(next.children, replyId, updater) };
    }
    return next;
  });
}

function appendChildInTree(
  list: PostReplyView[],
  parentReplyId: string,
  child: PostReplyView
): PostReplyView[] {
  return list.map((item) => {
    if (item.id === parentReplyId) {
      return {
        ...item,
        repliesCount: item.repliesCount + 1,
        children: [...(item.children || []), child],
      };
    }
    if (item.children && item.children.length > 0) {
      return { ...item, children: appendChildInTree(item.children, parentReplyId, child) };
    }
    return item;
  });
}

function removeReplyFromTree(list: PostReplyView[], replyId: string): PostReplyView[] {
  return list
    .filter((item) => item.id !== replyId)
    .map((item) =>
      item.children && item.children.length > 0
        ? { ...item, children: removeReplyFromTree(item.children, replyId) }
        : item
    );
}

export function ReplyThread({
  postId,
  isAuthenticated,
  onRequireAuth,
  onMentionClick,
  onHashtagClick,
  onRepliesCountChange,
  onNotify,
}: ReplyThreadProps) {
  const [sort, setSort] = useState<'relevant' | 'newest' | 'oldest'>('relevant');
  const [replies, setReplies] = useState<PostReplyView[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [replyText, setReplyText] = useState('');
  const [replyMedia, setReplyMedia] = useState<PostMediaAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [replyTo, setReplyTo] = useState<{ id: string; username: string } | null>(null);
  const [openReactionReplyId, setOpenReactionReplyId] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);

  const load = async (offset = 0, append = false) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const res = await fetchReplies(postId, sort, 15, offset);
      setReplies((prev) => (append ? [...prev, ...res.replies] : res.replies));
      setTotal(res.total);
      setHasMore(res.hasMore);
      onRepliesCountChange?.(res.total);
    } catch {
      if (!append) setReplies([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    load(0, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId, sort]);

  const handleUploadMedia = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    setUploading(true);
    try {
      const uploaded: PostMediaAttachment[] = [];
      for (const file of Array.from(files).slice(0, 4)) {
        const dataUrl = await readFileAsDataUrl(file);
        const res = await uploadPostMedia({ dataUrl, fileName: file.name });
        uploaded.push(res.media);
      }
      setReplyMedia((prev) => [...prev, ...uploaded].slice(0, 4));
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSubmit = async () => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    if (!replyText.trim() && replyMedia.length === 0) return;
    setSubmitting(true);
    try {
      const res = await createReplyRequest(postId, {
        parentReplyId: replyTo?.id ?? null,
        text: replyText.trim(),
        media: replyMedia,
      });
      if (replyTo?.id) {
        setReplies((prev) => appendChildInTree(prev, replyTo.id, res.reply));
      } else {
        setReplies((prev) => [res.reply, ...prev]);
      }
      setTotal(res.repliesCount);
      onRepliesCountChange?.(res.repliesCount);
      setReplyText('');
      setReplyMedia([]);
      setReplyTo(null);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Could not send reply.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLike = async (replyId: string) => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    try {
      const res = await toggleReplyLike(replyId);
      setReplies((prev) =>
        updateReplyInTree(prev, replyId, (r) => ({
          ...r,
          likedByMe: res.liked,
          likesCount: res.likesCount,
        }))
      );
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleReact = async (replyId: string, key: PostReactionKey) => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    try {
      const res = await reactToReply(replyId, key);
      setReplies((prev) =>
        updateReplyInTree(prev, replyId, (r) => ({
          ...r,
          reactions: res.reactions,
          myReaction: res.myReaction,
        }))
      );
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleDelete = async (replyId: string) => {
    try {
      const res = await deleteReplyRequest(replyId);
      setReplies((prev) => removeReplyFromTree(prev, replyId));
      setTotal(res.repliesCount);
      onRepliesCountChange?.(res.repliesCount);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Could not delete reply.');
    }
  };

  const renderReply = (reply: PostReplyView, depth = 0) => {
    return (
      <div
        key={reply.id}
        className={depth > 0 ? 'ml-4 mt-2.5 sm:ml-6' : 'mt-2.5'}
      >
        <div className="rounded-2xl bg-[#000000] p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              {reply.author.avatarUrl ? (
                <img
                  src={reply.author.avatarUrl}
                  alt={reply.author.displayName}
                  className="h-7 w-7 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#242424] text-[11px] font-bold text-[#FFFFFF]"
                >
                  {(reply.author.displayName || reply.author.username).slice(0, 1).toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onMentionClick?.(reply.author.displayUsername)}
                    className="cursor-pointer truncate text-[12.5px] font-bold text-[#FFFFFF] hover:text-[#FFFFFF]"
                  >
                    {reply.author.displayName}
                  </button>
                  {reply.author.verified && (
                    <BadgeCheck
                      className={`h-3.5 w-3.5 shrink-0 ${
                        reply.author.goldBadge ? 'text-[#BDBDBD]' : 'text-[#FFFFFF]'
                      }`}
                    />
                  )}
                  <span className="truncate text-[11px] text-[#BDBDBD]">
                    @{reply.author.displayUsername}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-[#BDBDBD]">
                {formatRelativeTime(reply.createdAt)}
              </span>
              {reply.isAuthor && (
                <button
                  type="button"
                  onClick={() => handleDelete(reply.id)}
                  aria-label="Delete reply"
                  className="cursor-pointer p-1 text-[#BDBDBD] hover:text-[#BDBDBD]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {reply.text && (
            <div className="mt-2">
              <RichPostText
                text={reply.text}
                onMentionClick={onMentionClick}
                onHashtagClick={onHashtagClick}
                className="text-[13.5px] leading-[1.45] text-[#FFFFFF] whitespace-pre-wrap break-words"
              />
            </div>
          )}

          {reply.media && reply.media.length > 0 && (
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {reply.media.map((m) =>
                m.mediaType === 'video' ? (
                  <video
                    key={m.id}
                    src={m.url}
                    controls
                    className="max-h-48 w-full rounded-xl object-cover"
                  />
                ) : (
                  <img
                    key={m.id}
                    src={m.url}
                    alt={m.alt || m.originalName}
                    loading="lazy"
                    className="max-h-48 w-full rounded-xl object-cover"
                  />
                )
              )}
            </div>
          )}

          {reply.reactions.length > 0 && (
            <div className="mt-2">
              <ReactionSummaryBar
                reactions={reply.reactions}
                onToggleReaction={(k) => handleReact(reply.id, k)}
              />
            </div>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-3 text-[11.5px]">
            <button
              type="button"
              onClick={() => handleLike(reply.id)}
              className={`inline-flex cursor-pointer items-center gap-1 font-semibold ${
                reply.likedByMe ? 'text-[#BDBDBD]' : 'text-[#BDBDBD] hover:text-[#BDBDBD]'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${reply.likedByMe ? 'fill-[#BDBDBD]' : ''}`} />
              <span>{reply.likesCount > 0 ? reply.likesCount : 'Like'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setOpenReactionReplyId((cur) => (cur === reply.id ? null : reply.id))
              }
              className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#BDBDBD] hover:text-[#BDBDBD]"
            >
              <SmilePlus className="h-3.5 w-3.5" />
              <span>React</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!isAuthenticated) {
                  onRequireAuth?.();
                  return;
                }
                setReplyTo({ id: reply.id, username: reply.author.displayUsername });
                setReplyText(`@${reply.author.displayUsername} `);
              }}
              className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#BDBDBD] hover:text-[#FFFFFF]"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>Reply</span>
            </button>
          </div>

          {openReactionReplyId === reply.id && (
            <div className="mt-2">
              <ReactionPicker
                myReaction={reply.myReaction}
                onSelect={(k) => handleReact(reply.id, k)}
                onClose={() => setOpenReactionReplyId(null)}
              />
            </div>
          )}
        </div>

        {reply.children &&
          reply.children.length > 0 &&
          reply.children.map((child) => renderReply(child, depth + 1))}
      </div>
    );
  };

  return (
    <div className="mt-3 pt-2">
      {/* Sort + Count */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[12px] font-bold text-[#BDBDBD]">
          {total} {total === 1 ? 'Reply' : 'Replies'}
        </span>
        <div className="flex items-center gap-1.5">
          {(['relevant', 'newest', 'oldest'] as const).map((s) => {
            const active = sort === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setSort(s)}
                className={`cursor-pointer rounded-lg px-2 py-0.5 text-[11px] font-semibold capitalize transition-colors ${
                  active
                    ? 'bg-[#FFFFFF] text-[#000000]'
                    : 'bg-[#242424] text-[#BDBDBD] hover:text-[#FFFFFF]'
                }`}
              >
                {s}
              </button>
            );
          })}
        </div>
      </div>

      {/* Reply Composer */}
      <div className="rounded-2xl bg-[#000000] p-2.5">
        {replyTo && (
          <div className="mb-1.5 flex items-center justify-between rounded-lg bg-[#151515] px-2 py-1 text-[11.5px]">
            <span className="text-[#BDBDBD]">
              Replying to <strong>@{replyTo.username}</strong>
            </span>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="cursor-pointer text-[#BDBDBD] hover:text-[#FFFFFF]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <textarea
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            rows={1}
            maxLength={1000}
            placeholder={
              isAuthenticated
                ? 'Write a reply... Use @username to mention'
                : 'Sign in to reply...'
            }
            onFocus={() => {
              if (!isAuthenticated) onRequireAuth?.();
            }}
            className="flex-1 resize-none bg-transparent px-1 py-1 text-[13px] text-[#FFFFFF] placeholder:text-[#BDBDBD]/60 focus:outline-none"
          />
          <input
            ref={fileRef}
            type="file"
            accept="image/*,video/*"
            multiple
            className="hidden"
            onChange={(e) => handleUploadMedia(e.target.files)}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            aria-label="Attach media to reply"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#151515] text-[#FFFFFF] hover:bg-[#242424] disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ImageIcon className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || (!replyText.trim() && replyMedia.length === 0)}
            aria-label="Send reply"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#FFFFFF] text-[#000000] disabled:opacity-40"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {replyMedia.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {replyMedia.map((m) => (
              <div key={m.id} className="relative overflow-hidden rounded-lg">
                <img src={m.url} alt={m.originalName} className="h-14 w-14 object-cover" />
                <button
                  type="button"
                  onClick={() => setReplyMedia((prev) => prev.filter((x) => x.id !== m.id))}
                  className="absolute right-0.5 top-0.5 cursor-pointer rounded bg-[#FFFFFF] p-0.5 text-[#000000]"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Thread List */}
      {loading ? (
        <div className="mt-3 space-y-2">
          <div className="h-14 rounded-2xl bg-[#000000]" />
        </div>
      ) : replies.length === 0 ? (
        <p className="mt-3 text-center text-[12px] text-[#BDBDBD]">
          No replies yet. Start the conversation.
        </p>
      ) : (
        <div>
          {replies.map((r) => renderReply(r, 0))}
          {hasMore && (
            <button
              type="button"
              onClick={() => load(replies.length, true)}
              disabled={loadingMore}
              className="mt-3 w-full cursor-pointer rounded-xl bg-[#242424] py-2 text-[12px] font-bold text-[#FFFFFF] hover:bg-[#FFFFFF] hover:text-[#000000]"
            >
              {loadingMore ? 'Loading more...' : 'Load more replies'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
