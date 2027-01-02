import { Flame, Hash, MessageCircle, TrendingUp, Users } from 'lucide-react';
import type { PostView, TrendingPayload } from '../../types/posts';
import { PostCard } from './PostCard';

const ACCENTS = ['#FFFFFF', '#BDBDBD', '#383838', '#242424'] as const;

interface TrendingPanelProps {
  data: TrendingPayload | null;
  loading: boolean;
  isAuthenticated: boolean;
  onRequireAuth?: () => void;
  onHashtagClick: (tag: string) => void;
  onTopicClick: (topic: string) => void;
  onMentionClick: (username: string) => void;
  onFollowAccount: (authorId: string) => void;
  onPostUpdated: (post: PostView) => void;
  onPostDeleted: (postId: string) => void;
  onOpenOriginal: (postId: string) => void;
  onOpenComposer: (mode: 'edit' | 'quote' | 'remix', post: PostView) => void;
  onNotify?: (message: string) => void;
}

export function TrendingPanel({
  data,
  loading,
  isAuthenticated,
  onRequireAuth,
  onHashtagClick,
  onTopicClick,
  onMentionClick,
  onFollowAccount,
  onPostUpdated,
  onPostDeleted,
  onOpenOriginal,
  onOpenComposer,
  onNotify,
}: TrendingPanelProps) {
  if (loading && !data) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-28 rounded-3xl bg-[#151515]" />
        ))}
      </div>
    );
  }

  const hasAny =
    data &&
    (data.hashtags.length > 0 ||
      data.popularPosts.length > 0 ||
      data.discussions.length > 0 ||
      data.popularAccounts.length > 0);

  if (!hasAny) {
    return (
      <div className="rounded-3xl bg-[#151515] px-6 py-14 text-center">
        <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFFFFF] text-[#000000]">
          <TrendingUp className="h-6 w-6" />
        </span>
        <h3 className="text-[16px] font-bold text-[#FFFFFF]">Nothing trending yet</h3>
        <p className="mx-auto mt-1 max-w-sm text-[13px] text-[#BDBDBD]">
          Trending hashtags, growing conversations, and popular accounts appear automatically from real Tressle activity.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Real Trending Hashtags */}
      {data.hashtags.length > 0 && (
        <section className="rounded-3xl bg-[#151515] p-4">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#BDBDBD] text-[#000000]">
              <Hash className="h-4 w-4" />
            </span>
            <h3 className="text-[14.5px] font-bold text-[#FFFFFF]">Trending Hashtags</h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {data.hashtags.map((h, i) => {
              const col = ACCENTS[i % ACCENTS.length];
              const dark = col === '#FFFFFF' || col === '#BDBDBD';
              return (
                <button
                  key={h.tag}
                  type="button"
                  onClick={() => onHashtagClick(h.tag)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-[#000000] px-3 py-1.5 text-[12.5px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#242424]"
                >
                  <span>#{h.tag}</span>
                  <span
                    style={{ backgroundColor: col, color: dark ? '#000000' : '#FFFFFF' }}
                    className="rounded-lg px-1.5 py-0.5 text-[10.5px] font-bold"
                  >
                    {h.postsCount}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Popular Public Accounts */}
      {data.popularAccounts.length > 0 && (
        <section className="rounded-3xl bg-[#151515] p-4">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#FFFFFF] text-[#000000]">
              <Users className="h-4 w-4" />
            </span>
            <h3 className="text-[14.5px] font-bold text-[#FFFFFF]">Active Creators</h3>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {data.popularAccounts.map((acc, i) => {
              const col = ACCENTS[i % ACCENTS.length];
              const dark = col === '#FFFFFF' || col === '#BDBDBD';
              return (
                <div
                  key={acc.author.userId}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-[#000000] p-3"
                >
                  <button
                    type="button"
                    onClick={() => onMentionClick(acc.author.displayUsername)}
                    className="flex min-w-0 cursor-pointer items-center gap-2.5 text-left"
                  >
                    {acc.author.avatarUrl ? (
                      <img
                        src={acc.author.avatarUrl}
                        alt={acc.author.displayName}
                        className="h-9 w-9 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <span
                        style={{ backgroundColor: col, color: dark ? '#000000' : '#FFFFFF' }}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-bold"
                      >
                        {(acc.author.displayName || acc.author.username).slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold text-[#FFFFFF]">
                        {acc.author.displayName}
                      </p>
                      <p className="truncate text-[11px] text-[#BDBDBD]">
                        @{acc.author.displayUsername} · {acc.postsCount} posts
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isAuthenticated) onRequireAuth?.();
                      else onFollowAccount(acc.author.userId);
                    }}
                    className={`shrink-0 cursor-pointer rounded-xl px-2.5 py-1 text-[11px] font-bold ${
                      acc.followingByMe
                        ? 'bg-[#242424] text-[#BDBDBD] hover:text-[#FFFFFF]'
                        : 'bg-[#FFFFFF] text-[#000000]'
                    }`}
                  >
                    {acc.followingByMe ? 'Following' : 'Follow'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Trending Discussions */}
      {data.discussions.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 px-1">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#FFFFFF] text-[#000000]">
              <MessageCircle className="h-4 w-4" />
            </span>
            <h3 className="text-[14.5px] font-bold text-[#FFFFFF]">Growing Conversations</h3>
          </div>
          {data.discussions.slice(0, 4).map((post) => (
            <PostCard
              key={`disc-${post.id}`}
              post={post}
              isAuthenticated={isAuthenticated}
              onRequireAuth={onRequireAuth}
              onPostUpdated={onPostUpdated}
              onPostDeleted={onPostDeleted}
              onOpenOriginal={onOpenOriginal}
              onOpenComposer={onOpenComposer}
              onMentionClick={onMentionClick}
              onHashtagClick={onHashtagClick}
              onTopicClick={onTopicClick}
              onNotify={onNotify}
            />
          ))}
        </section>
      )}

      {/* Popular Posts */}
      {data.popularPosts.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 px-1">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#FFFFFF] text-[#000000]">
              <Flame className="h-4 w-4" />
            </span>
            <h3 className="text-[14.5px] font-bold text-[#FFFFFF]">Popular Posts</h3>
          </div>
          {data.popularPosts.map((post) => (
            <PostCard
              key={`pop-${post.id}`}
              post={post}
              isAuthenticated={isAuthenticated}
              onRequireAuth={onRequireAuth}
              onPostUpdated={onPostUpdated}
              onPostDeleted={onPostDeleted}
              onOpenOriginal={onOpenOriginal}
              onOpenComposer={onOpenComposer}
              onMentionClick={onMentionClick}
              onHashtagClick={onHashtagClick}
              onTopicClick={onTopicClick}
              onNotify={onNotify}
            />
          ))}
        </section>
      )}
    </div>
  );
}
