import crypto from 'node:crypto';
import express, { type Express, type Request, type Response } from 'express';
import { z } from 'zod';
import type { HomeFeedTab, PostFormat, PostNotificationView, PostView, PostVisibility } from '../../src/types/posts';
import { consumeRateLimit } from '../auth/rateLimit.ts';
import { isValidCsrfRequest, resolveAuthenticatedSession } from '../auth/routes.ts';
import {
  computeContentDisposition,
  parseAndVerifyAttachmentPayload,
  readAttachmentBinary,
  sanitizeOriginalFileName,
  writeAttachmentBinary,
} from '../messaging/media.ts';
import { fetchWebsiteMetadata } from '../profiles/metadata.ts';
import {
  buildPostView,
  canViewPost,
  createPost,
  createReply,
  deletePost,
  deleteReply,
  getGlobalTopics,
  getPollVoters,
  getTrendingData,
  hidePostForUser,
  listDrafts,
  listNotificationsForUser,
  listReplies,
  markNotificationsRead,
  mutatePostsDb,
  queryFeed,
  readPostsDb,
  removeDraft,
  reportPost,
  searchMentionUsers,
  setReaction,
  toggleBookmark,
  toggleFollowAuthor,
  toggleLike,
  toggleRepost,
  updatePost,
  upsertDraft,
  voteOnPoll,
} from './store.ts';

export interface PostsEventBroadcaster {
  emitPostEvent: (type: string, payload: Record<string, unknown>) => void;
  emitPostNotification: (userId: string, notification: PostNotificationView) => void;
}

let broadcaster: PostsEventBroadcaster | null = null;
export function registerPostsBroadcaster(b: PostsEventBroadcaster): void {
  broadcaster = b;
}

function getOptionalViewer(req: Request): { userId: string; username: string } | null {
  try {
    const resolved = resolveAuthenticatedSession(req);
    if (!resolved) return null;
    return { userId: resolved.user.id, username: resolved.user.username };
  } catch {
    return null;
  }
}

function requireAuth(req: Request, res: Response): { userId: string; username: string } | null {
  const viewer = getOptionalViewer(req);
  if (!viewer) {
    res.status(401).json({ error: 'Sign in to interact on Tressle.' });
    return null;
  }
  return viewer;
}

function emitNotifications(notifications: Array<PostNotificationView | null | undefined>): void {
  if (!broadcaster) return;
  for (const n of notifications) {
    if (n && n.userId) {
      broadcaster.emitPostNotification(n.userId, n);
    }
  }
}

function emitPublicPostEvent(post: PostView, type: 'post.created' | 'post.updated'): void {
  if (!broadcaster || post.visibility !== 'public') return;
  broadcaster.emitPostEvent(type, { post });
}

const VALID_TABS = new Set<HomeFeedTab>(['for-you', 'following', 'trending', 'global', 'saved']);
const VALID_FORMATS = new Set<PostFormat>(['post', 'poll', 'question', 'quote', 'remix']);
const VALID_VISIBILITIES = new Set<PostVisibility>(['public', 'followers', 'private']);

