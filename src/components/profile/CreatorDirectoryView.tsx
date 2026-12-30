import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  BadgeCheck,
  MapPin,
  Search,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useProfiles } from '../../contexts/ProfileContext';

interface CreatorDirectoryViewProps {
  onSelectUsername: (username: string) => void;
  onOpenStudio: () => void;
}

export function CreatorDirectoryView({
  onSelectUsername,
  onOpenStudio,
}: CreatorDirectoryViewProps) {
  const auth = useAuth();
  const profiles = useProfiles();
  const [query, setQuery] = useState('');
  const [availability, setAvailability] = useState('all');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void profiles.refreshCreators(query, availability);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query, availability]);

  return (
    <div className="mx-auto max-w-[1160px] space-y-6 px-5 py-7 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.12] pb-5">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#6B97FF]">
            Pendiv Creator Network
          </span>
          <h1 className="mt-1 text-[26px] font-semibold tracking-[-0.025em] text-white">
            Creators & Portfolios
          </h1>
          <p className="mt-1 text-[13.5px] text-white/60">
            Explore public `/@username` developer & designer profiles, portfolios, and verified skills.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {auth.authenticated && profiles.ownerBundle && (
            <button
              type="button"
              onClick={() => onSelectUsername(profiles.ownerBundle!.core.username)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.18] bg-white/[0.03] px-3.5 text-[12.5px] font-medium text-white hover:border-white/35"
            >
              My Public Profile
            </button>
          )}
          <button
            type="button"
            onClick={onOpenStudio}
            className="btn-intec inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-[12.5px] font-semibold text-white"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Customize in Studio
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search creators by name, @username, skill, or role…"
            className="h-10 w-full rounded-xl border border-white/[0.14] bg-[#07090F] pl-10 pr-3 text-[13px] text-white placeholder:text-white/40 focus:border-[#3462FF] focus:outline-none"
          />
        </div>
        <select
          value={availability}
          onChange={(e) => setAvailability(e.target.value)}
          className="h-10 rounded-xl border border-white/[0.14] bg-[#07090F] px-3.5 text-[13px] text-white"
        >
          <option value="all">All Availability</option>
          <option value="open">Open to collaborate</option>
          <option value="selective">Selective availability</option>
        </select>
      </div>

      {profiles.creatorsLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-52 animate-pulse rounded-2xl border border-white/[0.1] bg-white/[0.03]" />
          ))}
        </div>
      ) : profiles.creators.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.12] bg-[#07090F] p-12 text-center">
          <Users className="mx-auto h-7 w-7 text-white/40" />
          <p className="mt-2 text-[14px] text-white/65">No public creators match your search.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {profiles.creators.map((creator) => (
            <div
              key={creator.userId}
              className="group flex flex-col justify-between rounded-2xl border border-white/[0.14] bg-[#07090F] p-5 transition-colors hover:border-[#3462FF]/50"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#3462FF]/40 bg-gradient-to-br from-[#1C34CA] to-[#0A1128] text-[15px] font-bold text-white">
                      {creator.displayName[0]?.toUpperCase() ?? 'P'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h2 className="truncate text-[15px] font-semibold text-white">
                          {creator.displayName}
                        </h2>
                        {creator.verified && (
                          <BadgeCheck className="h-4 w-4 shrink-0 text-[#3462FF]" />
                        )}
                      </div>
                      <div className="font-mono text-[11.5px] text-white/50">
                        /@{creator.displayUsername}
                      </div>
                    </div>
                  </div>
                </div>

                <p className="mt-3 text-[13px] font-medium text-white/85">
                  {creator.professionalTitle}
                </p>
                <p className="mt-1 line-clamp-2 text-[12.5px] text-white/55">
                  {creator.bio}
                </p>

                {creator.location && (
                  <div className="mt-2.5 flex items-center gap-1.5 text-[11.5px] text-white/50">
                    <MapPin className="h-3 w-3" />
                    <span>{creator.location}</span>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {creator.topSkills.map((sk) => (
                    <span
                      key={sk}
                      className="rounded-md border border-white/[0.12] bg-white/[0.03] px-2 py-0.5 font-mono text-[10.5px] text-white/75"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/[0.1] pt-3 text-[12px]">
                <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-white/55">
                  <span>{creator.followersCount} followers</span>
                  <span>·</span>
                  <span>{creator.projectsCount} projects</span>
                  {creator.featuredBadges.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-[#6B97FF]">
                      <Award className="h-3 w-3" /> {creator.featuredBadges.length}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {auth.authenticated && creator.userId !== auth.user?.id && (
                    <button
                      type="button"
                      onClick={() => void profiles.toggleFollow(creator.username)}
                      className="rounded-lg border border-white/[0.16] px-2 py-1 text-[11px] text-white/80 hover:border-white/35"
                    >
                      {creator.isFollowing ? 'Following' : <UserPlus className="h-3 w-3" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectUsername(creator.username)}
                    className="inline-flex items-center gap-1 font-medium text-[#6B97FF] hover:underline"
                  >
                    Open <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
