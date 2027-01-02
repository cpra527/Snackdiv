import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Bell,
  Bookmark,
  ChevronRight,
  Flame,
  Globe,
  HelpCircle,
  Loader2,
  MessagesSquare,
  PenSquare,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { siAndroid } from 'simple-icons';
import type {
  HomeFeedTab,
  PostFormat,
  PostNotificationView,
  PostView,
  TrendingPayload,
  TrendingTopicItem,
} from '../../types/posts';
import {
  fetchFeed,
  fetchGlobalDiscussions,
  fetchPostNotifications,
  fetchSinglePost,
  fetchTrending,
  markPostNotificationsRead,
  toggleFollowAuthorRequest,
} from './socialApi';
import { GlobalDiscussionPanel } from './GlobalDiscussionPanel';
import { PostCard } from './PostCard';
import { PostComposer } from './PostComposer';
import { PostNotificationsDrawer } from './PostNotificationsDrawer';
import { TrendingPanel } from './TrendingPanel';

interface TabConfig {
  id: HomeFeedTab;
  label: string;
  icon: typeof Globe;
}

const HOME_TABS: TabConfig[] = [
  { id: 'for-you', label: 'For You', icon: Globe },
  { id: 'following', label: 'Following', icon: Users },
  { id: 'trending', label: 'Trending', icon: Flame },
  { id: 'global', label: 'Global Discussion', icon: MessagesSquare },
  { id: 'saved', label: 'Saved', icon: Bookmark },
];

const FOR_YOU_ACTIONS: Array<{
  id: 'poll' | 'question' | 'discussion';
  label: string;
  format: PostFormat;
  isGlobal: boolean;
  icon: typeof BarChart3;
}> = [
  { id: 'poll', label: 'Poll', format: 'poll', isGlobal: false, icon: BarChart3 },
  { id: 'question', label: 'Question', format: 'question', isGlobal: false, icon: HelpCircle },
  { id: 'discussion', label: 'Discussion', format: 'post', isGlobal: true, icon: MessagesSquare },
];

interface FeedBucketState {
  posts: PostView[];
  hasMore: boolean;
  nextOffset: number | null;
  loaded: boolean;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
}

const emptyBucket = (): FeedBucketState => ({
  posts: [],
  hasMore: false,
  nextOffset: 0,
  loaded: false,
  loading: false,
  loadingMore: false,
  error: null,
});

function dedupePosts(list: PostView[]): PostView[] {
  const seen = new Set<string>();
  const out: PostView[] = [];
  for (const p of list) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    out.push(p);
  }
  return out;
}

interface HomeFeedViewProps {
  isAuthenticated: boolean;
  currentUserId?: string | null;
  currentUserName?: string;
  inNativeApp: boolean;
  showApkAction: boolean;
  downloadingApk: boolean;
  apkButtonLabel: string;
  onApkAction?: () => void;
  onOpenAuth?: () => void;
  onOpenProfile?: (username: string) => void;
  onNotify?: (message: string) => void;
}

