export type HomeFeedTab = 'for-you' | 'following' | 'trending' | 'global' | 'saved';

export type PostFormat = 'post' | 'poll' | 'question' | 'remix' | 'quote';

export type PostVisibility = 'public' | 'followers' | 'private';

export type PostReactionKey =
  | 'love'
  | 'funny'
  | 'fire'
  | 'applause'
  | 'genius'
  | 'wow'
  | 'thinking'
  | 'dead';

export interface PostReactionDef {
  key: PostReactionKey;
  emoji: string;
  label: string;
  color: string;
}

export const POST_REACTIONS: readonly PostReactionDef[] = [
  { key: 'love', emoji: '❤️', label: 'Love', color: '#FFFFFF' },
  { key: 'funny', emoji: '😂', label: 'Funny', color: '#BDBDBD' },
  { key: 'fire', emoji: '🔥', label: 'Fire', color: '#FFFFFF' },
  { key: 'applause', emoji: '👏', label: 'Applause', color: '#BDBDBD' },
  { key: 'genius', emoji: '💡', label: 'Genius', color: '#FFFFFF' },
  { key: 'wow', emoji: '😮', label: 'Wow', color: '#BDBDBD' },
  { key: 'thinking', emoji: '🤔', label: 'Thinking', color: '#BDBDBD' },
  { key: 'dead', emoji: '💀', label: 'Dead', color: '#FFFFFF' },
] as const;

export const TRESSLE_PALETTE_ACCENTS = [
  '#FFFFFF',
  '#BDBDBD',
  '#383838',
  '#242424',
] as const;

export interface PostAuthorSummary {
  userId: string;
  username: string;
  displayUsername: string;
  displayName: string;
  avatarUrl: string | null;
  verified: boolean;
  goldBadge: boolean;
}

export interface PostMediaAttachment {
  id: string;
  mediaType: 'image' | 'video';
  mimeType: string;
  url: string;
  originalName: string;
  byteSize: number;
  width?: number;
  height?: number;
  alt?: string;
  isGifOrSticker?: boolean;
}

export interface PostLinkAttachment {
  url: string;
  title?: string;
  description?: string;
  siteName?: string;
  imageUrl?: string;
}

export interface PostPollOptionView {
  id: string;
  label: string;
  votes: number;
  percentage: number;
}

export interface PostPollView {
  question: string;
  options: PostPollOptionView[];
  totalVotes: number;
  closesAt: string | null;
  isClosed: boolean;
  myVoteOptionId: string | null;
}

export interface PostReactionSummary {
  key: PostReactionKey;
  emoji: string;
  label: string;
  count: number;
  reactedByMe: boolean;
}

export interface EmbeddedPostAttribution {
  id: string;
  format: PostFormat;
  author: PostAuthorSummary;
  text: string;
  media: PostMediaAttachment[];
  link: PostLinkAttachment | null;
  poll: PostPollView | null;
  questionPrompt: string | null;
  createdAt: string;
  unavailable?: boolean;
  unavailableReason?: string;
}

export interface PostView {
  id: string;
  format: PostFormat;
  author: PostAuthorSummary;
  text: string;
  hashtags: string[];
  mentions: string[];
  media: PostMediaAttachment[];
  link: PostLinkAttachment | null;
  poll: PostPollView | null;
  questionPrompt: string | null;
  isGlobalDiscussion: boolean;
  topic: string | null;
  visibility: PostVisibility;
  allowRemix: boolean;
  pinned: boolean;
  repostOf: EmbeddedPostAttribution | null;
  quoteOf: EmbeddedPostAttribution | null;
  remixOf: EmbeddedPostAttribution | null;
  repostedBy: PostAuthorSummary | null;
  likesCount: number;
  likedByMe: boolean;
  reactions: PostReactionSummary[];
  myReaction: PostReactionKey | null;
  totalReactions: number;
  repliesCount: number;
  repostsCount: number;
  repostedByMe: boolean;
  quotesCount: number;
  remixesCount: number;
  bookmarkedByMe: boolean;
  followingAuthor: boolean;
  isAuthor: boolean;
  canRemix: boolean;
  createdAt: string;
  updatedAt: string;
  editedAt: string | null;
}

export interface PostReplyView {
  id: string;
  postId: string;
  parentReplyId: string | null;
  author: PostAuthorSummary;
  text: string;
  mentions: string[];
  media: PostMediaAttachment[];
  likesCount: number;
  likedByMe: boolean;
  reactions: PostReactionSummary[];
  myReaction: PostReactionKey | null;
  repliesCount: number;
  isAuthor: boolean;
  createdAt: string;
  editedAt: string | null;
  children?: PostReplyView[];
}

export interface PostDraftRecord {
  id: string;
  userId: string;
  format: PostFormat;
  text: string;
  media: PostMediaAttachment[];
  link: PostLinkAttachment | null;
  pollQuestion: string;
  pollOptions: string[];
  pollDurationHours: number | null;
  questionPrompt: string;
  isGlobalDiscussion: boolean;
  topic: string;
  visibility: PostVisibility;
  allowRemix: boolean;
  remixOfPostId: string | null;
  quoteOfPostId: string | null;
  updatedAt: string;
  createdAt: string;
}

export interface PollVoterSummary {
  optionId: string;
  optionLabel: string;
  user: PostAuthorSummary;
  votedAt: string;
}

export type PostNotificationType =
  | 'like'
  | 'reaction'
  | 'reply'
  | 'mention'
  | 'repost'
  | 'quote'
  | 'remix'
  | 'poll_vote'
  | 'question_reply';

export interface PostNotificationView {
  id: string;
  userId: string;
  type: PostNotificationType;
  actor: PostAuthorSummary;
  postId: string;
  replyId: string | null;
  reactionEmoji?: string;
  title: string;
  preview: string;
  readAt: string | null;
  createdAt: string;
}

export interface TrendingHashtagItem {
  tag: string;
  postsCount: number;
  engagementScore: number;
}

export interface TrendingTopicItem {
  topic: string;
  postsCount: number;
  repliesCount: number;
}

export interface PopularAccountItem {
  author: PostAuthorSummary;
  postsCount: number;
  followersCount: number;
  engagementScore: number;
  followingByMe: boolean;
}

export interface TrendingPayload {
  hashtags: TrendingHashtagItem[];
  discussions: PostView[];
  popularPosts: PostView[];
  growingConversations: PostView[];
  popularAccounts: PopularAccountItem[];
}

export interface FeedResponse {
  posts: PostView[];
  total: number;
  hasMore: boolean;
  nextOffset: number | null;
}
