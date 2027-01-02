import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  POST_REACTIONS,
  type EmbeddedPostAttribution,
  type FeedResponse,
  type HomeFeedTab,
  type PollVoterSummary,
  type PopularAccountItem,
  type PostAuthorSummary,
  type PostDraftRecord,
  type PostFormat,
  type PostLinkAttachment,
  type PostMediaAttachment,
  type PostNotificationType,
  type PostNotificationView,
  type PostPollView,
  type PostReactionKey,
  type PostReactionSummary,
  type PostReplyView,
  type PostView,
  type PostVisibility,
  type TrendingHashtagItem,
  type TrendingPayload,
  type TrendingTopicItem,
} from '../../src/types/posts';
import { readAuthDb } from '../auth/store.ts';
import { mutateProfilesDb, readProfilesDb } from '../profiles/store.ts';
import { sanitizeHttpUrl, sanitizeMediaOrHttpUrl, sanitizePlainText } from '../profiles/sanitizers.ts';

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const DATA_DIR = IS_SERVERLESS
  ? path.resolve(os.tmpdir(), 'pendiv-data')
  : path.resolve(process.cwd(), 'data');
const POSTS_DB_FILE = path.resolve(DATA_DIR, 'posts.json');
if (!POSTS_DB_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid posts storage path');
}

export const POST_MAX_LENGTH = 2000;
export const REPLY_MAX_LENGTH = 1000;
export const MAX_MEDIA_PER_POST = 10;
export const MAX_POLL_OPTIONS = 6;
export const MIN_POLL_OPTIONS = 2;
export const MAX_POLL_DURATION_HOURS = 168; // 7 days
const MAX_NOTIFICATIONS_PER_USER = 150;

const VALID_REACTION_KEYS = new Set<string>(POST_REACTIONS.map((r) => r.key));
const REACTION_DEF_MAP = new Map(POST_REACTIONS.map((r) => [r.key, r]));

export interface StoredPostMedia {
  id: string;
  uploaderId: string;
  mediaType: 'image' | 'video';
  mimeType: string;
  originalName: string;
  byteSize: number;
  width?: number;
  height?: number;
  storageKey: string | null;
  inlineBase64?: string;
  createdAt: string;
}

export interface StoredPollOption {
  id: string;
  label: string;
}

export interface StoredPost {
  id: string;
  format: PostFormat;
  authorId: string;
  text: string;
  hashtags: string[];
  mentions: string[];
  media: PostMediaAttachment[];
  link: PostLinkAttachment | null;
  pollQuestion: string | null;
  pollOptions: StoredPollOption[];
  pollClosesAt: string | null;
  questionPrompt: string | null;
  isGlobalDiscussion: boolean;
  topic: string | null;
  visibility: PostVisibility;
  allowRemix: boolean;
  pinned: boolean;
  repostOfPostId: string | null;
  quoteOfPostId: string | null;
  remixOfPostId: string | null;
  createdAt: string;
  updatedAt: string;
  editedAt: string | null;
  deletedAt: string | null;
}

export interface StoredPostLike {
  targetType: 'post' | 'reply';
  targetId: string;
  userId: string;
  createdAt: string;
}

export interface StoredPostReaction {
  targetType: 'post' | 'reply';
  targetId: string;
  userId: string;
  reaction: PostReactionKey;
  createdAt: string;
}

export interface StoredPollVote {
  postId: string;
  optionId: string;
  userId: string;
  createdAt: string;
}

export interface StoredPostReply {
  id: string;
  postId: string;
  parentReplyId: string | null;
  authorId: string;
  text: string;
  mentions: string[];
  media: PostMediaAttachment[];
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
}

export interface StoredBookmark {
  postId: string;
  userId: string;
  createdAt: string;
}

export interface StoredHiddenPost {
  postId: string;
  userId: string;
  createdAt: string;
}

export interface StoredPostReport {
  id: string;
  postId: string;
  reporterId: string;
  reason: string;
  details: string;
  createdAt: string;
}

export interface StoredPostNotification {
  id: string;
  userId: string;
  type: PostNotificationType;
  actorId: string;
  postId: string;
  replyId: string | null;
  reactionEmoji?: string;
  title: string;
  preview: string;
  dedupKey: string;
  readAt: string | null;
  createdAt: string;
}

export interface PostsDatabase {
  version: number;
  posts: StoredPost[];
  likes: StoredPostLike[];
  reactions: StoredPostReaction[];
  pollVotes: StoredPollVote[];
  replies: StoredPostReply[];
  bookmarks: StoredBookmark[];
  hiddenPosts: StoredHiddenPost[];
  reports: StoredPostReport[];
  drafts: PostDraftRecord[];
  notifications: StoredPostNotification[];
  media: StoredPostMedia[];
}

function emptyDb(): PostsDatabase {
  return {
    version: 1,
    posts: [],
    likes: [],
    reactions: [],
    pollVotes: [],
    replies: [],
    bookmarks: [],
    hiddenPosts: [],
    reports: [],
    drafts: [],
    notifications: [],
    media: [],
  };
}

let customPostsFileOverride: string | null = null;
let writeQueue: Promise<void> = Promise.resolve();

export function setPostsDbFileForTests(filePath: string | null): void {
  customPostsFileOverride = filePath ? path.resolve(filePath) : null;
}

function resolveDbFile(): string {
  return customPostsFileOverride ?? POSTS_DB_FILE;
}

