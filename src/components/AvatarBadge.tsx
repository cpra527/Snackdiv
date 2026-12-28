import { AUTHORS } from '../data/seedData';

interface AvatarBadgeProps {
  email: string;
  name?: string;
  size?: 'sm' | 'md';
}

export function AvatarBadge({ email, name, size = 'sm' }: AvatarBadgeProps) {
  const profile = AUTHORS[email];
  const initial = profile?.initial ?? (name?.[0] || email[0] || '?').toUpperCase();
  const accentBg = profile?.accentBg ?? 'bg-white/[0.09] text-white/90 border border-white/[0.34]';
  const dim = size === 'sm' ? 'h-5 w-5 text-[10px]' : 'h-8 w-8 text-xs';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-medium ring-1 ring-white/15 ${dim} ${accentBg}`}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
}
