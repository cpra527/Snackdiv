import { ArrowLeft } from 'lucide-react';

import tressleGoldBadge from '../../assets/tressle-gold-badge.png';
import { shouldHandleSpaClick } from '../../utils/routes';

export const GOLD_BADGE_ICON_URL = tressleGoldBadge;

interface GoldBadgeViewProps {
  onBack: () => void;
  backLabel?: string;
  backHref?: string;
}

export function GoldBadgeView({ onBack, backLabel = 'Back', backHref = '/' }: GoldBadgeViewProps) {
  return (
    <div className="min-h-full w-full bg-[#090811] text-[#F4F4F5]">
      <div className="mx-auto max-w-[740px] px-5 py-10 md:px-10 md:py-14">
        <a
          href={backHref}
          onClick={(e) => {
            if (shouldHandleSpaClick(e)) {
              e.preventDefault();
              onBack();
            }
          }}
          className="mb-8 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#A1A1AA] transition-colors hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{backLabel}</span>
        </a>

        {/* Header */}
        <header className="flex flex-col items-start gap-5 border-b border-[#202020] pb-8 sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[#202020] bg-[#0A0A0A] p-2.5">
            <img
              src={GOLD_BADGE_ICON_URL}
              alt="Tressle Gold Badge"
              onError={(e) => {
                if (!e.currentTarget.dataset.fallbackApplied) {
                  e.currentTarget.dataset.fallbackApplied = '1';
                  e.currentTarget.src = '/assets/tressle-gold-badge.png';
                }
              }}
              className="h-full w-full object-contain"
            />
          </div>
          <div className="space-y-2">
            <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-white sm:text-[32px]">
              Gold Badge
            </h1>
            <p className="text-[14.5px] leading-[1.65] text-[#A1A1AA]">
              The Gold Badge is a special recognition badge displayed on select Tressle accounts to
              distinguish their significance and relationship to the platform.
            </p>
          </div>
        </header>

        {/* Editorial Q&A Sections */}
        <div className="divide-y divide-[#202020]">
          <section className="space-y-2.5 py-7">
            <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-white">
              What does the Gold Badge represent?
            </h2>
            <p className="text-[14.5px] leading-[1.7] text-[#A1A1AA]">
              A Gold Badge identifies an account that has an official and significant connection to
              Tressle. It helps users recognize accounts that represent the platform, its vision, or
              its establishment.
            </p>
          </section>

          <section className="space-y-2.5 py-7">
            <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-white">
              Who receives the Gold Badge?
            </h2>
            <p className="text-[14.5px] leading-[1.7] text-[#A1A1AA]">
              Gold Badges are assigned to specifically designated accounts by Tressle. They are not
              available for purchase, subscription, or general application.
            </p>
          </section>

          <section className="space-y-2.5 py-7">
            <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-white">
              Can the Gold Badge be transferred?
            </h2>
            <p className="text-[14.5px] leading-[1.7] text-[#A1A1AA]">
              No. Gold Badge recognition is assigned to a designated account and is not
              transferable.
            </p>
          </section>

          <section className="space-y-2.5 py-7">
            <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-white">
              Is the Gold Badge permanent?
            </h2>
            <p className="text-[14.5px] leading-[1.7] text-[#A1A1AA]">
              Gold Badge recognition is intended to remain associated with its designated account.
              Tressle may revoke or change the designation when necessary.
            </p>
          </section>
        </div>

        {/* Closing Statement */}
        <footer className="mt-2 border-t border-[#202020] pt-8">
          <div className="rounded-xl border border-[#202020] bg-[#0A0A0A] p-6">
            <h2 className="text-[17px] font-semibold text-white">
              Recognition, not subscription.
            </h2>
            <p className="mt-2 text-[14px] leading-[1.65] text-[#A1A1AA]">
              The Gold Badge exists to distinguish accounts with a special connection to Tressle,
              not to provide a purchasable status or competitive advantage.
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