export function readPostsDb(): PostsDatabase {
  const file = resolveDbFile();
  try {
    if (!fs.existsSync(file)) return emptyDb();
    const raw = fs.readFileSync(file, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PostsDatabase>;
    return {
      version: 1,
      posts: Array.isArray(parsed.posts) ? parsed.posts : [],
      likes: Array.isArray(parsed.likes) ? parsed.likes : [],
      reactions: Array.isArray(parsed.reactions) ? parsed.reactions : [],
      pollVotes: Array.isArray(parsed.pollVotes) ? parsed.pollVotes : [],
      replies: Array.isArray(parsed.replies) ? parsed.replies : [],
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      hiddenPosts: Array.isArray(parsed.hiddenPosts) ? parsed.hiddenPosts : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      drafts: Array.isArray(parsed.drafts) ? parsed.drafts : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      media: Array.isArray(parsed.media) ? parsed.media : [],
    };
  } catch {
    return emptyDb();
  }
}

function writePostsDbSync(db: PostsDatabase): void {
  const file = resolveDbFile();
  const dir = path.dirname(file);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmp = path.resolve(dir, `posts.${crypto.randomBytes(4).toString('hex')}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(db), 'utf8');
  fs.renameSync(tmp, file);
}

export async function mutatePostsDb<T>(mutator: (db: PostsDatabase) => T | Promise<T>): Promise<T> {
  let result!: T;
  let caught: unknown;
  const run = writeQueue.then(async () => {
    try {
      const db = readPostsDb();
      result = await mutator(db);
      writePostsDbSync(db);
    } catch (err) {
      caught = err;
    }
  });
  writeQueue = run.then(
    () => undefined,
    () => undefined
  );
  await run;
  if (caught !== undefined) throw caught;
  return result;
}

export function extractHashtags(text: string): string[] {
  const tags = new Set<string>();
  const re = /(?:^|[\s(])#([a-zA-Z0-9_]{2,32})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    tags.add(m[1].toLowerCase());
    if (tags.size >= 15) break;
  }
  return Array.from(tags);
}

export function extractMentions(text: string): string[] {
  const mentions = new Set<string>();
  const re = /(?:^|[\s(])@([a-zA-Z0-9_.-]{2,40})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    mentions.add(m[1].toLowerCase());
    if (mentions.size >= 15) break;
  }
  return Array.from(mentions);
}

function getAuthorSummary(userId: string): PostAuthorSummary {
  const profilesDb = readProfilesDb();
  const profileAcc = profilesDb.accounts[userId];
  if (profileAcc) {
    return {
      userId,
      username: profileAcc.core.username,
      displayUsername: profileAcc.core.displayUsername || profileAcc.core.username,
      displayName: profileAcc.core.displayName || profileAcc.core.displayUsername || profileAcc.core.username,
      avatarUrl: profileAcc.core.avatarUrl || null,
      verified: Boolean(profileAcc.core.verified || profileAcc.core.goldBadge),
      goldBadge: Boolean(profileAcc.core.goldBadge),
    };
  }
  const authDb = readAuthDb();
  const authUser = authDb.users.find((u) => u.id === userId);
  if (authUser) {
    return {
      userId,
      username: authUser.username.toLowerCase(),
      displayUsername: authUser.username,
      displayName: authUser.fullName || authUser.username,
      avatarUrl: authUser.avatarUrl || null,
      verified: Boolean(authUser.emailVerified),
      goldBadge: false,
    };
  }
  return {
    userId,
    username: 'user',
    displayUsername: 'user',
    displayName: 'Tressle Member',
    avatarUrl: null,
    verified: false,
    goldBadge: false,
  };
}

function findUserIdByUsername(username: string): string | null {
  const clean = username.replace(/^@/, '').trim().toLowerCase();
  if (!clean) return null;
  const profilesDb = readProfilesDb();
  for (const [uid, acc] of Object.entries(profilesDb.accounts)) {
    if (acc.core.username.toLowerCase() === clean) return uid;
  }
  const authDb = readAuthDb();
  const u = authDb.users.find((user) => user.username.toLowerCase() === clean);
  return u ? u.id : null;
}

function getFollowingSet(viewerId: string | null): Set<string> {
  if (!viewerId) return new Set();
  const profilesDb = readProfilesDb();
  const set = new Set<string>();
  for (const f of profilesDb.follows) {
    if (f.followerId === viewerId) set.add(f.followingId);
  }
  return set;
}

function getFollowerCountMap(): Map<string, number> {
  const profilesDb = readProfilesDb();
  const map = new Map<string, number>();
  for (const f of profilesDb.follows) {
    map.set(f.followingId, (map.get(f.followingId) ?? 0) + 1);
  }
  return map;
}

function isBlockedBetween(userA: string | null, userB: string): boolean {
  if (!userA || userA === userB) return false;
  const profilesDb = readProfilesDb();
  const accA = profilesDb.accounts[userA];
  if (accA?.blockedUsers?.some((b) => b.userId === userB && !b.restrictedOnly)) return true;
  const accB = profilesDb.accounts[userB];
  if (accB?.blockedUsers?.some((b) => b.userId === userA && !b.restrictedOnly)) return true;
  return false;
}

export function canViewPost(post: StoredPost, viewerId: string | null, followingSet?: Set<string>): boolean {
  if (post.deletedAt) return false;
  if (viewerId && post.authorId === viewerId) return true;
  if (isBlockedBetween(viewerId, post.authorId)) return false;
  if (post.visibility === 'public') return true;
  if (!viewerId) return false;
  if (post.visibility === 'private') return false;
  if (post.visibility === 'followers') {
    const fset = followingSet ?? getFollowingSet(viewerId);
    return fset.has(post.authorId);
  }
  return false;
}

function sanitizeMediaList(raw: unknown): PostMediaAttachment[] {
  if (!Array.isArray(raw)) return [];
  const out: PostMediaAttachment[] = [];
  for (const item of raw.slice(0, MAX_MEDIA_PER_POST)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawUrl = typeof obj.url === 'string' ? obj.url.trim() : '';
    const safeUrl =
      rawUrl.startsWith('/api/posts/media/')
        ? rawUrl
        : sanitizeMediaOrHttpUrl(rawUrl);
    if (!safeUrl) continue;
    const mediaType = obj.mediaType === 'video' ? 'video' : 'image';
    out.push({
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 128) : `pm-${crypto.randomUUID()}`,
      mediaType,
      mimeType: typeof obj.mimeType === 'string' ? obj.mimeType.slice(0, 80) : mediaType === 'video' ? 'video/mp4' : 'image/png',
      url: safeUrl,
      originalName: typeof obj.originalName === 'string' ? sanitizePlainText(obj.originalName, 120) : 'media',
      byteSize: typeof obj.byteSize === 'number' && Number.isFinite(obj.byteSize) ? Math.max(0, obj.byteSize) : 0,
      ...(typeof obj.width === 'number' && obj.width > 0 ? { width: Math.round(obj.width) } : {}),
      ...(typeof obj.height === 'number' && obj.height > 0 ? { height: Math.round(obj.height) } : {}),
      ...(typeof obj.alt === 'string' && obj.alt.trim() ? { alt: sanitizePlainText(obj.alt, 200) } : {}),
      ...(obj.isGifOrSticker ? { isGifOrSticker: true } : {}),
    });
  }
  return out;
}

function sanitizeLinkAttachment(raw: unknown): PostLinkAttachment | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const url = typeof obj.url === 'string' ? sanitizeHttpUrl(obj.url) : '';
  if (!url) return null;
  return {
    url,
    ...(typeof obj.title === 'string' && obj.title.trim() ? { title: sanitizePlainText(obj.title, 180) } : {}),
    ...(typeof obj.description === 'string' && obj.description.trim()
      ? { description: sanitizePlainText(obj.description, 320) }
      : {}),
    ...(typeof obj.siteName === 'string' && obj.siteName.trim()
      ? { siteName: sanitizePlainText(obj.siteName, 80) }
      : {}),
    ...(typeof obj.imageUrl === 'string' && sanitizeMediaOrHttpUrl(obj.imageUrl)
      ? { imageUrl: sanitizeMediaOrHttpUrl(obj.imageUrl) }
      : {}),
  };
}

function buildReactionsSummary(
  db: PostsDatabase,
  targetType: 'post' | 'reply',
  targetId: string,
  viewerId: string | null
): { reactions: PostReactionSummary[]; myReaction: PostReactionKey | null; total: number } {
  const counts = new Map<PostReactionKey, number>();
  let myReaction: PostReactionKey | null = null;
  let total = 0;

  for (const r of db.reactions) {
    if (r.targetType !== targetType || r.targetId !== targetId) continue;
    if (!VALID_REACTION_KEYS.has(r.reaction)) continue;
    counts.set(r.reaction, (counts.get(r.reaction) ?? 0) + 1);
    total += 1;
    if (viewerId && r.userId === viewerId) {
      myReaction = r.reaction;
    }
  }

  const reactions: PostReactionSummary[] = [];
  for (const def of POST_REACTIONS) {
    const count = counts.get(def.key) ?? 0;
    if (count > 0) {
      reactions.push({
        key: def.key,
        emoji: def.emoji,
        label: def.label,
        count,
        reactedByMe: myReaction === def.key,
      });
    }
  }
  return { reactions, myReaction, total };
}

function buildPollView(db: PostsDatabase, post: StoredPost, viewerId: string | null): PostPollView | null {
  if (post.format !== 'poll' && post.pollOptions.length === 0) return null;
  const votesByOption = new Map<string, number>();
  let totalVotes = 0;
  let myVoteOptionId: string | null = null;

  for (const v of db.pollVotes) {
    if (v.postId !== post.id) continue;
    votesByOption.set(v.optionId, (votesByOption.get(v.optionId) ?? 0) + 1);
    totalVotes += 1;
    if (viewerId && v.userId === viewerId) {
      myVoteOptionId = v.optionId;
    }
  }

  const isClosed = Boolean(post.pollClosesAt && new Date(post.pollClosesAt).getTime() <= Date.now());
  const options = post.pollOptions.map((opt) => {
    const votes = votesByOption.get(opt.id) ?? 0;
    const percentage = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
    return {
      id: opt.id,
      label: opt.label,
      votes,
      percentage,
    };
  });

  return {
    question: post.pollQuestion || post.text.slice(0, 180) || 'Poll',
    options,
    totalVotes,
    closesAt: post.pollClosesAt,
    isClosed,
    myVoteOptionId,
  };
}

function buildAttribution(
  db: PostsDatabase,
  postId: string | null,
  viewerId: string | null,
  followingSet: Set<string>
): EmbeddedPostAttribution | null {
  if (!postId) return null;
  const target = db.posts.find((p) => p.id === postId);
  if (!target || target.deletedAt) {
    return {
      id: postId,
      format: 'post',
      author: {
        userId: '',
        username: 'deleted',
        displayUsername: 'deleted',
        displayName: 'Unavailable post',
        avatarUrl: null,
        verified: false,
        goldBadge: false,
      },
      text: '',
      media: [],
      link: null,
      poll: null,
      questionPrompt: null,
      createdAt: '',
      unavailable: true,
      unavailableReason: 'This post was deleted by its author.',
    };
  }
  if (!canViewPost(target, viewerId, followingSet)) {
    return {
      id: target.id,
      format: target.format,
      author: getAuthorSummary(target.authorId),
      text: '',
      media: [],
      link: null,
      poll: null,
      questionPrompt: null,
      createdAt: target.createdAt,
      unavailable: true,
      unavailableReason: 'This post is private or restricted.',
    };
  }
  return {
    id: target.id,
    format: target.format,
    author: getAuthorSummary(target.authorId),
    text: target.text,
    media: target.media,
    link: target.link,
    poll: buildPollView(db, target, viewerId),
    questionPrompt: target.questionPrompt,
    createdAt: target.createdAt,
  };
}

export function buildPostView(
  db: PostsDatabase,
  post: StoredPost,
  viewerId: string | null,
  followingSet?: Set<string>
): PostView {
  const fset = followingSet ?? getFollowingSet(viewerId);
  const author = getAuthorSummary(post.authorId);

  let likesCount = 0;
  let likedByMe = false;
  for (const l of db.likes) {
    if (l.targetType === 'post' && l.targetId === post.id) {
      likesCount += 1;
      if (viewerId && l.userId === viewerId) likedByMe = true;
    }
  }

  const { reactions, myReaction, total: totalReactions } = buildReactionsSummary(db, 'post', post.id, viewerId);

  let repliesCount = 0;
  for (const r of db.replies) {
    if (r.postId === post.id && !r.deletedAt) repliesCount += 1;
  }

  let repostsCount = 0;
  let repostedByMe = false;
  let quotesCount = 0;
  let remixesCount = 0;
  for (const p of db.posts) {
    if (p.deletedAt) continue;
    if (p.repostOfPostId === post.id) {
      repostsCount += 1;
      if (viewerId && p.authorId === viewerId) repostedByMe = true;
    }
    if (p.quoteOfPostId === post.id) quotesCount += 1;
    if (p.remixOfPostId === post.id) remixesCount += 1;
  }

  const bookmarkedByMe = Boolean(
    viewerId && db.bookmarks.some((b) => b.postId === post.id && b.userId === viewerId)
  );

  // If this is a pure repost entry, surface the original post nicely while preserving reposter info
  const repostOf = buildAttribution(db, post.repostOfPostId, viewerId, fset);
  const quoteOf = buildAttribution(db, post.quoteOfPostId, viewerId, fset);
  const remixOf = buildAttribution(db, post.remixOfPostId, viewerId, fset);

  return {
    id: post.id,
    format: post.format,
    author,
    text: post.text,
    hashtags: post.hashtags,
    mentions: post.mentions,
    media: post.media,
    link: post.link,
    poll: buildPollView(db, post, viewerId),
    questionPrompt: post.questionPrompt,
    isGlobalDiscussion: post.isGlobalDiscussion,
    topic: post.topic,
    visibility: post.visibility,
    allowRemix: post.allowRemix,
    pinned: post.pinned,
    repostOf,
    quoteOf,
    remixOf,
    repostedBy: post.repostOfPostId ? author : null,
    likesCount,
    likedByMe,
    reactions,
    myReaction,
    totalReactions,
    repliesCount,
    repostsCount,
    repostedByMe,
    quotesCount,
    remixesCount,
    bookmarkedByMe,
    followingAuthor: viewerId ? fset.has(post.authorId) : false,
    isAuthor: Boolean(viewerId && post.authorId === viewerId),
    canRemix:
      post.visibility === 'public' &&
      post.allowRemix &&
      Date.now() - new Date(post.createdAt).getTime() <= 12 * 3_600_000,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    editedAt: post.editedAt,
  };
}

function pushNotification(
  db: PostsDatabase,
  params: {
    userId: string;
    actorId: string;
    type: PostNotificationType;
    postId: string;
    replyId?: string | null;
    reactionEmoji?: string;
    title: string;
    preview: string;
    dedupKey: string;
  }
): PostNotificationView | null {
  if (!params.userId || params.userId === params.actorId) return null;
  if (isBlockedBetween(params.userId, params.actorId)) return null;

  // Deduplicate repeated actions
  const existingIdx = db.notifications.findIndex(
    (n) => n.userId === params.userId && n.dedupKey === params.dedupKey
  );
  const nowIso = new Date().toISOString();

  if (existingIdx !== -1) {
    // Update timestamp & preview only for reaction changes (avoid spam duplicates)
    if (params.type === 'reaction') {
      const updated: StoredPostNotification = {
        ...db.notifications[existingIdx],
        reactionEmoji: params.reactionEmoji,
        title: params.title,
        preview: params.preview,
        readAt: null,
        createdAt: nowIso,
      };
      db.notifications.splice(existingIdx, 1);
      db.notifications.unshift(updated);
      return toNotificationView(updated);
    }
    return null;
  }

  const record: StoredPostNotification = {
    id: `pnotif-${crypto.randomUUID()}`,
    userId: params.userId,
    type: params.type,
    actorId: params.actorId,
    postId: params.postId,
    replyId: params.replyId ?? null,
    reactionEmoji: params.reactionEmoji,
    title: sanitizePlainText(params.title, 120),
    preview: sanitizePlainText(params.preview, 180),
    dedupKey: params.dedupKey,
    readAt: null,
    createdAt: nowIso,
  };

  db.notifications.unshift(record);
  // Keep per-user notifications bounded
  let userCount = 0;
  db.notifications = db.notifications.filter((n) => {
    if (n.userId !== params.userId) return true;
    userCount += 1;
    return userCount <= MAX_NOTIFICATIONS_PER_USER;
  });

  return toNotificationView(record);
}

function toNotificationView(n: StoredPostNotification): PostNotificationView {
  return {
    id: n.id,
    userId: n.userId,
    type: n.type,
    actor: getAuthorSummary(n.actorId),
    postId: n.postId,
    replyId: n.replyId,
    reactionEmoji: n.reactionEmoji,
    title: n.title,
    preview: n.preview,
    readAt: n.readAt,
    createdAt: n.createdAt,
  };
}

function computeEngagementScore(db: PostsDatabase, post: StoredPost): number {
  let likes = 0;
  for (const l of db.likes) {
    if (l.targetType === 'post' && l.targetId === post.id) likes += 1;
  }
  let reactions = 0;
  for (const r of db.reactions) {
    if (r.targetType === 'post' && r.targetId === post.id) reactions += 1;
  }
  let replies = 0;
  for (const r of db.replies) {
    if (r.postId === post.id && !r.deletedAt) replies += 1;
  }
  let votes = 0;
  for (const v of db.pollVotes) {
    if (v.postId === post.id) votes += 1;
  }
  let shares = 0;
  for (const p of db.posts) {
    if (p.deletedAt) continue;
    if (p.repostOfPostId === post.id || p.quoteOfPostId === post.id || p.remixOfPostId === post.id) {
      shares += 1;
    }
  }
  return likes * 2 + reactions * 2 + replies * 4 + votes * 1.5 + shares * 5;
}

export function queryFeed(
  viewerId: string | null,
  options: {
    tab?: HomeFeedTab;
    sort?: 'recent' | 'popular' | 'active';
    topic?: string;
    hashtag?: string;
    authorId?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }
): FeedResponse {
  const db = readPostsDb();
  const tab: HomeFeedTab = options.tab ?? 'for-you';
  const followingSet = getFollowingSet(viewerId);
  const hiddenSet = new Set(
    viewerId ? db.hiddenPosts.filter((h) => h.userId === viewerId).map((h) => h.postId) : []
  );
  const bookmarkedSet = new Set(
    viewerId ? db.bookmarks.filter((b) => b.userId === viewerId).map((b) => b.postId) : []
  );

  const hashtagFilter = options.hashtag?.replace(/^#/, '').trim().toLowerCase() || '';
  const topicFilter = options.topic?.trim().toLowerCase() || '';
  const searchQuery = options.q?.trim().toLowerCase() || '';

  let filtered = db.posts.filter((p) => {
    if (!canViewPost(p, viewerId, followingSet)) return false;
    if (hiddenSet.has(p.id) && tab !== 'saved') return false;
    if (options.authorId && p.authorId !== options.authorId) return false;
    if (hashtagFilter && !p.hashtags.includes(hashtagFilter)) return false;
    if (topicFilter && (p.topic || '').toLowerCase() !== topicFilter) return false;
    if (searchQuery) {
      const author = getAuthorSummary(p.authorId);
      const hay = `${p.text} ${p.questionPrompt || ''} ${p.pollQuestion || ''} ${p.topic || ''} ${p.hashtags.join(' ')} ${author.displayName} ${author.username}`.toLowerCase();
      if (!hay.includes(searchQuery)) return false;
    }

    if (tab === 'following') {
      if (!viewerId) return false;
      return followingSet.has(p.authorId) || p.authorId === viewerId;
    }
    if (tab === 'global') {
      return p.visibility === 'public' && (p.isGlobalDiscussion || p.format === 'question' || p.format === 'poll' || Boolean(p.topic));
    }
    if (tab === 'saved') {
      if (!viewerId) return false;
      return bookmarkedSet.has(p.id);
    }
    if (tab === 'trending') {
      return p.visibility === 'public';
    }
    return true;
  });

  // Deduplicate pure reposts showing the same original post in the same feed window
  const seenOriginalIds = new Set<string>();
  filtered = filtered.sort((a, b) => {
    if (options.authorId && a.pinned !== b.pinned) {
      return a.pinned ? -1 : 1;
    }
    if (tab === 'following') {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    if (tab === 'saved') {
      const bAt = db.bookmarks.find((bk) => bk.postId === b.id && bk.userId === viewerId)?.createdAt || b.createdAt;
      const aAt = db.bookmarks.find((bk) => bk.postId === a.id && bk.userId === viewerId)?.createdAt || a.createdAt;
      return new Date(bAt).getTime() - new Date(aAt).getTime();
    }
    if (tab === 'trending' || (tab === 'global' && options.sort === 'popular')) {
      const diff = computeEngagementScore(db, b) - computeEngagementScore(db, a);
      if (diff !== 0) return diff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    if (tab === 'global' && options.sort === 'active') {
      const lastReplyTs = (post: StoredPost) => {
        let max = new Date(post.createdAt).getTime();
        for (const r of db.replies) {
          if (r.postId === post.id && !r.deletedAt) {
            const t = new Date(r.createdAt).getTime();
            if (t > max) max = t;
          }
        }
        return max;
      };
      return lastReplyTs(b) - lastReplyTs(a);
    }
    if (tab === 'global') {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    // For You: gentle blend of recency, engagement, and following affinity
    const score = (post: StoredPost) => {
      const ageHours = Math.max(0.5, (Date.now() - new Date(post.createdAt).getTime()) / 3_600_000);
      const eng = computeEngagementScore(db, post);
      const followBoost = followingSet.has(post.authorId) ? 6 : 0;
      return (eng + 4 + followBoost) / Math.pow(ageHours + 2, 0.55);
    };
    const diff = score(b) - score(a);
    if (Math.abs(diff) > 0.01) return diff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const deduped: StoredPost[] = [];
  for (const post of filtered) {
    const key = post.repostOfPostId ?? post.id;
    if (seenOriginalIds.has(key)) continue;
    seenOriginalIds.add(key);
    deduped.push(post);
  }

  const total = deduped.length;
  const limit = Math.max(1, Math.min(50, options.limit ?? 20));
  const offset = Math.max(0, options.offset ?? 0);
  const slice = deduped.slice(offset, offset + limit);
  const posts = slice.map((p) => buildPostView(db, p, viewerId, followingSet));
  const hasMore = offset + slice.length < total;

  return {
    posts,
    total,
    hasMore,
    nextOffset: hasMore ? offset + slice.length : null,
  };
}

export function getTrendingData(viewerId: string | null): TrendingPayload {
  const db = readPostsDb();
  const followingSet = getFollowingSet(viewerId);
  const publicPosts = db.posts.filter((p) => p.visibility === 'public' && canViewPost(p, viewerId, followingSet));

  // Real hashtag aggregation
  const tagMap = new Map<string, { postsCount: number; engagementScore: number }>();
  for (const post of publicPosts) {
    const eng = computeEngagementScore(db, post);
    for (const tag of post.hashtags) {
      const prev = tagMap.get(tag) ?? { postsCount: 0, engagementScore: 0 };
      prev.postsCount += 1;
      prev.engagementScore += eng + 1;
      tagMap.set(tag, prev);
    }
  }
  const hashtags: TrendingHashtagItem[] = Array.from(tagMap.entries())
    .map(([tag, info]) => ({ tag, ...info }))
    .sort((a, b) => b.engagementScore - a.engagementScore || b.postsCount - a.postsCount)
    .slice(0, 12);

  // Popular posts (genuine activity)
  const scored = publicPosts.map((p) => ({
    post: p,
    score: computeEngagementScore(db, p),
    repliesCount: db.replies.filter((r) => r.postId === p.id && !r.deletedAt).length,
  }));

  const popularPosts = [...scored]
    .sort((a, b) => b.score - a.score || new Date(b.post.createdAt).getTime() - new Date(a.post.createdAt).getTime())
    .slice(0, 10)
    .map((x) => buildPostView(db, x.post, viewerId, followingSet));

  // Trending discussions (questions, global discussions, or high-reply posts)
  const discussions = [...scored]
    .filter((x) => x.post.isGlobalDiscussion || x.post.format === 'question' || x.repliesCount > 0)
    .sort((a, b) => b.repliesCount - a.repliesCount || b.score - a.score)
    .slice(0, 8)
    .map((x) => buildPostView(db, x.post, viewerId, followingSet));

  // Growing conversations (active within last 7 days with replies or remixes)
  const weekMs = 7 * 24 * 3_600_000;
  const growingConversations = [...scored]
    .filter((x) => Date.now() - new Date(x.post.createdAt).getTime() <= weekMs)
    .sort((a, b) => b.score - a.score || new Date(b.post.createdAt).getTime() - new Date(a.post.createdAt).getTime())
    .slice(0, 6)
    .map((x) => buildPostView(db, x.post, viewerId, followingSet));

  // Popular public accounts (strictly real users with public posts)
  const followerCounts = getFollowerCountMap();
  const accountMap = new Map<string, { postsCount: number; engagementScore: number }>();
  for (const x of scored) {
    const prev = accountMap.get(x.post.authorId) ?? { postsCount: 0, engagementScore: 0 };
    prev.postsCount += 1;
    prev.engagementScore += x.score;
    accountMap.set(x.post.authorId, prev);
  }
  const popularAccounts: PopularAccountItem[] = Array.from(accountMap.entries())
    .map(([uid, info]) => ({
      author: getAuthorSummary(uid),
      postsCount: info.postsCount,
      followersCount: followerCounts.get(uid) ?? 0,
      engagementScore: info.engagementScore,
      followingByMe: followingSet.has(uid),
    }))
    .sort((a, b) => b.engagementScore - a.engagementScore || b.followersCount - a.followersCount)
    .slice(0, 8);

  return {
    hashtags,
    discussions,
    popularPosts,
    growingConversations,
    popularAccounts,
  };
}

export function getGlobalTopics(viewerId: string | null): TrendingTopicItem[] {
  const db = readPostsDb();
  const followingSet = getFollowingSet(viewerId);
  const map = new Map<string, { postsCount: number; repliesCount: number }>();
  for (const post of db.posts) {
    if (post.visibility !== 'public' || !canViewPost(post, viewerId, followingSet)) continue;
    if (!post.topic) continue;
    const key = post.topic.trim();
    const prev = map.get(key) ?? { postsCount: 0, repliesCount: 0 };
    prev.postsCount += 1;
    prev.repliesCount += db.replies.filter((r) => r.postId === post.id && !r.deletedAt).length;
    map.set(key, prev);
  }
  return Array.from(map.entries())
    .map(([topic, info]) => ({ topic, ...info }))
    .sort((a, b) => b.postsCount - a.postsCount || b.repliesCount - a.repliesCount)
    .slice(0, 12);
}

export async function createPost(params: {
  authorId: string;
  format?: PostFormat;
  text?: string;
  media?: unknown;
  link?: unknown;
  pollQuestion?: string;
  pollOptions?: string[];
  pollDurationHours?: number | null;
  questionPrompt?: string;
  isGlobalDiscussion?: boolean;
  topic?: string;
  visibility?: PostVisibility;
  allowRemix?: boolean;
  quoteOfPostId?: string | null;
  remixOfPostId?: string | null;
}): Promise<
  | { ok: true; post: PostView; notifications: PostNotificationView[] }
  | { ok: false; status: number; error: string }
> {
  const text = sanitizePlainText(params.text ?? '', POST_MAX_LENGTH);
  const media = sanitizeMediaList(params.media);
  const link = sanitizeLinkAttachment(params.link);
  const visibility: PostVisibility =
    params.visibility === 'followers' || params.visibility === 'private' ? params.visibility : 'public';
  const allowRemix = params.allowRemix !== false && visibility === 'public';
  const topic = params.topic ? sanitizePlainText(params.topic, 40) || null : null;
  const isGlobalDiscussion = Boolean(params.isGlobalDiscussion) && visibility === 'public';
  const questionPrompt = params.questionPrompt ? sanitizePlainText(params.questionPrompt, 240) || null : null;

  let format: PostFormat = params.format ?? 'post';
  let pollOptions: StoredPollOption[] = [];
  let pollQuestion: string | null = null;
  let pollClosesAt: string | null = null;

  if (params.remixOfPostId) {
    format = 'remix';
  } else if (params.quoteOfPostId) {
    format = 'quote';
  } else if (format === 'poll' || (Array.isArray(params.pollOptions) && params.pollOptions.length > 0)) {
    format = 'poll';
    const cleanOpts = (Array.isArray(params.pollOptions) ? params.pollOptions : [])
      .map((o) => sanitizePlainText(String(o ?? ''), 80))
      .filter(Boolean)
      .slice(0, MAX_POLL_OPTIONS);
    if (cleanOpts.length < MIN_POLL_OPTIONS) {
      return { ok: false, status: 400, error: 'Polls require at least 2 options.' };
    }
    pollOptions = cleanOpts.map((label, idx) => ({ id: `opt-${idx + 1}-${crypto.randomBytes(2).toString('hex')}`, label }));
    pollQuestion = sanitizePlainText(params.pollQuestion || text, 240) || 'Poll';
    if (params.pollDurationHours && Number.isFinite(params.pollDurationHours) && params.pollDurationHours > 0) {
      const hours = Math.min(MAX_POLL_DURATION_HOURS, Math.max(1, params.pollDurationHours));
      pollClosesAt = new Date(Date.now() + hours * 3_600_000).toISOString();
    }
  } else if (format === 'question' || questionPrompt) {
    format = 'question';
  }

  if (!text && media.length === 0 && !link && pollOptions.length === 0 && !questionPrompt && !params.quoteOfPostId && !params.remixOfPostId) {
    return { ok: false, status: 400, error: 'Write something or attach media before publishing.' };
  }

  return mutatePostsDb((db) => {
    const notifications: PostNotificationView[] = [];
    const actor = getAuthorSummary(params.authorId);

    let quoteOfPostId: string | null = null;
    let remixOfPostId: string | null = null;

    if (params.remixOfPostId) {
      const orig = db.posts.find((p) => p.id === params.remixOfPostId && !p.deletedAt);
      if (!orig) {
        return { ok: false as const, status: 404, error: 'Original post not found.' };
      }
      if (!canViewPost(orig, params.authorId)) {
        return { ok: false as const, status: 403, error: 'You cannot remix a private post.' };
      }
      if (!orig.allowRemix) {
        return { ok: false as const, status: 403, error: 'The author has disabled remixes for this post.' };
      }
      remixOfPostId = orig.id;
      const n = pushNotification(db, {
        userId: orig.authorId,
        actorId: params.authorId,
        type: 'remix',
        postId: orig.id,
        title: `${actor.displayName} remixed your post`,
        preview: text || 'Created a Tressle Remix',
        dedupKey: `remix:${orig.id}:${params.authorId}`,
      });
      if (n) notifications.push(n);
    } else if (params.quoteOfPostId) {
      const orig = db.posts.find((p) => p.id === params.quoteOfPostId && !p.deletedAt);
      if (!orig) {
        return { ok: false as const, status: 404, error: 'Original post not found.' };
      }
      if (!canViewPost(orig, params.authorId)) {
        return { ok: false as const, status: 403, error: 'You cannot quote a private post.' };
      }
      quoteOfPostId = orig.id;
      const n = pushNotification(db, {
        userId: orig.authorId,
        actorId: params.authorId,
        type: 'quote',
        postId: orig.id,
        title: `${actor.displayName} quoted your post`,
        preview: text || 'Quoted your post',
        dedupKey: `quote:${orig.id}:${params.authorId}`,
      });
      if (n) notifications.push(n);
    }

    const hashtags = extractHashtags(`${text} ${questionPrompt || ''} ${pollQuestion || ''}`);
    const mentions = extractMentions(`${text} ${questionPrompt || ''}`);
    const nowIso = new Date().toISOString();

    const post: StoredPost = {
      id: `post-${crypto.randomUUID()}`,
      format,
      authorId: params.authorId,
      text,
      hashtags,
      mentions,
      media,
      link,
      pollQuestion,
      pollOptions,
      pollClosesAt,
      questionPrompt,
      isGlobalDiscussion,
      topic,
      visibility,
      allowRemix,
      pinned: false,
      repostOfPostId: null,
      quoteOfPostId,
      remixOfPostId,
      createdAt: nowIso,
      updatedAt: nowIso,
      editedAt: null,
      deletedAt: null,
    };

    db.posts.unshift(post);

    // Notify mentioned users
    for (const handle of mentions) {
      const uid = findUserIdByUsername(handle);
      if (uid && uid !== params.authorId) {
        const n = pushNotification(db, {
          userId: uid,
          actorId: params.authorId,
          type: 'mention',
          postId: post.id,
          title: `${actor.displayName} mentioned you`,
          preview: text || questionPrompt || 'Mentioned you in a post',
          dedupKey: `mention:${post.id}:${params.authorId}:${uid}`,
        });
        if (n) notifications.push(n);
      }
    }

    return {
      ok: true as const,
      post: buildPostView(db, post, params.authorId),
      notifications,
    };
  });
}

export async function updatePost(
  postId: string,
  actorId: string,
  patch: {
    text?: string;
    media?: unknown;
    link?: unknown;
    questionPrompt?: string | null;
    topic?: string | null;
    visibility?: PostVisibility;
    allowRemix?: boolean;
    pinned?: boolean;
  }
): Promise<{ ok: true; post: PostView } | { ok: false; status: number; error: string }> {
  return mutatePostsDb((db) => {
    const post = db.posts.find((p) => p.id === postId && !p.deletedAt);
    if (!post) return { ok: false as const, status: 404, error: 'Post not found.' };
    if (post.authorId !== actorId) {
      return { ok: false as const, status: 403, error: 'You can only edit your own posts.' };
    }

    if (typeof patch.text === 'string') {
      post.text = sanitizePlainText(patch.text, POST_MAX_LENGTH);
      post.hashtags = extractHashtags(`${post.text} ${post.questionPrompt || ''} ${post.pollQuestion || ''}`);
      post.mentions = extractMentions(`${post.text} ${post.questionPrompt || ''}`);
      post.editedAt = new Date().toISOString();
    }
    if (patch.media !== undefined) {
      post.media = sanitizeMediaList(patch.media);
      post.editedAt = new Date().toISOString();
    }
    if (patch.link !== undefined) {
      post.link = sanitizeLinkAttachment(patch.link);
      post.editedAt = new Date().toISOString();
    }
    if (patch.questionPrompt !== undefined) {
      post.questionPrompt = patch.questionPrompt ? sanitizePlainText(patch.questionPrompt, 240) || null : null;
    }
    if (patch.topic !== undefined) {
      post.topic = patch.topic ? sanitizePlainText(patch.topic, 40) || null : null;
    }
    if (patch.visibility === 'public' || patch.visibility === 'followers' || patch.visibility === 'private') {
      post.visibility = patch.visibility;
      if (post.visibility !== 'public') {
        post.allowRemix = false;
        post.isGlobalDiscussion = false;
      }
    }
    if (typeof patch.allowRemix === 'boolean') {
      post.allowRemix = post.visibility === 'public' ? patch.allowRemix : false;
    }
    if (typeof patch.pinned === 'boolean') {
      if (patch.pinned) {
        // Keep one pinned post cleanly at a time or allow toggling
        for (const p of db.posts) {
          if (p.authorId === actorId && p.id !== post.id && p.pinned) {
            p.pinned = false;
          }
        }
      }
      post.pinned = patch.pinned;
    }

    post.updatedAt = new Date().toISOString();
    return { ok: true as const, post: buildPostView(db, post, actorId) };
  });
}

export async function deletePost(
  postId: string,
  actorId: string
): Promise<{ ok: true; postId: string } | { ok: false; status: number; error: string }> {
  return mutatePostsDb((db) => {
    const post = db.posts.find((p) => p.id === postId && !p.deletedAt);
    if (!post) return { ok: false as const, status: 404, error: 'Post not found.' };
    if (post.authorId !== actorId) {
      return { ok: false as const, status: 403, error: 'You can only delete your own posts.' };
    }
    const nowIso = new Date().toISOString();
    post.deletedAt = nowIso;
    post.updatedAt = nowIso;
    // Also clean up repost shells pointing to this deleted post
    for (const p of db.posts) {
      if (p.repostOfPostId === postId && !p.deletedAt) {
        p.deletedAt = nowIso;
      }
    }
    db.bookmarks = db.bookmarks.filter((b) => b.postId !== postId);
    return { ok: true as const, postId };
  });
}

export async function toggleLike(
  targetType: 'post' | 'reply',
  targetId: string,
  userId: string
): Promise<
  | { ok: true; liked: boolean; likesCount: number; notification: PostNotificationView | null }
  | { ok: false; status: number; error: string }
> {
  return mutatePostsDb((db) => {
    let ownerId = '';
    let postId = targetId;
    let preview = '';

    if (targetType === 'post') {
      const post = db.posts.find((p) => p.id === targetId && !p.deletedAt);
      if (!post || !canViewPost(post, userId)) {
        return { ok: false as const, status: 404, error: 'Post not found.' };
      }
      ownerId = post.authorId;
      preview = post.text || post.questionPrompt || post.pollQuestion || 'Liked your post';
    } else {
      const reply = db.replies.find((r) => r.id === targetId && !r.deletedAt);
      if (!reply) return { ok: false as const, status: 404, error: 'Reply not found.' };
      ownerId = reply.authorId;
      postId = reply.postId;
      preview = reply.text || 'Liked your reply';
    }

    const idx = db.likes.findIndex(
      (l) => l.targetType === targetType && l.targetId === targetId && l.userId === userId
    );
    let liked = false;
    let notification: PostNotificationView | null = null;
    if (idx !== -1) {
      db.likes.splice(idx, 1);
      liked = false;
    } else {
      db.likes.push({ targetType, targetId, userId, createdAt: new Date().toISOString() });
      liked = true;
      const actor = getAuthorSummary(userId);
      notification = pushNotification(db, {
        userId: ownerId,
        actorId: userId,
        type: 'like',
        postId,
        replyId: targetType === 'reply' ? targetId : null,
        title: `${actor.displayName} liked your ${targetType}`,
        preview,
        dedupKey: `like:${targetType}:${targetId}:${userId}`,
      });
    }

    const likesCount = db.likes.filter((l) => l.targetType === targetType && l.targetId === targetId).length;
    return { ok: true as const, liked, likesCount, notification };
  });
}

export async function setReaction(
  targetType: 'post' | 'reply',
  targetId: string,
  userId: string,
  reactionKey: string | null
): Promise<
  | { ok: true; reactions: PostReactionSummary[]; myReaction: PostReactionKey | null; total: number; notification: PostNotificationView | null }
  | { ok: false; status: number; error: string }
> {
  if (reactionKey !== null && !VALID_REACTION_KEYS.has(reactionKey)) {
    return { ok: false, status: 400, error: 'Invalid reaction.' };
  }

  return mutatePostsDb((db) => {
    let ownerId = '';
    let postId = targetId;
    let preview = '';

    if (targetType === 'post') {
      const post = db.posts.find((p) => p.id === targetId && !p.deletedAt);
      if (!post || !canViewPost(post, userId)) {
        return { ok: false as const, status: 404, error: 'Post not found.' };
      }
      ownerId = post.authorId;
      preview = post.text || post.questionPrompt || post.pollQuestion || 'Reacted to your post';
    } else {
      const reply = db.replies.find((r) => r.id === targetId && !r.deletedAt);
      if (!reply) return { ok: false as const, status: 404, error: 'Reply not found.' };
      ownerId = reply.authorId;
      postId = reply.postId;
      preview = reply.text || 'Reacted to your reply';
    }

    const existingIdx = db.reactions.findIndex(
      (r) => r.targetType === targetType && r.targetId === targetId && r.userId === userId
    );
    let notification: PostNotificationView | null = null;

    if (reactionKey === null) {
      if (existingIdx !== -1) db.reactions.splice(existingIdx, 1);
    } else if (existingIdx !== -1 && db.reactions[existingIdx].reaction === reactionKey) {
      // Toggle off when clicking the same reaction again
      db.reactions.splice(existingIdx, 1);
    } else {
      const key = reactionKey as PostReactionKey;
      if (existingIdx !== -1) {
        db.reactions[existingIdx].reaction = key;
        db.reactions[existingIdx].createdAt = new Date().toISOString();
      } else {
        db.reactions.push({
          targetType,
          targetId,
          userId,
          reaction: key,
          createdAt: new Date().toISOString(),
        });
      }
      const def = REACTION_DEF_MAP.get(key);
      const actor = getAuthorSummary(userId);
      notification = pushNotification(db, {
        userId: ownerId,
        actorId: userId,
        type: 'reaction',
        postId,
        replyId: targetType === 'reply' ? targetId : null,
        reactionEmoji: def?.emoji,
        title: `${actor.displayName} reacted ${def?.emoji ?? ''} to your ${targetType}`,
        preview,
        dedupKey: `reaction:${targetType}:${targetId}:${userId}`,
      });
    }

    const summary = buildReactionsSummary(db, targetType, targetId, userId);
    return { ok: true as const, ...summary, notification };
  });
}

export async function voteOnPoll(
  postId: string,
  optionId: string,
  userId: string
): Promise<
  | { ok: true; poll: PostPollView; notification: PostNotificationView | null }
  | { ok: false; status: number; error: string }
> {
  return mutatePostsDb((db) => {
    const post = db.posts.find((p) => p.id === postId && !p.deletedAt);
    if (!post || !canViewPost(post, userId)) {
      return { ok: false as const, status: 404, error: 'Poll not found.' };
    }
    if (post.pollOptions.length === 0) {
      return { ok: false as const, status: 400, error: 'This post is not a poll.' };
    }
    if (post.pollClosesAt && new Date(post.pollClosesAt).getTime() <= Date.now()) {
      return { ok: false as const, status: 400, error: 'This poll has closed.' };
    }
    const opt = post.pollOptions.find((o) => o.id === optionId);
    if (!opt) {
      return { ok: false as const, status: 400, error: 'Invalid poll option.' };
    }
    const alreadyVoted = db.pollVotes.some((v) => v.postId === postId && v.userId === userId);
    if (alreadyVoted) {
      return { ok: false as const, status: 409, error: 'You have already voted in this poll.' };
    }
    db.pollVotes.push({
      postId,
      optionId,
      userId,
      createdAt: new Date().toISOString(),
    });
    const actor = getAuthorSummary(userId);
    const notification = pushNotification(db, {
      userId: post.authorId,
      actorId: userId,
      type: 'poll_vote',
      postId: post.id,
      title: `${actor.displayName} voted in your poll`,
      preview: post.pollQuestion || opt.label,
      dedupKey: `poll_vote:${post.id}:${userId}`,
    });
    const poll = buildPollView(db, post, userId)!;
    return { ok: true as const, poll, notification };
  });
}

export function getPollVoters(
  postId: string,
  requesterId: string
): { ok: true; voters: PollVoterSummary[] } | { ok: false; status: number; error: string } {
  const db = readPostsDb();
  const post = db.posts.find((p) => p.id === postId && !p.deletedAt);
  if (!post) return { ok: false, status: 404, error: 'Poll not found.' };
  if (post.authorId !== requesterId) {
    return { ok: false, status: 403, error: 'Only the poll author can view voter participation.' };
  }
  const optMap = new Map(post.pollOptions.map((o) => [o.id, o.label]));
  const voters: PollVoterSummary[] = db.pollVotes
    .filter((v) => v.postId === postId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((v) => ({
      optionId: v.optionId,
      optionLabel: optMap.get(v.optionId) || 'Option',
      user: getAuthorSummary(v.userId),
      votedAt: v.createdAt,
    }));
  return { ok: true, voters };
}

export async function toggleRepost(
  postId: string,
  userId: string
): Promise<
  | { ok: true; reposted: boolean; repostsCount: number; notification: PostNotificationView | null }
  | { ok: false; status: number; error: string }
> {
  return mutatePostsDb((db) => {
    const orig = db.posts.find((p) => p.id === postId && !p.deletedAt);
    if (!orig || !canViewPost(orig, userId)) {
      return { ok: false as const, status: 404, error: 'Post not found.' };
    }
    if (orig.visibility !== 'public') {
      return { ok: false as const, status: 403, error: 'Only public posts can be reposted.' };
    }
    const existing = db.posts.find(
      (p) => !p.deletedAt && p.repostOfPostId === postId && p.authorId === userId
    );
    let reposted = false;
    let notification: PostNotificationView | null = null;
    if (existing) {
      existing.deletedAt = new Date().toISOString();
      reposted = false;
    } else {
      const nowIso = new Date().toISOString();
      db.posts.unshift({
        id: `post-${crypto.randomUUID()}`,
        format: 'post',
        authorId: userId,
        text: '',
        hashtags: [],
        mentions: [],
        media: [],
        link: null,
        pollQuestion: null,
        pollOptions: [],
        pollClosesAt: null,
        questionPrompt: null,
        isGlobalDiscussion: false,
        topic: null,
        visibility: 'public',
        allowRemix: false,
        pinned: false,
        repostOfPostId: postId,
        quoteOfPostId: null,
        remixOfPostId: null,
        createdAt: nowIso,
        updatedAt: nowIso,
        editedAt: null,
        deletedAt: null,
      });
      reposted = true;
      const actor = getAuthorSummary(userId);
      notification = pushNotification(db, {
        userId: orig.authorId,
        actorId: userId,
        type: 'repost',
        postId: orig.id,
        title: `${actor.displayName} reposted your post`,
        preview: orig.text || orig.questionPrompt || orig.pollQuestion || 'Reposted your post',
        dedupKey: `repost:${orig.id}:${userId}`,
      });
    }
    const repostsCount = db.posts.filter((p) => !p.deletedAt && p.repostOfPostId === postId).length;
    return { ok: true as const, reposted, repostsCount, notification };
  });
}

export async function toggleBookmark(
  postId: string,
  userId: string
): Promise<{ ok: true; bookmarked: boolean } | { ok: false; status: number; error: string }> {
  return mutatePostsDb((db) => {
    const post = db.posts.find((p) => p.id === postId && !p.deletedAt);
    if (!post || !canViewPost(post, userId)) {
      return { ok: false as const, status: 404, error: 'Post not found.' };
    }
    const idx = db.bookmarks.findIndex((b) => b.postId === postId && b.userId === userId);
    if (idx !== -1) {
      db.bookmarks.splice(idx, 1);
      return { ok: true as const, bookmarked: false };
    }
    db.bookmarks.push({ postId, userId, createdAt: new Date().toISOString() });
    return { ok: true as const, bookmarked: true };
  });
}

export async function hidePostForUser(postId: string, userId: string): Promise<{ ok: true }> {
  return mutatePostsDb((db) => {
    if (!db.hiddenPosts.some((h) => h.postId === postId && h.userId === userId)) {
      db.hiddenPosts.push({ postId, userId, createdAt: new Date().toISOString() });
    }
    return { ok: true as const };
  });
}

export async function reportPost(
  postId: string,
  reporterId: string,
  reason: string,
  details?: string
): Promise<{ ok: true; id: string } | { ok: false; status: number; error: string }> {
  return mutatePostsDb((db) => {
    const post = db.posts.find((p) => p.id === postId && !p.deletedAt);
    if (!post) return { ok: false as const, status: 404, error: 'Post not found.' };
    const id = `prep-${crypto.randomUUID()}`;
    db.reports.push({
      id,
      postId,
      reporterId,
      reason: sanitizePlainText(reason, 80) || 'Inappropriate content',
      details: sanitizePlainText(details || '', 400),
      createdAt: new Date().toISOString(),
    });
    return { ok: true as const, id };
  });
}

export async function toggleFollowAuthor(
  actorId: string,
  targetUserId: string
): Promise<{ ok: true; following: boolean } | { ok: false; status: number; error: string }> {
  if (actorId === targetUserId) {
    return { ok: false, status: 400, error: 'You cannot follow yourself.' };
  }
  return mutateProfilesDb((db) => {
    const idx = db.follows.findIndex(
      (f) => f.followerId === actorId && f.followingId === targetUserId
    );
    if (idx !== -1) {
      db.follows.splice(idx, 1);
      return { ok: true as const, following: false };
    }
    db.follows.push({
      followerId: actorId,
      followingId: targetUserId,
      createdAt: new Date().toISOString(),
    });
    return { ok: true as const, following: true };
  });
}

function buildReplyView(db: PostsDatabase, r: StoredPostReply, viewerId: string | null): PostReplyView {
  let likesCount = 0;
  let likedByMe = false;
  for (const l of db.likes) {
    if (l.targetType === 'reply' && l.targetId === r.id) {
      likesCount += 1;
      if (viewerId && l.userId === viewerId) likedByMe = true;
    }
  }
  const { reactions, myReaction } = buildReactionsSummary(db, 'reply', r.id, viewerId);
  const repliesCount = db.replies.filter((c) => c.parentReplyId === r.id && !c.deletedAt).length;
  return {
    id: r.id,
    postId: r.postId,
    parentReplyId: r.parentReplyId,
    author: getAuthorSummary(r.authorId),
    text: r.text,
    mentions: r.mentions,
    media: r.media,
    likesCount,
    likedByMe,
    reactions,
    myReaction,
    repliesCount,
    isAuthor: Boolean(viewerId && r.authorId === viewerId),
    createdAt: r.createdAt,
    editedAt: r.editedAt,
  };
}

export function listReplies(
  postId: string,
  viewerId: string | null,
  options: { sort?: 'relevant' | 'newest' | 'oldest'; limit?: number; offset?: number }
): { ok: true; replies: PostReplyView[]; total: number; hasMore: boolean } | { ok: false; status: number; error: string } {
  const db = readPostsDb();
  const post = db.posts.find((p) => p.id === postId && !p.deletedAt);
  if (!post || !canViewPost(post, viewerId)) {
    return { ok: false, status: 404, error: 'Post not found.' };
  }

  const allActive = db.replies.filter((r) => r.postId === postId && !r.deletedAt);
  const roots = allActive.filter((r) => !r.parentReplyId);

  const sort = options.sort ?? 'relevant';
  const scoreReply = (r: StoredPostReply) => {
    const likes = db.likes.filter((l) => l.targetType === 'reply' && l.targetId === r.id).length;
    const rx = db.reactions.filter((x) => x.targetType === 'reply' && x.targetId === r.id).length;
    const kids = allActive.filter((c) => c.parentReplyId === r.id).length;
    return likes * 2 + rx * 2 + kids * 3;
  };

  roots.sort((a, b) => {
    if (sort === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    if (sort === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    const diff = scoreReply(b) - scoreReply(a);
    if (diff !== 0) return diff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const limit = Math.max(1, Math.min(50, options.limit ?? 20));
  const offset = Math.max(0, options.offset ?? 0);
  const slice = roots.slice(offset, offset + limit);

  const attachChildren = (parent: StoredPostReply): PostReplyView => {
    const view = buildReplyView(db, parent, viewerId);
    const kids = allActive
      .filter((c) => c.parentReplyId === parent.id)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    view.children = kids.map(attachChildren);
    return view;
  };

  return {
    ok: true,
    replies: slice.map(attachChildren),
    total: allActive.length,
    hasMore: offset + slice.length < roots.length,
  };
}

export async function createReply(params: {
  postId: string;
  authorId: string;
  parentReplyId?: string | null;
  text: string;
  media?: unknown;
}): Promise<
  | { ok: true; reply: PostReplyView; repliesCount: number; notifications: PostNotificationView[] }
  | { ok: false; status: number; error: string }
> {
  const text = sanitizePlainText(params.text ?? '', REPLY_MAX_LENGTH);
  const media = sanitizeMediaList(params.media);
  if (!text && media.length === 0) {
    return { ok: false, status: 400, error: 'Write a reply or attach media.' };
  }

  return mutatePostsDb((db) => {
    const post = db.posts.find((p) => p.id === params.postId && !p.deletedAt);
    if (!post || !canViewPost(post, params.authorId)) {
      return { ok: false as const, status: 404, error: 'Post not found.' };
    }

    let parentReply: StoredPostReply | null = null;
    if (params.parentReplyId) {
      parentReply = db.replies.find(
        (r) => r.id === params.parentReplyId && r.postId === params.postId && !r.deletedAt
      ) ?? null;
      if (!parentReply) {
        return { ok: false as const, status: 404, error: 'Parent reply not found.' };
      }
    }

    const mentions = extractMentions(text);
    const nowIso = new Date().toISOString();
    const reply: StoredPostReply = {
      id: `rep-${crypto.randomUUID()}`,
      postId: params.postId,
      parentReplyId: parentReply ? parentReply.id : null,
      authorId: params.authorId,
      text,
      mentions,
      media,
      createdAt: nowIso,
      editedAt: null,
      deletedAt: null,
    };
    db.replies.push(reply);

    const notifications: PostNotificationView[] = [];
    const actor = getAuthorSummary(params.authorId);

    // Notify post author
    const nPost = pushNotification(db, {
      userId: post.authorId,
      actorId: params.authorId,
      type: post.format === 'question' ? 'question_reply' : 'reply',
      postId: post.id,
      replyId: reply.id,
      title:
        post.format === 'question'
          ? `${actor.displayName} answered your question`
          : `${actor.displayName} replied to your post`,
      preview: text || 'Sent a media reply',
      dedupKey: `reply:${post.id}:${reply.id}`,
    });
    if (nPost) notifications.push(nPost);

    // Notify parent reply author
    if (parentReply && parentReply.authorId !== post.authorId) {
      const nParent = pushNotification(db, {
        userId: parentReply.authorId,
        actorId: params.authorId,
        type: 'reply',
        postId: post.id,
        replyId: reply.id,
        title: `${actor.displayName} replied to your comment`,
        preview: text || 'Sent a media reply',
        dedupKey: `reply_parent:${parentReply.id}:${reply.id}`,
      });
      if (nParent) notifications.push(nParent);
    }

    // Notify mentioned users
    for (const handle of mentions) {
      const uid = findUserIdByUsername(handle);
      if (uid && uid !== params.authorId && uid !== post.authorId) {
        const nMention = pushNotification(db, {
          userId: uid,
          actorId: params.authorId,
          type: 'mention',
          postId: post.id,
          replyId: reply.id,
          title: `${actor.displayName} mentioned you in a reply`,
          preview: text,
          dedupKey: `mention_reply:${reply.id}:${uid}`,
        });
        if (nMention) notifications.push(nMention);
      }
    }

    const repliesCount = db.replies.filter((r) => r.postId === params.postId && !r.deletedAt).length;
    return {
      ok: true as const,
      reply: { ...buildReplyView(db, reply, params.authorId), children: [] },
      repliesCount,
      notifications,
    };
  });
}

export async function deleteReply(
  replyId: string,
  actorId: string
): Promise<{ ok: true; postId: string; repliesCount: number } | { ok: false; status: number; error: string }> {
  return mutatePostsDb((db) => {
    const reply = db.replies.find((r) => r.id === replyId && !r.deletedAt);
    if (!reply) return { ok: false as const, status: 404, error: 'Reply not found.' };
    if (reply.authorId !== actorId) {
      return { ok: false as const, status: 403, error: 'You can only delete your own replies.' };
    }
    const nowIso = new Date().toISOString();
    reply.deletedAt = nowIso;
    const repliesCount = db.replies.filter((r) => r.postId === reply.postId && !r.deletedAt).length;
    return { ok: true as const, postId: reply.postId, repliesCount };
  });
}

export function listDrafts(userId: string): PostDraftRecord[] {
  const db = readPostsDb();
  return db.drafts
    .filter((d) => d.userId === userId)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export async function upsertDraft(
  userId: string,
  payload: Partial<PostDraftRecord> & { id?: string }
): Promise<PostDraftRecord> {
  return mutatePostsDb((db) => {
    const nowIso = new Date().toISOString();
    const existingIdx = payload.id
      ? db.drafts.findIndex((d) => d.id === payload.id && d.userId === userId)
      : -1;
    if (existingIdx !== -1) {
      const prev = db.drafts[existingIdx];
      const updated: PostDraftRecord = {
        ...prev,
        format: payload.format ?? prev.format,
        text: typeof payload.text === 'string' ? sanitizePlainText(payload.text, POST_MAX_LENGTH) : prev.text,
        media: payload.media !== undefined ? sanitizeMediaList(payload.media) : prev.media,
        link: payload.link !== undefined ? sanitizeLinkAttachment(payload.link) : prev.link,
        pollQuestion:
          typeof payload.pollQuestion === 'string' ? sanitizePlainText(payload.pollQuestion, 240) : prev.pollQuestion,
        pollOptions: Array.isArray(payload.pollOptions)
          ? payload.pollOptions.map((o) => sanitizePlainText(String(o ?? ''), 80)).slice(0, MAX_POLL_OPTIONS)
          : prev.pollOptions,
        pollDurationHours:
          payload.pollDurationHours !== undefined ? payload.pollDurationHours : prev.pollDurationHours,
        questionPrompt:
          typeof payload.questionPrompt === 'string'
            ? sanitizePlainText(payload.questionPrompt, 240)
            : prev.questionPrompt,
        isGlobalDiscussion:
          typeof payload.isGlobalDiscussion === 'boolean' ? payload.isGlobalDiscussion : prev.isGlobalDiscussion,
        topic: typeof payload.topic === 'string' ? sanitizePlainText(payload.topic, 40) : prev.topic,
        visibility: payload.visibility ?? prev.visibility,
        allowRemix: typeof payload.allowRemix === 'boolean' ? payload.allowRemix : prev.allowRemix,
        remixOfPostId: payload.remixOfPostId !== undefined ? payload.remixOfPostId : prev.remixOfPostId,
        quoteOfPostId: payload.quoteOfPostId !== undefined ? payload.quoteOfPostId : prev.quoteOfPostId,
        updatedAt: nowIso,
      };
      db.drafts[existingIdx] = updated;
      return updated;
    }

    const created: PostDraftRecord = {
      id: `draft-${crypto.randomUUID()}`,
      userId,
      format: payload.format ?? 'post',
      text: sanitizePlainText(payload.text ?? '', POST_MAX_LENGTH),
      media: sanitizeMediaList(payload.media),
      link: sanitizeLinkAttachment(payload.link),
      pollQuestion: sanitizePlainText(payload.pollQuestion ?? '', 240),
      pollOptions: Array.isArray(payload.pollOptions)
        ? payload.pollOptions.map((o) => sanitizePlainText(String(o ?? ''), 80)).slice(0, MAX_POLL_OPTIONS)
        : ['', ''],
      pollDurationHours: payload.pollDurationHours ?? 24,
      questionPrompt: sanitizePlainText(payload.questionPrompt ?? '', 240),
      isGlobalDiscussion: Boolean(payload.isGlobalDiscussion),
      topic: sanitizePlainText(payload.topic ?? '', 40),
      visibility: payload.visibility ?? 'public',
      allowRemix: payload.allowRemix !== false,
      remixOfPostId: payload.remixOfPostId ?? null,
      quoteOfPostId: payload.quoteOfPostId ?? null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.drafts.unshift(created);
    return created;
  });
}

export async function removeDraft(userId: string, draftId: string): Promise<boolean> {
  return mutatePostsDb((db) => {
    const idx = db.drafts.findIndex((d) => d.id === draftId && d.userId === userId);
    if (idx === -1) return false;
    db.drafts.splice(idx, 1);
    return true;
  });
}

export function listNotificationsForUser(userId: string): {
  notifications: PostNotificationView[];
  unreadCount: number;
} {
  const db = readPostsDb();
  const mine = db.notifications.filter((n) => n.userId === userId);
  const unreadCount = mine.filter((n) => !n.readAt).length;
  return {
    notifications: mine.slice(0, 60).map(toNotificationView),
    unreadCount,
  };
}

export async function markNotificationsRead(userId: string, notificationId?: string): Promise<number> {
  return mutatePostsDb((db) => {
    const nowIso = new Date().toISOString();
    let count = 0;
    for (const n of db.notifications) {
      if (n.userId !== userId || n.readAt) continue;
      if (!notificationId || n.id === notificationId) {
        n.readAt = nowIso;
        count += 1;
      }
    }
    return count;
  });
}

export function searchMentionUsers(viewerId: string, q: string): PostAuthorSummary[] {
  const clean = q.trim().replace(/^@/, '').toLowerCase();
  const profilesDb = readProfilesDb();
  const out: PostAuthorSummary[] = [];
  const seen = new Set<string>();

  for (const [uid, acc] of Object.entries(profilesDb.accounts)) {
    if (isBlockedBetween(viewerId, uid)) continue;
    const uname = acc.core.username.toLowerCase();
    const dname = (acc.core.displayName || '').toLowerCase();
    if (!clean || uname.includes(clean) || dname.includes(clean)) {
      seen.add(uid);
      out.push({
        userId: uid,
        username: acc.core.username,
        displayUsername: acc.core.displayUsername || acc.core.username,
        displayName: acc.core.displayName || acc.core.username,
        avatarUrl: acc.core.avatarUrl || null,
        verified: Boolean(acc.core.verified || acc.core.goldBadge),
        goldBadge: Boolean(acc.core.goldBadge),
      });
    }
    if (out.length >= 10) break;
  }

  if (out.length < 10) {
    const authDb = readAuthDb();
    for (const u of authDb.users) {
      if (seen.has(u.id) || isBlockedBetween(viewerId, u.id)) continue;
      const uname = u.username.toLowerCase();
      const dname = (u.fullName || '').toLowerCase();
      if (!clean || uname.includes(clean) || dname.includes(clean)) {
        out.push({
          userId: u.id,
          username: uname,
          displayUsername: u.username,
          displayName: u.fullName || u.username,
          avatarUrl: u.avatarUrl || null,
          verified: Boolean(u.emailVerified),
          goldBadge: false,
        });
      }
      if (out.length >= 10) break;
    }
  }
  return out;
}
