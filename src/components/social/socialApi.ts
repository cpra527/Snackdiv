import type {
  FeedResponse,
  HomeFeedTab,
  PollVoterSummary,
  PostAuthorSummary,
  PostDraftRecord,
  PostFormat,
  PostLinkAttachment,
  PostMediaAttachment,
  PostNotificationView,
  PostPollView,
  PostReactionKey,
  PostReactionSummary,
  PostReplyView,
  PostView,
  PostVisibility,
  TrendingPayload,
  TrendingTopicItem,
} from '../../types/posts';
import { persistentApiUrl, resolvePersistentApiBase } from '../../lib/persistentApi';
import { getInMemoryAuthHeaders, setInMemoryAuthFallback } from '../../lib/sessionBridge';

function buildHeaders(hasJsonBody = false): Record<string, string> {
  return {
    'X-Requested-With': 'Pendiv',
    ...getInMemoryAuthHeaders(),
    ...(hasJsonBody ? { 'Content-Type': 'application/json' } : {}),
  };
}

function rewriteMediaUrls<T>(value: T, base: string | null): T {
  if (!base || !value || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    let arrChanged = false;
    const mapped = value.map((item) => {
      const next = rewriteMediaUrls(item, base);
      if (next !== item) arrChanged = true;
      return next;
    });
    return (arrChanged ? mapped : value) as unknown as T;
  }
  const src = value as Record<string, unknown>;
  let changed = false;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(src)) {
    if (k === 'url' && typeof v === 'string' && v.startsWith('/api/posts/media/')) {
      const resolved = persistentApiUrl(v, base);
      out[k] = resolved;
      if (resolved !== v) changed = true;
    } else if (v && typeof v === 'object') {
      const nested = rewriteMediaUrls(v, base);
      out[k] = nested;
      if (nested !== v) changed = true;
    } else {
      out[k] = v;
    }
  }
  return (changed ? out : value) as T;
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const base = await resolvePersistentApiBase();
  const doFetch = (targetUrl: string) =>
    fetch(targetUrl, {
      ...init,
      credentials: 'include',
      cache: 'no-store',
      headers: {
        ...buildHeaders(Boolean(init?.body)),
        ...(init?.headers ?? {}),
      },
    });

  let activeBase = base;
  let res = await doFetch(persistentApiUrl(path, activeBase));

  if (res.status === 401) {
    try {
      const meRes = await fetch('/api/auth/me', {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
        headers: {
          'X-Requested-With': 'Pendiv',
          ...getInMemoryAuthHeaders(),
        },
      });
      const meData = (await meRes.json().catch(() => null)) as {
        authenticated?: boolean;
        sessionToken?: string;
        sessionSnapshot?: string | null;
      } | null;
      if (meRes.ok && meData?.authenticated) {
        if (meData.sessionToken) {
          setInMemoryAuthFallback(meData.sessionToken, meData.sessionSnapshot);
        }
        res = await doFetch(persistentApiUrl(path, activeBase));
        if (res.status === 401 && activeBase) {
          activeBase = null;
          res = await doFetch(path);
        }
      }
    } catch {
      // Preserve original 401 response if recovery probe fails
    }
  }

  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status}).`);
  }
  return rewriteMediaUrls((data ?? ({} as T)) as T, activeBase);
}

export function fetchFeed(params: {
  tab: HomeFeedTab;
  sort?: 'recent' | 'popular' | 'active';
  topic?: string;
  hashtag?: string;
  authorId?: string;
  q?: string;
  limit?: number;
  offset?: number;
}): Promise<FeedResponse> {
  const sp = new URLSearchParams();
  sp.set('tab', params.tab);
  if (params.sort) sp.set('sort', params.sort);
  if (params.topic) sp.set('topic', params.topic);
  if (params.hashtag) sp.set('hashtag', params.hashtag);
  if (params.authorId) sp.set('authorId', params.authorId);
  if (params.q) sp.set('q', params.q);
  sp.set('limit', String(params.limit ?? 15));
  sp.set('offset', String(params.offset ?? 0));
  return apiRequest<FeedResponse>(`/api/posts/feed?${sp.toString()}`);
}

export function fetchTrending(): Promise<TrendingPayload> {
  return apiRequest<TrendingPayload>('/api/posts/trending');
}

export function fetchGlobalDiscussions(params: {
  sort?: 'recent' | 'popular' | 'active';
  topic?: string;
  hashtag?: string;
  q?: string;
  limit?: number;
  offset?: number;
}): Promise<FeedResponse & { topics: TrendingTopicItem[] }> {
  const sp = new URLSearchParams();
  if (params.sort) sp.set('sort', params.sort);
  if (params.topic) sp.set('topic', params.topic);
  if (params.hashtag) sp.set('hashtag', params.hashtag);
  if (params.q) sp.set('q', params.q);
  sp.set('limit', String(params.limit ?? 15));
  sp.set('offset', String(params.offset ?? 0));
  return apiRequest<FeedResponse & { topics: TrendingTopicItem[] }>(`/api/posts/global?${sp.toString()}`);
}

export function fetchSinglePost(postId: string): Promise<{ post: PostView }> {
  return apiRequest<{ post: PostView }>(`/api/posts/${encodeURIComponent(postId)}`);
}

export function uploadPostMedia(payload: {
  dataUrl: string;
  fileName: string;
  alt?: string;
}): Promise<{ media: PostMediaAttachment }> {
  return apiRequest<{ media: PostMediaAttachment }>('/api/posts/media/upload', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchLinkPreview(url: string): Promise<{ link: PostLinkAttachment }> {
  return apiRequest<{ link: PostLinkAttachment }>(
    `/api/posts/link-preview?url=${encodeURIComponent(url)}`
  );
}

export function fetchMentionUsers(q: string): Promise<{ users: PostAuthorSummary[] }> {
  return apiRequest<{ users: PostAuthorSummary[] }>(
    `/api/posts/users/mention?q=${encodeURIComponent(q)}`
  );
}

export function createPostRequest(payload: {
  format?: PostFormat;
  text: string;
  media?: PostMediaAttachment[];
  link?: PostLinkAttachment | null;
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
}): Promise<{ post: PostView }> {
  return apiRequest<{ post: PostView }>('/api/posts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updatePostRequest(
  postId: string,
  patch: {
    text?: string;
    media?: PostMediaAttachment[];
    link?: PostLinkAttachment | null;
    questionPrompt?: string | null;
    topic?: string | null;
    visibility?: PostVisibility;
    allowRemix?: boolean;
    pinned?: boolean;
  }
): Promise<{ post: PostView }> {
  return apiRequest<{ post: PostView }>(`/api/posts/${encodeURIComponent(postId)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export function deletePostRequest(postId: string): Promise<{ ok: boolean; postId: string }> {
  return apiRequest<{ ok: boolean; postId: string }>(`/api/posts/${encodeURIComponent(postId)}`, {
    method: 'DELETE',
  });
}

export function togglePostLike(postId: string): Promise<{ liked: boolean; likesCount: number }> {
  return apiRequest<{ liked: boolean; likesCount: number }>(
    `/api/posts/${encodeURIComponent(postId)}/like`,
    { method: 'POST' }
  );
}

export function reactToPost(
  postId: string,
  reaction: PostReactionKey | null
): Promise<{ reactions: PostReactionSummary[]; myReaction: PostReactionKey | null; total: number }> {
  return apiRequest<{
    reactions: PostReactionSummary[];
    myReaction: PostReactionKey | null;
    total: number;
  }>(`/api/posts/${encodeURIComponent(postId)}/react`, {
    method: 'POST',
    body: JSON.stringify({ reaction }),
  });
}

export function votePollRequest(postId: string, optionId: string): Promise<{ poll: PostPollView }> {
  return apiRequest<{ poll: PostPollView }>(`/api/posts/${encodeURIComponent(postId)}/vote`, {
    method: 'POST',
    body: JSON.stringify({ optionId }),
  });
}

export function fetchPollVoters(postId: string): Promise<{ voters: PollVoterSummary[] }> {
  return apiRequest<{ voters: PollVoterSummary[] }>(
    `/api/posts/${encodeURIComponent(postId)}/poll-voters`
  );
}

export function togglePostRepost(postId: string): Promise<{ reposted: boolean; repostsCount: number }> {
  return apiRequest<{ reposted: boolean; repostsCount: number }>(
    `/api/posts/${encodeURIComponent(postId)}/repost`,
    { method: 'POST' }
  );
}

export function togglePostBookmark(postId: string): Promise<{ bookmarked: boolean }> {
  return apiRequest<{ bookmarked: boolean }>(
    `/api/posts/${encodeURIComponent(postId)}/bookmark`,
    { method: 'POST' }
  );
}

export function hidePostRequest(postId: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(`/api/posts/${encodeURIComponent(postId)}/hide`, {
    method: 'POST',
  });
}

export function reportPostRequest(
  postId: string,
  reason: string,
  details?: string
): Promise<{ ok: boolean; id: string }> {
  return apiRequest<{ ok: boolean; id: string }>(
    `/api/posts/${encodeURIComponent(postId)}/report`,
    {
      method: 'POST',
      body: JSON.stringify({ reason, details }),
    }
  );
}

export function toggleFollowAuthorRequest(
  postId: string,
  authorId: string
): Promise<{ following: boolean; authorId: string }> {
  return apiRequest<{ following: boolean; authorId: string }>(
    `/api/posts/${encodeURIComponent(postId || 'author')}/follow`,
    {
      method: 'POST',
      body: JSON.stringify({ authorId }),
    }
  );
}

export function fetchReplies(
  postId: string,
  sort: 'relevant' | 'newest' | 'oldest' = 'relevant',
  limit = 20,
  offset = 0
): Promise<{ replies: PostReplyView[]; total: number; hasMore: boolean }> {
  return apiRequest<{ replies: PostReplyView[]; total: number; hasMore: boolean }>(
    `/api/posts/${encodeURIComponent(postId)}/replies?sort=${sort}&limit=${limit}&offset=${offset}`
  );
}

export function createReplyRequest(
  postId: string,
  payload: { parentReplyId?: string | null; text: string; media?: PostMediaAttachment[] }
): Promise<{ reply: PostReplyView; repliesCount: number }> {
  return apiRequest<{ reply: PostReplyView; repliesCount: number }>(
    `/api/posts/${encodeURIComponent(postId)}/replies`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export function toggleReplyLike(replyId: string): Promise<{ liked: boolean; likesCount: number }> {
  return apiRequest<{ liked: boolean; likesCount: number }>(
    `/api/posts/replies/${encodeURIComponent(replyId)}/like`,
    { method: 'POST' }
  );
}

export function reactToReply(
  replyId: string,
  reaction: PostReactionKey | null
): Promise<{ reactions: PostReactionSummary[]; myReaction: PostReactionKey | null; total: number }> {
  return apiRequest<{
    reactions: PostReactionSummary[];
    myReaction: PostReactionKey | null;
    total: number;
  }>(`/api/posts/replies/${encodeURIComponent(replyId)}/react`, {
    method: 'POST',
    body: JSON.stringify({ reaction }),
  });
}

export function deleteReplyRequest(
  replyId: string
): Promise<{ ok: boolean; postId: string; repliesCount: number }> {
  return apiRequest<{ ok: boolean; postId: string; repliesCount: number }>(
    `/api/posts/replies/${encodeURIComponent(replyId)}`,
    { method: 'DELETE' }
  );
}

export function fetchDrafts(): Promise<{ drafts: PostDraftRecord[] }> {
  return apiRequest<{ drafts: PostDraftRecord[] }>('/api/posts/drafts');
}

export function saveDraftRequest(
  draft: Partial<PostDraftRecord> & { id?: string }
): Promise<{ draft: PostDraftRecord }> {
  const hasId = Boolean(draft.id);
  return apiRequest<{ draft: PostDraftRecord }>(
    hasId ? `/api/posts/drafts/${encodeURIComponent(draft.id!)}` : '/api/posts/drafts',
    {
      method: hasId ? 'PATCH' : 'POST',
      body: JSON.stringify(draft),
    }
  );
}

export function deleteDraftRequest(draftId: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(`/api/posts/drafts/${encodeURIComponent(draftId)}`, {
    method: 'DELETE',
  });
}

export function fetchPostNotifications(): Promise<{
  notifications: PostNotificationView[];
  unreadCount: number;
}> {
  return apiRequest<{ notifications: PostNotificationView[]; unreadCount: number }>(
    '/api/posts/notifications'
  );
}

export function markPostNotificationsRead(
  notificationId?: string
): Promise<{ ok: boolean; marked: number }> {
  return apiRequest<{ ok: boolean; marked: number }>('/api/posts/notifications/read', {
    method: 'POST',
    body: JSON.stringify(notificationId ? { notificationId } : {}),
  });
}

export function formatRelativeTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return 'just now';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}
