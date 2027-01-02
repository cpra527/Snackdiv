import { useState } from 'react';
import { ArrowBigUp, MessageSquare, Plus } from 'lucide-react';
import type { CommunityPost, CreatorInfo } from '../../types/library';

interface CommunityViewProps {
  posts: CommunityPost[];
  authorName: string;
  isAuthenticated?: boolean;
  onUpvote: (id: string) => void;
  onAddPost: (post: Omit<CommunityPost, 'id' | 'createdAt' | 'upvotes' | 'comments'>) => void;
}

export function CommunityView({
  posts,
  authorName,
  isAuthenticated = false,
  onUpvote,
  onAddPost,
}: CommunityViewProps) {
  const [filterKind, setFilterKind] = useState<'All' | CommunityPost['kind']>('All');
  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [kind, setKind] = useState<CommunityPost['kind']>('Discussion');

  const visible = posts.filter((p) => filterKind === 'All' || p.kind === filterKind);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return;
    if (title.trim().length < 4 || body.trim().length < 8) return;
    const cleanAuthor = authorName.trim() || 'Workspace Owner';
    onAddPost({
      title: title.trim(),
      body: body.trim(),
      kind,
      author: {
        name: cleanAuthor,
        handle: `@${cleanAuthor.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'owner'}`,
        role: 'Member',
        initial: cleanAuthor[0]?.toUpperCase() ?? 'W',
        avatarBg: 'bg-[#242424] text-[#FFFFFF]',
      },
    });
    setTitle('');
    setBody('');
    setComposerOpen(false);
  };

  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-6 px-5 py-6 md:px-8 md:py-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-white">
            Community
          </h1>
          <p className="mt-1 text-[13.5px] text-white/60">
            Discussions, showcases, and feature requests from Tressle creators at INTEC.
          </p>
        </div>

        {isAuthenticated && (
          <button
            type="button"
            onClick={() => setComposerOpen((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#FF8A00] px-4 py-2 text-[12.5px] font-semibold text-[#000000] transition-colors hover:bg-[#FF8A00]/90"
          >
            <Plus className="h-4 w-4" />
            <span>New Discussion</span>
          </button>
        )}
      </div>

      {isAuthenticated && composerOpen && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-3xl bg-[#151515] p-5"
        >
          <div className="flex flex-wrap gap-2">
            {(['Discussion', 'Feature Request', 'Showcase'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`relative rounded-full bg-[#242424] px-3.5 py-1 text-[12px] font-medium transition-colors ${
                  kind === k ? 'text-[#FFFFFF]' : 'text-[#BDBDBD] hover:text-[#FFFFFF]'
                }`}
              >
                {k}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Discussion title"
            aria-label="Discussion title"
            className="h-10 w-full rounded-xl bg-[#000000] px-3.5 text-[13.5px] text-white placeholder-white/40 focus:outline-none"
          />
          <textarea
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Share feedback, showcase work, or propose a new component..."
            aria-label="Discussion body"
            className="w-full rounded-xl bg-[#000000] p-3.5 text-[13px] text-white placeholder-white/40 focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="rounded-full bg-[#242424] px-4 py-1.5 text-[12.5px] text-[#BDBDBD] transition-colors hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-[#FF8A00] px-5 py-1.5 text-[12.5px] font-semibold text-[#000000]"
            >
              Post
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="inline-flex w-fit flex-wrap gap-1 rounded-full bg-[#151515] p-1">
        {(['All', 'Showcase', 'Feature Request', 'Discussion'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilterKind(tab)}
            className={`relative rounded-full bg-[#151515] px-3.5 py-1.5 text-[12px] font-medium whitespace-nowrap transition-colors ${
              filterKind === tab
                ? 'text-[#FFFFFF]'
                : 'text-[#BDBDBD] hover:text-[#FFFFFF]'
            }`}
          >
            {tab}
            {filterKind === tab && (
              <span
                aria-hidden="true"
                className="absolute bottom-0.5 left-3.5 right-3.5 h-[2px] rounded-full bg-[#FF8A00]"
              />
            )}
          </button>
        ))}
      </div>

      {/* Posts + Creators Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_280px]">
        <div className="space-y-3">
          {visible.map((post) => (
            <article
              key={post.id}
              className="flex gap-4 rounded-2xl bg-[#151515] p-5"
            >
              <button
                type="button"
                onClick={() => onUpvote(post.id)}
                aria-label={`Upvote ${post.title}`}
                aria-pressed={Boolean(post.upvotedByMe)}
                className={`flex h-fit w-12 shrink-0 flex-col items-center rounded-xl py-2 text-[12px] font-mono tabular-nums transition-colors ${
                  post.upvotedByMe
                    ? 'bg-[#FF8A00] text-[#000000]'
                    : 'bg-[#242424] text-[#BDBDBD] hover:text-[#FFFFFF]'
                }`}
              >
                <ArrowBigUp className="h-4 w-4" fill={post.upvotedByMe ? 'currentColor' : 'none'} />
                <span>{post.upvotes}</span>
              </button>

              <div className="min-w-0 flex-1">
                <div className="text-[11.5px] font-medium text-[#FF8A00]">
                  {post.kind} · {post.createdAt}
                </div>
                <h2 className="mt-1 text-[15px] font-semibold text-white">{post.title}</h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-white/75">
                  {post.body}
                </p>
                <div className="mt-3 flex items-center justify-between text-[12px] text-white/60">
                  <span>{post.author.name} · {post.author.role}</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <MessageSquare className="h-3.5 w-3.5 text-[#BDBDBD]" />
                    {post.comments}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>

        <aside className="h-fit rounded-2xl bg-[#151515] p-4">
          <h3 className="mb-3 text-[13.5px] font-semibold text-white">Contributors</h3>
          <div className="space-y-3">
            {Array.from(
              new Map<string, CreatorInfo>(posts.map((p) => [p.author.handle, p.author])).values()
            ).map((person) => (
              <div key={person.handle} className="flex items-center gap-2.5">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#242424] text-[12px] font-semibold text-[#FFFFFF]"
                >
                  {person.initial}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium text-white">
                    {person.name}
                  </div>
                  <div className="truncate text-[11px] text-white/60">{person.role}</div>
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
