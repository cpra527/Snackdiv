import { AUTHORS } from '../data/seedData';

interface AvatarBadgeProps {
  email: string;
  name?: string;
  size?: 'sm' | 'md';
}

export function AvatarBadge({ email, name, size = 'sm' }: AvatarBadgeProps) {
  const profile = AUTHORS[email];
  const initial = profile?.initial ?? (name?.[0] || email[0] || '?').toUpperCase();
  const accentBg = profile?.accentBg ?? 'bg-[#242424] text-[#FFFFFF]';
  const dim = size === 'sm' ? 'h-5 w-5 text-[10px]' : 'h-8 w-8 text-xs';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-medium ${dim} ${accentBg}`}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
}
