import { ExternalLink } from 'lucide-react';

export const PERSONAL_X_URL = 'https://x.com/ausachristianp';
export const INTEC_X_URL = 'https://x.com/intecofficial';

export function XLogoIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={`sd-social-icon ${className}`}
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function IntecLogoIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <img
      src="/assets/intec-logo-transparent.png"
      alt="INTEC Official"
      draggable={false}
      className={`sd-brand-logo select-none object-contain ${className}`}
    />
  );
}

interface SocialLinksProps {
  variant?: 'inline' | 'cards';
}

export function SocialLinks({ variant = 'inline' }: SocialLinksProps) {
  if (variant === 'cards') {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <a
          href={PERSONAL_X_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex items-center justify-between gap-3 rounded-xl border border-white/[0.18] bg-[#000000] p-3.5 transition-colors hover:border-white/[0.38] hover:bg-white/[0.03]"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.18] bg-white/[0.03] text-white">
              <XLogoIcon className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-medium text-white">
                Creator · Personal X
              </span>
              <span className="block truncate text-[12px] text-white/60">
                @ausachristianp
              </span>
            </span>
          </span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-white/45 transition-colors group-hover:text-white" />
        </a>

        <a
          href={INTEC_X_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex items-center justify-between gap-3 rounded-xl border border-white/[0.18] bg-[#000000] p-3.5 transition-colors hover:border-[#4A78FF]/45 hover:bg-white/[0.03]"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="bg-intec-brand-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 ring-[#4A78FF]/40">
              <IntecLogoIcon className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-medium text-white">
                INTEC Official X
              </span>
              <span className="block truncate text-[12px] text-white/60">
                @intecofficial
              </span>
            </span>
          </span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-white/45 transition-colors group-hover:text-white" />
        </a>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <a
        href={PERSONAL_X_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Creator X (@ausachristianp)"
        className="group inline-flex items-center gap-1.5 rounded-lg border border-white/[0.14] bg-white/[0.02] px-2.5 py-1 text-[11.5px] text-white/65 transition-colors hover:border-white/[0.34] hover:text-white"
      >
        <XLogoIcon className="h-3.5 w-3.5 shrink-0 text-white/80" />
        <span>@ausachristianp</span>
      </a>
      <a
        href={INTEC_X_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="INTEC Official X (@intecofficial)"
        className="group inline-flex items-center gap-1.5 rounded-lg border border-white/[0.14] bg-white/[0.02] px-2.5 py-1 text-[11.5px] text-white/65 transition-colors hover:border-[#4A78FF]/45 hover:text-white"
      >
        <IntecLogoIcon className="h-3.5 w-3.5 shrink-0" />
        <span>@intecofficial</span>
      </a>
    </div>
  );
}