export function HomeFeedView({
  isAuthenticated,
  currentUserId,
  currentUserName,
  inNativeApp,
  showApkAction,
  downloadingApk,
  apkButtonLabel,
  onApkAction,
  onOpenAuth,
  onOpenProfile,
  onNotify,
}: HomeFeedViewProps) {
  const [activeTab, setActiveTab] = useState<HomeFeedTab>('for-you');
  const scrollPositionsRef = useRef<Partial<Record<HomeFeedTab, number>>>({});

  const [buckets, setBuckets] = useState<Record<'for-you' | 'following' | 'saved', FeedBucketState>>({
    'for-you': emptyBucket(),
    following: emptyBucket(),
    saved: emptyBucket(),
  });

  const [trending, setTrending] = useState<TrendingPayload | null>(null);
  const [trendingLoading, setTrendingLoading] = useState(false);
  const [trendingError, setTrendingError] = useState<string | null>(null);

  const [globalPosts, setGlobalPosts] = useState<PostView[]>([]);
  const [globalTopics, setGlobalTopics] = useState<TrendingTopicItem[]>([]);
  const [globalSort, setGlobalSort] = useState<'recent' | 'popular' | 'active'>('recent');
  const [globalTopic, setGlobalTopic] = useState('');
  const [globalLoading, setGlobalLoading] = useState(false);
  const [globalLoaded, setGlobalLoaded] = useState(false);

  const [activeHashtag, setActiveHashtag] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  // Composer state
  const [forYouExpanded, setForYouExpanded] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerMode, setComposerMode] = useState<'create' | 'edit' | 'quote' | 'remix'>('create');
  const [composerFormat, setComposerFormat] = useState<PostFormat>('post');
  const [composerGlobal, setComposerGlobal] = useState(false);
  const [composerTarget, setComposerTarget] = useState<PostView | null>(null);

  // Notifications drawer
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<PostNotificationView[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifLoading, setNotifLoading] = useState(false);

  // Single post modal (for /?post=<id>, Remix/Quote original, notifications)
  const [detailPost, setDetailPost] = useState<PostView | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Infinite scroll sentinel
  const sentinelRef = useRef<HTMLDivElement>(null);

  const loadBucket = useCallback(
    async (
      tab: 'for-you' | 'following' | 'saved',
      options: { offset?: number; append?: boolean; hashtag?: string; q?: string } = {}
    ) => {
      if ((tab === 'following' || tab === 'saved') && !isAuthenticated) {
        setBuckets((prev) => ({
          ...prev,
          [tab]: { ...emptyBucket(), loaded: true },
        }));
        return;
      }

      const append = Boolean(options.append);
      setBuckets((prev) => ({
        ...prev,
        [tab]: {
          ...prev[tab],
          loading: !append,
          loadingMore: append,
          error: null,
        },
      }));

      try {
        const res = await fetchFeed({
          tab,
          hashtag: options.hashtag ?? activeHashtag,
          q: options.q ?? appliedSearch,
          limit: 15,
          offset: options.offset ?? 0,
        });
        setBuckets((prev) => ({
          ...prev,
          [tab]: {
            posts: append ? dedupePosts([...prev[tab].posts, ...res.posts]) : res.posts,
            hasMore: res.hasMore,
            nextOffset: res.nextOffset,
            loaded: true,
            loading: false,
            loadingMore: false,
            error: null,
          },
        }));
      } catch (err) {
        setBuckets((prev) => ({
          ...prev,
          [tab]: {
            ...prev[tab],
            loaded: true,
            loading: false,
            loadingMore: false,
            error: err instanceof Error ? err.message : 'Unable to load posts.',
          },
        }));
      }
    },
    [isAuthenticated, activeHashtag, appliedSearch]
  );

  const loadTrendingData = useCallback(async () => {
    setTrendingLoading(true);
    setTrendingError(null);
    try {
      const data = await fetchTrending();
      setTrending(data);
    } catch (err) {
      setTrendingError(err instanceof Error ? err.message : 'Unable to load trending.');
    } finally {
      setTrendingLoading(false);
    }
  }, []);

  const loadGlobalData = useCallback(
    async (sort = globalSort, topic = globalTopic) => {
      setGlobalLoading(true);
      try {
        const res = await fetchGlobalDiscussions({
          sort,
          topic,
          hashtag: activeHashtag,
          q: appliedSearch,
          limit: 20,
          offset: 0,
        });
        setGlobalPosts(res.posts);
        setGlobalTopics(res.topics);
        setGlobalLoaded(true);
      } catch {
        setGlobalLoaded(true);
      } finally {
        setGlobalLoading(false);
      }
    },
    [globalSort, globalTopic, activeHashtag, appliedSearch]
  );

  const loadNotifications = useCallback(async () => {
    if (!isAuthenticated) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    setNotifLoading(true);
    try {
      const res = await fetchPostNotifications();
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch {
      // ignore transient error
    } finally {
      setNotifLoading(false);
    }
  }, [isAuthenticated]);

  const openPostById = useCallback(
    async (postId: string) => {
      setDetailLoading(true);
      try {
        const res = await fetchSinglePost(postId);
        setDetailPost(res.post);
      } catch (err) {
        onNotify?.(err instanceof Error ? err.message : 'Post unavailable.');
      } finally {
        setDetailLoading(false);
      }
    },
    [onNotify]
  );

  // Initial load for active tab
  useEffect(() => {
    if (activeTab === 'trending') {
      if (!trending && !trendingLoading) loadTrendingData();
    } else if (activeTab === 'global') {
      if (!globalLoaded && !globalLoading) loadGlobalData();
    } else if (!buckets[activeTab].loaded && !buckets[activeTab].loading) {
      loadBucket(activeTab);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, isAuthenticated]);

  // Reload when active hashtag / search changes
  useEffect(() => {
    if (activeTab === 'global') {
      loadGlobalData(globalSort, globalTopic);
    } else if (activeTab === 'for-you' || activeTab === 'following' || activeTab === 'saved') {
      loadBucket(activeTab, { offset: 0, append: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeHashtag, appliedSearch]);

  // Load notifications badge when signed in
  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  // Deep-link /?post=<id> support
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const postId = sp.get('post');
    if (postId) {
      openPostById(postId);
    }
  }, [openPostById]);

  // Pull-to-refresh listener from App.tsx
  useEffect(() => {
    const onRefresh = () => {
      if (activeTab === 'trending') loadTrendingData();
      else if (activeTab === 'global') loadGlobalData(globalSort, globalTopic);
      else loadBucket(activeTab, { offset: 0, append: false });
      loadNotifications();
    };
    window.addEventListener('tressle:refresh-home', onRefresh);
    return () => window.removeEventListener('tressle:refresh-home', onRefresh);
  }, [activeTab, globalSort, globalTopic, loadBucket, loadGlobalData, loadNotifications, loadTrendingData]);

  // Live WebSocket updates
  useEffect(() => {
    const handlePostEvent = (e: Event) => {
      const detail = (e as CustomEvent<Record<string, unknown>>).detail;
      if (!detail) return;
      const eventType = String(detail.eventType || '');
      if (eventType === 'post.created' && detail.post) {
        const post = detail.post as PostView;
        setBuckets((prev) => ({
          ...prev,
          'for-you': prev['for-you'].loaded
            ? { ...prev['for-you'], posts: dedupePosts([post, ...prev['for-you'].posts]) }
            : prev['for-you'],
        }));
      } else if (eventType === 'post.updated' && detail.post) {
        const updated = detail.post as PostView;
        patchPostAcrossAllLists(updated);
      } else if (eventType === 'post.deleted' && typeof detail.postId === 'string') {
        removePostAcrossAllLists(detail.postId);
      } else if (eventType === 'post.engagement' && typeof detail.postId === 'string') {
        const pid = detail.postId;
        const applyEng = (p: PostView): PostView => {
          if (p.id !== pid) return p;
          return {
            ...p,
            ...(typeof detail.likesCount === 'number' ? { likesCount: detail.likesCount } : {}),
            ...(typeof detail.repliesCount === 'number' ? { repliesCount: detail.repliesCount } : {}),
            ...(typeof detail.repostsCount === 'number' ? { repostsCount: detail.repostsCount } : {}),
            ...(typeof detail.totalReactions === 'number'
              ? { totalReactions: detail.totalReactions }
              : {}),
            ...(p.poll && typeof detail.pollTotalVotes === 'number'
              ? { poll: { ...p.poll, totalVotes: detail.pollTotalVotes } }
              : {}),
          };
        };
        setBuckets((prev) => ({
          'for-you': { ...prev['for-you'], posts: prev['for-you'].posts.map(applyEng) },
          following: { ...prev.following, posts: prev.following.posts.map(applyEng) },
          saved: { ...prev.saved, posts: prev.saved.posts.map(applyEng) },
        }));
        setGlobalPosts((prev) => prev.map(applyEng));
        setDetailPost((prev) => (prev ? applyEng(prev) : null));
      }
    };

    const handlePostNotif = (e: Event) => {
      const notif = (e as CustomEvent<PostNotificationView>).detail;
      if (!notif || !notif.id) return;
      setNotifications((prev) => [notif, ...prev.filter((n) => n.id !== notif.id)]);
      setUnreadCount((c) => c + 1);
    };

    window.addEventListener('tressle:posts-event', handlePostEvent);
    window.addEventListener('tressle:posts-notification', handlePostNotif);
    return () => {
      window.removeEventListener('tressle:posts-event', handlePostEvent);
      window.removeEventListener('tressle:posts-notification', handlePostNotif);
    };
  }, []);

  // Infinite scroll IntersectionObserver for feed tabs
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    if (activeTab === 'trending' || activeTab === 'global') return;
    const bucket = buckets[activeTab];
    if (!bucket.hasMore || bucket.loadingMore || bucket.loading) return;

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && bucket.nextOffset !== null) {
          loadBucket(activeTab, { offset: bucket.nextOffset, append: true });
        }
      },
      { rootMargin: '240px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [activeTab, buckets, loadBucket]);

  const patchPostAcrossAllLists = (updated: PostView) => {
    setBuckets((prev) => ({
      'for-you': {
        ...prev['for-you'],
        posts: prev['for-you'].posts.map((p) => (p.id === updated.id ? updated : p)),
      },
      following: {
        ...prev.following,
        posts: prev.following.posts.map((p) => (p.id === updated.id ? updated : p)),
      },
      saved: {
        ...prev.saved,
        posts: updated.bookmarkedByMe
          ? dedupePosts(
              prev.saved.posts.some((p) => p.id === updated.id)
                ? prev.saved.posts.map((p) => (p.id === updated.id ? updated : p))
                : [updated, ...prev.saved.posts]
            )
          : prev.saved.posts.filter((p) => p.id !== updated.id),
      },
    }));
    setGlobalPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setTrending((prev) =>
      prev
        ? {
            ...prev,
            popularPosts: prev.popularPosts.map((p) => (p.id === updated.id ? updated : p)),
            discussions: prev.discussions.map((p) => (p.id === updated.id ? updated : p)),
            growingConversations: prev.growingConversations.map((p) =>
              p.id === updated.id ? updated : p
            ),
          }
        : null
    );
    setDetailPost((prev) => (prev && prev.id === updated.id ? updated : prev));
  };

  const removePostAcrossAllLists = (postId: string) => {
    setBuckets((prev) => ({
      'for-you': { ...prev['for-you'], posts: prev['for-you'].posts.filter((p) => p.id !== postId) },
      following: { ...prev.following, posts: prev.following.posts.filter((p) => p.id !== postId) },
      saved: { ...prev.saved, posts: prev.saved.posts.filter((p) => p.id !== postId) },
    }));
    setGlobalPosts((prev) => prev.filter((p) => p.id !== postId));
    setTrending((prev) =>
      prev
        ? {
            ...prev,
            popularPosts: prev.popularPosts.filter((p) => p.id !== postId),
            discussions: prev.discussions.filter((p) => p.id !== postId),
            growingConversations: prev.growingConversations.filter((p) => p.id !== postId),
          }
        : null
    );
    setDetailPost((prev) => (prev && prev.id === postId ? null : prev));
  };

  const handleTabSwitch = (nextTab: HomeFeedTab) => {
    if (nextTab === activeTab) return;
    scrollPositionsRef.current[activeTab] = window.scrollY;
    setActiveTab(nextTab);
    window.requestAnimationFrame(() => {
      const savedY = scrollPositionsRef.current[nextTab] ?? 0;
      window.scrollTo({ top: savedY, behavior: 'auto' });
    });
  };

  const openCreateComposer = (format: PostFormat = 'post', isGlobal = false) => {
    if (!isAuthenticated) {
      onOpenAuth?.();
      return;
    }
    setComposerMode('create');
    setComposerFormat(format);
    setComposerGlobal(isGlobal);
    setComposerTarget(null);
    setComposerOpen(true);
  };

  const openPostActionComposer = (mode: 'edit' | 'quote' | 'remix', post: PostView) => {
    if (!isAuthenticated) {
      onOpenAuth?.();
      return;
    }
    setComposerMode(mode);
    setComposerTarget(post);
    setComposerFormat(post.format);
    setComposerGlobal(post.isGlobalDiscussion);
    setComposerOpen(true);
  };

  const handlePublished = (post: PostView, mode: 'create' | 'edit' | 'quote' | 'remix') => {
    if (mode === 'edit') {
      patchPostAcrossAllLists(post);
      onNotify?.('Post updated.');
      return;
    }
    setBuckets((prev) => ({
      ...prev,
      'for-you': {
        ...prev['for-you'],
        posts: dedupePosts([post, ...prev['for-you'].posts]),
      },
      following: {
        ...prev.following,
        posts: dedupePosts([post, ...prev.following.posts]),
      },
    }));
    if (post.isGlobalDiscussion || post.format === 'question' || post.format === 'poll') {
      setGlobalPosts((prev) => dedupePosts([post, ...prev]));
    }
    if (mode === 'remix' && post.remixOf) {
      onNotify?.('Tressle Remix published!');
    } else if (mode === 'quote') {
      onNotify?.('Quote post published!');
    } else {
      onNotify?.('Post published!');
    }
    if (activeTab === 'trending') loadTrendingData();
  };

  const handleHashtagClick = (tag: string) => {
    setActiveHashtag(tag.replace(/^#/, '').toLowerCase());
    if (activeTab === 'trending' || activeTab === 'saved') {
      setActiveTab('for-you');
    }
  };

  const handleTopicClick = (topic: string) => {
    setGlobalTopic(topic);
    setActiveTab('global');
    loadGlobalData(globalSort, topic);
  };

  const handleFollowAccount = async (authorId: string) => {
    try {
      const res = await toggleFollowAuthorRequest('author', authorId);
      setTrending((prev) =>
        prev
          ? {
              ...prev,
              popularAccounts: prev.popularAccounts.map((a) =>
                a.author.userId === authorId ? { ...a, followingByMe: res.following } : a
              ),
            }
          : null
      );
      onNotify?.(res.following ? 'Following account.' : 'Unfollowed account.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to follow.');
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await markPostNotificationsRead();
      const nowIso = new Date().toISOString();
      setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || nowIso })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const renderFeedList = (tab: 'for-you' | 'following' | 'saved') => {
    const bucket = buckets[tab];

    if ((tab === 'following' || tab === 'saved') && !isAuthenticated) {
      return (
        <div className="rounded-3xl bg-[#151515] px-6 py-14 text-center">
          <p className="text-[16px] font-bold text-[#FFFFFF]">
            {tab === 'following'
              ? 'Sign in to see posts from people you follow'
              : 'Sign in to access your private Saved posts'}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-[13px] text-[#BDBDBD]">
            {tab === 'following'
              ? 'Your chronological Following feed stays synced with your Tressle account.'
              : 'Bookmarks are strictly private and visible only to you.'}
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="mt-4 cursor-pointer rounded-xl bg-[#FFFFFF] px-5 py-2 text-[13px] font-bold text-[#000000] transition-colors hover:bg-[#BDBDBD]"
          >
            Sign in
          </button>
        </div>
      );
    }

    if (bucket.loading && bucket.posts.length === 0) {
      return (
        <div className="space-y-3.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-3xl bg-[#151515] p-5">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-[#242424]" />
                <div className="space-y-1.5">
                  <div className="h-3.5 w-32 rounded bg-[#242424]" />
                  <div className="h-3 w-20 rounded bg-[#242424]" />
                </div>
              </div>
              <div className="mt-4 h-4 w-full rounded bg-[#242424]" />
              <div className="mt-2 h-4 w-3/4 rounded bg-[#242424]" />
            </div>
          ))}
        </div>
      );
    }

    if (bucket.error && bucket.posts.length === 0) {
      return (
        <div className="rounded-3xl bg-[#151515] px-6 py-12 text-center">
          <p className="text-[14.5px] font-bold text-[#BDBDBD]">{bucket.error}</p>
          <button
            type="button"
            onClick={() => loadBucket(tab, { offset: 0, append: false })}
            className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#245BFF] px-4 py-2 text-[12.5px] font-bold text-[#FFFFFF]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Try again
          </button>
        </div>
      );
    }

    if (bucket.posts.length === 0) {
      return (
        <div className="rounded-3xl bg-[#151515] px-6 py-14 text-center">
          <p className="text-[16px] font-bold text-[#FFFFFF]">
            {tab === 'saved'
              ? 'No saved posts yet'
              : tab === 'following'
                ? 'Your Following feed is quiet'
                : 'No posts yet — start the conversation'}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-[13px] text-[#BDBDBD]">
            {tab === 'saved'
              ? 'Tap the bookmark icon on any post to save it privately here.'
              : tab === 'following'
                ? 'Follow creators in For You or Trending to see their posts here chronologically.'
                : 'Share a thought, photo, video, poll, or open question with the Tressle community.'}
          </p>
          {isAuthenticated && tab !== 'saved' && (
            <button
              type="button"
              onClick={() => openCreateComposer('post', false)}
              className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#B5FF00] px-4 py-2 text-[13px] font-bold text-[#000000]"
            >
              <PenSquare className="h-4 w-4" /> Create first post
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-3.5">
        {bucket.posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            isAuthenticated={isAuthenticated}
            onRequireAuth={onOpenAuth}
            onPostUpdated={patchPostAcrossAllLists}
            onPostDeleted={removePostAcrossAllLists}
            onPostHidden={(pid) => removePostAcrossAllLists(pid)}
            onOpenOriginal={openPostById}
            onOpenComposer={openPostActionComposer}
            onMentionClick={(u) => onOpenProfile?.(u)}
            onHashtagClick={handleHashtagClick}
            onTopicClick={handleTopicClick}
            onNotify={onNotify}
          />
        ))}
        <div ref={sentinelRef} className="h-4" />
        {bucket.loadingMore && (
          <div className="flex justify-center py-3">
            <Loader2 className="h-5 w-5 animate-spin text-[#B5FF00]" />
          </div>
        )}
      </div>
    );
  };

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="mx-auto w-full max-w-[740px] px-3 pb-10 pt-3 sm:px-5 sm:pt-5">
      {/* Compact Web-Only APK Download Strip (hidden inside native Android APK) */}
      {!inNativeApp && showApkAction && (
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#151515] px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/tressle-app-icon-192.png?v=2"
              alt="Tressle"
              className="h-7 w-7 rounded-lg object-cover"
            />
            <div>
              <p className="text-[12.5px] font-bold text-[#FFFFFF]">Tressle for Android</p>
              <p className="text-[11px] text-[#BDBDBD]">Fast native posting, chats & push alerts</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onApkAction}
            disabled={downloadingApk}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#79D900] px-3 py-1.5 text-[12px] font-bold text-[#000000] disabled:opacity-60"
          >
            {downloadingApk ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-3.5 w-3.5"
                style={{ fill: '#000000' }}
              >
                <path d={siAndroid.path} />
              </svg>
            )}
            <span>{apkButtonLabel}</span>
          </button>
        </div>
      )}

      {/* Top Home Header: Greeting + Notifications + Compose */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <h1 className="text-[20px] font-extrabold tracking-tight text-[#FFFFFF]">Home</h1>

        <div className="flex items-center gap-2">
          {isAuthenticated && (
            <>
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(true);
                  loadNotifications();
                }}
                aria-label="Post notifications"
                className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-[#151515] text-[#BDBDBD] transition-colors hover:bg-[#242424] hover:text-[#FFFFFF] focus:outline-none"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FF168B] px-1 text-[10px] font-bold text-[#FFFFFF]">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => openCreateComposer('post', activeTab === 'global')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#B5FF00] px-3.5 py-2 text-[12.5px] font-bold text-[#000000] transition-opacity hover:opacity-90 focus:outline-none"
              >
                <PenSquare className="h-4 w-4" />
                <span>Post</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* 5 Home Page Tabs (ALL inside the existing Home Page) */}
      <div
        role="tablist"
        aria-label="Home feed tabs"
        className="mb-3.5 flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]"
      >
        {HOME_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;

          if (tab.id === 'for-you') {
            return (
              <div
                key={tab.id}
                className="inline-flex shrink-0 items-center rounded-2xl bg-[#B5FF00] p-0.5 text-[#000000]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleTabSwitch(tab.id)}
                  className="relative inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-[12.5px] font-bold text-[#000000] whitespace-nowrap focus:outline-none"
                >
                  <Icon className="h-3.5 w-3.5 text-[#000000]" />
                  <span>{tab.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0.5 left-3 right-3 h-[2px] rounded-full bg-[#000000]"
                    />
                  )}
                </button>

                {isAuthenticated && (
                  <>
                    <button
                      type="button"
                      onClick={() => setForYouExpanded((prev) => !prev)}
                      aria-expanded={forYouExpanded}
                      aria-label={forYouExpanded ? 'Hide Poll, Question, Discussion' : 'Show Poll, Question, Discussion'}
                      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-xl text-[#000000] transition-colors hover:bg-[#79D900] focus:outline-none"
                    >
                      <ChevronRight
                        className={`h-4 w-4 transition-transform duration-200 ${
                          forYouExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    <AnimatePresence initial={false}>
                      {forYouExpanded && (
                        <motion.div
                          initial={{ width: 0, opacity: 0 }}
                          animate={{ width: 'auto', opacity: 1 }}
                          exit={{ width: 0, opacity: 0 }}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className="flex items-center gap-1 overflow-hidden pr-1"
                        >
                          {FOR_YOU_ACTIONS.map((item, idx) => {
                            const ActionIcon = item.icon;
                            return (
                              <motion.button
                                key={item.id}
                                type="button"
                                initial={{ opacity: 0, x: 28 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: 20 }}
                                transition={{
                                  duration: 0.22,
                                  delay: idx * 0.08,
                                  ease: [0.22, 1, 0.36, 1],
                                }}
                                onClick={() => {
                                  openCreateComposer(item.format, item.isGlobal);
                                }}
                                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-[#151515] px-2.5 py-1 text-[11.5px] font-bold text-[#FFFFFF] whitespace-nowrap transition-colors hover:bg-[#242424] focus:outline-none"
                              >
                                <ActionIcon className="h-3 w-3 text-[#FFFFFF]" />
                                <span>{item.label}</span>
                              </motion.button>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </>
                )}
              </div>
            );
          }

          if (tab.id === 'global') {
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleTabSwitch(tab.id)}
                className="relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-2xl bg-[#245BFF] px-3.5 py-2 text-[12.5px] font-bold text-[#FFFFFF] whitespace-nowrap transition-opacity hover:opacity-90 focus:outline-none"
              >
                <Icon className="h-3.5 w-3.5 text-[#FFFFFF]" />
                <span>{tab.label}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-1 left-3.5 right-3.5 h-[2px] rounded-full bg-[#FFFFFF]"
                  />
                )}
              </button>
            );
          }

          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleTabSwitch(tab.id)}
              className={`relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-2xl bg-[#151515] px-3.5 py-2 text-[12.5px] font-bold whitespace-nowrap transition-colors hover:bg-[#242424] focus:outline-none ${
                active ? 'text-[#FFFFFF]' : 'text-[#BDBDBD] hover:text-[#FFFFFF]'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#FFFFFF]' : 'text-[#BDBDBD]'}`} />
              <span>{tab.label}</span>
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-1 left-3.5 right-3.5 h-[2px] rounded-full bg-[#FFFFFF]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Quick Inline Compose Bar (signed-in users only) */}
      {isAuthenticated && activeTab !== 'saved' && activeTab !== 'trending' && (
        <div className="mb-3.5 rounded-3xl bg-[#151515] p-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#B5FF00] text-[13px] font-bold text-[#000000]">
              {(currentUserName || 'T').slice(0, 1).toUpperCase()}
            </span>
            <button
              type="button"
              onClick={() => openCreateComposer('post', activeTab === 'global')}
              className="flex-1 cursor-pointer rounded-2xl bg-[#000000] px-3.5 py-2 text-left text-[13.5px] text-[#BDBDBD] transition-colors hover:bg-[#242424] hover:text-[#FFFFFF] focus:outline-none"
            >
              Share a thought, media, poll, or question...
            </button>
          </div>
        </div>
      )}

      {/* Search & Active Hashtag Filter */}
      {activeTab !== 'trending' && (
        <div className="mb-3.5 flex flex-wrap items-center gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setAppliedSearch(searchQuery.trim());
            }}
            className="flex min-w-[200px] flex-1 items-center gap-2 rounded-2xl bg-[#151515] px-3 py-1.5"
          >
            <Search className="h-4 w-4 shrink-0 text-[#BDBDBD]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (!e.target.value.trim() && appliedSearch) setAppliedSearch('');
              }}
              placeholder="Search posts, #tags, or @users..."
              className="w-full bg-transparent text-[13px] text-[#FFFFFF] placeholder:text-[#BDBDBD]/60 focus:outline-none"
            />
          </form>

          {activeHashtag && (
            <button
              type="button"
              onClick={() => setActiveHashtag('')}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#242424] px-2.5 py-1.5 text-[12px] font-bold text-[#FFFFFF] hover:bg-[#383838]"
            >
              <span>#{activeHashtag}</span>
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          {appliedSearch && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setAppliedSearch('');
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#242424] px-2.5 py-1.5 text-[12px] font-bold text-[#FFFFFF] hover:bg-[#383838]"
            >
              <span>&ldquo;{appliedSearch}&rdquo;</span>
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Active Tab Content */}
      {activeTab === 'for-you' && renderFeedList('for-you')}
      {activeTab === 'following' && renderFeedList('following')}
      {activeTab === 'saved' && renderFeedList('saved')}
      {activeTab === 'trending' &&
        (trendingError && !trending ? (
          <div className="rounded-3xl bg-[#151515] p-6 text-center">
            <p className="text-[14px] font-bold text-[#BDBDBD]">{trendingError}</p>
            <button
              type="button"
              onClick={loadTrendingData}
              className="mt-3 cursor-pointer rounded-xl bg-[#FF8A00] px-4 py-2 text-[12px] font-bold text-[#000000]"
            >
              Retry
            </button>
          </div>
        ) : (
          <TrendingPanel
            data={trending}
            loading={trendingLoading}
            isAuthenticated={isAuthenticated}
            onRequireAuth={onOpenAuth}
            onHashtagClick={handleHashtagClick}
            onTopicClick={handleTopicClick}
            onMentionClick={(u) => onOpenProfile?.(u)}
            onFollowAccount={handleFollowAccount}
            onPostUpdated={patchPostAcrossAllLists}
            onPostDeleted={removePostAcrossAllLists}
            onOpenOriginal={openPostById}
            onOpenComposer={openPostActionComposer}
            onNotify={onNotify}
          />
        ))}
      {activeTab === 'global' && (
        <GlobalDiscussionPanel
          posts={globalPosts}
          topics={globalTopics}
          sort={globalSort}
          selectedTopic={globalTopic}
          loading={globalLoading}
          isAuthenticated={isAuthenticated}
          onSortChange={(nextSort) => {
            setGlobalSort(nextSort);
            loadGlobalData(nextSort, globalTopic);
          }}
          onSelectTopic={(nextTopic) => {
            setGlobalTopic(nextTopic);
            loadGlobalData(globalSort, nextTopic);
          }}
          onStartDiscussion={() => openCreateComposer('question', true)}
          onRequireAuth={onOpenAuth}
          onPostUpdated={patchPostAcrossAllLists}
          onPostDeleted={removePostAcrossAllLists}
          onOpenOriginal={openPostById}
          onOpenComposer={openPostActionComposer}
          onMentionClick={(u) => onOpenProfile?.(u)}
          onHashtagClick={handleHashtagClick}
          onNotify={onNotify}
        />
      )}

      {/* Composer Modal */}
      <PostComposer
        open={composerOpen}
        currentUserId={currentUserId}
        mode={composerMode}
        initialPost={composerMode === 'edit' ? composerTarget : null}
        targetPost={composerMode === 'quote' || composerMode === 'remix' ? composerTarget : null}
        defaultFormat={composerFormat}
        defaultGlobalDiscussion={composerGlobal}
        defaultTopic={globalTopic}
        onClose={() => setComposerOpen(false)}
        onPublished={handlePublished}
        onNotify={onNotify}
      />

      {/* Notifications Drawer */}
      <PostNotificationsDrawer
        open={notifOpen}
        notifications={notifications}
        loading={notifLoading}
        onClose={() => setNotifOpen(false)}
        onMarkAllRead={handleMarkAllNotificationsRead}
        onOpenNotification={(n) => {
          setNotifOpen(false);
          openPostById(n.postId);
        }}
      />

      {/* Single Post Detail Modal */}
      {(detailPost || detailLoading) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/85 p-3 sm:p-5"
          onClick={() => setDetailPost(null)}
          role="dialog"
          aria-label="Post details"
        >
          <div
            className="max-h-[90dvh] w-full max-w-[660px] overflow-y-auto rounded-3xl bg-[#000000] p-3 sm:p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2.5 flex items-center justify-between px-1">
              <span className="text-[13px] font-bold text-[#FFFFFF]">Post</span>
              <button
                type="button"
                onClick={() => setDetailPost(null)}
                aria-label="Close post details"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-[#151515] text-[#BDBDBD] hover:bg-[#242424] hover:text-[#FFFFFF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {detailLoading && !detailPost ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-[#B5FF00]" />
              </div>
            ) : (
              detailPost && (
                <PostCard
                  post={detailPost}
                  isAuthenticated={isAuthenticated}
                  defaultShowReplies
                  onRequireAuth={onOpenAuth}
                  onPostUpdated={patchPostAcrossAllLists}
                  onPostDeleted={(pid) => {
                    removePostAcrossAllLists(pid);
                    setDetailPost(null);
                  }}
                  onOpenOriginal={openPostById}
                  onOpenComposer={(m, p) => {
                    setDetailPost(null);
                    openPostActionComposer(m, p);
                  }}
                  onMentionClick={(u) => {
                    setDetailPost(null);
                    onOpenProfile?.(u);
                  }}
                  onHashtagClick={(t) => {
                    setDetailPost(null);
                    handleHashtagClick(t);
                  }}
                  onTopicClick={(topic) => {
                    setDetailPost(null);
                    handleTopicClick(topic);
                  }}
                  onNotify={onNotify}
                />
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
