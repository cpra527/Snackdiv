import { ArrowLeft, BadgeCheck } from 'lucide-react';

export const GOLD_BADGE_ICON_URL = '/assets/aistudio/Untitled21_20261230004654_0f0be1d4.png';

interface GoldBadgeViewProps {
  onBack: () => void;
  backLabel?: string;
}

export function GoldBadgeView({ onBack, backLabel = 'Back' }: GoldBadgeViewProps) {
  return (
    <div className="min-h-full w-full bg-[#000000] text-[#F4F4F5]">
      <div className="mx-auto max-w-[740px] px-5 py-10 md:px-10 md:py-14">
        <button
          type="button"
          onClick={onBack}
          className="mb-8 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#A1A1AA] transition-colors hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{backLabel}</span>
        </button>

        {/* Header */}
        <header className="flex flex-col items-start gap-5 border-b border-[#202020] pb-8 sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[#202020] bg-[#0A0A0A] p-2.5">
            <img
              src={GOLD_BADGE_ICON_URL}
              alt="Pendiv Gold Badge"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="space-y-2">
            <h1 className="font-['Space_Grotesk',sans-serif] text-[28px] font-semibold tracking-[-0.025em] text-white sm:text-[32px]">
              Gold Badge
            </h1>
            <p className="text-[14.5px] leading-[1.65] text-[#A1A1AA]">
              The Gold Badge is a special recognition badge displayed on select Pendiv accounts to
              distinguish their significance and relationship to the platform.
            </p>
            <p className="text-[14.5px] leading-[1.65] text-[#A1A1AA]">
              Unlike standard verification, the Gold Badge represents an account&apos;s particular
              role and connection to Pendiv.
            </p>
          </div>
        </header>

        {/* Editorial Q&A Sections */}
        <div className="divide-y divide-[#202020]">
          <section className="space-y-2.5 py-7">
            <h2 className="font-['Space_Grotesk',sans-serif] text-[18px] font-semibold tracking-[-0.015em] text-white">
              What does the Gold Badge represent?
            </h2>
            <p className="text-[14.5px] leading-[1.7] text-[#A1A1AA]">
              A Gold Badge identifies an account that has an official and significant connection to
              Pendiv. It helps users recognize accounts that represent the platform, its vision, or
              its establishment.
            </p>
          </section>

          <section className="space-y-2.5 py-7">
            <h2 className="font-['Space_Grotesk',sans-serif] text-[18px] font-semibold tracking-[-0.015em] text-white">
              Who receives the Gold Badge?
            </h2>
            <p className="text-[14.5px] leading-[1.7] text-[#A1A1AA]">
              Gold Badges are assigned to specifically designated accounts by Pendiv. They are not
              available for purchase, subscription, or general application.
            </p>
          </section>

          <section className="space-y-4 py-7">
            <div className="space-y-2">
              <h2 className="font-['Space_Grotesk',sans-serif] text-[18px] font-semibold tracking-[-0.015em] text-white">
                Is the Gold Badge the same as verification?
              </h2>
              <p className="text-[14.5px] leading-[1.7] text-[#A1A1AA]">
                No. The Gold Badge and the standard Verified Badge serve different purposes:
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-xl border border-[#202020] bg-[#0A0A0A] p-4">
                <img
                  src={GOLD_BADGE_ICON_URL}
                  alt="Gold Badge"
                  className="mt-0.5 h-5 w-5 shrink-0 object-contain"
                />
                <div className="space-y-1">
                  <div className="text-[13.5px] font-semibold text-white">Gold Badge</div>
                  <p className="text-[13px] leading-[1.55] text-[#A1A1AA]">
                    Recognizes an account&apos;s special relationship with Pendiv.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-[#202020] bg-[#0A0A0A] p-4">
                <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#2563EB]" />
                <div className="space-y-1">
                  <div className="text-[13.5px] font-semibold text-white">Verified Badge</div>
                  <p className="text-[13px] leading-[1.55] text-[#A1A1AA]">
                    Confirms an account&apos;s authenticity and identity.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="space-y-2.5 py-7">
            <h2 className="font-['Space_Grotesk',sans-serif] text-[18px] font-semibold tracking-[-0.015em] text-white">
              Can the Gold Badge be transferred?
            </h2>
            <p className="text-[14.5px] leading-[1.7] text-[#A1A1AA]">
              No. Gold Badge recognition is assigned to a designated account and is not
              transferable.
            </p>
          </section>

          <section className="space-y-2.5 py-7">
            <h2 className="font-['Space_Grotesk',sans-serif] text-[18px] font-semibold tracking-[-0.015em] text-white">
              Is the Gold Badge permanent?
            </h2>
            <p className="text-[14.5px] leading-[1.7] text-[#A1A1AA]">
              Gold Badge recognition is intended to remain associated with its designated account.
              Pendiv may revoke or change the designation when necessary.
            </p>
          </section>
        </div>

        {/* Closing Statement */}
        <footer className="mt-2 border-t border-[#202020] pt-8">
          <div className="rounded-xl border border-[#202020] bg-[#0A0A0A] p-6">
            <h2 className="font-['Space_Grotesk',sans-serif] text-[17px] font-semibold text-white">
              Recognition, not subscription.
            </h2>
            <p className="mt-2 text-[14px] leading-[1.65] text-[#A1A1AA]">
              The Gold Badge exists to distinguish accounts with a special connection to Pendiv,
              not to provide a purchasable status or competitive advantage.
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
