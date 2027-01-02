import { useState } from 'react';
import {
  BadgeCheck,
  BarChart3,
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  EyeOff,
  Flag,
  Globe,
  Heart,
  HelpCircle,
  Lock,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Pin,
  Quote,
  Repeat2,
  Share2,
  SmilePlus,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  EmbeddedPostAttribution,
  PollVoterSummary,
  PostReactionKey,
  PostView,
  PostVisibility,
} from '../../types/posts';
import { ReactionPicker, ReactionSummaryBar } from './ReactionPicker';
import { ReplyThread } from './ReplyThread';
import { RichPostText } from './RichPostText';
import {
  deletePostRequest,
  fetchPollVoters,
  formatRelativeTime,
  hidePostRequest,
  reactToPost,
  reportPostRequest,
  toggleFollowAuthorRequest,
  togglePostBookmark,
  togglePostLike,
  togglePostRepost,
  updatePostRequest,
  votePollRequest,
} from './socialApi';

const POLL_BAR_COLORS = ['#FFFFFF', '#BDBDBD', '#383838', '#BDBDBD', '#FFFFFF', '#383838'] as const;

interface PostCardProps {
  post: PostView;
  isAuthenticated: boolean;
  defaultShowReplies?: boolean;
  onRequireAuth?: () => void;
  onPostUpdated: (post: PostView) => void;
  onPostDeleted: (postId: string) => void;
  onPostHidden?: (postId: string) => void;
  onOpenOriginal?: (postId: string) => void;
  onOpenComposer?: (mode: 'edit' | 'quote' | 'remix', post: PostView) => void;
  onMentionClick?: (username: string) => void;
  onHashtagClick?: (tag: string) => void;
  onTopicClick?: (topic: string) => void;
  onNotify?: (message: string) => void;
}