export function mountPostsRoutes(app: Express): void {
  const router = express.Router();

  router.use((req, res, next) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      if (!isValidCsrfRequest(req)) {
        res.status(403).json({ error: 'Invalid request origin.' });
        return;
      }
    }
    next();
  });

  // ── Media Upload & Serving (verified magic bytes, image & video only) ──────
  router.post('/media/upload', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const rl = await consumeRateLimit(`post-media:${auth.userId}`, 30, 60);
    if (!rl.allowed) {
      res.status(429).json({ error: `Slow down. Retry in ${rl.retryAfterSeconds}s.` });
      return;
    }

    const schema = z.object({
      dataUrl: z.string().min(10).max(22 * 1024 * 1024),
      fileName: z.string().min(1).max(160).default('media'),
      alt: z.string().max(200).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid media upload payload.' });
      return;
    }

    const cleanName = sanitizeOriginalFileName(parsed.data.fileName);
    const verifiedRes = parseAndVerifyAttachmentPayload(parsed.data.dataUrl, cleanName);
    if (!verifiedRes.ok) {
      res.status(400).json({ error: verifiedRes.error });
      return;
    }

    const { verified } = verifiedRes;
    if (verified.mediaType !== 'image' && verified.mediaType !== 'video') {
      res.status(400).json({ error: 'Only image and video files can be attached to posts.' });
      return;
    }

    const mediaId = `pm-${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
    const stored = writeAttachmentBinary(mediaId, verified.ext, verified.buffer);
    const nowIso = new Date().toISOString();

    await mutatePostsDb((db) => {
      db.media.push({
        id: mediaId,
        uploaderId: auth.userId,
        mediaType: verified.mediaType === 'video' ? 'video' : 'image',
        mimeType: verified.mimeType,
        originalName: cleanName,
        byteSize: verified.byteSize,
        width: verified.width,
        height: verified.height,
        storageKey: stored.storageKey,
        inlineBase64: stored.inlineBase64,
        createdAt: nowIso,
      });
    });

    res.status(201).json({
      media: {
        id: mediaId,
        mediaType: verified.mediaType === 'video' ? 'video' : 'image',
        mimeType: verified.mimeType,
        url: `/api/posts/media/${mediaId}`,
        originalName: cleanName,
        byteSize: verified.byteSize,
        ...(verified.width ? { width: verified.width } : {}),
        ...(verified.height ? { height: verified.height } : {}),
        ...(parsed.data.alt ? { alt: parsed.data.alt.trim().slice(0, 200) } : {}),
      },
    });
  });

  router.get('/media/:id', (req, res) => {
    const mediaId = String(req.params.id || '').trim();
    const db = readPostsDb();
    const entry = db.media.find((m) => m.id === mediaId);
    if (!entry) {
      res.status(404).json({ error: 'Media not found.' });
      return;
    }
    const buf = readAttachmentBinary(entry.storageKey, entry.inlineBase64);
    if (!buf) {
      res.status(404).json({ error: 'Media file unavailable.' });
      return;
    }
    res.setHeader('Content-Type', entry.mimeType);
    res.setHeader('Content-Disposition', computeContentDisposition(entry.mimeType, entry.originalName));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(buf);
  });

  // ── Feeds, Trending, Global Discussion, Saved ──────────────────────────────
  router.get('/feed', (req, res) => {
    const viewer = getOptionalViewer(req);
    const rawTab = typeof req.query.tab === 'string' ? req.query.tab : 'for-you';
    const tab: HomeFeedTab = VALID_TABS.has(rawTab as HomeFeedTab) ? (rawTab as HomeFeedTab) : 'for-you';
    if (tab === 'saved' && !viewer) {
      res.status(401).json({ error: 'Sign in to view your saved posts.' });
      return;
    }

    const rawSort = typeof req.query.sort === 'string' ? req.query.sort : 'recent';
    const sort = rawSort === 'popular' || rawSort === 'active' ? rawSort : 'recent';
    const topic = typeof req.query.topic === 'string' ? req.query.topic.slice(0, 50) : undefined;
    const hashtag = typeof req.query.hashtag === 'string' ? req.query.hashtag.slice(0, 50) : undefined;
    const authorId = typeof req.query.authorId === 'string' ? req.query.authorId.slice(0, 128) : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 100) : undefined;
    const limit = Number(req.query.limit) || 20;
    const offset = Number(req.query.offset) || 0;

    const feed = queryFeed(viewer?.userId ?? null, { tab, sort, topic, hashtag, authorId, q, limit, offset });
    res.json(feed);
  });

  router.get('/trending', (req, res) => {
    const viewer = getOptionalViewer(req);
    const trending = getTrendingData(viewer?.userId ?? null);
    res.json(trending);
  });

  router.get('/global', (req, res) => {
    const viewer = getOptionalViewer(req);
    const rawSort = typeof req.query.sort === 'string' ? req.query.sort : 'recent';
    const sort = rawSort === 'popular' || rawSort === 'active' ? rawSort : 'recent';
    const topic = typeof req.query.topic === 'string' ? req.query.topic.slice(0, 50) : undefined;
    const hashtag = typeof req.query.hashtag === 'string' ? req.query.hashtag.slice(0, 50) : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 100) : undefined;
    const limit = Number(req.query.limit) || 20;
    const offset = Number(req.query.offset) || 0;

    const feed = queryFeed(viewer?.userId ?? null, {
      tab: 'global',
      sort,
      topic,
      hashtag,
      q,
      limit,
      offset,
    });
    const topics = getGlobalTopics(viewer?.userId ?? null);
    res.json({ ...feed, topics });
  });

  router.get('/saved', (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const limit = Number(req.query.limit) || 20;
    const offset = Number(req.query.offset) || 0;
    const feed = queryFeed(auth.userId, { tab: 'saved', limit, offset });
    res.json(feed);
  });

  // ── Link Preview & @Mention Autocomplete ───────────────────────────────────
  router.get('/link-preview', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
      res.status(400).json({ error: 'Enter a valid http(s) URL.' });
      return;
    }
    const auth = requireAuth(req, res);
    if (!auth) return;
    const rl = await consumeRateLimit(`post-link:${auth.userId}`, 25, 60);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Too many link preview requests. Try again shortly.' });
      return;
    }
    try {
      const metaResult = await fetchWebsiteMetadata(rawUrl);
      if (!metaResult.ok) {
        res.json({
          link: {
            url: rawUrl,
            title: rawUrl,
          },
        });
        return;
      }
      const { meta } = metaResult;
      res.json({
        link: {
          url: rawUrl,
          title: meta.title || rawUrl,
          description: meta.description || undefined,
          siteName: meta.siteName || undefined,
          imageUrl: meta.imageUrl || undefined,
        },
      });
    } catch {
      res.json({ link: { url: rawUrl, title: rawUrl } });
    }
  });

  router.get('/users/mention', (req, res) => {
    const viewer = getOptionalViewer(req);
    const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 60) : '';
    const users = searchMentionUsers(viewer?.userId ?? '', q);
    res.json({ users });
  });

  // ── Drafts (private per user) ──────────────────────────────────────────────
  router.get('/drafts', (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const drafts = listDrafts(auth.userId);
    res.json({ drafts });
  });

  router.post('/drafts', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const draft = await upsertDraft(auth.userId, {
      id: typeof body.id === 'string' ? body.id : undefined,
      format: VALID_FORMATS.has(body.format as PostFormat) ? (body.format as PostFormat) : 'post',
      text: typeof body.text === 'string' ? body.text : '',
      media: Array.isArray(body.media) ? (body.media as never) : [],
      link: body.link ? (body.link as never) : null,
      pollQuestion: typeof body.pollQuestion === 'string' ? body.pollQuestion : '',
      pollOptions: Array.isArray(body.pollOptions) ? body.pollOptions.map((o) => String(o ?? '')) : ['', ''],
      pollDurationHours:
        body.pollDurationHours === null
          ? null
          : typeof body.pollDurationHours === 'number'
          ? body.pollDurationHours
          : 24,
      questionPrompt: typeof body.questionPrompt === 'string' ? body.questionPrompt : '',
      isGlobalDiscussion: Boolean(body.isGlobalDiscussion),
      topic: typeof body.topic === 'string' ? body.topic : '',
      visibility: VALID_VISIBILITIES.has(body.visibility as PostVisibility)
        ? (body.visibility as PostVisibility)
        : 'public',
      allowRemix: body.allowRemix !== false,
      remixOfPostId: typeof body.remixOfPostId === 'string' ? body.remixOfPostId : null,
      quoteOfPostId: typeof body.quoteOfPostId === 'string' ? body.quoteOfPostId : null,
    });
    res.status(201).json({ draft });
  });

  router.patch('/drafts/:id', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const draft = await upsertDraft(auth.userId, {
      ...body,
      id: String(req.params.id || ''),
    } as never);
    res.json({ draft });
  });

  router.delete('/drafts/:id', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const ok = await removeDraft(auth.userId, String(req.params.id || ''));
    if (!ok) {
      res.status(404).json({ error: 'Draft not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // ── Notifications (deduplicated, private per user) ─────────────────────────
  router.get('/notifications', (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const out = listNotificationsForUser(auth.userId);
    res.json(out);
  });

  router.post('/notifications/read', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const notificationId =
      typeof req.body?.notificationId === 'string' ? req.body.notificationId : undefined;
    const marked = await markNotificationsRead(auth.userId, notificationId);
    res.json({ ok: true, marked });
  });

  // ── Reply Actions (registered before /:id to avoid param shadowing) ────────
  router.post('/replies/:replyId/like', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const outcome = await toggleLike('reply', String(req.params.replyId || ''), auth.userId);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    emitNotifications([outcome.notification]);
    res.json({ liked: outcome.liked, likesCount: outcome.likesCount });
  });

  router.post('/replies/:replyId/react', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const reactionKey =
      req.body?.reaction === null || typeof req.body?.reaction === 'string'
        ? req.body.reaction
        : null;
    const outcome = await setReaction('reply', String(req.params.replyId || ''), auth.userId, reactionKey);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    emitNotifications([outcome.notification]);
    res.json({ reactions: outcome.reactions, myReaction: outcome.myReaction, total: outcome.total });
  });

  router.delete('/replies/:replyId', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const outcome = await deleteReply(String(req.params.replyId || ''), auth.userId);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (broadcaster) {
      broadcaster.emitPostEvent('post.engagement', {
        postId: outcome.postId,
        repliesCount: outcome.repliesCount,
      });
    }
    res.json({ ok: true, postId: outcome.postId, repliesCount: outcome.repliesCount });
  });

  // ── Single Post CRUD ───────────────────────────────────────────────────────
  router.get('/:id', (req, res) => {
    const viewer = getOptionalViewer(req);
    const db = readPostsDb();
    const post = db.posts.find((p) => p.id === req.params.id && !p.deletedAt);
    if (!post || !canViewPost(post, viewer?.userId ?? null)) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    res.json({ post: buildPostView(db, post, viewer?.userId ?? null) });
  });

  router.post('/', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const rl = await consumeRateLimit(`post-create:${auth.userId}`, 25, 60);
    if (!rl.allowed) {
      res.status(429).json({ error: `Slow down. Retry in ${rl.retryAfterSeconds}s.` });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const outcome = await createPost({
      authorId: auth.userId,
      format: VALID_FORMATS.has(body.format as PostFormat) ? (body.format as PostFormat) : 'post',
      text: typeof body.text === 'string' ? body.text : '',
      media: body.media,
      link: body.link,
      pollQuestion: typeof body.pollQuestion === 'string' ? body.pollQuestion : undefined,
      pollOptions: Array.isArray(body.pollOptions) ? body.pollOptions.map((o) => String(o ?? '')) : undefined,
      pollDurationHours:
        body.pollDurationHours === null
          ? null
          : typeof body.pollDurationHours === 'number'
          ? body.pollDurationHours
          : undefined,
      questionPrompt: typeof body.questionPrompt === 'string' ? body.questionPrompt : undefined,
      isGlobalDiscussion: Boolean(body.isGlobalDiscussion),
      topic: typeof body.topic === 'string' ? body.topic : undefined,
      visibility: VALID_VISIBILITIES.has(body.visibility as PostVisibility)
        ? (body.visibility as PostVisibility)
        : 'public',
      allowRemix: body.allowRemix !== false,
      quoteOfPostId: typeof body.quoteOfPostId === 'string' ? body.quoteOfPostId : null,
      remixOfPostId: typeof body.remixOfPostId === 'string' ? body.remixOfPostId : null,
    });

    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    emitPublicPostEvent(outcome.post, 'post.created');
    emitNotifications(outcome.notifications);
    res.status(201).json({ post: outcome.post });
  });

  router.patch('/:id', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const outcome = await updatePost(String(req.params.id || ''), auth.userId, {
      ...(typeof body.text === 'string' ? { text: body.text } : {}),
      ...(body.media !== undefined ? { media: body.media } : {}),
      ...(body.link !== undefined ? { link: body.link } : {}),
      ...(body.questionPrompt !== undefined
        ? { questionPrompt: typeof body.questionPrompt === 'string' ? body.questionPrompt : null }
        : {}),
      ...(body.topic !== undefined ? { topic: typeof body.topic === 'string' ? body.topic : null } : {}),
      ...(VALID_VISIBILITIES.has(body.visibility as PostVisibility)
        ? { visibility: body.visibility as PostVisibility }
        : {}),
      ...(typeof body.allowRemix === 'boolean' ? { allowRemix: body.allowRemix } : {}),
      ...(typeof body.pinned === 'boolean' ? { pinned: body.pinned } : {}),
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    emitPublicPostEvent(outcome.post, 'post.updated');
    res.json({ post: outcome.post });
  });

  router.delete('/:id', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const outcome = await deletePost(String(req.params.id || ''), auth.userId);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (broadcaster) {
      broadcaster.emitPostEvent('post.deleted', { postId: outcome.postId });
    }
    res.json({ ok: true, postId: outcome.postId });
  });

  // ── Interactions ───────────────────────────────────────────────────────────
  router.post('/:id/like', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const postId = String(req.params.id || '');
    const outcome = await toggleLike('post', postId, auth.userId);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (broadcaster) {
      broadcaster.emitPostEvent('post.engagement', { postId, likesCount: outcome.likesCount });
    }
    emitNotifications([outcome.notification]);
    res.json({ liked: outcome.liked, likesCount: outcome.likesCount });
  });

  router.post('/:id/react', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const postId = String(req.params.id || '');
    const reactionKey =
      req.body?.reaction === null || typeof req.body?.reaction === 'string'
        ? req.body.reaction
        : null;
    const outcome = await setReaction('post', postId, auth.userId, reactionKey);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (broadcaster) {
      broadcaster.emitPostEvent('post.engagement', {
        postId,
        totalReactions: outcome.total,
      });
    }
    emitNotifications([outcome.notification]);
    res.json({ reactions: outcome.reactions, myReaction: outcome.myReaction, total: outcome.total });
  });

  router.post('/:id/vote', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const postId = String(req.params.id || '');
    const optionId = typeof req.body?.optionId === 'string' ? req.body.optionId : '';
    if (!optionId) {
      res.status(400).json({ error: 'Select a poll option.' });
      return;
    }
    const outcome = await voteOnPoll(postId, optionId, auth.userId);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (broadcaster) {
      broadcaster.emitPostEvent('post.engagement', {
        postId,
        pollTotalVotes: outcome.poll.totalVotes,
      });
    }
    emitNotifications([outcome.notification]);
    res.json({ poll: outcome.poll });
  });

  router.get('/:id/poll-voters', (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const outcome = getPollVoters(String(req.params.id || ''), auth.userId);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ voters: outcome.voters });
  });

  router.post('/:id/repost', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const postId = String(req.params.id || '');
    const outcome = await toggleRepost(postId, auth.userId);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (broadcaster) {
      broadcaster.emitPostEvent('post.engagement', { postId, repostsCount: outcome.repostsCount });
    }
    emitNotifications([outcome.notification]);
    res.json({ reposted: outcome.reposted, repostsCount: outcome.repostsCount });
  });

  router.post('/:id/bookmark', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const outcome = await toggleBookmark(String(req.params.id || ''), auth.userId);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ bookmarked: outcome.bookmarked });
  });

  router.post('/:id/hide', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    await hidePostForUser(String(req.params.id || ''), auth.userId);
    res.json({ ok: true });
  });

  router.post('/:id/report', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : 'Inappropriate content';
    const details = typeof req.body?.details === 'string' ? req.body.details : '';
    const outcome = await reportPost(String(req.params.id || ''), auth.userId, reason, details);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.status(201).json({ ok: true, id: outcome.id });
  });

  router.post('/:id/follow', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const db = readPostsDb();
    const post = db.posts.find((p) => p.id === req.params.id && !p.deletedAt);
    const targetUserId =
      typeof req.body?.authorId === 'string' && req.body.authorId.trim()
        ? req.body.authorId.trim()
        : post?.authorId || '';
    if (!targetUserId) {
      res.status(404).json({ error: 'Author not found.' });
      return;
    }
    const outcome = await toggleFollowAuthor(auth.userId, targetUserId);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ following: outcome.following, authorId: targetUserId });
  });

  // ── Nested Replies ─────────────────────────────────────────────────────────
  router.get('/:id/replies', (req, res) => {
    const viewer = getOptionalViewer(req);
    const rawSort = typeof req.query.sort === 'string' ? req.query.sort : 'relevant';
    const sort = rawSort === 'newest' || rawSort === 'oldest' ? rawSort : 'relevant';
    const limit = Number(req.query.limit) || 20;
    const offset = Number(req.query.offset) || 0;
    const outcome = listReplies(String(req.params.id || ''), viewer?.userId ?? null, {
      sort,
      limit,
      offset,
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ replies: outcome.replies, total: outcome.total, hasMore: outcome.hasMore });
  });

  router.post('/:id/replies', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const rl = await consumeRateLimit(`post-reply:${auth.userId}`, 40, 60);
    if (!rl.allowed) {
      res.status(429).json({ error: `Slow down. Retry in ${rl.retryAfterSeconds}s.` });
      return;
    }
    const postId = String(req.params.id || '');
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const outcome = await createReply({
      postId,
      authorId: auth.userId,
      parentReplyId: typeof body.parentReplyId === 'string' ? body.parentReplyId : null,
      text: typeof body.text === 'string' ? body.text : '',
      media: body.media,
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (broadcaster) {
      broadcaster.emitPostEvent('post.engagement', {
        postId,
        repliesCount: outcome.repliesCount,
      });
    }
    emitNotifications(outcome.notifications);
    res.status(201).json({ reply: outcome.reply, repliesCount: outcome.repliesCount });
  });

  app.use('/api/posts', router);
}
