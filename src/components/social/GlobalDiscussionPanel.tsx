import { Globe, Plus } from 'lucide-react';
import type { PostView, TrendingTopicItem } from '../../types/posts';
import { PostCard } from './PostCard';

interface GlobalDiscussionPanelProps {
  posts: PostView[];
  topics: TrendingTopicItem[];
  sort: 'recent' | 'popular' | 'active';
  selectedTopic: string;
  loading: boolean;
  isAuthenticated: boolean;
  onSortChange: (sort: 'recent' | 'popular' | 'active') => void;
  onSelectTopic: (topic: string) => void;
  onStartDiscussion: () => void;
  onRequireAuth?: () => void;
  onPostUpdated: (post: PostView) => void;
  onPostDeleted: (postId: string) => void;
  onOpenOriginal: (postId: string) => void;
  onOpenComposer: (mode: 'edit' | 'quote' | 'remix', post: PostView) => void;
  onMentionClick: (username: string) => void;
  onHashtagClick: (tag: string) => void;
  onNotify?: (message: string) => void;
}

export function GlobalDiscussionPanel({
  posts,
  topics,
  sort,
  selectedTopic,
  loading,
  isAuthenticated,
  onSortChange,
  onSelectTopic,
  onStartDiscussion,
  onRequireAuth,
  onPostUpdated,
  onPostDeleted,
  onOpenOriginal,
  onOpenComposer,
  onMentionClick,
  onHashtagClick,
  onNotify,
}: GlobalDiscussionPanelProps) {
  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-[#151515] p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#245BFF] text-[#FFFFFF]">
            <Globe className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-[15px] font-bold text-[#FFFFFF]">Global Discussion</h2>
            <p className="text-[12px] text-[#BDBDBD]">
              Public topics, open questions, and worldwide threads — separate from direct messages.
            </p>
          </div>
        </div>
        {isAuthenticated && (
          <button
            type="button"
            onClick={onStartDiscussion}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#245BFF] px-3.5 py-2 text-[12.5px] font-bold text-[#FFFFFF] transition-opacity hover:opacity-90 focus:outline-none"
          >
            <Plus className="h-4 w-4" />
            <span>Start Discussion</span>
          </button>
        )}
      </div>

      {/* Filters & Real Topics */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'recent', label: 'Recent' },
              { id: 'popular', label: 'Popular' },
              { id: 'active', label: 'Active' },
            ] as const
          ).map((f) => {
            const active = sort === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onSortChange(f.id)}
                className={`relative cursor-pointer rounded-xl bg-[#151515] px-3 py-1.5 text-[12px] font-bold transition-colors hover:bg-[#242424] focus:outline-none ${
                  active ? 'text-[#FFFFFF]' : 'text-[#BDBDBD] hover:text-[#FFFFFF]'
                }`}
              >
                {f.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0.5 left-3 right-3 h-[2px] rounded-full bg-[#245BFF]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {topics.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedTopic && (
              <button
                type="button"
                onClick={() => onSelectTopic('')}
                className="cursor-pointer rounded-lg bg-[#242424] px-2.5 py-1 text-[11px] font-bold text-[#FFFFFF] hover:bg-[#383838]"
              >
                Clear topic
              </button>
            )}
            {topics.slice(0, 6).map((t) => {
              const active = selectedTopic.toLowerCase() === t.topic.toLowerCase();
              return (
                <button
                  key={t.topic}
                  type="button"
                  onClick={() => onSelectTopic(active ? '' : t.topic)}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11.5px] font-bold transition-colors focus:outline-none ${
                    active
                      ? 'bg-[#245BFF] text-[#FFFFFF]'
                      : 'bg-[#151515] text-[#BDBDBD] hover:bg-[#242424] hover:text-[#FFFFFF]'
                  }`}
                >
                  {t.topic} ({t.postsCount})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Discussion Posts */}
      {loading && posts.length === 0 ? (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <div key={i} className="h-32 rounded-3xl bg-[#151515]" />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="rounded-3xl bg-[#151515] px-6 py-12 text-center">
          <p className="text-[14.5px] font-bold text-[#FFFFFF]">No discussions in this topic yet</p>
          <p className="mt-1 text-[12.5px] text-[#BDBDBD]">
            Publish a public discussion or open question to get the conversation going.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              isAuthenticated={isAuthenticated}
              onRequireAuth={onRequireAuth}
              onPostUpdated={onPostUpdated}
              onPostDeleted={onPostDeleted}
              onOpenOriginal={onOpenOriginal}
              onOpenComposer={onOpenComposer}
              onMentionClick={onMentionClick}
              onHashtagClick={onHashtagClick}
              onTopicClick={onSelectTopic}
              onNotify={onNotify}
            />
          ))}
        </div>
      )}
    </div>
  );
}
