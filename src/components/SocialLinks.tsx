import { ExternalLink } from 'lucide-react';
import intecLogoTransparent from '../assets/intec-logo-transparent.png';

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
      src={intecLogoTransparent}
      alt="INTEC Official"
      draggable={false}
      onError={(e) => {
        if (!e.currentTarget.dataset.fallbackApplied) {
          e.currentTarget.dataset.fallbackApplied = '1';
          e.currentTarget.src = '/assets/intec-logo-transparent.png';
        }
      }}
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
          className="group flex items-center justify-between gap-3 rounded-xl bg-[#151515] p-3.5 transition-colors hover:bg-[#242424]"
        >
          <span className="flex min-w-0 items-center gap-3">
            <XLogoIcon className="h-5 w-5 shrink-0 text-[#FFFFFF]" />
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-medium text-[#FFFFFF]">
                Creator · Personal X
              </span>
              <span className="block truncate text-[12px] text-[#BDBDBD]">
                @ausachristianp
              </span>
            </span>
          </span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#BDBDBD] transition-colors group-hover:text-[#FFFFFF]" />
        </a>

        <a
          href={INTEC_X_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex items-center justify-between gap-3 rounded-xl bg-[#151515] p-3.5 transition-colors hover:bg-[#242424]"
        >
          <span className="flex min-w-0 items-center gap-3">
            <IntecLogoIcon className="h-6 w-6 shrink-0" />
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-medium text-[#FFFFFF]">
                INTEC Official X
              </span>
              <span className="block truncate text-[12px] text-[#BDBDBD]">
                @intecofficial
              </span>
            </span>
          </span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#BDBDBD] transition-colors group-hover:text-[#FFFFFF]" />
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
        className="group inline-flex items-center gap-1.5 rounded-lg bg-[#151515] px-2.5 py-1 text-[11.5px] text-[#BDBDBD] transition-colors hover:bg-[#242424] hover:text-[#FFFFFF]"
      >
        <XLogoIcon className="h-3.5 w-3.5 shrink-0 text-[#FFFFFF]" />
        <span>@ausachristianp</span>
      </a>
      <a
        href={INTEC_X_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="INTEC Official X (@intecofficial)"
        className="group inline-flex items-center gap-1.5 rounded-lg bg-[#151515] px-2.5 py-1 text-[11.5px] text-[#BDBDBD] transition-colors hover:bg-[#242424] hover:text-[#FFFFFF]"
      >
        <IntecLogoIcon className="h-3.5 w-3.5 shrink-0" />
        <span>@intecofficial</span>
      </a>
    </div>
  );
}