export function PostCard({
  post,
  isAuthenticated,
  defaultShowReplies = false,
  onRequireAuth,
  onPostUpdated,
  onPostDeleted,
  onPostHidden,
  onOpenOriginal,
  onOpenComposer,
  onMentionClick,
  onHashtagClick,
  onTopicClick,
  onNotify,
}: PostCardProps) {
  const [showReplies, setShowReplies] = useState(defaultShowReplies);
  const [reactionOpen, setReactionOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Harassment or spam');
  const [reportDetails, setReportDetails] = useState('');
  const [votersOpen, setVotersOpen] = useState(false);
  const [voters, setVoters] = useState<PollVoterSummary[]>([]);
  const [loadingVoters, setLoadingVoters] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [votingOptionId, setVotingOptionId] = useState<string | null>(null);

  // If this is a pure repost entry, show reposter header & interact with the embedded post target cleanly
  const isPureRepost = Boolean(post.repostOf);
  const authorAvatarColor =
    POLL_BAR_COLORS[
      (post.author.username.charCodeAt(0) || 0) % POLL_BAR_COLORS.length
    ];

  const handleLike = async () => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    try {
      const res = await togglePostLike(post.id);
      onPostUpdated({ ...post, likedByMe: res.liked, likesCount: res.likesCount });
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to like post.');
    }
  };

  const handleReact = async (key: PostReactionKey) => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    try {
      const res = await reactToPost(post.id, key);
      onPostUpdated({
        ...post,
        reactions: res.reactions,
        myReaction: res.myReaction,
        totalReactions: res.total,
      });
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to react.');
    }
  };

  const handleRepost = async () => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    try {
      const res = await togglePostRepost(post.id);
      onPostUpdated({ ...post, repostedByMe: res.reposted, repostsCount: res.repostsCount });
      onNotify?.(res.reposted ? 'Reposted to your feed.' : 'Repost removed.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to repost.');
    }
  };

  const handleBookmark = async () => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    try {
      const res = await togglePostBookmark(post.id);
      onPostUpdated({ ...post, bookmarkedByMe: res.bookmarked });
      onNotify?.(res.bookmarked ? 'Saved privately.' : 'Removed from Saved.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to save post.');
    }
  };

  const handleVote = async (optionId: string) => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    if (!post.poll || post.poll.isClosed || post.poll.myVoteOptionId) return;
    setVotingOptionId(optionId);
    try {
      const res = await votePollRequest(post.id, optionId);
      onPostUpdated({ ...post, poll: res.poll });
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Could not record vote.');
    } finally {
      setVotingOptionId(null);
    }
  };

  const handleOpenVoters = async () => {
    setVotersOpen(true);
    setLoadingVoters(true);
    try {
      const res = await fetchPollVoters(post.id);
      setVoters(res.voters);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Cannot view voters.');
      setVotersOpen(false);
    } finally {
      setLoadingVoters(false);
    }
  };

  const handleFollowToggle = async () => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    try {
      const res = await toggleFollowAuthorRequest(post.id, post.author.userId);
      onPostUpdated({ ...post, followingAuthor: res.following });
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Could not update follow status.');
    }
  };

  const handleCopyLink = async () => {
    const shareUrl = `${window.location.origin}/?post=${encodeURIComponent(post.id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      onNotify?.('Post link copied.');
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      onNotify?.(shareUrl);
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/?post=${encodeURIComponent(post.id)}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${post.author.displayName} on Tressle`,
          text: post.text || post.questionPrompt || post.poll?.question || 'Check out this post on Tressle',
          url: shareUrl,
        });
        return;
      } catch {
        // user cancelled or unavailable; fall through to copy
      }
    }
    handleCopyLink();
  };

  const handlePinToggle = async () => {
    setMenuOpen(false);
    try {
      const res = await updatePostRequest(post.id, { pinned: !post.pinned });
      onPostUpdated(res.post);
      onNotify?.(res.post.pinned ? 'Pinned to your profile.' : 'Unpinned post.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Could not update pin.');
    }
  };

  const handleToggleRemixPerm = async () => {
    setMenuOpen(false);
    try {
      const res = await updatePostRequest(post.id, { allowRemix: !post.allowRemix });
      onPostUpdated(res.post);
      onNotify?.(res.post.allowRemix ? 'Remixes enabled.' : 'Remixes turned off.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Could not update remix setting.');
    }
  };

  const handleCycleVisibility = async (visibility: PostVisibility) => {
    setMenuOpen(false);
    try {
      const res = await updatePostRequest(post.id, { visibility });
      onPostUpdated(res.post);
      onNotify?.(`Visibility set to ${visibility}.`);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Could not update visibility.');
    }
  };

  const handleDelete = async () => {
    setMenuOpen(false);
    try {
      await deletePostRequest(post.id);
      onPostDeleted(post.id);
      onNotify?.('Post deleted.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Could not delete post.');
    }
  };

  const handleHide = async () => {
    setMenuOpen(false);
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    try {
      await hidePostRequest(post.id);
      onPostHidden?.(post.id);
      onNotify?.('Post hidden from your feed.');
    } catch {
      // ignore
    }
  };

  const handleSubmitReport = async () => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    try {
      await reportPostRequest(post.id, reportReason, reportDetails);
      setReportOpen(false);
      setReportDetails('');
      onNotify?.('Report submitted. Thank you for keeping Tressle safe.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Could not submit report.');
    }
  };

  const renderAttributionCard = (
    item: EmbeddedPostAttribution,
    kind: 'repost' | 'quote' | 'remix'
  ) => {
    const accent = kind === 'remix' ? '#FFFFFF' : kind === 'quote' ? '#383838' : '#BDBDBD';
    const darkText = kind === 'repost' || kind === 'remix';
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => {
          if (!item.unavailable) onOpenOriginal?.(item.id);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !item.unavailable) onOpenOriginal?.(item.id);
        }}
        className="mt-2.5 cursor-pointer rounded-2xl bg-[#000000] p-3 transition-colors hover:bg-[#242424]/70"
      >
        {item.unavailable ? (
          <p className="text-[12.5px] italic text-[#BDBDBD]">
            {item.unavailableReason || 'Original post unavailable.'}
          </p>
        ) : (
          <>
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <span
                style={{ backgroundColor: accent, color: darkText ? '#000000' : '#FFFFFF' }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10.5px] font-bold"
              >
                {kind === 'remix' ? (
                  <>
                    <Sparkles className="h-3 w-3" /> Remixed from
                  </>
                ) : kind === 'quote' ? (
                  <>
                    <Quote className="h-3 w-3" /> Quoted
                  </>
                ) : (
                  <>
                    <Repeat2 className="h-3 w-3" /> Reposted
                  </>
                )}
              </span>
              <span className="text-[12.5px] font-bold text-[#FFFFFF]">
                {item.author.displayName}
              </span>
              <span className="text-[11.5px] text-[#BDBDBD]">
                @{item.author.displayUsername}
              </span>
            </div>
            {item.questionPrompt && (
              <p className="mb-1 text-[13px] font-bold text-[#BDBDBD]">{item.questionPrompt}</p>
            )}
            {item.text && (
              <p className="line-clamp-4 text-[13px] leading-[1.45] text-[#FFFFFF] whitespace-pre-wrap">
                {item.text}
              </p>
            )}
            {item.media && item.media.length > 0 && (
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {item.media.slice(0, 2).map((m) => (
                  <img
                    key={m.id}
                    src={m.url}
                    alt={m.alt || m.originalName}
                    loading="lazy"
                    className="h-28 w-full rounded-xl object-cover"
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  return (
    <article className="rounded-3xl bg-[#151515] p-4 sm:p-5">
      {/* Top Meta Badges (Pinned / Reposted / Format / Topic) */}
      {(post.pinned || isPureRepost || post.isGlobalDiscussion || post.topic || post.format === 'remix') && (
        <div className="mb-2.5 flex flex-wrap items-center gap-2 text-[11px] font-bold">
          {post.pinned && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#FFFFFF] px-2 py-0.5 text-[#000000]">
              <Pin className="h-3 w-3" /> Pinned
            </span>
          )}
          {isPureRepost && post.repostedBy && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#FFFFFF] px-2 py-0.5 text-[#000000]">
              <Repeat2 className="h-3 w-3" /> {post.repostedBy.displayName} reposted
            </span>
          )}
          {post.format === 'remix' && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#FFFFFF] px-2 py-0.5 text-[#000000]">
              <Sparkles className="h-3 w-3" /> Tressle Remix
            </span>
          )}
          {post.isGlobalDiscussion && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#FFFFFF] px-2 py-0.5 text-[#000000]">
              <Globe className="h-3 w-3" /> Global Discussion
            </span>
          )}
          {post.topic && (
            <button
              type="button"
              onClick={() => onTopicClick?.(post.topic!)}
              className="cursor-pointer rounded-lg bg-[#242424] px-2 py-0.5 text-[#BDBDBD] hover:bg-[#FFFFFF] hover:text-[#000000]"
            >
              {post.topic}
            </button>
          )}
        </div>
      )}

      {/* Author Row */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => onMentionClick?.(post.author.displayUsername)}
            className="shrink-0 cursor-pointer"
          >
            {post.author.avatarUrl ? (
              <img
                src={post.author.avatarUrl}
                alt={post.author.displayName}
                className="h-10 w-10 rounded-full object-cover"
              />
            ) : (
              <span
                style={{
                  backgroundColor: authorAvatarColor,
                  color:
                    authorAvatarColor === '#FFFFFF' || authorAvatarColor === '#BDBDBD'
                      ? '#000000'
                      : '#FFFFFF',
                }}
                className="flex h-10 w-10 items-center justify-center rounded-full text-[15px] font-bold"
              >
                {(post.author.displayName || post.author.username).slice(0, 1).toUpperCase()}
              </span>
            )}
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => onMentionClick?.(post.author.displayUsername)}
                className="cursor-pointer truncate text-[14px] font-bold text-[#FFFFFF] hover:text-[#FFFFFF]"
              >
                {post.author.displayName}
              </button>
              {post.author.verified && (
                <BadgeCheck
                  className={`h-4 w-4 shrink-0 ${
                    post.author.goldBadge ? 'text-[#BDBDBD]' : 'text-[#FFFFFF]'
                  }`}
                />
              )}
              {post.visibility === 'followers' && (
                <Users className="h-3.5 w-3.5 text-[#BDBDBD]" aria-label="Followers only" />
              )}
              {post.visibility === 'private' && (
                <Lock className="h-3.5 w-3.5 text-[#BDBDBD]" aria-label="Private post" />
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[12px] text-[#BDBDBD]">
              <span className="truncate">@{post.author.displayUsername}</span>
              <span>·</span>
              <span className="shrink-0">{formatRelativeTime(post.createdAt)}</span>
              {post.editedAt && <span className="text-[11px] text-[#BDBDBD]">(edited)</span>}
            </div>
          </div>
        </div>

        <div className="relative flex shrink-0 items-center gap-1.5">
          {!post.isAuthor && isAuthenticated && (
            <button
              type="button"
              onClick={handleFollowToggle}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-xl px-2.5 py-1 text-[11.5px] font-bold ${
                post.followingAuthor
                  ? 'bg-[#242424] text-[#BDBDBD] hover:text-[#FFFFFF]'
                  : 'bg-[#FFFFFF] text-[#000000]'
              }`}
            >
              {post.followingAuthor ? (
                <>
                  <UserCheck className="h-3 w-3" />
                  <span className="hidden sm:inline">Following</span>
                </>
              ) : (
                <>
                  <UserPlus className="h-3 w-3" />
                  <span className="hidden sm:inline">Follow</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="More post options"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-[#242424] text-[#BDBDBD] hover:bg-[#383838] hover:text-[#FFFFFF]"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>

          {menuOpen && (
            <div
              className="absolute right-0 top-9 z-30 w-48 rounded-2xl bg-[#242424] p-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              {post.isAuthor ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenComposer?.('edit', post);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[12.5px] font-semibold text-[#FFFFFF] hover:bg-[#383838]"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#FFFFFF]" /> Edit post
                  </button>
                  <button
                    type="button"
                    onClick={handlePinToggle}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[12.5px] font-semibold text-[#FFFFFF] hover:bg-[#383838]"
                  >
                    <Pin className="h-3.5 w-3.5 text-[#FFFFFF]" />
                    {post.pinned ? 'Unpin from profile' : 'Pin to profile'}
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleRemixPerm}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[12.5px] font-semibold text-[#FFFFFF] hover:bg-[#383838]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#BDBDBD]" />
                    {post.allowRemix ? 'Disable remixes' : 'Allow remixes'}
                  </button>
                  <div className="my-1" />
                  {(['public', 'followers', 'private'] as PostVisibility[]).map((vis) => (
                    <button
                      key={vis}
                      type="button"
                      onClick={() => handleCycleVisibility(vis)}
                      className="flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-[12px] text-[#BDBDBD] hover:bg-[#383838] hover:text-[#FFFFFF]"
                    >
                      <span className="capitalize">Visibility: {vis}</span>
                      {post.visibility === vis && <Check className="h-3.5 w-3.5 text-[#FFFFFF]" />}
                    </button>
                  ))}
                  <div className="my-1" />
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[12.5px] font-semibold text-[#BDBDBD] hover:bg-[#383838] hover:text-[#FFFFFF]"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete post
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleHide}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[12.5px] font-semibold text-[#FFFFFF] hover:bg-[#242424]"
                  >
                    <EyeOff className="h-3.5 w-3.5 text-[#BDBDBD]" /> Hide post
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setReportOpen(true);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[12.5px] font-semibold text-[#BDBDBD] hover:bg-[#242424]"
                  >
                    <Flag className="h-3.5 w-3.5" /> Report post
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  handleCopyLink();
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[12.5px] font-semibold text-[#BDBDBD] hover:bg-[#242424] hover:text-[#FFFFFF]"
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5 text-[#BDBDBD]" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[#FFFFFF]" />
                )}
                Copy link
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Dedicated Open Question Card */}
      {post.format === 'question' && (post.questionPrompt || post.text) && (
        <div className="mt-3 rounded-2xl bg-[#242424] p-3.5">
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#BDBDBD]">
            <HelpCircle className="h-3.5 w-3.5" />
            <span>Open Question</span>
          </div>
          <p className="text-[16px] font-bold leading-[1.35] text-[#FFFFFF]">
            {post.questionPrompt || post.text}
          </p>
          <p className="mt-2 text-[11.5px] font-semibold text-[#BDBDBD]">
            {post.repliesCount} {post.repliesCount === 1 ? 'response' : 'responses'}
          </p>
        </div>
      )}

      {/* Post Text Body */}
      {post.text && (post.format !== 'question' || (post.questionPrompt && post.text !== post.questionPrompt)) && (
        <div className="mt-3">
          <RichPostText
            text={post.text}
            onHashtagClick={onHashtagClick}
            onMentionClick={onMentionClick}
          />
        </div>
      )}

      {/* Media Gallery */}
      {post.media && post.media.length > 0 && (
        <div
          className={`mt-3 grid gap-2 ${
            post.media.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
          }`}
        >
          {post.media.map((m) =>
            m.mediaType === 'video' ? (
              <video
                key={m.id}
                src={m.url}
                controls
                preload="metadata"
                className="max-h-[420px] w-full rounded-2xl bg-[#000000] object-contain"
              />
            ) : (
              <button
                key={m.id}
                type="button"
                onClick={() => setLightboxUrl(m.url)}
                className="block cursor-pointer overflow-hidden rounded-2xl bg-[#000000]"
              >
                <img
                  src={m.url}
                  alt={m.alt || m.originalName}
                  loading="lazy"
                  className="max-h-[400px] w-full object-cover transition-opacity hover:opacity-90"
                />
              </button>
            )
          )}
        </div>
      )}

      {/* Link Preview Card */}
      {post.link && (
        <a
          href={post.link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-[#000000] p-3 transition-colors hover:bg-[#242424]"
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-bold text-[#BDBDBD]">
              {post.link.siteName || post.link.url}
            </p>
            <p className="line-clamp-1 text-[13.5px] font-bold text-[#FFFFFF]">
              {post.link.title || post.link.url}
            </p>
            {post.link.description && (
              <p className="mt-0.5 line-clamp-2 text-[12px] text-[#BDBDBD]">
                {post.link.description}
              </p>
            )}
          </div>
          <ExternalLink className="h-4 w-4 shrink-0 text-[#BDBDBD]" />
        </a>
      )}

      {/* Interactive Poll */}
      {post.poll && (
        <div className="mt-3 rounded-2xl bg-[#000000] p-3.5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#FFFFFF]">
              <BarChart3 className="h-3.5 w-3.5" />
              <span>{post.poll.isClosed ? 'Poll Closed' : 'Poll'}</span>
            </span>
            <span className="text-[11.5px] font-semibold text-[#BDBDBD]">
              {post.poll.totalVotes} {post.poll.totalVotes === 1 ? 'vote' : 'votes'}
            </span>
          </div>
          {post.poll.question && post.poll.question !== post.text && (
            <p className="mb-2.5 text-[14px] font-bold text-[#FFFFFF]">{post.poll.question}</p>
          )}
          <div className="space-y-2">
            {post.poll.options.map((opt, idx) => {
              const barColor = POLL_BAR_COLORS[idx % POLL_BAR_COLORS.length];
              const isMine = post.poll!.myVoteOptionId === opt.id;
              const reveal = Boolean(post.poll!.myVoteOptionId || post.poll!.isClosed);
              const darkFillText = barColor === '#FFFFFF' || barColor === '#BDBDBD';
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={reveal || votingOptionId !== null}
                  onClick={() => handleVote(opt.id)}
                  className={`relative w-full overflow-hidden rounded-xl bg-[#151515] px-3 py-2.5 text-left transition-colors ${
                    reveal ? 'cursor-default' : 'cursor-pointer hover:bg-[#242424]'
                  }`}
                >
                  {reveal && (
                    <div
                      style={{
                        width: `${opt.percentage}%`,
                        backgroundColor: barColor,
                      }}
                      className="absolute inset-y-0 left-0 opacity-30 transition-all"
                    />
                  )}
                  <div className="relative z-10 flex items-center justify-between gap-2 text-[13px] font-semibold">
                    <span className="flex items-center gap-1.5 text-[#FFFFFF]">
                      {isMine && (
                        <span
                          style={{
                            backgroundColor: barColor,
                            color: darkFillText ? '#000000' : '#FFFFFF',
                          }}
                          className="inline-flex h-4 w-4 items-center justify-center rounded-full"
                        >
                          <Check className="h-2.5 w-2.5" />
                        </span>
                      )}
                      {opt.label}
                    </span>
                    {reveal && (
                      <span className="shrink-0 font-bold text-[#FFFFFF]">
                        {opt.percentage}%
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
          {post.isAuthor && post.poll.totalVotes > 0 && (
            <button
              type="button"
              onClick={handleOpenVoters}
              className="mt-2.5 cursor-pointer text-[11.5px] font-bold text-[#FFFFFF] hover:underline"
            >
              View voters ({post.poll.totalVotes})
            </button>
          )}
        </div>
      )}

      {/* Embedded Attributions */}
      {post.repostOf && renderAttributionCard(post.repostOf, 'repost')}
      {post.quoteOf && renderAttributionCard(post.quoteOf, 'quote')}
      {post.remixOf && renderAttributionCard(post.remixOf, 'remix')}

      {/* Reaction Summary Pills */}
      {post.reactions.length > 0 && (
        <div className="mt-3">
          <ReactionSummaryBar
            reactions={post.reactions}
            onToggleReaction={handleReact}
          />
        </div>
      )}

      {/* Action Bar */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-1 pt-2">
        <div className="flex flex-wrap items-center gap-1 sm:gap-2">
          {/* Like */}
          <button
            type="button"
            onClick={handleLike}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-xl px-2 py-1.5 text-[12px] font-semibold transition-colors ${
              post.likedByMe
                ? 'bg-[#FFFFFF] text-[#000000]'
                : 'text-[#BDBDBD] hover:bg-[#242424] hover:text-[#FFFFFF]'
            }`}
          >
            <Heart className={`h-4 w-4 ${post.likedByMe ? 'fill-[#000000]' : ''}`} />
            {post.likesCount > 0 && <span>{post.likesCount}</span>}
          </button>

          {/* React (8-emoji picker) */}
          <button
            type="button"
            onClick={() => setReactionOpen((v) => !v)}
            aria-label="React to post"
            className={`inline-flex cursor-pointer items-center gap-1 rounded-xl px-2 py-1.5 text-[12px] font-semibold transition-colors ${
              post.myReaction
                ? 'bg-[#FFFFFF] text-[#000000]'
                : 'text-[#BDBDBD] hover:bg-[#242424] hover:text-[#FFFFFF]'
            }`}
          >
            <SmilePlus className="h-4 w-4" />
          </button>

          {/* Reply (#FFFFFF) */}
          <button
            type="button"
            onClick={() => setShowReplies((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-xl px-2 py-1.5 text-[12px] font-semibold transition-colors ${
              showReplies
                ? 'bg-[#FFFFFF] text-[#000000]'
                : 'text-[#BDBDBD] hover:bg-[#242424] hover:text-[#FFFFFF]'
            }`}
          >
            <MessageCircle className="h-4 w-4" />
            {post.repliesCount > 0 && <span>{post.repliesCount}</span>}
          </button>

          {/* Repost (#BDBDBD) */}
          {post.visibility === 'public' && (
            <button
              type="button"
              onClick={handleRepost}
              aria-label="Repost"
              className={`inline-flex cursor-pointer items-center gap-1 rounded-xl px-2 py-1.5 text-[12px] font-semibold transition-colors ${
                post.repostedByMe
                  ? 'bg-[#FFFFFF] text-[#000000]'
                  : 'text-[#BDBDBD] hover:bg-[#242424] hover:text-[#FFFFFF]'
              }`}
            >
              <Repeat2 className="h-4 w-4" />
              {post.repostsCount > 0 && <span>{post.repostsCount}</span>}
            </button>
          )}

          {/* Quote (#BDBDBD) */}
          {post.visibility === 'public' && (
            <button
              type="button"
              onClick={() => {
                if (!isAuthenticated) onRequireAuth?.();
                else onOpenComposer?.('quote', post);
              }}
              aria-label="Quote post"
              title="Quote post"
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl px-2 py-1.5 text-[12px] font-semibold text-[#BDBDBD] hover:bg-[#242424] hover:text-[#FFFFFF]"
            >
              <Quote className="h-4 w-4" />
              {post.quotesCount > 0 && <span>{post.quotesCount}</span>}
            </button>
          )}

          {/* Tressle Remix (#BDBDBD) */}
          {post.canRemix && (
            <button
              type="button"
              onClick={() => {
                if (!isAuthenticated) onRequireAuth?.();
                else onOpenComposer?.('remix', post);
              }}
              aria-label="Remix post"
              title="Tressle Remix"
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#242424] px-2.5 py-1 text-[11.5px] font-bold text-[#BDBDBD] hover:bg-[#FFFFFF] hover:text-[#000000]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Remix</span>
              {post.remixesCount > 0 && <span>{post.remixesCount}</span>}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          {/* Bookmark / Save (#FFFFFF) */}
          <button
            type="button"
            onClick={handleBookmark}
            aria-label={post.bookmarkedByMe ? 'Remove bookmark' : 'Save post'}
            className={`inline-flex cursor-pointer items-center rounded-xl p-1.5 transition-colors ${
              post.bookmarkedByMe
                ? 'bg-[#FFFFFF] text-[#000000]'
                : 'text-[#BDBDBD] hover:bg-[#242424] hover:text-[#FFFFFF]'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${post.bookmarkedByMe ? 'fill-[#000000]' : ''}`} />
          </button>

          {/* Share */}
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share post"
            className="inline-flex cursor-pointer items-center rounded-xl p-1.5 text-[#BDBDBD] hover:bg-[#242424] hover:text-[#FFFFFF]"
          >
            <Share2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Inline Reaction Picker */}
      {reactionOpen && (
        <div className="mt-2.5">
          <ReactionPicker
            myReaction={post.myReaction}
            onSelect={handleReact}
            onClose={() => setReactionOpen(false)}
          />
        </div>
      )}

      {/* Nested Replies Thread */}
      {showReplies && (
        <ReplyThread
          postId={post.id}
          isAuthenticated={isAuthenticated}
          onRequireAuth={onRequireAuth}
          onMentionClick={onMentionClick}
          onHashtagClick={onHashtagClick}
          onRepliesCountChange={(count) => onPostUpdated({ ...post, repliesCount: count })}
          onNotify={onNotify}
        />
      )}

      {/* Image Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/95 p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Close image preview"
            className="absolute right-4 top-4 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#151515] text-[#FFFFFF] hover:bg-[#242424]"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Post attachment"
            className="max-h-[90dvh] max-w-[92vw] rounded-2xl object-contain"
          />
        </div>
      )}

      {/* Poll Voters Modal (author only) */}
      {votersOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/85 p-4"
          onClick={() => setVotersOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[#151515] p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-[#FFFFFF]">Poll Voters</h3>
              <button
                type="button"
                onClick={() => setVotersOpen(false)}
                className="cursor-pointer text-[#BDBDBD] hover:text-[#FFFFFF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {loadingVoters ? (
              <p className="py-4 text-center text-[13px] text-[#BDBDBD]">Loading voters...</p>
            ) : voters.length === 0 ? (
              <p className="py-4 text-center text-[13px] text-[#BDBDBD]">No votes yet.</p>
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto">
                {voters.map((v, i) => (
                  <div
                    key={`${v.user.userId}-${i}`}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#000000] px-3 py-2"
                  >
                    <div>
                      <p className="text-[13px] font-semibold text-[#FFFFFF]">
                        {v.user.displayName}
                      </p>
                      <p className="text-[11px] text-[#BDBDBD]">@{v.user.displayUsername}</p>
                    </div>
                    <span className="rounded-lg bg-[#FFFFFF] px-2 py-0.5 text-[11px] font-bold text-[#000000]">
                      {v.optionLabel}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/85 p-4"
          onClick={() => setReportOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[#151515] p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-[#FFFFFF]">Report Post</h3>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="cursor-pointer text-[#BDBDBD] hover:text-[#FFFFFF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="mb-2.5 w-full rounded-xl bg-[#000000] px-3 py-2 text-[13px] text-[#FFFFFF] focus:outline-none"
            >
              <option>Harassment or spam</option>
              <option>Misleading information</option>
              <option>Unsafe or harmful content</option>
              <option>Copyright or attribution issue</option>
            </select>
            <textarea
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              rows={3}
              maxLength={400}
              placeholder="Optional details..."
              className="mb-3 w-full rounded-xl bg-[#000000] p-2.5 text-[13px] text-[#FFFFFF] placeholder:text-[#BDBDBD]/60 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="cursor-pointer rounded-xl bg-[#242424] px-3 py-1.5 text-[12px] font-semibold text-[#BDBDBD] hover:text-[#FFFFFF]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmitReport}
                className="cursor-pointer rounded-xl bg-[#FFFFFF] px-4 py-1.5 text-[12px] font-bold text-[#000000]"
              >
                Submit Report
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
